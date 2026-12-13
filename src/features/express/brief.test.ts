import { describe, it, expect } from "vitest";
import { modulesForArea, normalizeBrief, plotModuleCap, type NormalizeContext } from "./normalize";
import { builtAreaM2 } from "@/features/design/sharedWalls";
import { briefToWizardInput } from "./briefToWizardInput";
import { pickProducts } from "./pickProducts";
import { DRY_ROOMS, PRODUCT_ROLES } from "./productRoles";
import { squarePlot, COUNTY_CENTROIDS } from "./countyCentroids";
import { countedModules } from "@/features/auth/moduleLimit";
import { generateDesign } from "@/features/wizard/generator";
import { PRODUCT_CATALOG } from "@/assets";

const premium: NormalizeContext = { locale: "ro", maxModules: 12, rendersPerDay: 5 };
const free: NormalizeContext = { locale: "en", maxModules: 6, rendersPerDay: 3 };
const guest: NormalizeContext = { locale: "nl", maxModules: 4, rendersPerDay: 2 };

describe("normalizeBrief", () => {
  it("applies the defaults when everything is 'you choose'", () => {
    const b = normalizeBrief({}, free);
    expect(b).toMatchObject({
      householdSize: 3, bedrooms: 2, budgetBand: "moderate", finishLevel: "standard",
      styleId: "warm-contemporary", terrace: true, county: "CJ", plotAreaSqm: 600,
      targetModuleCount: null, moduleCap: 7, planModules: 6, renderViews: ["exterior", "overview", "interior"],
    });
    expect(b.warnings).toEqual([]);
  });

  it("G1 Familie Cluj on premium: 110 m² → 14 wanted, 12 + free terrace on the plan (warning), scandinavian, standard", () => {
    const b = normalizeBrief({
      county: "cj", plotAreaSqm: 600, householdSize: 4, wantsOffice: false, targetAreaSqm: 110,
      budgetBand: "moderate", styleId: "scandinavian", terrace: true, finishLevel: "standard", bedrooms: 3,
    }, premium);
    expect(b.county).toBe("CJ");
    expect(b.targetModuleCount).toBe(13);
    // 2.75 m pitch: 13 modules build ~104 m², so 110 m² needs 14 → above the Premium cap
    expect(b.warnings).toEqual(["modules-clamped-tier"]);
  });

  it("8.04: converts the built area on the 2.75 m pitch (shared walls)", () => {
    expect(modulesForArea(9)).toBe(1);
    expect(modulesForArea(40)).toBe(5);
    expect(modulesForArea(110)).toBe(14);
    // the conversion is the inverse of a compact block's footprint
    const block = (r: number, c: number) => builtAreaM2(Array.from({ length: r * c }, (_, i) => ({ row: Math.floor(i / c), col: i % c })));
    expect(modulesForArea(block(3, 4))).toBe(12);
    expect(modulesForArea(block(2, 2))).toBe(4);
    expect(modulesForArea(block(4, 4))).toBe(16);
  });

  it("clamps the wanted area to the tier cap with a warning", () => {
    const b = normalizeBrief({ targetAreaSqm: 110 }, free);
    expect(b.targetModuleCount).toBe(7); // 6 + the free terrace
    expect(normalizeBrief({ targetAreaSqm: 110, terrace: false }, free).targetModuleCount).toBe(6);
    expect(b.warnings).toContain("modules-clamped-tier");
  });

  it("clamps to the plot footprint (40%) before the tier", () => {
    expect(plotModuleCap(150)).toBe(6);
    const b = normalizeBrief({ plotAreaSqm: 150, targetAreaSqm: 90 }, premium);
    expect(b.moduleCap).toBe(6);
    expect(b.targetModuleCount).toBe(6);
    expect(b.warnings).toContain("modules-clamped-plot");
  });

  it("derives the budget band from euros and the finish from the band", () => {
    expect(normalizeBrief({ budgetEur: 60_000 }, free)).toMatchObject({ budgetBand: "tight", finishLevel: "basic" });
    expect(normalizeBrief({ budgetEur: 200_000 }, free)).toMatchObject({ budgetBand: "generous", finishLevel: "premium" });
    expect(normalizeBrief({ budgetBand: "generous", finishLevel: "basic" }, free).finishLevel).toBe("basic");
  });

  it("caps renders to the tier's daily render quota", () => {
    const b = normalizeBrief({}, guest);
    expect(b.renderViews).toEqual(["exterior", "overview"]);
    expect(b.warnings).toContain("renders-clamped-tier");
    expect(normalizeBrief({}, { ...premium, rendersPerDay: -1 }).renderViews).toHaveLength(3);
  });

  it("falls back on unknown county, clamps bedrooms, trims notes", () => {
    const b = normalizeBrief({ county: "XX", bedrooms: 9, notes: "  " + "a".repeat(600) }, premium);
    expect(b.county).toBe("CJ");
    expect(b.bedrooms).toBe(6);
    expect(b.warnings).toEqual(expect.arrayContaining(["county-unknown", "bedrooms-clamped"]));
    expect(b.notes).toHaveLength(500);
  });

  it("household follows the bedrooms when only bedrooms are given", () => {
    expect(normalizeBrief({ bedrooms: 3 }, premium)).toMatchObject({ bedrooms: 3, householdSize: 4, wantsOffice: false });
  });
});

