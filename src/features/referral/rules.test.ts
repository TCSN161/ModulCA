import { describe, it, expect } from "vitest";
import {
  REFERRAL, decideAttach, decideFriendGrant, decideActivationReward, decidePaidReward, generateReferralCode,
  normalizeReferralCode, normalizeEmailForAbuse, hashEmail, hashIp, isDisposableEmail, isBetaPeriod, isStripeTestKey,
  isReferralEnabled, isReferralRewardsEnabled, premiumMonthCreditCents, projectHasModule, summarizeReferrals,
  referralLink, activationWindowOpen, type ReferralRow, type AttachInput,
} from "./rules";
import { readStoredReferralCode, encodeStoredReferralCode } from "./client";

const NOW = new Date("2026-12-03T12:00:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

const base: AttachInput = {
  referrerId: "r1", refereeId: "f1", refereeCreatedAt: ago(0), refereeEmail: "friend@example.com",
  refereeAlreadyReferred: false, emailSeen: false, referrerPending: 0, recentSameCode24h: 0, recentSameIp24h: 0, now: NOW,
};

describe("codes and emails", () => {
  it("generates readable 8-char codes", () => {
    const c = generateReferralCode();
    expect(c).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect(normalizeReferralCode(" ab-cd 1234 ")).toBe("ABCD1234");
    expect(normalizeReferralCode("x")).toBeNull();
    expect(normalizeReferralCode(42)).toBeNull();
    expect(referralLink("https://www.modulca.eu/", "ABCD1234")).toBe("https://www.modulca.eu/register?ref=ABCD1234");
  });
  it("normalizes gmail dots/+tags and hashes the same", () => {
    expect(normalizeEmailForAbuse("A.Na+promo@GoogleMail.com")).toBe("ana@gmail.com");
    expect(normalizeEmailForAbuse("a.na+x@firma.ro")).toBe("a.na@firma.ro");
    expect(hashEmail("ana@gmail.com")).toBe(hashEmail("a.n.a+1@gmail.com"));
    expect(isDisposableEmail("x@mailinator.com")).toBe(true);
    expect(isDisposableEmail("x@gmail.com")).toBe(false);
  });
  it("stored code expires after 30 days", () => {
    const raw = encodeStoredReferralCode("ABCD1234", NOW.getTime());
    expect(readStoredReferralCode(raw, NOW.getTime() + 86_400_000)).toBe("ABCD1234");
    expect(readStoredReferralCode(raw, NOW.getTime() + 31 * 86_400_000)).toBeNull();
  });
});

describe("decideAttach", () => {
  it("accepts a new friend", () => {
    expect(decideAttach(base)).toMatchObject({ record: true, status: "signed_up", reason: "accepted", riskFlags: {} });
  });
  it("rejects self, unknown code, old account, seen email, pending cap", () => {
    expect(decideAttach({ ...base, referrerId: null }).reason).toBe("invalid_code");
    expect(decideAttach({ ...base, referrerId: "f1" }).reason).toBe("self");
    expect(decideAttach({ ...base, refereeAlreadyReferred: true }).reason).toBe("already_referred");
    expect(decideAttach({ ...base, refereeCreatedAt: ago(30) }).reason).toBe("not_new_account");
    expect(decideAttach({ ...base, emailSeen: true }).reason).toBe("email_seen");
    expect(decideAttach({ ...base, referrerPending: REFERRAL.MAX_PENDING })).toMatchObject({ record: false, reason: "referrer_pending_cap" });
  });
  it("disposable is recorded as rejected", () => {
    expect(decideAttach({ ...base, refereeEmail: "a@yopmail.com" })).toMatchObject({ record: true, status: "rejected", riskFlags: { disposable: true } });
  });
  it("bursts go to manual review", () => {
    expect(decideAttach({ ...base, recentSameIp24h: 3 }).riskFlags).toEqual({ burst_ip: true, review: true });
  });
});

describe("decideFriendGrant", () => {
  const g = { emailVerified: true, inBeta: false, alreadyInvited: false, storedTier: "free", bonusPremiumUntil: null };
  it("trial after beta, invite during beta, nothing unverified / paying", () => {
    expect(decideFriendGrant(g)).toBe("trial");
    expect(decideFriendGrant({ ...g, inBeta: true })).toBe("beta_invite");
    expect(decideFriendGrant({ ...g, inBeta: true, alreadyInvited: true })).toBe("none");
    expect(decideFriendGrant({ ...g, emailVerified: false })).toBe("none");
    expect(decideFriendGrant({ ...g, storedTier: "premium" })).toBe("none");
  });
  it("beta period from env", () => {
    expect(isBetaPeriod({}, NOW)).toBe(true);
    expect(isBetaPeriod({}, new Date("2027-02-01T10:00:00Z"))).toBe(false);
    expect(isBetaPeriod({ BETA_PERIOD_ENDS: "2026-12-01" }, NOW)).toBe(false);
  });
});

function row(over: Partial<ReferralRow> = {}): ReferralRow {
  return { id: "x", referrer_id: "r1", referee_id: "f1", status: "activated", created_at: ago(20), risk_flags: {}, ...over };
}
const FREE = { kind: "free" as const, stripeCustomerId: null };
const PAYING = { kind: "paying" as const, stripeCustomerId: "cus_1" };

describe("rewards", () => {
  it("activation: 7-day hold, free referrer only, once", () => {
    expect(decideActivationReward(row({ activated_at: ago(3) }), FREE, NOW)).toEqual({ action: "wait" });
    expect(decideActivationReward(row({ activated_at: ago(8) }), FREE, NOW)).toEqual({ action: "grant", form: "bonus" });
    expect(decideActivationReward(row({ activated_at: ago(8) }), PAYING, NOW)).toEqual({ action: "skip", flag: "activation_skipped" });
    expect(decideActivationReward(row({ activated_at: ago(8), reward_activation_granted_at: ago(1) }), FREE, NOW).action).toBe("skip");
    expect(decideActivationReward(row({ activated_at: ago(8), risk_flags: { review: true } }), FREE, NOW)).toEqual({ action: "skip", flag: "review" });
  });
  it("paid: 14-day hold, refund/same card → none, credit for paying (test key only)", () => {
    const paid = row({ status: "paid", paid_at: ago(15) });
    expect(decidePaidReward(row({ status: "paid", paid_at: ago(5) }), FREE, { sameCard: false, stripeTestKey: true }, NOW)).toEqual({ action: "wait" });
    expect(decidePaidReward(paid, FREE, { sameCard: false, stripeTestKey: false }, NOW)).toEqual({ action: "grant", form: "bonus" });
    expect(decidePaidReward(paid, PAYING, { sameCard: false, stripeTestKey: true }, NOW)).toEqual({ action: "grant", form: "credit" });
    expect(decidePaidReward(paid, PAYING, { sameCard: false, stripeTestKey: false }, NOW)).toEqual({ action: "wait" });
    expect(decidePaidReward(paid, FREE, { sameCard: true, stripeTestKey: true }, NOW)).toEqual({ action: "skip", flag: "paid_skipped" });
    expect(decidePaidReward(row({ status: "paid", paid_at: ago(15), risk_flags: { refunded: true } }), FREE, { sameCard: false, stripeTestKey: true }, NOW)).toEqual({ action: "skip", flag: "paid_skipped" });
  });
  it("helpers", () => {
    expect(premiumMonthCreditCents(19.99)).toBe(-1999);
    expect(projectHasModule({ modules: [{}] })).toBe(true);
    expect(projectHasModule({ modules: [] })).toBe(false);
    expect(projectHasModule(null)).toBe(false);
    expect(activationWindowOpen({ created_at: ago(31) }, NOW)).toBe(false);
    expect(isStripeTestKey("sk_test_abc")).toBe(true);
    expect(isStripeTestKey("sk_live_abc")).toBe(false);
    expect(isReferralEnabled({})).toBe(false);
    expect(isReferralRewardsEnabled({ REFERRAL_REWARDS_ENABLED: "1" })).toBe(false);
    expect(isReferralRewardsEnabled({ REFERRAL_ENABLED: "1", REFERRAL_REWARDS_ENABLED: "1" })).toBe(true);
  });
  it("production needs the secret hash salt; fingerprints depend on it", () => {
    const salt = "0123456789abcdef-secret";
    expect(isReferralEnabled({ REFERRAL_ENABLED: "1", NODE_ENV: "production" })).toBe(false);
    expect(isReferralEnabled({ REFERRAL_ENABLED: "1", NODE_ENV: "production", REFERRAL_HASH_SALT: "short" })).toBe(false);
    expect(isReferralEnabled({ REFERRAL_ENABLED: "1", NODE_ENV: "production", REFERRAL_HASH_SALT: salt })).toBe(true);
    expect(isReferralEnabled({ REFERRAL_ENABLED: "1", NODE_ENV: "test" })).toBe(true);
    const a = { REFERRAL_HASH_SALT: salt };
    const b = { REFERRAL_HASH_SALT: `${salt}-other` };
    expect(hashEmail("ana@gmail.com", a)).toBe(hashEmail("a.n.a+1@gmail.com", a));
    expect(hashEmail("ana@gmail.com", a)).not.toBe(hashEmail("ana@gmail.com", b));
    expect(hashIp("203.0.113.7, 10.0.0.1", a)).toBe(hashIp("203.0.113.7", a));
    expect(hashIp("203.0.113.7", a)).not.toBe(hashIp("203.0.113.7", b));
    expect(hashIp("203.0.113.7", a)).toHaveLength(32);
    expect(hashIp("", a)).toBeNull();
  });
  it("stats show counts only and the yearly cap", () => {
    const s = summarizeReferrals(
      [{ status: "signed_up" }, { status: "verified" }, { status: "activated" }, { status: "paid" }, { status: "rejected" }],
      [{ months: 1, granted_at: "2026-02-01T00:00:00Z" }, { months: 1, granted_at: "2025-12-31T00:00:00Z" }],
      NOW,
    );
    expect(s).toEqual({ pending: 2, activated: 1, paid: 1, rejected: 1, monthsThisYear: 1, monthsCap: 6 });
  });
});
