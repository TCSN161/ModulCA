import { NextRequest, NextResponse } from "next/server";
import { devLog } from "@/shared/lib/devLog";
import { ALL_PROVIDERS, needsKey, providerKey, runProvider } from "./providers";
import { pickProviderChain } from "./routing";
import { CONSULTANT_EST_COST_USD, isPaidConsultantProvider } from "./pricing";
import { buildRAGContext, getConsultantConfig, getConsultantLevel, getLocalAnswer, getSystemPrompt } from "./engine";
import { consumeAiCallQuota, refundAiCall } from "./quotaGuard";
import { getServerTier } from "@/shared/server/serverTier";
import { getCostCapState, recordUserCost, COST_CAP_HEADER } from "@/shared/server/costCap";
import { quotaExceededResponse } from "@/shared/server/quota";
export const dynamic = "force-dynamic";

/**
 * Neufert AI Architectural Consultant — API route
 * RAG-powered: scores user question → fetches top KB articles → injects into LLM context.
 * Prompts, RAG and the local-KB fallback live in ./engine.ts (shared with the Telegram bot).
 * Provider order: ./routing.ts (cheap Claude Haiku by default, Sonnet only for "detailed analysis",
 * monthly € budget per account in @/shared/server/costCap). Providers: ./providers.ts. Last resort: local KB.
 * Kill switch: CONSULTANT_DISABLE_ANTHROPIC=1 skips Claude (see ./models.ts).
 * Includes an in-memory LRU cache (1h TTL, 100 entries) to reduce API costs.
 */

/* ------------------------------------------------------------------ */
/*  In-memory response cache                                           */
/* ------------------------------------------------------------------ */

interface CacheEntry {
  reply: string;
  provider: string;
  model: string;
  articlesUsed: string[];
  timestamp: number;
}

const CACHE_MAX_ENTRIES = 100;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

const responseCache = new Map<string, CacheEntry>();

function getCacheKey(question: string, tier: string): string {
  // Normalize: lowercase, collapse whitespace, trim
  const normalized = question.toLowerCase().replace(/\s+/g, " ").trim();
  return `${tier}:${normalized}`;
}

function getCachedResponse(key: string): CacheEntry | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  // Move to end (LRU refresh)
  responseCache.delete(key);
  responseCache.set(key, entry);
  return entry;
}

function setCachedResponse(key: string, entry: Omit<CacheEntry, "timestamp">) {
  // Evict oldest entries if at capacity
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = responseCache.keys().next().value!;
    responseCache.delete(oldest);
  }
  responseCache.set(key, { ...entry, timestamp: Date.now() });
}