describe("briefToWizardInput", { timeout: 30_000 }, () => {
  it("maps every field and passes the target module count", () => {
    const b = normalizeBrief({ bedrooms: 3, targetAreaSqm: 110, styleId: "scandinavian" }, premium);
    expect(briefToWizardInput(b)).toEqual({
      householdSize: 4, budgetLevel: "moderate", stylePreference: "scandinavian", floors: 1,
      wantsTerrace: true, wantsOffice: false, bedroomsRequested: 3, targetModuleCount: 13, finishLevel: "standard",
      limits: { counted: 12, total: 13 },
    });
  });

  it("8.04: an explicit finish level reaches the generator, even against the budget band", () => {
    const b = normalizeBrief({ budgetBand: "tight", finishLevel: "premium", bedrooms: 1 }, premium);
    expect(briefToWizardInput(b).finishLevel).toBe("premium");
    expect(generateDesign(briefToWizardInput(b)).finishLevel).toBe("premium");
    const derived = normalizeBrief({ budgetBand: "tight", bedrooms: 1 }, premium);
    expect(generateDesign(briefToWizardInput(derived)).finishLevel).toBe("basic");
  });

  it("G1 generates 12 modules + the free terrace, with ≥3 bedrooms, bathroom, kitchen, living, terrace", () => {
    const b = normalizeBrief({ bedrooms: 3, householdSize: 4, targetAreaSqm: 110, styleId: "scandinavian" }, premium);
    const d = generateDesign(briefToWizardInput(b));
    const types = d.modules.map((m) => m.moduleType);
    expect(d.modules).toHaveLength(13);
    expect(types.filter((t) => t === "bedroom").length).toBeGreaterThanOrEqual(3);
    for (const t of ["bathroom", "kitchen", "living", "terrace"]) expect(types).toContain(t);
    expect(d.styleDirection).toBe("scandinavian");
  });

  it("caps the household-sized house to the tier when no area is given", () => {
    const b = normalizeBrief({ householdSize: 6 }, guest);
    const input = briefToWizardInput(b);
    expect(input.targetModuleCount).toBe(5); // 4 + the free terrace
    expect(generateDesign(input).modules).toHaveLength(5);
  });

  it("leaves the generator's size alone when it fits", () => {
    const input = briefToWizardInput(normalizeBrief({ householdSize: 1, terrace: false }, premium));
    expect(input.targetModuleCount).toBeUndefined();
  });
});

