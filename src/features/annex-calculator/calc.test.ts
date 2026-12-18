import { describe, expect, it } from "vitest";
import { moduleGroup } from "@/features/permit-package/sales/pricing";
import { FINISH_LEVELS } from "@/shared/types";
import { calculate, routeDocuments, eur, CALC_TYPES } from "./calc";
import { PROJECT_PRICES_EUR, projectGroup, projectPrice, type CalcKind } from "./projectPrices";
import { CALC_TEXT, DURATION, PROJECT_LABEL, fill } from "./text";

describe("annex calculator", () => {
  it("execution = modules from the price list, without the 8 % design fee", () => {
    const r = calculate({ kind: "summer-kitchen", place: "rural", modules: 1 });
    const price = (id: string) => FINISH_LEVELS.find((f) => f.id === id)!.pricePerModule;
    expect(r.execution.low).toBe(Math.round(price("basic") / 100) * 100);
    expect(r.execution.typical).toBe(Math.round(price("standard") / 100) * 100);
    expect(r.execution.high).toBe(Math.round(price("premium") / 100) * 100);
  });

  it("project price is fixed by route and group (Costin, 18 Dec 2026)", () => {
    expect(PROJECT_PRICES_EUR).toEqual({
      none: { A: 149, B: 199, C: 249 },
      notification: { A: 690, B: 790, C: 890 },
      ac: { A: 990, B: 990, C: 990 },
    });
    const p = (kind: CalcKind, place: "rural" | "urban", modules: number) => calculate({ kind, place, modules }).project;
    expect(p("summer-kitchen", "rural", 2)).toMatchObject({ eur: 199, route: "none", from: false });
    expect(p("summer-kitchen", "rural", 3)).toMatchObject({ eur: 790, route: "notification", from: false });
    expect(p("gazebo", "rural", 1)).toMatchObject({ eur: 149, group: "A" });
    expect(p("garden-office", "urban", 1)).toMatchObject({ eur: 990, route: "ac", from: true });
    expect(projectPrice("unknown", "gazebo")).toMatchObject({ eur: 990, from: true });
  });

  it("groups match the package sales grouping", () => {
    for (const a of CALC_TYPES) {
      const layoutPreset = a.id === "shed" ? "garden-shed" : undefined;
      expect(projectGroup(a.id), a.id).toBe(moduleGroup({ moduleType: a.roomType ?? a.kind, layoutPreset }));
    }
    for (const k of ["bathroom", "technical", "garage", "gym"] as const) {
      expect(projectGroup(k), k).toBe(moduleGroup({ moduleType: k }));
    }
  });

  it("shed and workshop are two choices: the law names only the shed as 'no formalities'", () => {
    const ids = CALC_TYPES.map((a) => a.id as string);
    expect(ids).toEqual(expect.arrayContaining(["shed", "workshop"]));
    expect(ids).not.toContain("shed-workshop");
    for (const modules of [1, 2]) {
      const shed = calculate({ kind: "shed", place: "rural", modules });
      expect(shed.route.route).toBe("none");
      expect(shed.route.notes).not.toContain("annexUseUnclear");
      expect(shed.project).toMatchObject({ eur: 149, group: "A" });
      for (const kind of ["workshop", "garden-office"] as const) {
        const r = calculate({ kind, place: "rural", modules });
        expect(r.route.route, kind).toBe("notification");
        expect(r.stepKey).toBe("N1");
        expect(r.project).toMatchObject({ eur: 790, group: "B" });
        expect(r.unnamedUse).toBe(kind === "workshop");
      }
    }
    expect(calculate({ kind: "workshop", place: "rural", modules: 3 }).unnamedUse).toBe(false);
    expect(calculate({ kind: "workshop", place: "urban", modules: 1 }).route.route).toBe("ac");
  });

  it("the prefilled offer message fits the 200 characters /contact keeps", () => {
    for (const lang of ["ro", "en", "nl"] as const) for (const a of CALC_TYPES) {
      const msg = fill(CALC_TEXT.offerAbout[lang], {
        type: a.label[lang], modules: "6 modules", place: CALC_TEXT.rural[lang], county: ", Bistrița-Năsăud",
        project: fill(CALC_TEXT.projectFrom[lang], { x: "€9,999" }), execution: "€99,999 – €99,999",
      });
      expect(msg.length, msg).toBeLessThanOrEqual(200);
    }
  });

  it("more modules cost more; shared walls make the second one cheaper", () => {
    const one = calculate({ kind: "summer-kitchen", place: "rural", modules: 1 });
    const two = calculate({ kind: "summer-kitchen", place: "rural", modules: 2 });
    expect(two.execution.typical).toBeGreaterThan(one.execution.typical);
    expect(two.execution.typical).toBeLessThan(2 * one.execution.typical);
  });

  it("clear area is a range of 6.3–7.3 m² per module", () => {
    expect(calculate({ kind: "gazebo", place: "rural", modules: 3 }).clearM2).toEqual({ min: 18.9, max: 21.9 });
  });

  it("village, 2 low modules (≤ 20 m²): no formalities, as the usual case", () => {
    const r = calculate({ kind: "summer-kitchen", place: "rural", modules: 2 });
    expect(r.grossM2).toBeLessThanOrEqual(20);
    expect(r.heightM).toBeLessThanOrEqual(2.5);
    expect(r.route.route).toBe("none");
    expect(r.routeAssumed).toBe(true);
    expect(r.stepKey).toBe("F1");
  });

  it("village, 3 modules (over 20 m²): notification", () => {
    const r = calculate({ kind: "summer-kitchen", place: "rural", modules: 3 });
    expect(r.route.route).toBe("notification");
    expect(r.stepKey).toBe("N1");
  });

  it("town: building permit", () => {
    const r = calculate({ kind: "summer-kitchen", place: "urban", modules: 1 });
    expect(r.route.route).toBe("ac");
    expect(r.stepKey).toBe("AC");
    expect(routeDocuments(r.steps, "ro").length).toBeGreaterThan(0);
  });

  it("a use that needs the tall module cannot be 'no formalities'", () => {
    const r = calculate({ kind: "garden-office", place: "rural", modules: 1 });
    expect(r.lowModule).toBe(false);
    expect(r.route.route).not.toBe("none");
  });

  it("an open pergola / terrace is priced as a deck and may need nothing", () => {
    const r = calculate({ kind: "terrace-pergola", place: "rural", modules: 1 });
    expect(r.route.route).toBe("none");
    expect(r.stepKey).toBe("F2");
    expect(r.execution.high).toBeLessThan(calculate({ kind: "gazebo", place: "rural", modules: 1 }).execution.high);
  });

  it("clamps the module count and falls back to a known type", () => {
    expect(calculate({ kind: "summer-kitchen", place: "rural", modules: 99 }).clearM2.min).toBe(37.8);
    expect(calculate({ kind: "garage", place: "rural", modules: 1 }).type.kind).toBe(CALC_TYPES[0].kind);
  });

  it("formats euros per language", () => {
    expect(eur(12345, "ro")).toBe("12.345 €");
    expect(eur(12345, "en")).toBe("€12,345");
  });

  it("every text has RO, EN and NL", () => {
    for (const v of [...Object.values(CALC_TEXT), ...Object.values(DURATION), ...Object.values(PROJECT_LABEL)]) {
      expect(v.ro && v.en && v.nl).toBeTruthy();
    }
  });
});
