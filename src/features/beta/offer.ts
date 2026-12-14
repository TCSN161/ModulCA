/**
 * Free Premium for new accounts (1.07, approved by Costin 14 Dec 2026).
 *
 *  - account created before 1 Feb 2027 (Romanian time) → 3 calendar months, through the beta promo
 *    (`profiles.beta_invited_at`, see getBetaPromoDaysLeft);
 *  - account created from 1 Feb 2027 → 1 calendar month (`profiles.bonus_premium_until`);
 *  - someone already on the list (`beta_invites`) keeps the 3 months whenever they sign up.
 *
 * Counted from the day the account was created; accounts older than the offer count from its first
 * day. Once per account, only with a confirmed email, no card. Afterwards the account is Explorer.
 * Pure functions: the route src/app/api/beta/claim/route.ts does the I/O.
 *
 * The same dates are written in the public texts (pricing.beta, FAQ, /register): change them together.
 */
export const OFFER_START = "2026-12-14T00:00:00+02:00";
/** End of the beta sign-up period. The env BETA_PERIOD_ENDS (ISO date) overrides it on the server. */
export const BETA_SIGNUP_ENDS = "2027-02-01T00:00:00+02:00";
export const MONTHS_AFTER_BETA = 1;

export function betaSignupEnds(env: Record<string, string | undefined> = process.env): Date {
  const t = env.BETA_PERIOD_ENDS ? new Date(env.BETA_PERIOD_ENDS).getTime() : NaN;
  return new Date(Number.isFinite(t) ? t : BETA_SIGNUP_ENDS);
}

/** First day of someone's free Premium: the sign-up, or the later of the two given dates. */
export function laterOf(a: string, b: string | null | undefined): string {
  if (!b) return a;
  const tb = new Date(b).getTime();
  return Number.isFinite(tb) && tb > new Date(a).getTime() ? new Date(tb).toISOString() : a;
}

export type SignupOffer = { kind: "beta"; anchor: string } | { kind: "month"; until: string } | null;

export interface SignupOfferInput {
  /** From the auth session, never from profiles (editable by its owner). */
  createdAt: string | null | undefined;
  emailVerified: boolean;
  storedTier: string | null | undefined;
  betaInvitedAt: string | null | undefined;
  bonusPremiumUntil: string | null | undefined;
  env?: Record<string, string | undefined>;
}

/** What this account still has to receive; null when it has it already or cannot have it. */
export function decideSignupOffer(i: SignupOfferInput): SignupOffer {
  if (!i.emailVerified || (i.storedTier ?? "free") !== "free" || i.betaInvitedAt) return null;
  const created = i.createdAt ? new Date(i.createdAt) : null;
  if (!created || Number.isNaN(created.getTime())) return null;
  if (created < betaSignupEnds(i.env)) return { kind: "beta", anchor: laterOf(new Date(OFFER_START).toISOString(), i.createdAt) };
  if (i.bonusPremiumUntil) return null; // had its month already (or a referral one)
  const until = new Date(created);
  until.setMonth(until.getMonth() + MONTHS_AFTER_BETA);
  return { kind: "month", until: until.toISOString() };
}