describe("8.05: the plan's free terrace", { timeout: 30_000 }, () => {
  const house = (a: Parameters<typeof normalizeBrief>[0], ctx = free) =>
    generateDesign(briefToWizardInput(normalizeBrief(a, ctx))).modules.map((m) => m.moduleType);

  it("free plan: the same 6 rooms with and without a terrace", () => {
    for (const bedrooms of [1, 2, 3]) {
      const ask = { bedrooms, wantsOffice: false, targetAreaSqm: 90 };
      const open = house({ ...ask, terrace: true }), closed = house({ ...ask, terrace: false });
      expect(open.filter((t) => t === "terrace")).toHaveLength(1);
      expect(open.filter((t) => t !== "terrace").sort()).toEqual([...closed].sort());
      expect(countedModules(open.map((moduleType) => ({ moduleType })))).toBe(6);
    }
  });
  it("never goes over the plan, with any household and no area given", () => {
    for (const ctx of [guest, free]) for (const householdSize of [1, 2, 4, 6]) for (const terrace of [true, false]) {
      const types = house({ householdSize, terrace }, ctx);
      expect(countedModules(types.map((moduleType) => ({ moduleType })))).toBeLessThanOrEqual(ctx.maxModules);
      expect(types.includes("terrace")).toBe(terrace);
    }
  });
  it("the plot still counts the terrace", () => {
    expect(house({ bedrooms: 2, plotAreaSqm: 150, targetAreaSqm: 110, terrace: true }, premium)).toHaveLength(6);
  });
});

describe("pickProducts", () => {
  const cat = [
    { id: "fin-01", price: 10, subcategory: "flooring", styles: ["s"], roomTypes: ["living"] },
    { id: "trd-01", price: 30, subcategory: "flooring", styles: ["s"], roomTypes: ["living"] },
    { id: "trd-02", price: 20, subcategory: "flooring", styles: ["s"], roomTypes: ["living"] },
    { id: "fur-01", price: 5, subcategory: "sofa", styles: ["x"], roomTypes: ["living"] },
    { id: "no-role", price: 5, subcategory: "sofa", styles: ["s"], roomTypes: ["living"] },
  ];
  const floor = (productId: string) => [{ productId, quantity: 1, coverRooms: DRY_ROOMS }];
  it("one per role, by finish level, style-matched", () => {
    expect(pickProducts(cat, "s", ["living"], "basic")).toEqual(floor("fin-01"));
    expect(pickProducts(cat, "s", ["living"], "standard")).toEqual(floor("trd-02"));
    expect(pickProducts(cat, "s", ["living", "living"], "premium")).toEqual(floor("trd-01"));
  });
  it("every furniture / floor product of the catalog has a role, or is left out on purpose", () => {
    const known = new Set(PRODUCT_CATALOG.map((p) => p.id));
    for (const id of Object.keys(PRODUCT_ROLES)) expect(known.has(id), id).toBe(true);
    // part of the finish level (walls, insulation, windows, doors, paint, wall tiles) or pure decor
    const finishLevel = ["fin-02", "fin-03", "fin-04", "fin-05", "fin-06", "fin-07", "fin-10", "fin-11", "trd-03", "trd-05", "fur-04"];
    const rest = PRODUCT_CATALOG.filter((p) => p.styles?.length && !PRODUCT_ROLES[p.id]).map((p) => p.id);
    expect(rest.filter((id) => !finishLevel.includes(id))).toEqual([]);
  });
  it("picks real catalog products for a scandinavian house", () => {
    const picked = pickProducts(PRODUCT_CATALOG, "scandinavian", ["living", "kitchen", "bedroom", "bathroom"], "standard");
    expect(picked.length).toBeGreaterThan(0);
    const ids = new Set(PRODUCT_CATALOG.map((p) => p.id));
    for (const p of picked) expect(ids.has(p.productId)).toBe(true);
  });
});

describe("squarePlot", () => {
  it("draws a ~square of the asked area around the centre", () => {
    const c = COUNTY_CENTROIDS.CJ.center;
    const pts = squarePlot(c, 900);
    expect(pts).toHaveLength(4);
    const hM = (pts[0].lat - pts[3].lat) * 111_320;
    expect(hM).toBeCloseTo(30, 1);
    expect(Object.keys(COUNTY_CENTROIDS)).toHaveLength(42);
  });
});
