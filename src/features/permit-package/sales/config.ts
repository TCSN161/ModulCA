/**
 * 5.24 — SERVER config for package sales: the one place with the P2 prices
 * and the sales flags. Imported only by API routes and tests, never by a
 * client component (the browser gets a quote from /api/packages/quote).
 *
 * Prices approved by Costin on 7–8 Dec 2026: P2 = the "Complet" price of the
 * annex's group; launch price for the first LAUNCH_BUYERS paid P2 orders.
 * Discount rule approved by Costin on 18 Dec 2026: every price here is
 * ModulCA's part only; one discount per order, the largest (launch OR Premium,
 * never both). EUR, VAT handling = Stripe / accounting (not here).
 */
import { isStripeTestKey } from "@/features/referral/rules";

export type AnnexGroup = "A" | "B" | "C";

type Env = Record<string, string | undefined>;

/** EUR per group: `full` = Complet price, `launch` = first LAUNCH_BUYERS buyers. */
export const P2_PRICES_EUR: Record<AnnexGroup, { full: number; launch: number }> = {
  A: { full: 149, launch: 99 },
  B: { full: 199, launch: 139 },
  C: { full: 249, launch: 169 },
};

/**
 * Optional price override from the server env, for a promo without a code
 * change. The code numbers above stay the source of truth (git history,
 * tests); the override is used only when it is COMPLETE and VALID, otherwise
 * it is ignored and the approved prices apply. Every order row also keeps the
 * amount actually charged (amount_cents, launch_price), so no price is lost.
 *
 * Format (JSON): P2_PRICES_EUR_OVERRIDE={"A":{"full":149,"launch":99},"B":{...},"C":{...}}
 * Rules: all three groups, whole euros 1–10000, launch ≤ full.
 */
export function parseP2PriceOverride(raw: string | undefined): Record<AnnexGroup, { full: number; launch: number }> | null {
  if (!raw || !raw.trim()) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const ok = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 10000;
  const out = {} as Record<AnnexGroup, { full: number; launch: number }>;
  for (const g of ["A", "B", "C"] as const) {
    const v = (data as Record<string, unknown>)[g] as { full?: unknown; launch?: unknown } | undefined;
    if (!v || !ok(v.full) || !ok(v.launch) || v.launch > v.full) return null;
    out[g] = { full: v.full, launch: v.launch };
  }
  return out;
}

/** Prices in force: a valid env override, else the approved code prices. */
export function p2Prices(env: Env = process.env): Record<AnnexGroup, { full: number; launch: number }> {
  const raw = env.P2_PRICES_EUR_OVERRIDE;
  const override = parseP2PriceOverride(raw);
  if (raw && !override) console.warn("[packages] P2_PRICES_EUR_OVERRIDE is invalid, using the approved prices");
  return override ?? P2_PRICES_EUR;
}

/**
 * 5.35 — P3 (annex by notification), ModulCA's part, approved by Costin on 18 Dec 2026.
 * Same groups and launch rule as P2 (first LAUNCH_BUYERS paid P3 orders).
 * The signatures are NOT in this price: see SIGNATURES_ESTIMATE_EUR.
 */
export const P3_PRICES_EUR: Record<AnnexGroup, { full: number; launch: number }> = {
  A: { full: 290, launch: 203 },
  B: { full: 390, launch: 273 },
  C: { full: 490, launch: 343 },
};

/**
 * P3 signatures (architect + structural engineer), estimate in EUR. Billed to
 * the client directly by the partner: shown on the page, NEVER charged at our
 * checkout, never discounted. The only place with this number.
 */
export const SIGNATURES_ESTIMATE_EUR = 400;

/** P3 prices in force: a valid P3_PRICES_EUR_OVERRIDE (same format and rules as P2), else the approved code prices. */
export function p3Prices(env: Env = process.env): Record<AnnexGroup, { full: number; launch: number }> {
  const raw = env.P3_PRICES_EUR_OVERRIDE;
  const override = parseP2PriceOverride(raw);
  if (raw && !override) console.warn("[packages] P3_PRICES_EUR_OVERRIDE is invalid, using the approved prices");
  return override ?? P3_PRICES_EUR;
}

/** Launch price while fewer than this many orders are paid, counted per level (P2, P3) and per Stripe mode. */
export const LAUNCH_BUYERS = 20;

/** Premium subscribers' discount (0.30 = −30 %) on ModulCA's part; never added to the launch price. */
export const PREMIUM_DISCOUNT = 0.3;

export const CURRENCY = "eur";

/** Stripe's minimum charge in EUR, cents. An upgrade remainder below it is free (Costin, 12 Dec 2026). */
export const STRIPE_MIN_CENTS = 50;

const on = (v: string | undefined) => v === "1" || v === "true";

/** Package sales are OFF unless PACKAGE_SALES_ENABLED=1 (server env). UI hidden when off. */
export function isPackageSalesEnabled(env: Env = process.env): boolean {
  return on(env.PACKAGE_SALES_ENABLED);
}

/**
 * 5.35 — P3 sales: OFF unless package sales are on AND PACKAGE_SALES_P3_ENABLED=1.
 * Off → the API and the page behave exactly as before (P3 shows "În curând").
 */
export function isP3SalesEnabled(env: Env = process.env): boolean {
  return isPackageSalesEnabled(env) && on(env.PACKAGE_SALES_P3_ENABLED);
}

/**
 * TEST keys only (sk_test_ / rk_test_). A live key is refused unless a later,
 * explicit decision sets PACKAGE_SALES_ALLOW_LIVE=1.
 */
export function isStripeKeyAllowed(key: string | undefined | null, env: Env = process.env): boolean {
  if (!key) return false;
  return isStripeTestKey(key) || on(env.PACKAGE_SALES_ALLOW_LIVE);
}
