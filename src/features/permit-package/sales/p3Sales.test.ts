/** 5.35 — P3 sales: flags, prices, quote (one discount per order, signatures, P2 credit), eligibility, sale state. */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModuleConfig } from "@/features/design/store";
import { normalizeDossier } from "../dossier/types";
import { SAMPLE_MODULES } from "../sample";
import {
  isP3SalesEnabled, isStripeKeyAllowed, LAUNCH_BUYERS, P3_PRICES_EUR, p3Prices, SIGNATURES_ESTIMATE_EUR,
} from "./config";
import { quotePackage, quoteP2, quoteP3 } from "./pricing";
import { packageLevel, p3SaleEligibility, withoutPersonalP3 } from "./eligibilityP3";
import { countPaidOrders, createFreeUpgrade, findPaidOrder, freeUpgradeKey, isCreditUsed, markOrderRefunded } from "./orders";
import { saleLevel, saleState, type SaleContext } from "./server";

const DOSSIER = normalizeDossier({
  fullName: "Ana Exemplu",
  siteAddress: "Str. Livezii nr. 12",
  locality: "com. Exemplu",
  county: "Ilfov",
  cadastralNo: "654321",
  rural: "yes",
  outsideProtected: "yes",
  otherAnnexesM2: 0,
  p3: { intravilan: "yes", metropolitan: "no", cnp: "1800101221144", domicile: "Str. X 1" },
});
const mod = (over: Partial<ModuleConfig> = {}) => ({ ...SAMPLE_MODULES[0], ...over }) as ModuleConfig;
const MEDIUM = [mod({ heightVariant: "medium" })];

describe("P3 flags", () => {
  it("off by default; needs package sales AND the P3 flag", () => {
    expect(isP3SalesEnabled({})).toBe(false);
    expect(isP3SalesEnabled({ PACKAGE_SALES_ENABLED: "1" })).toBe(false);
    expect(isP3SalesEnabled({ PACKAGE_SALES_P3_ENABLED: "1" })).toBe(false);
    expect(isP3SalesEnabled({ PACKAGE_SALES_ENABLED: "1", PACKAGE_SALES_P3_ENABLED: "1" })).toBe(true);
  });

  it("keeps the numbers approved on 18 Dec 2026; a live key still needs PACKAGE_SALES_ALLOW_LIVE", () => {
    expect(P3_PRICES_EUR).toEqual({ A: { full: 290, launch: 203 }, B: { full: 390, launch: 273 }, C: { full: 490, launch: 343 } });
    expect(SIGNATURES_ESTIMATE_EUR).toBe(400);
    expect(LAUNCH_BUYERS).toBe(20);
    expect(isStripeKeyAllowed("sk_live_x", { PACKAGE_SALES_ENABLED: "1", PACKAGE_SALES_P3_ENABLED: "1" })).toBe(false);
  });

  it("a complete, valid override applies; anything else keeps the approved prices", () => {
    const promo = JSON.stringify({ A: { full: 400, launch: 300 }, B: { full: 500, launch: 380 }, C: { full: 600, launch: 440 } });
    expect(p3Prices({ P3_PRICES_EUR_OVERRIDE: promo }).A).toEqual({ full: 400, launch: 300 });
    for (const bad of ["{}", "x", undefined]) expect(p3Prices({ P3_PRICES_EUR_OVERRIDE: bad })).toEqual(P3_PRICES_EUR);
  });
});