export async function POST(req: NextRequest) {
  try {
    // BUG-SEC-02: tier comes ONLY from the verified session; any `tier` in the body is ignored.
    const ctx = await getServerTier(req);
    const tier = ctx.effectiveTier; // beta users (free < 3 months) → premium
    const consultantLevel = getConsultantLevel(tier);

    const { messages, quizProfile, detailed } = await req.json();
    const wantsDetailed = detailed === true;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages array required" }, { status: 400 });
    }

    // BUG-E08: one ai_call per user message. Fails safe (in-memory limits) if the RPC is down.
    const quota = await consumeAiCallQuota(ctx);
    if (!quota.allowed) return quotaExceededResponse(quota, req);

    // Tier-aware context depth
    const tierCfg = getConsultantConfig(tier);

    // Extract the latest user question for RAG context retrieval
    const lastUserMsg = messages.filter((m: { role: string }) => m.role === "user").pop();
    const question = lastUserMsg?.content || "";

    // Check cache for single-turn questions (no conversation history beyond system+user)
    const userMessages = messages.filter((m: { role: string }) => m.role === "user");
    const isSimpleQuery = userMessages.length === 1 && !quizProfile;
    const cacheKey = isSimpleQuery ? getCacheKey(question, consultantLevel + (wantsDetailed ? ":detailed" : "")) : null;

    if (cacheKey) {
      const cached = getCachedResponse(cacheKey);
      if (cached) {
        devLog(`[consultant] Cache hit for "${question.slice(0, 50)}..."`);
        await refundAiCall(ctx, quota); // no LLM call made
        return NextResponse.json({
          reply: cached.reply,
          provider: cached.provider,
          model: cached.model,
          tier,
          articlesUsed: cached.articlesUsed,
          cached: true,
        });
      }
    }

    // Build dynamic system prompt with relevant KB articles (depth varies by tier)
    const { context: ragContext, articlesUsed } = await buildRAGContext(question, tierCfg.maxArticles, tierCfg.maxChars);
    // tierNote is now handled inside getSystemPrompt() for each tier
    const tierNote = "";
    // Optional quiz profile context
    let quizContext = "";
    if (quizProfile && quizProfile.primaryStyle) {
      quizContext = `\n\n## User's Architectural Profile (from quiz)\n` +
        `- Style: ${quizProfile.primaryStyle}\n` +
        `- Household: ${quizProfile.householdSize} people\n` +
        `- Modules: ${quizProfile.totalModules} (${quizProfile.grossArea}m² gross)\n` +
        `- Layout: ${quizProfile.layout}\n` +
        `- Budget: ${quizProfile.budgetLevel}\n` +
        `- Sustainability: ${quizProfile.sustainability}/5\n` +
        `- Biophilic affinity: ${quizProfile.biophilic}/5\n` +
        `\nUse this profile to personalize recommendations. Reference their style preference and home size when relevant.`;
    }

    // Stable part (cacheable for Claude) vs. per-request part (quiz profile + RAG articles)
    const stableSystem = getSystemPrompt(consultantLevel);
    const volatileSystem = quizContext + ragContext + tierNote;
    const history = messages.slice(-20);

    // Monthly € budget per account: over it → cheap model only; at 2× → free pool only.
    const budget = await getCostCapState(ctx);
    const choice = pickProviderChain(consultantLevel, wantsDetailed, budget.level);
    const providerChain = choice.chain.map((id) => ALL_PROVIDERS[id]).filter(Boolean);
    const capHeaders = choice.capped ? { headers: { [COST_CAP_HEADER]: "reached" } } : undefined;

    for (const provider of providerChain) {
      if (provider.isDisabled?.()) {
        devLog(`[consultant] ${provider.id}: disabled by kill switch, skipping`);
        continue;
      }
      // Skip providers that need a missing API key
      const apiKey = providerKey(provider);
      if (needsKey(provider) && !apiKey) {
        devLog(`[consultant] ${provider.id}: no API key, skipping`);
        continue;
      }

      try {
        devLog(`[consultant] Trying ${provider.id} (${tier} tier)...`);
        const result = await runProvider(provider, {
          stableSystem,
          volatileSystem,
          messages: history,
          maxTokens: tierCfg.maxTokens,
          apiKey,
        });
        const reply = result?.text;

        if (reply && reply.trim()) {
          devLog(`[consultant] ${provider.id} success (${reply.length} chars)`);
          if (isPaidConsultantProvider(provider.id)) {
            await recordUserCost(ctx, result?.costUsd ?? CONSULTANT_EST_COST_USD[provider.id]);
          }
          const trimmedReply = reply.trim();

          // Cache single-turn responses
          if (cacheKey) {
            setCachedResponse(cacheKey, {
              reply: trimmedReply,
              provider: provider.id,
              model: provider.model,
              articlesUsed,
            });
          }

          return NextResponse.json({
            reply: trimmedReply,
            provider: provider.id,
            model: provider.model,
            tier,
            articlesUsed,
            detailed: provider.id === "anthropic-detailed",
          }, capHeaders);
        }
        console.warn(`[consultant] ${provider.id} returned empty reply`);
      } catch (err) {
        console.error(`[consultant] ${provider.id} exception:`, err);
      }
    }

    // All cloud providers failed — use local knowledge base (133 articles)
    const localReply = await getLocalAnswer(question);
    devLog("[consultant] All cloud providers failed, using local KB");
    await refundAiCall(ctx, quota); // no LLM answer produced
    return NextResponse.json({ reply: localReply, provider: "local-kb", model: "keyword-match", tier, articlesUsed }, capHeaders);
  } catch (error) {
    console.error("Consultant API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
