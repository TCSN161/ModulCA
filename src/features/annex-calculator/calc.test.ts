import { describe, expect, it } from "vitest";
import { FINISH_LEVELS, DESIGN_FEE_PERCENTAGE } from "@/shared/types";
import { calculate, routeDocuments, eur, CALC_TYPES } from "./calc";
import { CALC_TEXT, DURATION } from "./text";

describe("annex calculator", () => {
  it("splits the price: project = design fee, execution = modules from the price list", () => {
    const r = calculate({ kind: "summer-kitchen", place: "rural", modules: 1 });
    const basic = FINISH_LEVELS.find((f) => f.id === "basic")!.pricePerModule;
    const premium = FINISH_LEVELS.find((f) => f.id === "premium")!.pricePerModule;
    expect(r.execution.low).toBe(Math.round(basic / 100) * 100);
    expect(r.execution.high).toBe(Math.round(premium / 100) * 100);
    expect(r.project.low).toBe(Math.round((basic * DESIGN_FEE_PERCENTAGE) / 10) * 10);
    expect(r.project.high).toBe(Math.round((premium * DESIGN_FEE_PERCENTAGE) / 10) * 10);
    expect(r.execution.low).toBeLessThan(r.execution.typical);
    expect(r.execution.typical).toBeLessThan(r.execution.high);
  });

  it("the project price is the same share for every route", () => {
    for (const place of ["rural", "urban"] as const) for (const modules of [1, 3]) {
      const r = calculate({ kind: "summer-kitchen", place, modules });
      const std = r.bands.find((b) => b.finish === "standard")!;
      expect(std.designEur / std.modulesEur).toBeCloseTo(DESIGN_FEE_PERCENTAGE);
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
    for (const v of [...Object.values(CALC_TEXT), ...Object.values(DURATION)]) {
      expect(v.ro && v.en && v.nl).toBeTruthy();
    }
  });
});
