/**
 * Telegram pilot bot (17 Dec 2026, approved by Costin): answers visitors with the existing AI consultant.
 *
 * - Every chat is a guest: free consultant prompt, RAG depth of the free tier, ONE question at a time
 *   (no chat history is stored or sent).
 * - Model: cheap Claude (Haiku) first, then the free pool. Never "detailed" (Sonnet).
 * - Limits (shared quota counters, `consume_quota` RPC, memory fallback):
 *     per chat  TELEGRAM_DAILY_PER_CHAT (default 20) messages / day
 *     whole bot TELEGRAM_DAILY_TOTAL    (default 300) messages / day — the budget guard, because the
 *               per-account € budget (costCap) only applies to signed-in accounts.
 *   Kill switch CONSULTANT_DISABLE_ANTHROPIC still applies (free pool only).
 * - /oferta: asks for name + phone (Telegram "force reply", so no state is stored) and sends them
 *   through the existing lead path (saveLead → `leads` table + email to the team).
 *
 * The webhook route only checks the secret and returns what handleUpdate returns.
 */
import { createHash } from "node:crypto";
import type { ServerTierContext } from "@/shared/server/serverTier";
import { checkAndConsumeQuota, refundQuota, type QuotaResult } from "@/shared/server/quota";
import { buildRAGContext, getConsultantConfig, getLocalAnswer, getSystemPrompt } from "@/app/api/consultant/engine";
import { ALL_PROVIDERS, needsKey, providerKey, runProvider } from "@/app/api/consultant/providers";
import { FREE_POOL } from "@/app/api/consultant/routing";
import { leadSchema } from "@/features/leads/schema";
import { saveLead } from "@/features/leads/server";
import { devLog } from "@/shared/lib/devLog";
import type { Locale } from "@/i18n/config";
import { BOT_TEXTS, OFFER_PROMPTS, detectLocale } from "./texts";

/* ── Telegram types (only the fields we read) ───────────────────── */

export interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: { id: number; is_bot?: boolean; language_code?: string };
  text?: string;
  reply_to_message?: { from?: { is_bot?: boolean }; text?: string };
}
export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
}

/** Webhook reply: Telegram runs this method itself, so replies need no bot token. */
export interface TgReply {
  method: "sendMessage";
  chat_id: number;
  text: string;
  reply_markup?: { force_reply: true; input_field_placeholder?: string };
  link_preview_options?: { is_disabled: boolean };
}

/** Lead marker: `page` of the lead row, so the team email says it came from Telegram. */
export const TELEGRAM_LEAD_PAGE = "/telegram";
/** The bot answers through Haiku first, then the free pool. Never "anthropic-detailed". */
export const BOT_CHAIN = ["anthropic", ...FREE_POOL] as const;
const MAX_REPLY = 3500; // Telegram limit is 4096
const MAX_QUESTION = 1000;
const OFFERS_PER_DAY = 2;

const STYLE = `

## Telegram channel
You are answering a visitor in the ModulCA Telegram bot.
- Reply in the language of the user's message: Romanian, English or Dutch (Romanian if unsure).
- Plain text only: no markdown headings, tables or bold. Short: at most 120 words.
- For a price offer or a call from the team, tell them to send /oferta.
- To design their own project, point them to https://www.modulca.eu`;