describe("P3 quote", () => {
  const ph = P3_PRICES_EUR;
  it("launch price for the first P3 buyers, then Complet (counted per level)", () => {
    expect(quoteP3({ group: "A", paidOrders: 0, premium: false }, {})).toMatchObject({
      level: "P3", amountCents: ph.A.launch * 100, launch: true, launchLeft: LAUNCH_BUYERS, creditCents: 0,
    });
    expect(quoteP3({ group: "B", paidOrders: LAUNCH_BUYERS, premium: false }, {})).toMatchObject({ amountCents: ph.B.full * 100, launch: false });
  });

  // [group, launch or Premium, Complet], cents; signatures never in the amount
  it.each([["A", 20300, 29000], ["B", 27300, 39000], ["C", 34300, 49000]] as const)(
    "group %s: launch or Premium, never both; signatures apart", (group, reduced, full) => {
      for (const premium of [false, true]) {
        expect(quoteP3({ group, paidOrders: 0, premium }, {})).toMatchObject({ amountCents: reduced, partCents: reduced, launch: true, premiumDiscount: false, signaturesCents: 40000 });
      }
      expect(quoteP3({ group, paidOrders: LAUNCH_BUYERS, premium: true }, {})).toMatchObject({ amountCents: reduced, launch: false, premiumDiscount: true, signaturesCents: 40000 });
      const normal = quoteP3({ group, paidOrders: LAUNCH_BUYERS, premium: false }, {});
      expect(normal).toMatchObject({ amountCents: full, launch: false, premiumDiscount: false });
      expect(normal.amountCents + normal.signaturesCents!).toBe({ A: 69000, B: 79000, C: 89000 }[group]); // public total
    });

  // same group, what was paid for P2 (launch / Premium / Complet) → what is left, P3 launch / P3 Complet
  it.each([
    ["A", 9900, 10400, 19100], ["A", 10430, 9870, 18570], ["A", 14900, 5400, 14100],
    ["B", 13900, 13400, 25100], ["B", 13930, 13370, 25070], ["B", 19900, 7400, 19100],
    ["C", 16900, 17400, 32100], ["C", 17430, 16870, 31570], ["C", 24900, 9400, 24100],
  ] as const)("group %s with %i paid for P2", (group, creditCents, launchRest, fullRest) => {
    const p2Paid = [true, false].flatMap((premium) => [0, LAUNCH_BUYERS].map((paidOrders) => quoteP2({ group, paidOrders, premium }, {}).amountCents));
    expect(p2Paid).toContain(creditCents);
    expect(quoteP3({ group, paidOrders: 0, premium: false, creditCents }, {})).toMatchObject({ creditCents, amountCents: launchRest });
    expect(quoteP3({ group, paidOrders: LAUNCH_BUYERS, premium: false, creditCents }, {})).toMatchObject({ creditCents, amountCents: fullRest });
  });

  it("a P2 of a higher group can cover the whole P3 part: free, the signatures stay", () => {
    expect(quoteP3({ group: "A", paidOrders: 0, premium: false, creditCents: 24900 }, {})).toMatchObject({ amountCents: 0, creditCents: 20300, signaturesCents: 40000 });
  });

  it("deducts the paid P2 amount once, never below zero", () => {
    const q = quoteP3({ group: "B", paidOrders: 0, premium: false, creditCents: 13900 }, {});
    expect(q).toMatchObject({ creditCents: 13900, amountCents: ph.B.launch * 100 - 13900, fullCents: ph.B.full * 100 });
    const all = quoteP3({ group: "A", paidOrders: 0, premium: true, creditCents: 1_000_000 }, {});
    expect(all.amountCents).toBe(0);
    expect(all.creditCents).toBe(ph.A.launch * 100);
  });

  it("a remainder below €0.50 is free, €0.50 is still charged", () => {
    const rest = (cents: number) => quoteP3({ group: "A", paidOrders: 0, premium: false, creditCents: ph.A.launch * 100 - cents }, {}).amountCents;
    expect(rest(49)).toBe(0);
    expect(rest(50)).toBe(50);
  });

  it("P2: no credit and no signatures field, same launch numbers", () => {
    const q = quoteP2({ group: "A", paidOrders: 0, premium: false }, {});
    expect(q).toEqual({ level: "P2", group: "A", currency: "eur", fullCents: 14900, partCents: 9900, launch: true, launchBuyers: 20, launchLeft: 20, premiumDiscount: false, amountCents: 9900 });
    expect(quotePackage("P2", { group: "A", paidOrders: 0, premium: false, creditCents: 5000 }, {}).amountCents).toBe(9900);
  });
});

