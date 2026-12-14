/**
 * Referral rules (Chat 4, 4.07, 2026-12-03). Spec: docs/research/2026-12-03-referral-downgrade-spec.md §3, §8.
 * Pure functions (no Supabase / Stripe), unit-tested in rules.test.ts. Server I/O: ./server.ts.
 *
 * Friend: signs up with the link + verifies email → 30 days Premium, no card (in beta: the link is a beta
 *   invite → the existing 3-month promo path instead).
 * Referrer: +1 Premium month when the friend activates (≥1 module project within 30 days, 7-day hold, only if
 *   the referrer is on Explorer/free); +1 month for everyone when the friend's first invoice is paid and 14 days
 *   pass without refund (free → Premium month; paying → Stripe balance credit = one Premium month).
 * Anti-abuse: new normalized email, no self-referral, disposable domains get nothing, max 10 pending per
 *   referrer, cap 6 earned months per calendar year, bursts → manual review, same card → no paid reward.
 *   No cash value, not transferable.
 */

import { createHmac, randomInt } from "node:crypto";
import { betaSignupEnds } from "@/features/beta/offer";

export const REFERRAL = {
  FRIEND_TRIAL_DAYS: 30,
  ACTIVATION_WINDOW_DAYS: 30,
  ACTIVATION_HOLD_DAYS: 7,
  PAID_HOLD_DAYS: 14,
  MAX_MONTHS_PER_YEAR: 6,
  MAX_PENDING: 10,
  /** A code is accepted only on a fresh account (the link is used at sign-up). */
  MAX_ACCOUNT_AGE_DAYS: 7,
  BURST_PER_CODE_24H: 5,
  BURST_PER_IP_24H: 3,
} as const;

const DAY_MS = 86_400_000;

/* ── Flags (all off by default) ─────────────────────────────────────────── */

/** Minimum length of the secret salt for the IP / email fingerprints. */
export const MIN_HASH_SALT_LENGTH = 16;

/** Secret salt for the anti-abuse fingerprints; null when missing or too short. */
export function referralHashSalt(env: Record<string, string | undefined> = process.env): string | null {
  const s = (env.REFERRAL_HASH_SALT ?? "").trim();
  return s.length >= MIN_HASH_SALT_LENGTH ? s : null;
}

/**
 * Code capture at sign-up + friend trial. In production it also needs REFERRAL_HASH_SALT: without the secret
 * salt the IP fingerprint could be reversed by brute force (the repo is public), so referrals stay off.
 */
export function isReferralEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.REFERRAL_ENABLED !== "1") return false;
  return env.NODE_ENV !== "production" || referralHashSalt(env) !== null;
}
/** Referrer rewards (bonus months, Stripe credit) in the daily cron. */
export function isReferralRewardsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return isReferralEnabled(env) && env.REFERRAL_REWARDS_ENABLED === "1";
}
/** Beta period: the referral link counts as a beta invite. Same end as the sign-up offer (features/beta/offer.ts). */
export function isBetaPeriod(env: Record<string, string | undefined> = process.env, now: Date = new Date()): boolean {
  return now < betaSignupEnds(env);
}
/** Stripe credit only with a TEST key (sk_test_ / rk_test_). Live keys are never used by this code path. */
export function isStripeTestKey(key: string | undefined | null): boolean {
  return !!key && (key.startsWith("sk_test_") || key.startsWith("rk_test_"));
}

/* ── Codes ──────────────────────────────────────────────────────────────── */

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const CODE_LENGTH = 8;

export function generateReferralCode(rand: (max: number) => number = randomInt): string {
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[rand(CODE_ALPHABET.length)];
  return out;
}

/** Trim, upper-case, drop separators; null when the result is not a plausible code. */
export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const c = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{6,16}$/.test(c) ? c : null;
}

