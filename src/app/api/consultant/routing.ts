/**
 * Which consultant providers run, in which order (17 Dec 2026, Costin).
 *
 *   free plans            → free pool only (Groq → Pollinations); "detailed" is ignored.
 *   paid, default         → cheap Claude (Haiku) → Mistral (EU) → gpt-nano → free pool.
 *   paid, "detailed"      → Sonnet first, then the default chain.
 *   paid, over budget     → default chain only ("detailed" is switched off, not blocked).
 *   paid, ≥ 2× budget     → free pool only.
 */
import type { BudgetLevel } from "@/shared/server/costCap";

export type ConsultantLevel = "free" | "premium" | "architect";

export const FREE_POOL = ["groq", "pollinations"] as const;
export const CHEAP_CHAIN = ["anthropic", "mistral", "openai", ...FREE_POOL] as const;
export const DETAILED_FIRST = "anthropic-detailed";

export interface ChainChoice {
  chain: string[];
  /** The user asked for detailed analysis and gets it. */
  detailed: boolean;
  /** The budget changed what runs (→ X-Cost-Cap: reached). */
  capped: boolean;
}

export function pickProviderChain(level: string, wantsDetailed: boolean, budget: BudgetLevel): ChainChoice {
  if (level !== "premium" && level !== "architect") {
    return { chain: [...FREE_POOL], detailed: false, capped: false };
  }
  if (budget === "hard") return { chain: [...FREE_POOL], detailed: false, capped: true };
  if (budget === "over") return { chain: [...CHEAP_CHAIN], detailed: false, capped: true };
  if (wantsDetailed) return { chain: [DETAILED_FIRST, ...CHEAP_CHAIN], detailed: true, capped: false };
  return { chain: [...CHEAP_CHAIN], detailed: false, capped: false };
}
