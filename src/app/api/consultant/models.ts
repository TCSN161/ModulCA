/**
 * Single source of truth for the consultant's Claude model settings.
 * Change the models here only — route.ts, providers.ts and anthropic.ts import these.
 *
 * 17 Dec 2026 (Costin): the cheap model is the DEFAULT for every paid plan; the expensive
 * model runs only when the user picks "detailed analysis" and is under their monthly budget.
 *  - Haiku 5.5: $0.10 / $0.50 per 1M tokens (~$0.001 per answer). Effort default is medium.
 *  - Sonnet 5.5: $2 / $10 per 1M tokens (~$0.02–0.03 per answer).
 *
 * Notes (verified 2026-11-26, session 2.06, still true for both models):
 *  - non-default `temperature` / `top_p` / `top_k` → HTTP 400
 *  - thinking is adaptive by default; depth is controlled with `output_config.effort`
 *  - prompt caching works on the stable tier prompt (above the minimum prefix)
 */
export const CONSULTANT_CLAUDE_CHEAP_MODEL = "claude-haiku-5-5";
export const CONSULTANT_CLAUDE_DETAILED_MODEL = "claude-sonnet-5-5";

/** Kept for older imports: the default (cheap) model. */
export const CONSULTANT_CLAUDE_MODEL = CONSULTANT_CLAUDE_CHEAP_MODEL;

export type ClaudeEffort = "low" | "medium" | "high";
/** Haiku is so cheap that medium costs ~nothing extra and answers better in Romanian. */
export const CONSULTANT_CLAUDE_CHEAP_EFFORT: ClaudeEffort = "medium";
/** Detailed analysis: Sonnet at medium (was low while Sonnet was the default). */
export const CONSULTANT_CLAUDE_DETAILED_EFFORT: ClaudeEffort = "medium";

/**
 * Extra max_tokens on top of the tier's answer budget. Thinking tokens count against
 * max_tokens; without headroom 3/5 smoke-test answers were truncated (2026-11-26).
 */
export const CONSULTANT_CLAUDE_THINKING_HEADROOM = 2048;

/** Kill switch: set CONSULTANT_DISABLE_ANTHROPIC=1 (or "true") to skip Claude and use the next provider. */
export const CONSULTANT_DISABLE_ANTHROPIC_ENV = "CONSULTANT_DISABLE_ANTHROPIC";