export function referralLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/register?ref=${encodeURIComponent(code)}`;
}

/* ── Email anti-abuse ───────────────────────────────────────────────────── */

/** a.b+x@gmail.com → ab@gmail.com; +tags removed everywhere. */
export function normalizeEmailForAbuse(email: string | null | undefined): string | null {
  const e = (email ?? "").trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1) return null;
  let local = e.slice(0, at).split("+")[0];
  let domain = e.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return local ? `${local}@${domain}` : null;
}

/** Dev/test only: production never hashes without the secret salt (isReferralEnabled is false there). */
const DEV_HASH_SALT = "modulca-dev-only-salt";

function fingerprint(kind: "ref" | "ip", value: string, env: Record<string, string | undefined>): string {
  return createHmac("sha256", referralHashSalt(env) ?? DEV_HASH_SALT).update(`${kind}:${value}`).digest("hex");
}

/** Keyed (HMAC-SHA256) fingerprint of the normalized email; pseudonymised personal data, not anonymous. */
export function hashEmail(
  email: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): string | null {
  const n = normalizeEmailForAbuse(email);
  return n ? fingerprint("ref", n, env) : null;
}

/** Keyed fingerprint of the first IP in the header; kept at most 30 days (purge_referral_ip_hashes). */
export function hashIp(ip: string | null | undefined, env: Record<string, string | undefined> = process.env): string | null {
  const v = (ip ?? "").split(",")[0].trim();
  return v ? fingerprint("ip", v, env).slice(0, 32) : null;
}

const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
  "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com",
  "fakeinbox.com", "mintemail.com", "emailondeck.com", "mohmal.com", "tempail.com", "moakt.com",
]);
export function isDisposableEmail(email: string | null | undefined): boolean {
  const n = normalizeEmailForAbuse(email);
  return !!n && DISPOSABLE.has(n.slice(n.indexOf("@") + 1));
}

/* ── Attach (sign-up with a code) ───────────────────────────────────────── */

export type AttachReason =
  | "accepted"
  | "invalid_code"
  | "self"
  | "already_referred"
  | "not_new_account"
  | "email_seen"
  | "disposable"
  | "referrer_pending_cap";

export type FriendGrant = "beta_invite" | "trial" | "none";

export interface AttachInput {
  referrerId: string | null;
  refereeId: string;
  refereeCreatedAt: string | null;
  refereeEmail: string | null;
  refereeAlreadyReferred: boolean;
  /** Another profile already has this normalized email hash. */
  emailSeen: boolean;
  /** Referrer's referrals in signed_up/verified (not yet active). */
  referrerPending: number;
  recentSameCode24h: number;
  recentSameIp24h: number;
  now?: Date;
}

export interface AttachDecision {
  /** Insert a referrals row (status signed_up or rejected). */
  record: boolean;
  status: "signed_up" | "rejected" | null;
  reason: AttachReason;
  riskFlags: Record<string, boolean>;
}

export function decideAttach(i: AttachInput): AttachDecision {
  const now = i.now ?? new Date();
  const no = (reason: AttachReason, record = false): AttachDecision => ({
    record,
    status: record ? "rejected" : null,
    reason,
    riskFlags: reason === "disposable" ? { disposable: true } : {},
  });
  if (!i.referrerId) return no("invalid_code");
  if (i.referrerId === i.refereeId) return no("self");
  if (i.refereeAlreadyReferred) return no("already_referred");
  const created = i.refereeCreatedAt ? new Date(i.refereeCreatedAt).getTime() : NaN;
  if (!Number.isFinite(created) || now.getTime() - created > REFERRAL.MAX_ACCOUNT_AGE_DAYS * DAY_MS) {
    return no("not_new_account");
  }
  if (i.emailSeen) return no("email_seen");
  if (isDisposableEmail(i.refereeEmail)) return no("disposable", true);
  if (i.referrerPending >= REFERRAL.MAX_PENDING) return no("referrer_pending_cap");

  const riskFlags: Record<string, boolean> = {};
  if (i.recentSameCode24h >= REFERRAL.BURST_PER_CODE_24H) riskFlags.burst_code = true;
  if (i.recentSameIp24h >= REFERRAL.BURST_PER_IP_24H) riskFlags.burst_ip = true;
  if (riskFlags.burst_code || riskFlags.burst_ip) riskFlags.review = true;
  return { record: true, status: "signed_up", reason: "accepted", riskFlags };
}

/**
 * What the friend gets once their email is verified. In beta: a beta invite (3-month promo) unless already
 * invited. After beta: 30-day Premium trial unless already Premium by another route.
 */
export function decideFriendGrant(i: {
  emailVerified: boolean;
  inBeta: boolean;
  alreadyInvited: boolean;
  storedTier: string | null;
  bonusPremiumUntil: string | null;
}): FriendGrant {
  if (!i.emailVerified) return "none";
  if ((i.storedTier ?? "free") !== "free") return "none";
  if (i.inBeta) return i.alreadyInvited ? "none" : "beta_invite";
  if (i.bonusPremiumUntil) return "none";
  return "trial";
}

export function friendTrialUntil(now: Date = new Date()): string {
  return new Date(now.getTime() + REFERRAL.FRIEND_TRIAL_DAYS * DAY_MS).toISOString();
}

/* ── Rewards (daily cron) ───────────────────────────────────────────────── */

export interface ReferralRow {
  id: string;
  referrer_id: string;
  referee_id: string;
  status: "signed_up" | "verified" | "activated" | "paid" | "rejected";
  created_at: string;
  verified_at?: string | null;
  activated_at?: string | null;
  paid_at?: string | null;
  reward_activation_granted_at?: string | null;
  reward_paid_granted_at?: string | null;
  risk_flags?: Record<string, unknown> | null;
}

/** A project counts for activation when it holds at least one module. */
export function projectHasModule(data: unknown): boolean {
  const modules = (data as { modules?: unknown } | null)?.modules;
  return Array.isArray(modules) && modules.length > 0;
}

/** Activation must happen within 30 days of the sign-up. */
export function activationWindowOpen(r: Pick<ReferralRow, "created_at">, now: Date = new Date()): boolean {
  return now.getTime() - new Date(r.created_at).getTime() <= REFERRAL.ACTIVATION_WINDOW_DAYS * DAY_MS;
}

export interface ReferrerState {
  /** Stored tier + live subscription → "paying"; free (incl. promo / bonus) → "free"; comp → "paying". */
  kind: "free" | "paying";
  stripeCustomerId: string | null;
}

export type RewardDecision =
  | { action: "wait" }
  | { action: "grant"; form: "bonus" | "credit" }
  | { action: "skip"; flag: string };

function flagged(r: ReferralRow, key: string): boolean {
  return !!(r.risk_flags && (r.risk_flags as Record<string, unknown>)[key]);
}

/** +1 month on activation: only for a free referrer, after the 7-day hold, once, not under review. */
export function decideActivationReward(r: ReferralRow, referrer: ReferrerState, now: Date = new Date()): RewardDecision {
  if (r.status === "rejected" || r.reward_activation_granted_at || flagged(r, "activation_skipped")) return { action: "skip", flag: "done" };
  if (!r.activated_at) return { action: "wait" };
  if (flagged(r, "review") || flagged(r, "disposable")) return { action: "skip", flag: "review" };
  if (now.getTime() - new Date(r.activated_at).getTime() < REFERRAL.ACTIVATION_HOLD_DAYS * DAY_MS) return { action: "wait" };
  if (referrer.kind !== "free") return { action: "skip", flag: "activation_skipped" };
  return { action: "grant", form: "bonus" };
}

/** +1 month when the friend's first invoice is paid and 14 days pass without refund. */
export function decidePaidReward(
  r: ReferralRow,
  referrer: ReferrerState,
  opts: { sameCard: boolean; stripeTestKey: boolean },
  now: Date = new Date(),
): RewardDecision {
  if (r.status === "rejected" || r.reward_paid_granted_at || flagged(r, "paid_skipped")) return { action: "skip", flag: "done" };
  if (!r.paid_at) return { action: "wait" };
  if (flagged(r, "refunded")) return { action: "skip", flag: "paid_skipped" };
  if (flagged(r, "review") || flagged(r, "disposable")) return { action: "skip", flag: "review" };
  if (now.getTime() - new Date(r.paid_at).getTime() < REFERRAL.PAID_HOLD_DAYS * DAY_MS) return { action: "wait" };
  if (opts.sameCard) return { action: "skip", flag: "paid_skipped" };
  if (referrer.kind === "free") return { action: "grant", form: "bonus" };
  if (!referrer.stripeCustomerId || !opts.stripeTestKey) return { action: "wait" }; // credit held until possible
  return { action: "grant", form: "credit" };
}

/** Stripe credit for one Premium month, in cents (negative balance = credit). */
export function premiumMonthCreditCents(priceMonthlyEur: number | null): number {
  return -Math.round((priceMonthlyEur ?? 0) * 100);
}

/** Months granted in the current calendar year (UTC). */
export function monthsThisYear(ledger: { months: number; granted_at: string }[], now: Date = new Date()): number {
  const y = now.getUTCFullYear();
  return ledger.filter((l) => new Date(l.granted_at).getUTCFullYear() === y).reduce((s, l) => s + l.months, 0);
}

export interface ReferralStats {
  pending: number;
  activated: number;
  paid: number;
  rejected: number;
  monthsThisYear: number;
  monthsCap: number;
}

/** Counts only — the referrer never sees who the friends are. */
export function summarizeReferrals(
  rows: Pick<ReferralRow, "status">[],
  ledger: { months: number; granted_at: string }[],
  now: Date = new Date(),
): ReferralStats {
  const by = (s: ReferralRow["status"][]) => rows.filter((r) => s.includes(r.status)).length;
  return {
    pending: by(["signed_up", "verified"]),
    activated: by(["activated"]),
    paid: by(["paid"]),
    rejected: by(["rejected"]),
    monthsThisYear: monthsThisYear(ledger, now),
    monthsCap: REFERRAL.MAX_MONTHS_PER_YEAR,
  };
}
