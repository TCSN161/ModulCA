/**
 * Per-user monthly AI budget (spec docs/MCA-SPEC-USER-COST-CAP.md; 4.06, retuned 17 Dec 2026).
 *
 * Rule (Costin, 17 Dec 2026: no plan may lose money, ~90% margin): each paying (or beta-promo)
 * user has an AI budget of 10% of their plan price per calendar month (UTC):
 * Premium €2, Architect €5, Constructor €15. It covers consultant text AND paid images.
 * Past the budget the user is NOT blocked:
 *   - render: only €0 engines (band "free");
 *   - consultant: only the cheap model (no "detailed analysis");
 *   - at HARD_CEILING_FACTOR × budget the consultant also drops to the free LLM pool,
 *     so even the cheap model cannot run up an unbounded bill.
 * Responses send `X-Cost-Cap: reached` so the UI can explain the change.
 * Crossing 80% of the budget logs one `[cost-budget-80]` warning + a Sentry message (admin alert);
 * GET /api/admin/ai-budget lists this month's spenders.
 *
 * Storage: `user_cost_month` + RPCs `cost_cap_state` / `add_cost` (migration 014), micro-EUR integers.
 * If the RPC is missing this module is a NO-OP (never over cap, nothing recorded).
 * Other RPC errors fall back to an in-memory per-instance counter, like quota.ts.
 *
 * Guests and free users: cap €0, but they only reach €0 engines already → always a no-op here.
 */

import * as Sentry from "@sentry/nextjs";
import { getSupabaseServer } from "@/shared/lib/supabase-server";
import { getTierConfig, type AccountTier } from "@/features/auth/types";
import type { ServerTierContext } from "./serverTier";

/** Share of the monthly plan price that may be spent on AI per user (was 0.3 until 17 Dec 2026). */
export const COST_CAP_SHARE = 0.1;
/** Past this multiple of the budget even the cheap consultant model stops (free pool only). */
export const HARD_CEILING_FACTOR = 2;
/** Share of the budget at which the admin alert fires (once per user per month). */
export const ALERT_SHARE = 0.8;
/** USD → EUR for engine prices (engines report USD). One place; update when the rate drifts. */
export const USD_TO_EUR = 0.92;
/** Response header set when the budget changed what the request may use. */
export const COST_CAP_HEADER = "X-Cost-Cap";

const MICRO = 1_000_000;

type CapCtx = Pick<ServerTierContext, "userId" | "effectiveTier" | "quotaSubject">;

/** Budget in whole EUR from ACCOUNT_TIERS (free / guest → 0). Use the EFFECTIVE tier (promo → premium). */
export function getUserCostCapEur(effectiveTier: AccountTier): number {
  const price = getTierConfig(effectiveTier).priceMonthly;
  if (!price || price <= 0) return 0;
  return Math.round(COST_CAP_SHARE * price);
}

export function monthKey(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export function usdToMicroEur(usd: number): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.round(usd * USD_TO_EUR * MICRO);
}

/* ── deps (injectable for tests) ────────────────────────────────── */

export interface BudgetAlert {
  subject: string;
  tier: AccountTier;
  month: string;
  usedEur: number;
  capEur: number;
}

export interface CostCapDeps {
  /** Returns { data, error } like supabase-js `rpc`, or null when Supabase is not configured. */
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string; code?: string } | null } | null>;
  /** Admin alert when a user crosses ALERT_SHARE of the budget. Default: console.warn + Sentry. */
  alert?: (info: BudgetAlert) => void;
}

function defaultAlert(info: BudgetAlert): void {
  console.warn(
    `[cost-budget-80] ${info.subject} (${info.tier}) used €${info.usedEur.toFixed(2)} of €${info.capEur} in ${info.month}`,
  );
  try {
    Sentry.captureMessage("AI budget 80% reached", {
      level: "warning",
      tags: { source: "cost-budget", tier: info.tier, month: info.month },
      extra: { subject: info.subject, usedEur: info.usedEur, capEur: info.capEur },
    });
  } catch {
    /* alerting must never break a request */
  }
}

export const defaultCostCapDeps: CostCapDeps = {
  rpc: async (fn, args) => {
    const sb = getSupabaseServer();
    if (!sb) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (await (sb as any).rpc(fn, args)) as { data: unknown; error: { message: string; code?: string } | null };
  },
  alert: defaultAlert,
};
const defaultDeps = defaultCostCapDeps;

/* ── state: missing migration + memory fallback ─────────────────── */

let migrationMissing = false;
const memory = new Map<string, number>();

