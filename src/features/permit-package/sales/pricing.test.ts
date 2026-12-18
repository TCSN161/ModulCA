import { describe, expect, it } from "vitest";
import { isPackageSalesEnabled, isStripeKeyAllowed, LAUNCH_BUYERS, P2_PRICES_EUR, p2Prices, parseP2PriceOverride } from "./config";
import { annexGroup, isPremiumSubscriber, moduleGroup, quoteP2 } from "./pricing";

const NOW = new Date("2026-12-09T12:00:00Z");

describe("annex group", () => {
  it("maps the annex types to A / B / C", () => {
    for (const t of ["gazebo", "terrace", "storage"]) expect(moduleGroup({ moduleType: t })).toBe("A");
    for (const t of ["summer-kitchen", "sauna", "garden-office", "workshop", "garage", "gym"]) expect(moduleGroup({ moduleType: t })).toBe("B");
    for (const t of ["bathroom", "technical"]) expect(moduleGroup({ moduleType: t })).toBe("C");
  });

  it("workshop: magazie (garden-shed preset) is A, atelier is B", () => {
    expect(moduleGroup({ moduleType: "workshop", layoutPreset: "garden-shed" })).toBe("A");
    expect(moduleGroup({ moduleType: "workshop", layoutPreset: "workbench" })).toBe("B");
  });

  it("unknown types fall to B, never to the cheapest group", () => {
    expect(moduleGroup({ moduleType: "bedroom" })).toBe("B");
  });

  it("a project takes its highest group", () => {
    expect(annexGroup([{ moduleType: "gazebo" }, { moduleType: "storage" }])).toBe("A");
    expect(annexGroup([{ moduleType: "gazebo" }, { moduleType: "sauna" }])).toBe("B");
    expect(annexGroup([{ moduleType: "sauna" }, { moduleType: "bathroom" }])).toBe("C");
  });
});

describe("P2 quote", () => {
  it("launch price for the first 20 paid orders, then Complet", () => {
    expect(quoteP2({ group: "A", paidOrders: 0, premium: false })).toMatchObject({ amountCents: 9900, launch: true, launchLeft: 20 });
    expect(quoteP2({ group: "B", paidOrders: LAUNCH_BUYERS - 1, premium: false })).toMatchObject({ amountCents: 13900, launch: true, launchLeft: 1 });
    expect(quoteP2({ group: "B", paidOrders: LAUNCH_BUYERS, premium: false })).toMatchObject({ amountCents: 19900, launch: false, launchLeft: 0 });
    expect(quoteP2({ group: "C", paidOrders: 500, premium: false }).amountCents).toBe(24900);
    expect(quoteP2({ group: "C", paidOrders: 3, premium: false }).amountCents).toBe(16900);
  });

  // [group, launch price, Premium after launch, Complet], cents
  it.each([["A", 9900, 10430, 14900], ["B", 13900, 13930, 19900], ["C", 16900, 17430, 24900]] as const)(
    "group %s: one discount per order, launch and Premium never add up", (group, launch, premium, full) => {
      for (const isPremium of [false, true]) {
        expect(quoteP2({ group, paidOrders: 0, premium: isPremium }, {})).toMatchObject({ amountCents: launch, partCents: launch, fullCents: full, launch: true, premiumDiscount: false });
      }
      expect(quoteP2({ group, paidOrders: LAUNCH_BUYERS, premium: true }, {})).toMatchObject({ amountCents: premium, launch: false, premiumDiscount: true });
      expect(quoteP2({ group, paidOrders: LAUNCH_BUYERS, premium: false }, {})).toMatchObject({ amountCents: full, launch: false, premiumDiscount: false });
    });

  it("the largest discount wins, also with an override whose launch price is above the Premium price", () => {
    const env = { P2_PRICES_EUR_OVERRIDE: JSON.stringify({ A: { full: 100, launch: 90 }, B: { full: 200, launch: 140 }, C: { full: 300, launch: 200 } }) };
    expect(quoteP2({ group: "A", paidOrders: 0, premium: true }, env)).toMatchObject({ amountCents: 7000, launch: false, premiumDiscount: true });
    expect(quoteP2({ group: "A", paidOrders: 0, premium: false }, env)).toMatchObject({ amountCents: 9000, launch: true, premiumDiscount: false });
    expect(quoteP2({ group: "B", paidOrders: 0, premium: true }, env)).toMatchObject({ amountCents: 14000, launch: true, premiumDiscount: false }); // tie
  });

  it("keeps the approved numbers", () => {
    expect(P2_PRICES_EUR).toEqual({ A: { full: 149, launch: 99 }, B: { full: 199, launch: 139 }, C: { full: 249, launch: 169 } });
  });
});

