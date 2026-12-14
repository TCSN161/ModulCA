import { describe, it, expect } from "vitest";
import { decideSignupOffer, laterOf, type SignupOfferInput } from "./offer";

const base: SignupOfferInput = {
  createdAt: "2026-12-20T10:00:00.000Z", emailVerified: true, storedTier: "free",
  betaInvitedAt: null, bonusPremiumUntil: null, env: {},
};

describe("decideSignupOffer", () => {
  it("account made before 1 Feb 2027 → 3 months, counted from the sign-up", () => {
    expect(decideSignupOffer(base)).toEqual({ kind: "beta", anchor: "2026-12-20T10:00:00.000Z" });
  });
  it("an older account counts from the first day of the offer", () => {
    expect(decideSignupOffer({ ...base, createdAt: "2026-04-01T00:00:00Z" })).toEqual({ kind: "beta", anchor: "2026-12-13T22:00:00.000Z" });
  });
  it("the border is midnight in Romania", () => {
    expect(decideSignupOffer({ ...base, createdAt: "2027-01-31T21:59:59Z" })?.kind).toBe("beta");
    expect(decideSignupOffer({ ...base, createdAt: "2027-01-31T22:00:00Z" })).toEqual({ kind: "month", until: expect.stringMatching(/^2027-0(2-28|3-0)/) });
  });
  it("once per account", () => {
    expect(decideSignupOffer({ ...base, betaInvitedAt: "2026-12-20T10:00:00Z" })).toBeNull();
    expect(decideSignupOffer({ ...base, createdAt: "2027-03-01T00:00:00Z", bonusPremiumUntil: "2027-04-01T00:00:00Z" })).toBeNull();
  });
  it("nothing without a confirmed email, for a paid plan or an unknown date", () => {
    expect(decideSignupOffer({ ...base, emailVerified: false })).toBeNull();
    expect(decideSignupOffer({ ...base, storedTier: "architect" })).toBeNull();
    expect(decideSignupOffer({ ...base, createdAt: null })).toBeNull();
  });
  it("BETA_PERIOD_ENDS moves the border", () => {
    expect(decideSignupOffer({ ...base, env: { BETA_PERIOD_ENDS: "2026-12-01" } })?.kind).toBe("month");
  });
});

describe("laterOf", () => {
  it("an early name on the list counts from the sign-up", () => {
    expect(laterOf("2026-12-01T00:00:00.000Z", "2027-02-20T00:00:00.000Z")).toBe("2027-02-20T00:00:00.000Z");
    expect(laterOf("2026-12-01T00:00:00.000Z", "2026-04-01T00:00:00.000Z")).toBe("2026-12-01T00:00:00.000Z");
    expect(laterOf("2026-12-01T00:00:00.000Z", null)).toBe("2026-12-01T00:00:00.000Z");
  });
});