describe("P3 eligibility", () => {
  it("medium module, rural intravilan, outside metropolitan zone, complete dossier → ok", () => {
    expect(packageLevel(MEDIUM, DOSSIER)).toBe("P3");
    expect(p3SaleEligibility(MEDIUM, DOSSIER)).toEqual({ ok: true, reasons: [] });
  });

  it("a project that fits P2 is not sold as P3", () => {
    expect(p3SaleEligibility([mod()], DOSSIER).reasons).toContain("fits-p2");
  });

  it("P4 cases block: metropolitan, extravilan, urban, protected, > 50 m²", () => {
    const p3 = DOSSIER.p3!;
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, p3: { ...p3, metropolitan: "yes" } }).reasons).toEqual(["metropolitan"]);
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, p3: { ...p3, intravilan: "no" } }).reasons).toEqual(["urban"]);
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, rural: "no" }).reasons).toContain("urban");
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, outsideProtected: "no" }).reasons).toContain("protected");
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, otherAnnexesM2: 45 }).reasons).toContain("area");
  });

  it("soft: incomplete dossier and the two P3 site answers; personal fields never required", () => {
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, fullName: "" }).reasons).toEqual(["dossier-incomplete"]);
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, p3: { intravilan: "yes" } }).reasons).toEqual(["p3-site-incomplete"]);
    expect(p3SaleEligibility(MEDIUM, { ...DOSSIER, p3: { intravilan: "yes", metropolitan: "no" } }).ok).toBe(true);
    expect(p3SaleEligibility([], DOSSIER).reasons).toEqual(["no-modules"]);
  });

  it("the API body keeps the site answers and drops the personal fields", () => {
    const d = withoutPersonalP3(DOSSIER);
    expect(d.p3).toEqual({ intravilan: "yes", metropolitan: "no" });
    expect(withoutPersonalP3({ ...DOSSIER, p3: { cnp: "1800101221144" } }).p3).toBeUndefined();
  });
});

/* ── orders + sale state with an in-memory supabase-js stand-in ── */

type Row = Record<string, unknown>;
function fakeSb(rows: Row[]) {
  const get = (r: Row, k: string) => {
    const [col, path] = k.split("->>");
    const v = r[col];
    return path ? (v as Row | null)?.[path] : v;
  };
  const from = () => {
    const filters: [string, unknown][] = [];
    let patch: Row | null = null;
    const run = () => {
      const data = rows.filter((r) => filters.every(([k, v]) => get(r, k) === v));
      if (patch) for (const r of data) Object.assign(r, patch);
      return { data, count: data.length, error: null };
    };
    const q = {
      select() { return q; },
      update(p: Row) { patch = p; return q; },
      insert(r: Row) {
        // unique (stripe_session_id), like migration 018
        const dup = rows.some((x) => r.stripe_session_id && x.stripe_session_id === r.stripe_session_id);
        const row = { id: `new-${rows.length}`, ...r };
        if (!dup) rows.push(row);
        const out = dup ? { data: null, error: { code: "23505" } } : { data: row, error: null };
        return { select: () => ({ single: () => Promise.resolve(out) }) };
      },
      eq(k: string, v: unknown) { filters.push([k, v]); return q; },
      is() { return q; },
      order() { return q; },
      limit() { return q; },
      maybeSingle() { return Promise.resolve({ data: run().data[0] ?? null, error: null }); },
      then(res: (v: unknown) => unknown) { return Promise.resolve(run()).then(res); },
    };
    return q;
  };
  return { from };
}

const paid = (over: Row): Row => ({
  user_id: "u1", project_id: "p1", status: "paid", livemode: false, annex_group: "B", amount_cents: 13900, snapshot: null, ...over,
});

describe("launch places per level and per Stripe mode", () => {
  const sb = fakeSb([
    paid({ id: "a", level: "P2" }), paid({ id: "b", level: "P2" }), paid({ id: "c", level: "P3" }),
    paid({ id: "d", level: "P3", livemode: true }), paid({ id: "e", level: "P3", status: "refunded" }),
  ]);
  it("counts only paid orders of the level in the same mode", async () => {
    expect(await countPaidOrders(sb, false, "P2")).toBe(2);
    expect(await countPaidOrders(sb, false, "P3")).toBe(1);
    expect(await countPaidOrders(sb, true, "P3")).toBe(1);
    expect(await countPaidOrders(sb, true, "P2")).toBe(0);
  });
  it("a P2 order is credited once (a paid P3 that used it)", async () => {
    const used = fakeSb([paid({ id: "p3", level: "P3", snapshot: { upgradeFrom: "a" } })]);
    expect(await isCreditUsed(used, "a")).toBe(true);
    expect(await isCreditUsed(used, "b")).toBe(false);
  });
});