/** PostgREST "function not found" (PGRST202) / Postgres undefined_function or undefined_table. */
export function isMissingMigrationError(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === "PGRST202" || err.code === "42883" || err.code === "42P01") return true;
  const m = (err.message ?? "").toLowerCase();
  return m.includes("could not find the function") || (m.includes("does not exist") && (m.includes("cost_cap_state") || m.includes("add_cost") || m.includes("user_cost_month")));
}

/** Test-only. */
export function __resetCostCapState(): void {
  migrationMissing = false;
  memory.clear();
}

export type BudgetLevel = "ok" | "over" | "hard";

export interface CostCapState {
  capEur: number;
  usedEur: number;
  /** usedEur >= capEur */
  over: boolean;
  /** ok < budget ≤ over < HARD_CEILING_FACTOR × budget ≤ hard */
  level: BudgetLevel;
  source: "db" | "memory" | "off";
}

export function budgetLevel(usedEur: number, capEur: number): BudgetLevel {
  if (capEur <= 0) return "ok";
  if (usedEur >= capEur * HARD_CEILING_FACTOR) return "hard";
  if (usedEur >= capEur) return "over";
  return "ok";
}

function toState(capEur: number, usedEur: number, source: CostCapState["source"]): CostCapState {
  const level = source === "off" ? "ok" : budgetLevel(usedEur, capEur);
  return { capEur, usedEur, over: level !== "ok", level, source };
}

function applies(ctx: CapCtx): boolean {
  return !!ctx.userId && getUserCostCapEur(ctx.effectiveTier) > 0;
}

/** Read the caller's spend this month. Never throws. */
export async function getCostCapState(ctx: CapCtx, deps: CostCapDeps = defaultDeps, now = new Date()): Promise<CostCapState> {
  const capEur = getUserCostCapEur(ctx.effectiveTier);
  if (!applies(ctx) || migrationMissing) return toState(capEur, 0, "off");

  const month = monthKey(now);
  const memKey = `${ctx.quotaSubject}|${month}`;
  try {
    const res = await deps.rpc("cost_cap_state", { p_subject: ctx.quotaSubject, p_month: month });
    if (res) {
      if (res.error) {
        if (isMissingMigrationError(res.error)) {
          migrationMissing = true;
          console.warn("[costCap] migration 014 not applied, cost cap is off:", res.error.message);
          return toState(capEur, 0, "off");
        }
        throw new Error(res.error.message);
      }
      const micro = Number(Array.isArray(res.data) ? res.data[0] : res.data) || 0;
      return toState(capEur, micro / MICRO, "db");
    }
  } catch (err) {
    console.warn("[costCap] cost_cap_state failed, using in-memory fallback:", err);
  }
  return toState(capEur, (memory.get(memKey) ?? 0) / MICRO, "memory");
}

/** true → only €0 engines for this request (render). Never throws; false whenever the cap is off. */
export async function isOverCostCap(ctx: CapCtx, deps: CostCapDeps = defaultDeps, now = new Date()): Promise<boolean> {
  return (await getCostCapState(ctx, deps, now)).over;
}

/** Add the cost of one successful paid call. Fire-and-forget safe: never throws. */
export async function recordUserCost(ctx: CapCtx, costUsd: number | undefined, deps: CostCapDeps = defaultDeps, now = new Date()): Promise<void> {
  const micro = usdToMicroEur(costUsd ?? 0);
  if (micro <= 0 || !applies(ctx) || migrationMissing) return;
  const month = monthKey(now);
  const memKey = `${ctx.quotaSubject}|${month}`;
  const memTotal = (memory.get(memKey) ?? 0) + micro;
  memory.set(memKey, memTotal);
  let total = memTotal;
  try {
    const res = await deps.rpc("add_cost", { p_subject: ctx.quotaSubject, p_month: month, p_micro_eur: micro });
    if (res?.error) {
      if (isMissingMigrationError(res.error)) migrationMissing = true;
      console.warn("[costCap] add_cost failed:", res.error.message);
    } else if (res) {
      const n = Number(Array.isArray(res.data) ? res.data[0] : res.data);
      if (Number.isFinite(n) && n > 0) total = n; // add_cost returns the new DB total
    }
  } catch (err) {
    console.warn("[costCap] add_cost threw:", err);
  }
  if (migrationMissing) return;
  const capMicro = getUserCostCapEur(ctx.effectiveTier) * MICRO;
  const alertAt = capMicro * ALERT_SHARE;
  // Exactly one call crosses the line: before < alertAt ≤ after.
  if (capMicro > 0 && total - micro < alertAt && total >= alertAt) {
    (deps.alert ?? defaultAlert)({
      subject: ctx.quotaSubject,
      tier: ctx.effectiveTier,
      month,
      usedEur: total / MICRO,
      capEur: capMicro / MICRO,
    });
  }
}