describe("P2 price override (env)", () => {
  const promo = JSON.stringify({ A: { full: 129, launch: 79 }, B: { full: 199, launch: 139 }, C: { full: 249, launch: 169 } });

  it("uses a complete, valid override", () => {
    expect(p2Prices({ P2_PRICES_EUR_OVERRIDE: promo }).A).toEqual({ full: 129, launch: 79 });
    expect(quoteP2({ group: "A", paidOrders: 0, premium: false }, { P2_PRICES_EUR_OVERRIDE: promo }).amountCents).toBe(7900);
  });

  it("falls back to the approved prices when missing or invalid", () => {
    expect(p2Prices({})).toEqual(P2_PRICES_EUR);
    for (const bad of [
      "not json",
      "{}",
      JSON.stringify({ A: { full: 129, launch: 79 } }),
      JSON.stringify({ A: { full: 99, launch: 129 }, B: { full: 199, launch: 139 }, C: { full: 249, launch: 169 } }),
      JSON.stringify({ A: { full: 0, launch: 0 }, B: { full: 199, launch: 139 }, C: { full: 249, launch: 169 } }),
      JSON.stringify({ A: { full: 149.5, launch: 99 }, B: { full: 199, launch: 139 }, C: { full: 249, launch: 169 } }),
    ]) {
      expect(parseP2PriceOverride(bad)).toBeNull();
      expect(p2Prices({ P2_PRICES_EUR_OVERRIDE: bad })).toEqual(P2_PRICES_EUR);
    }
  });
});

describe("Premium subscriber", () => {
  const base = { created_at: "2026-01-01", beta_invited_at: null, subscription_status: null, stripe_subscription_id: null };
  it("paying Premium (or higher) and comp accounts count", () => {
    expect(isPremiumSubscriber({ ...base, tier: "premium", stripe_subscription_id: "sub_1", subscription_status: "active" }, NOW)).toBe(true);
    expect(isPremiumSubscriber({ ...base, tier: "architect", stripe_subscription_id: "sub_1", subscription_status: "active" }, NOW)).toBe(true);
    expect(isPremiumSubscriber({ ...base, tier: "premium" }, NOW)).toBe(true); // comp
  });
  it("free, beta promo and referral bonus do not", () => {
    expect(isPremiumSubscriber(null, NOW)).toBe(false);
    expect(isPremiumSubscriber({ ...base, tier: "free" }, NOW)).toBe(false);
    expect(isPremiumSubscriber({ ...base, tier: "free", beta_invited_at: "2026-12-01" }, NOW)).toBe(false);
    expect(isPremiumSubscriber({ ...base, tier: "free", bonus_premium_until: "2027-03-01" }, NOW)).toBe(false);
  });
  it("a cancelled subscription does not", () => {
    expect(isPremiumSubscriber({ ...base, tier: "premium", stripe_subscription_id: "sub_1", subscription_status: "canceled" }, NOW)).toBe(false);
  });
});

describe("sales flags", () => {
  it("off by default", () => {
    expect(isPackageSalesEnabled({})).toBe(false);
    expect(isPackageSalesEnabled({ PACKAGE_SALES_ENABLED: "1" })).toBe(true);
  });
  it("TEST keys only unless live is allowed explicitly", () => {
    expect(isStripeKeyAllowed("sk_test_x", {})).toBe(true);
    expect(isStripeKeyAllowed("sk_live_x", {})).toBe(false);
    expect(isStripeKeyAllowed("sk_live_x", { PACKAGE_SALES_ALLOW_LIVE: "1" })).toBe(true);
    expect(isStripeKeyAllowed(undefined, {})).toBe(false);
  });
});
