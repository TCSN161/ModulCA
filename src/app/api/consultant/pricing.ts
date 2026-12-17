/**
 * Consultant LLM prices (public list prices, USD per 1M tokens, checked 17 Dec 2026)
 * and per-answer cost from real token usage. Free providers are absent = $0.
 *
 * When a provider returns no usage block we fall back to CONSULTANT_EST_COST_USD
 * (a rough upper bound per answer), so the budget is never under-counted to zero.
 */

export interface TokenPrice {
  input: number;
  output: number;
  cacheRead?: number;
  cacheWrite?: number;
}

export const CONSULTANT_PRICES_USD_PER_M: Readonly<Record<string, TokenPrice>> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "mistral-small-latest": { input: 0.15, output: 0.6 },
  "gpt-5.4-nano": { input: 0.2, output: 1.25, cacheRead: 0.02 },
};

/** Fallback per-answer estimate (USD) by provider id, used when usage is missing. */
export const CONSULTANT_EST_COST_USD: Readonly<Record<string, number>> = {
  anthropic: 0.002,
  "anthropic-detailed": 0.03,
  mistral: 0.003,
  openai: 0.004,
};

export function isPaidConsultantProvider(id: string): boolean {
  return (CONSULTANT_EST_COST_USD[id] ?? 0) > 0;
}

export interface TokenUsage {
  input: number;
  output: number;
  cacheRead?: number;
  cacheWrite?: number;
}

/** USD cost of one call; undefined when the model has no price entry. */
export function costFromUsage(model: string, u: TokenUsage): number | undefined {
  const p = CONSULTANT_PRICES_USD_PER_M[model];
  if (!p) return undefined;
  const n = (x: number | undefined) => (Number.isFinite(x) && (x as number) > 0 ? (x as number) : 0);
  const usd =
    n(u.input) * p.input +
    n(u.output) * p.output +
    n(u.cacheRead) * (p.cacheRead ?? p.input) +
    n(u.cacheWrite) * (p.cacheWrite ?? p.input);
  return usd / 1_000_000;
}

/** OpenAI-compatible `usage` block (OpenAI, Mistral, Groq). */
export function usageFromOpenAiShape(data: unknown): TokenUsage | undefined {
  const u = (data as { usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } })?.usage;
  if (!u || typeof u.prompt_tokens !== "number") return undefined;
  const cached = u.prompt_tokens_details?.cached_tokens ?? 0;
  return { input: u.prompt_tokens - cached, cacheRead: cached, output: u.completion_tokens ?? 0 };
}
