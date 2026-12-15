/**
 * Gemini "Nano Banana" spend guard (1.08, 2026-12-15).
 *
 * Costin's decision (15 Dec): put a small paid budget (≈ €10) on the Gemini
 * API for practice renders. Gemini image output has NO free tier, so every
 * image costs money (≈ $0.034 at 1K, ≈ $0.05 at 2K for
 * gemini-nano-banana-2.1). This module is the one place that decides whether
 * a Gemini call may run:
 *
 *   1. key present (GEMINI_IMAGE_API_KEY: its own paid AI Studio project, so
 *      the free GEMINI_API_KEY used for text stays free) and the engine not killed
 *      (AI_ENGINES_DISABLED=gemini or ENGINE_GEMINI_DISABLED=1);
 *   2. explicit choice only: gemini is in NO automatic fallback chain
 *      (chains.ts); it runs only when the request names engine "gemini";
 *   3. allow-list: the verified user id must be in GEMINI_ALLOWED_USERS
 *      (comma list, env only, never in the repo). Empty = nobody;
 *   4. monthly cap: at most GEMINI_MONTHLY_CAP images per UTC month per server
 *      instance (default 150 ≈ $7.5 at 2K). The hard limit across instances is
 *      the budget on the Google side;
 *   5. a 401/403/429 "billing" answer parks Gemini for 30 min.
 *
 * Nothing here can buy credit; the only Gemini endpoint the code calls is
 * models/{MODEL}:generateContent.
 */
import { isEngineDisabled } from "./killSwitch";

type Env = Record<string, string | undefined>;

export const DEFAULT_GEMINI_MONTHLY_CAP = 150;
export const GEMINI_PARK_MS = 30 * 60_000;
/** Pricing page 15 Dec 2026, gemini-nano-banana-2.1, per output image. */
export const GEMINI_PRICE_1K_USD = 0.0336;
export const GEMINI_PRICE_2K_USD = 0.0504;

let parkedUntil = 0;
let monthly = { month: "", images: 0, usd: 0 };

export function geminiKey(env: Env = process.env): string {
  return (env.GEMINI_IMAGE_API_KEY || "").trim();
}

export function geminiAllowedUsers(env: Env = process.env): Set<string> {
  return new Set(
    (env.GEMINI_ALLOWED_USERS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
  );
}

export function geminiMonthlyCap(env: Env = process.env): number {
  const n = Number.parseInt(env.GEMINI_MONTHLY_CAP ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_GEMINI_MONTHLY_CAP;
}

function monthState(now: number) {
  const m = new Date(now).toISOString().slice(0, 7);
  if (monthly.month !== m) monthly = { month: m, images: 0, usd: 0 };
  return monthly;
}

export type GeminiDenyReason = "disabled" | "no-key" | "not-allowed" | "monthly-cap" | "parked";

/** Pre-call gate. Never throws, never spends. null = allowed. */
export function geminiDenyReason(
  userId: string | undefined,
  env: Env = process.env,
  now = Date.now(),
): GeminiDenyReason | null {
  if (isEngineDisabled("gemini", env)) return "disabled";
  if (!geminiKey(env)) return "no-key";
  if (!userId || !geminiAllowedUsers(env).has(userId.toLowerCase())) return "not-allowed";
  if (parkedUntil > now) return "parked";
  if (monthState(now).images >= geminiMonthlyCap(env)) return "monthly-cap";
  return null;
}

/** 1K up to 1024 px on the long side, 2K above (the app's "High" setting). */
export function geminiImageSize(width: number, height: number): "1K" | "2K" {
  return Math.max(width || 0, height || 0) > 1100 ? "2K" : "1K";
}

export function geminiPriceUsd(size: "1K" | "2K"): number {
  return size === "2K" ? GEMINI_PRICE_2K_USD : GEMINI_PRICE_1K_USD;
}

/** Billing / auth failures park the engine so we stop hammering it. */
export function isGeminiParkStatus(status: number): boolean {
  return status === 401 || status === 402 || status === 403 || status === 429;
}

export function parkGemini(now = Date.now()): void {
  parkedUntil = now + GEMINI_PARK_MS;
}

/** Record one paid image (always logged, prod too: the per-call spend record). */
export function recordGeminiSpend(usd: number, now = Date.now()): void {
  const m = monthState(now);
  m.images += 1;
  m.usd += usd;
  console.info(`[gemini-spend] usd=${usd.toFixed(4)} month=${m.month} images=${m.images} monthUsd≈${m.usd.toFixed(2)}`);
}

/** Read-only snapshot (admin / tests). */
export function getGeminiBudgetState() {
  return { parkedUntil, monthly: { ...monthly } };
}

/** Test hook. */
export function __resetGeminiBudget(): void {
  parkedUntil = 0;
  monthly = { month: "", images: 0, usd: 0 };
}
