/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Consultant LLM providers (moved out of route.ts 17 Dec 2026) + one runner for all of them.
 *
 * Which providers run, in which order, is decided in ./routing.ts. Every provider whose key
 * is missing is skipped, so a provider can sit in a chain before its key is pasted.
 *
 *   anthropic           Claude Haiku 5.5   (default for paid plans, ~$0.001/answer)
 *   anthropic-detailed  Claude Sonnet 5.5  ("detailed analysis" only, ~$0.02–0.03/answer)
 *   mistral             Mistral Small 4    (EU-hosted fallback, MISTRAL_API_KEY, paid "Scale" plan)
 *   openai              gpt-5.4-nano       (fallback)
 *   groq                gpt-oss-120b       (free, small daily limit for the whole org)
 *   pollinations        free, no key       (last cloud fallback)
 *   together            not in any chain (free tier ended Jul 2026), kept for re-enable
 */
import {
  CONSULTANT_CLAUDE_CHEAP_EFFORT,
  CONSULTANT_CLAUDE_CHEAP_MODEL,
  CONSULTANT_CLAUDE_DETAILED_EFFORT,
  CONSULTANT_CLAUDE_DETAILED_MODEL,
} from "./models";
import { callClaude, getAnthropicKey, isAnthropicDisabled, type ClaudeChatInput, type ProviderReply } from "./anthropic";
import { costFromUsage, usageFromOpenAiShape } from "./pricing";

type ChatMessage = { role: string; content: string };

interface ProviderBase {
  id: string;
  model: string;
  keyEnv?: string;
  /** Override key resolution (e.g. when system env shadows .env.local) */
  getKey?: () => string | undefined;
  /** Kill switch: when it returns true the provider is skipped */
  isDisabled?: () => boolean;
}

interface FetchProvider extends ProviderBase {
  url: string;
  call?: undefined;
  buildHeaders: (apiKey?: string) => Record<string, string>;
  buildBody: (messages: ChatMessage[], maxTokens: number) => object;
  extractReply: (data: unknown) => string | null;
}

/** Provider called through its own SDK wrapper instead of raw fetch */
interface SdkProvider extends ProviderBase {
  call: (input: ClaudeChatInput) => Promise<ProviderReply | null>;
}

export type Provider = FetchProvider | SdkProvider;

const bearer = (apiKey?: string) => ({ "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` });
const openAiReply = (data: any) => data?.choices?.[0]?.message?.content || null;

export const ALL_PROVIDERS: Record<string, Provider> = {
  anthropic: {
    // Official SDK (see ./anthropic.ts): no temperature, prompt caching on the stable tier prompt.
    id: "anthropic",
    model: CONSULTANT_CLAUDE_CHEAP_MODEL,
    keyEnv: "ANTHROPIC_API_KEY",
    getKey: getAnthropicKey,
    isDisabled: isAnthropicDisabled,
    call: (input) => callClaude(input, { model: CONSULTANT_CLAUDE_CHEAP_MODEL, effort: CONSULTANT_CLAUDE_CHEAP_EFFORT }),
  },
  "anthropic-detailed": {
    id: "anthropic-detailed",
    model: CONSULTANT_CLAUDE_DETAILED_MODEL,
    keyEnv: "ANTHROPIC_API_KEY",
    getKey: getAnthropicKey,
    isDisabled: isAnthropicDisabled,
    call: (input) => callClaude(input, { model: CONSULTANT_CLAUDE_DETAILED_MODEL, effort: CONSULTANT_CLAUDE_DETAILED_EFFORT }),
  },
  mistral: {
    // OpenAI-compatible endpoint, EU data centres. "mistral-small-latest" = Mistral Small 4 (17 Dec 2026).
    id: "mistral",
    url: "https://api.mistral.ai/v1/chat/completions",
    model: "mistral-small-latest",
    keyEnv: "MISTRAL_API_KEY",
    buildHeaders: bearer,
    buildBody: (messages, maxTokens) => ({ model: "mistral-small-latest", messages, max_tokens: maxTokens }),
    extractReply: openAiReply,
  },
  openai: {
    id: "openai",
    url: "https://api.openai.com/v1/chat/completions",
    // gpt-5.4-mini → gpt-5.4-nano 17 Dec 2026: it is only a fallback now (Haiku is the default).
    // NOTE: gpt-5.4+ requires max_completion_tokens (not max_tokens).
    model: "gpt-5.4-nano",
    keyEnv: "OPENAI_API_KEY",
    buildHeaders: bearer,
    buildBody: (messages, maxTokens) => ({ model: "gpt-5.4-nano", messages, max_completion_tokens: maxTokens }),
    extractReply: openAiReply,
  },
  groq: {
    id: "groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    // Free plan: ~1,000 requests and 200K tokens per day for the whole org.
    model: "openai/gpt-oss-120b",
    keyEnv: "GROQ_API_KEY",
    buildHeaders: bearer,
    buildBody: (messages, maxTokens) => ({ model: "openai/gpt-oss-120b", messages, max_tokens: maxTokens, temperature: 0.7 }),
    extractReply: openAiReply,
  },
  together: {
    id: "together",
    url: "https://api.together.xyz/v1/chat/completions",
    model: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    keyEnv: "TOGETHER_API_KEY",
    buildHeaders: bearer,
    buildBody: (messages, maxTokens) => ({
      model: "meta-llama/Llama-3.3-70B-Instruct-Turbo", messages, max_tokens: maxTokens, temperature: 0.7,
    }),
    extractReply: openAiReply,
  },
  pollinations: {
    id: "pollinations",
    url: "https://text.pollinations.ai/openai",
    model: "openai",
    buildHeaders: () => ({ "Content-Type": "application/json" }),
    buildBody: (messages, maxTokens) => ({ messages, model: "openai", max_tokens: maxTokens }),
    extractReply: (data: any) => {
      const msg = data?.choices?.[0]?.message;
      return msg?.content || msg?.reasoning_content || null;
    },
  },
};

export function providerKey(p: Provider): string | undefined {
  return p.getKey ? p.getKey() : p.keyEnv ? process.env[p.keyEnv] : undefined;
}

export function needsKey(p: Provider): boolean {
  return !!(p.keyEnv || p.getKey);
}

export interface RunInput {
  stableSystem: string;
  volatileSystem: string;
  /** Conversation without the system message. */
  messages: ChatMessage[];
  maxTokens: number;
  apiKey?: string;
}

/** One provider call. null = fall through to the next provider. May throw on network errors. */
export async function runProvider(p: Provider, input: RunInput): Promise<ProviderReply | null> {
  if (p.call) {
    return p.call({ ...input, apiKey: input.apiKey! });
  }
  const fullMessages = [{ role: "system", content: input.stableSystem + input.volatileSystem }, ...input.messages];
  const response = await fetch(p.url, {
    method: "POST",
    headers: p.buildHeaders(input.apiKey),
    body: JSON.stringify(p.buildBody(fullMessages, input.maxTokens)),
  });
  if (!response.ok) {
    const err = await response.text().catch(() => "");
    console.error(`[consultant] ${p.id} error ${response.status}:`, err.slice(0, 200));
    return null;
  }
  // Pollinations may return plain text; the others return JSON
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await response.text();
    return text.trim() ? { text } : null;
  }
  const data = await response.json();
  const text = p.extractReply(data);
  if (!text || !text.trim()) return null;
  const usage = usageFromOpenAiShape(data);
  return { text, costUsd: usage ? costFromUsage(p.model, usage) : undefined };
}
