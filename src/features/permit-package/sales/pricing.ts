/**
 * 5.24 — P2 price by annex group (pure; the numbers live in config.ts).
 * 5.35: the same rules for P3 (quotePackage), with the P2 upgrade credit.
 *
 * Groups (Costin, 7–8 Dec 2026):
 *  A open / simple: foișor, terasă, pergolă, magazie;
 *  B closed / equipped: bucătărie de vară, saună, birou, atelier, garaj, sală de sport;
 *  C with installations: baie, spațiu tehnic.
 * A project with several modules takes the highest group among them.
 */
import {
  effectiveTierOf, hasLiveSubscription, isCompAccount, normalizeAccountTier, TIER_RANK, type BillingProfile,
} from "@/app/api/stripe/billing";
import {
  CURRENCY, LAUNCH_BUYERS, p2Prices, p3Prices, PREMIUM_DISCOUNT, SIGNATURES_ESTIMATE_EUR, STRIPE_MIN_CENTS, type AnnexGroup,
} from "./config";

export type { AnnexGroup };

/** Module type → group. The workshop room type is "magazie" (A) with the garden-shed preset, "atelier" (B) otherwise. */
const GROUP_BY_TYPE: Record<string, AnnexGroup> = {
  gazebo: "A",
  terrace: "A",
  "terrace-pergola": "A",
  pergola: "A",
  storage: "A",
  shed: "A",
  "summer-kitchen": "B",
  sauna: "B",
  "garden-office": "B",
  office: "B",
  workshop: "B",
  garage: "B",
  gym: "B",
  bathroom: "C",
  technical: "C",
};
const RANK: Record<AnnexGroup, number> = { A: 0, B: 1, C: 2 };

export interface GroupModule {
  moduleType: string;
  layoutPreset?: string;
}

export function moduleGroup(m: GroupModule): AnnexGroup {
  if (m.moduleType === "workshop" && m.layoutPreset === "garden-shed") return "A";
  // Unknown / house room types: B (closed, equipped) — never the cheapest group by accident.
  return GROUP_BY_TYPE[m.moduleType] ?? "B";
}

/** Highest group among the modules (an empty project counts as A; checkout refuses it anyway). */
export function annexGroup(modules: GroupModule[]): AnnexGroup {
  return modules.reduce<AnnexGroup>((g, m) => {
    const mg = moduleGroup(m);
    return RANK[mg] > RANK[g] ? mg : g;
  }, "A");
}

/**
 * Premium SUBSCRIBER (pays or comp account) with a plan ≥ Premium that is
 * still effective. The free beta promo and referral bonus months do not count.
 */
export function isPremiumSubscriber(profile: BillingProfile | null, now: Date = new Date()): boolean {
  if (!profile) return false;
  const stored = normalizeAccountTier(profile.tier);
  if (TIER_RANK[stored] < TIER_RANK.premium) return false;
  if (!hasLiveSubscription(profile) && !isCompAccount(profile)) return false;
  return TIER_RANK[effectiveTierOf(profile, now)] >= TIER_RANK.premium;
}

export type SoldLevel = "P2" | "P3";

export interface PackageQuote {
  level: SoldLevel;
  group: AnnexGroup;
  currency: string;
  /** Complet price of the group (ModulCA's part, no discount), cents. */
  fullCents: number;
  /** ModulCA's part after the one discount that applies, before the P2 credit, cents. */
  partCents: number;
  /** Launch price applied (fewer than LAUNCH_BUYERS paid orders of this level, same Stripe mode). */
  launch: boolean;
  /** How many buyers get the launch price (for the price text). */
  launchBuyers: number;
  /** Launch places left (0 when over). */
  launchLeft: number;
  /** Premium price applied. Never true together with `launch` (one discount per order). */
  premiumDiscount: boolean;
  /** P3 only: estimated signatures, billed directly by the partner. Information, never charged here. */
  signaturesCents?: number;
  /**
   * 5.35 — upgrade credit (P3 only): the amount paid for this project's P2,
   * counted once toward P3 (4.08 §9 Q3: full amount, once per order). Absent for P2.
   */
  creditCents?: number;
  /** What the buyer pays at our checkout, cents (signatures not included). */
  amountCents: number;
}

/** @deprecated name kept for P2 callers; same shape as PackageQuote. */
export type P2Quote = PackageQuote;

export interface QuoteInput {
  group: AnnexGroup;
  /** Paid orders of THIS level in the current Stripe mode (launch places). */
  paidOrders: number;
  premium: boolean;
  /** P3 only: amount_cents of this project's paid P2 order (upgrade credit). */
  creditCents?: number;
}

/**
 * ModulCA's part of a package (Costin, 18 Dec 2026): ONE discount per order,
 * the largest of the launch price (fewer than LAUNCH_BUYERS paid orders of the
 * level) and Premium −30 % of the Complet price; on a tie, the launch price.
 * Then (P3) the P2 amount already paid is deducted. A remainder below Stripe's
 * minimum (€0.50) is waived: the upgrade is free (amountCents = 0).
 */
export function quotePackage(level: SoldLevel, o: QuoteInput, env: Record<string, string | undefined> = process.env): PackageQuote {
  const price = (level === "P3" ? p3Prices(env) : p2Prices(env))[o.group];
  const paid = Math.max(0, Math.floor(o.paidOrders));
  const fullCents = price.full * 100;
  const launchCents = paid < LAUNCH_BUYERS ? price.launch * 100 : fullCents;
  const premiumCents = o.premium ? Math.round(fullCents * (1 - PREMIUM_DISCOUNT)) : fullCents;
  const partCents = Math.min(launchCents, premiumCents);
  const premiumDiscount = premiumCents < launchCents;
  const launch = paid < LAUNCH_BUYERS && !premiumDiscount;
  const credit = level === "P3" ? Math.min(partCents, Math.max(0, Math.floor(o.creditCents ?? 0))) : 0;
  const rest = partCents - credit;
  return {
    level,
    group: o.group,
    currency: CURRENCY,
    fullCents,
    partCents,
    launch,
    launchBuyers: LAUNCH_BUYERS,
    launchLeft: Math.max(0, LAUNCH_BUYERS - paid),
    premiumDiscount,
    ...(level === "P3" ? { signaturesCents: SIGNATURES_ESTIMATE_EUR * 100, creditCents: credit } : {}),
    amountCents: credit > 0 && rest < STRIPE_MIN_CENTS ? 0 : rest,
  };
}

export function quoteP2(
  o: { group: AnnexGroup; paidOrders: number; premium: boolean },
  env: Record<string, string | undefined> = process.env,
): PackageQuote {
  return quotePackage("P2", o, env);
}

export function quoteP3(o: QuoteInput, env: Record<string, string | undefined> = process.env): PackageQuote {
  return quotePackage("P3", o, env);
}
