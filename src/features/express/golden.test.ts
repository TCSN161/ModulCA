/**
 * Golden briefs G1–G3 (spec v1 §7) through the pure pipeline:
 * answers → normalizeBrief → WizardInput → generateDesign → pickProducts → cost.
 * Deterministic, no stores, no engines.
 */
import { describe, it, expect } from "vitest";
import { GOLDEN_BRIEFS } from "./golden";
import { normalizeBrief, MODULE_GROSS_SQM, MAX_FOOTPRINT_RATIO } from "./normalize";
import { briefToWizardInput } from "./briefToWizardInput";
import { pickProducts } from "./pickProducts";
import { generateDesign } from "@/features/wizard/generator";
import { computeProjectCost } from "@/features/design/projectCost";
import { countedModules } from "@/features/auth/moduleLimit";
import { getTierConfig } from "@/features/auth/types";
import { PRODUCT_CATALOG } from "@/assets";
import { brokenPrinciples } from "@/features/design/placement/planChecks";
import { PRODUCT_ROLES, type ProductRole } from "./productRoles";

function run(g: (typeof GOLDEN_BRIEFS)[number]) {
  const f = getTierConfig(g.tier).features;
  const brief = normalizeBrief(g.answers, { locale: "ro", maxModules: f.maxModules, rendersPerDay: f.aiRendersPerDay }, "golden");
  const input = briefToWizardInput(brief);
  const design = generateDesign(input);
  const types = design.modules.map((m) => m.moduleType);
  const picks = pickProducts(PRODUCT_CATALOG, design.styleDirection, types, design.finishLevel);
  const cost = computeProjectCost({ modules: design.modules, finishLevel: design.finishLevel, selectedProducts: picks });
  return { f, brief, input, design, types, picks, cost };
}

describe("golden briefs (spec §7)", { timeout: 30_000 }, () => {
  it("has the three briefs G1–G3", () => {
    expect(GOLDEN_BRIEFS.map((g) => g.id)).toEqual(["G1", "G2", "G3"]);
  });

  for (const g of GOLDEN_BRIEFS) {
    describe(`${g.id} ${g.name}`, () => {
      const r = run(g);

      it("is deterministic", () => {
        const again = run(g);
        expect(again.design.modules.map((m) => [m.row, m.col, m.moduleType])).toEqual(
          r.design.modules.map((m) => [m.row, m.col, m.moduleType]),
        );
        expect(again.picks).toEqual(r.picks);
      });

      it("normalises to a golden brief within the tier caps", () => {
        expect(r.brief.source).toBe("golden");
        expect(r.brief.county).toBe(g.answers.county);
        expect(r.brief.warnings).toEqual(g.expect.warnings);
        expect(r.brief.renderViews).toHaveLength(g.expect.renders);
        expect(r.brief.renderViews.length).toBeLessThanOrEqual(Math.min(g.requestedRenders, 3));
      });

      it("generates the house: module count, rooms, style, finish", () => {
        const n = r.design.modules.length;
        if (g.expect.modules !== undefined) expect(n).toBe(g.expect.modules);
        expect(countedModules(r.design.modules)).toBeLessThanOrEqual(r.f.maxModules); // a terrace per 3 rooms is free
        expect(n).toBeLessThanOrEqual(r.brief.moduleCap);
        if (g.expect.maxModules !== undefined) expect(n).toBeLessThanOrEqual(g.expect.maxModules);
        // footprint ≤ 40% of the plot (single storey)
        expect(n * MODULE_GROSS_SQM).toBeLessThanOrEqual(Math.max(r.brief.plotAreaSqm * MAX_FOOTPRINT_RATIO, 4 * MODULE_GROSS_SQM));
        expect(r.types.filter((t) => t === "bedroom").length).toBeGreaterThanOrEqual(g.expect.minBedrooms);
        for (const t of g.expect.roomTypes) expect(r.types).toContain(t);
        for (const t of g.expect.noRoomTypes ?? []) expect(r.types).not.toContain(t);
        expect(r.design.styleDirection).toBe(g.expect.styleDirection);
        expect(r.design.finishLevel).toBe(g.expect.finishLevel);
      });

      it("8.05 the house makes sense: day zone, hallway, terrace outside, bedrooms reached from inside", () => {
        const { modules } = r.design;
        const at = (type: string) => modules.filter((m) => m.moduleType === type);
        const touching = (a: { row: number; col: number }, b: { row: number; col: number }) =>
          Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
        expect(brokenPrinciples(modules, new Map(modules.map((m) => [`${m.row},${m.col}`, m.wallConfigs])))).toEqual([]);
        expect(at("living").some((l) => at("kitchen").some((k) => touching(l, k)))).toBe(true);
        for (const t of at("terrace")) {
          expect(at("living").some((l) => touching(l, t))).toBe(true);
          expect(modules.filter((m) => touching(m, t)).length).toBeLessThanOrEqual(2);
        }
        expect(at("storage").length).toBeLessThanOrEqual(1);
      });

      it("8.05 products follow the rooms: a bed per bedroom, chairs for the table, floors split by room", () => {
        const pick = (role: ProductRole) => r.picks.filter((p) => PRODUCT_ROLES[p.productId] === role);
        const beds = r.types.filter((t) => t === "bedroom").length;
        for (const p of pick("bed")) expect(p.quantity).toBe(beds);
        if (pick("dining-chairs").length) expect(pick("dining-chairs")[0].quantity * 2).toBeGreaterThanOrEqual(4);
        const floors = r.picks.filter((p) => p.coverRooms).flatMap((p) => p.coverRooms!);
        expect(new Set(floors).size).toBe(floors.length);
      });

      it("picks real catalog products, one per role", () => {
        expect(r.picks.length).toBeGreaterThanOrEqual(g.expect.minProducts);
        const byId = new Map(PRODUCT_CATALOG.map((p) => [p.id, p]));
        const roles = r.picks.map((p) => PRODUCT_ROLES[p.productId]);
        expect(roles.every(Boolean)).toBe(true);
        expect(new Set(roles).size).toBe(roles.length);
        for (const p of r.picks) expect(byId.get(p.productId)?.styles).toContain(g.expect.styleDirection);
      });

      it("costs within the expected range", () => {
        const [lo, hi] = g.expect.estimateEur;
        expect(r.cost.grandTotal).toBeGreaterThanOrEqual(lo);
        expect(r.cost.grandTotal).toBeLessThanOrEqual(hi);
        if (g.expect.minProducts > 0) expect(r.cost.productCost).toBeGreaterThan(0);
      });
    });
  }

  it("G2 is dearer than G1 per module (premium vs standard finish)", () => {
    const [g1, g2] = GOLDEN_BRIEFS.map(run);
    expect(g2.cost.totalEstimate / g2.design.modules.length).toBeGreaterThan(g1.cost.totalEstimate / g1.design.modules.length);
  });
});