describe("free upgrade (P2 credit covers P3)", () => {
  const order = {
    userId: "u1", projectId: "p1", group: "A" as const, currency: "eur", launch: true, premium: true, livemode: false, modules: MEDIUM, upgradeFrom: "a",
  };
  it("one paid P3 order of 0, also when asked twice or in parallel", async () => {
    const rows = [paid({ id: "a", level: "P2" })];
    const sb = fakeSb(rows);
    const ids = await Promise.all([createFreeUpgrade(sb, order), createFreeUpgrade(sb, order)]);
    ids.push(await createFreeUpgrade(sb, order));
    expect(new Set(ids).size).toBe(1);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ level: "P3", status: "paid", amount_cents: 0, stripe_session_id: freeUpgradeKey("a") });
    expect(await isCreditUsed(sb, "a")).toBe(true);
    expect(await findPaidOrder(sb, "u1", "p1", "P3")).not.toBeNull();
  });
  it("refunding the P2 afterwards leaves the P3 paid (no recovery)", async () => {
    const rows = [paid({ id: "a", level: "P2", stripe_payment_intent: "pi_a" })];
    const sb = fakeSb(rows);
    await createFreeUpgrade(sb, order);
    expect(await markOrderRefunded(sb, "pi_a")).toBe(1);
    expect(rows.map((r) => r.status)).toEqual(["refunded", "paid"]);
  });
});

describe("sale state", () => {
  afterEach(() => vi.unstubAllEnvs());
  const ctx = (rows: Row[], modules = MEDIUM): SaleContext => ({
    mode: "cloud",
    user: { id: "u1" } as SaleContext["user"],
    sb: fakeSb(rows),
    projectId: "p1",
    projectName: "Test",
    modules,
    dossier: DOSSIER,
    profile: null,
  });

  it("flag off: a P3 project gets the P2 state exactly as before", async () => {
    vi.stubEnv("PACKAGE_SALES_ENABLED", "1");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    const st = await saleState(ctx([paid({ id: "a", level: "P2" })]));
    expect(st.level).toBe("P2");
    expect(st.quote.level).toBe("P2");
    expect(st.quote).not.toHaveProperty("creditCents");
    expect(st.eligibility.reasons).toContain("not-low");
    expect(st.creditFrom).toBeUndefined();
  });

  it("flag on: a P3 project gets the P3 quote with its P2 credit (same mode, unused)", async () => {
    vi.stubEnv("PACKAGE_SALES_ENABLED", "1");
    vi.stubEnv("PACKAGE_SALES_P3_ENABLED", "1");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    const st = await saleState(ctx([paid({ id: "a", level: "P2" })]));
    expect(st.level).toBe("P3");
    expect(st.eligibility.ok).toBe(true);
    expect(st.quote.creditCents).toBe(13900);
    expect(st.creditFrom).toBe("a");
    // A live-mode P2 does not credit a TEST P3; a credit already used does not count twice.
    expect((await saleState(ctx([paid({ id: "a", level: "P2", livemode: true })]))).quote.creditCents).toBe(0);
    const used = [paid({ id: "a", level: "P2" }), paid({ id: "x", level: "P3", project_id: "p9", snapshot: { upgradeFrom: "a" } })];
    expect((await saleState(ctx(used))).quote.creditCents).toBe(0);
  });

  it("flag on: a low project stays P2; a paid P3 stays P3 whatever the design says now", async () => {
    vi.stubEnv("PACKAGE_SALES_ENABLED", "1");
    vi.stubEnv("PACKAGE_SALES_P3_ENABLED", "1");
    expect(await saleLevel(ctx([], [mod()]))).toBe("P2");
    expect(await saleLevel(ctx([paid({ id: "z", level: "P3" })], [mod()]))).toBe("P3");
  });
});