function intEnv(name: string, fallback: number): number {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function hashChat(chatId: number): string {
  const salt = process.env.QUOTA_HASH_SALT || "modulca-quota-v1";
  return createHash("sha256").update(`${salt}:tg:${chatId}`).digest("hex").slice(0, 32);
}

function guest(subject: string): ServerTierContext {
  return { userId: null, tier: "guest_free", effectiveTier: "guest_free", quotaSubject: subject };
}

const send = (chatId: number, text: string, extra: Partial<TgReply> = {}): TgReply => ({
  method: "sendMessage",
  chat_id: chatId,
  text: text.length > MAX_REPLY ? `${text.slice(0, MAX_REPLY)}…` : text,
  link_preview_options: { is_disabled: true },
  ...extra,
});

/** Strip markdown the consultant may still use (Telegram shows it raw without parse_mode). */
export function toPlain(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

/* ── consultant ─────────────────────────────────────────────────── */

/** One answer from the consultant (Haiku → free pool → local knowledge base). null = no LLM answer. */
export async function askConsultant(question: string): Promise<{ text: string; provider: string } | null> {
  const cfg = getConsultantConfig("guest_free");
  const { context } = await buildRAGContext(question, cfg.maxArticles, cfg.maxChars);
  const stableSystem = getSystemPrompt("free");
  const volatileSystem = context + STYLE;
  for (const id of BOT_CHAIN) {
    const provider = ALL_PROVIDERS[id];
    if (!provider || provider.isDisabled?.()) continue;
    const apiKey = providerKey(provider);
    if (needsKey(provider) && !apiKey) continue;
    try {
      const result = await runProvider(provider, {
        stableSystem,
        volatileSystem,
        messages: [{ role: "user", content: question }],
        maxTokens: 512,
        apiKey,
      });
      if (result?.text?.trim()) return { text: toPlain(result.text), provider: id };
    } catch (err) {
      console.error(`[telegram] ${id} failed:`, err);
    }
  }
  return null;
}

/* ── /oferta ────────────────────────────────────────────────────── */

const PHONE = /\+?\d[\d\s().\-/]{6,}\d/;

/** "Ion Popescu, 0722 123 456" → { name, phone }. null when there is no phone number. */
export function parseContact(text: string): { name: string; phone: string } | null {
  const m = text.match(PHONE);
  if (!m) return null;
  const phone = m[0].replace(/\s+/g, " ").trim().slice(0, 40);
  const name = text.replace(m[0], " ").replace(/[,;:|\-–]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return { name: name || "Telegram", phone };
}

async function handleOffer(chatId: number, text: string, locale: Locale): Promise<TgReply> {
  const t = BOT_TEXTS[locale];
  const contact = parseContact(text);
  if (!contact) return send(chatId, t.offerNeedPhone, { reply_markup: { force_reply: true } });

  const limit = await checkAndConsumeQuota(guest(`tg-lead:${hashChat(chatId)}`), "ai_call", { day: OFFERS_PER_DAY, month: -1 });
  if (!limit.allowed) return send(chatId, t.offerLimit);

  const parsed = leadSchema.safeParse({
    kind: "feedback",
    locale,
    page: TELEGRAM_LEAD_PAGE,
    message: `Cerere de ofertă din Telegram.\nNume: ${contact.name}\nTelefon: ${contact.phone}`,
  });
  if (!parsed.success) return send(chatId, t.offerFailed);
  const ok = await saveLead(parsed.data, null).catch(() => false);
  return send(chatId, ok ? t.offerThanks : t.offerFailed);
}

/* ── one update ─────────────────────────────────────────────────── */

async function consume(subject: string, day: number): Promise<{ ctx: ServerTierContext; q: QuotaResult }> {
  const ctx = guest(subject);
  return { ctx, q: await checkAndConsumeQuota(ctx, "ai_call", { day, month: -1 }) };
}

/** What to send back for one Telegram update; null = nothing (not a private text chat, a bot, …). */
export async function handleUpdate(update: TgUpdate): Promise<TgReply | null> {
  const msg = update?.message;
  if (!msg || msg.chat?.type !== "private" || msg.from?.is_bot) return null;
  const chatId = msg.chat.id;
  const text = (msg.text ?? "").trim();
  const locale = detectLocale(text.startsWith("/") ? "" : text, msg.from?.language_code);
  const t = BOT_TEXTS[locale];

  if (!text) return send(chatId, t.textOnly);

  const command = text.match(/^\/(\w+)(?:@\w+)?\s*([\s\S]*)$/);
  if (command) {
    const [, name, rest] = command;
    switch (name.toLowerCase()) {
      case "start":
        return send(chatId, t.welcome);
      case "oferta":
      case "offer":
      case "offerte":
        return rest.trim()
          ? handleOffer(chatId, rest, locale)
          : send(chatId, t.offerAsk, { reply_markup: { force_reply: true } });
      default:
        return send(chatId, t.help);
    }
  }

  // A reply to our "name and phone" question is the offer request.
  const repliedTo = msg.reply_to_message;
  if (repliedTo?.from?.is_bot && repliedTo.text && OFFER_PROMPTS.includes(repliedTo.text)) {
    return handleOffer(chatId, text, locale);
  }

  const perChat = await consume(`tg:${hashChat(chatId)}`, intEnv("TELEGRAM_DAILY_PER_CHAT", 20));
  if (!perChat.q.allowed) return send(chatId, t.limitChat);
  const total = await consume("tg:all", intEnv("TELEGRAM_DAILY_TOTAL", 300));
  if (!total.q.allowed) {
    await refundQuota(perChat.ctx, "ai_call", perChat.q.source);
    return send(chatId, t.limitAll);
  }

  const question = text.slice(0, MAX_QUESTION);
  const answer = await askConsultant(question);
  if (answer) {
    devLog(`[telegram] answered by ${answer.provider}`);
    return send(chatId, answer.text);
  }
  // No LLM answered: give both units back and answer from the knowledge base.
  await refundQuota(perChat.ctx, "ai_call", perChat.q.source);
  await refundQuota(total.ctx, "ai_call", total.q.source);
  const local = await getLocalAnswer(question).catch(() => "");
  return send(chatId, local ? toPlain(local) : t.busy);
}
