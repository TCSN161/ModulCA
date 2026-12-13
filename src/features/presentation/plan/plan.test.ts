/** 8.05: floor plan and site sketch of the presentation. */
import { describe, expect, it } from "vitest";
import { pricedSides } from "@/features/design/sharedWalls";
import { generateDesign } from "@/features/wizard/generator";
import type { ModuleConfig } from "@/features/design/store";
import { presentationT } from "../i18n";
import { countOpenings } from "../hooks/openings";
import { floorPlanDrawing, houseSize } from "./floorPlan";
import { planText, siteText } from "./planTexts";
import { plotAreaM2, sitePlanDrawing } from "./sitePlan";
import type { Drawing } from "./shapes";

const { modules } = generateDesign({
  householdSize: 4, bedroomsRequested: 3, targetModuleCount: 12, budgetLevel: "moderate", stylePreference: "scandinavian", floors: 1, wantsTerrace: true,
});
const t = presentationT("ro");
const words = (d: Drawing) => d.shapes.flatMap((s) => (s.k === "text" ? [s.text] : []));
/** 30 × 40 m plot in Cluj */
const LAT = 46.77, dLat = 40 / 111_320, dLng = 30 / (111_320 * Math.cos((LAT * Math.PI) / 180));
const plot = [{ lat: LAT, lng: 23.6 }, { lat: LAT, lng: 23.6 + dLng }, { lat: LAT - dLat, lng: 23.6 + dLng }, { lat: LAT - dLat, lng: 23.6 }];

describe("floor plan drawing", () => {
  const d = floorPlanDrawing(modules, planText(t));

  it("names every room in the presentation's language and gives the outside size", () => {
    for (const m of modules) expect(words(d)).toContain(t.room(m));
    expect(words(d)).toContain("Dormitor 2");
    const s = houseSize(modules);
    expect(words(d)).toContain(planText(t).metres(s.w));
    expect((s.w - 3) % 2.75).toBeCloseTo(0);
  });

  it("draws every door once (one swing per priced door)", () => {
    const doors = pricedSides(modules.filter((m) => m.moduleType !== "terrace")).filter((p) => p.type === "door").length;
    expect(doors).toBeGreaterThan(4);
    expect(d.shapes.filter((s) => s.k === "path").length).toBe(doors);
  });

  it("keeps everything inside the drawing's box", () => {
    const [x, y, w, h] = d.box;
    for (const s of d.shapes) if (s.k === "poly") for (const [px, py] of s.pts) {
      expect(px).toBeGreaterThanOrEqual(x); expect(px).toBeLessThanOrEqual(x + w);
      expect(py).toBeGreaterThanOrEqual(y); expect(py).toBeLessThanOrEqual(y + h);
    }
  });
});

describe("site sketch", () => {
  it("real plot area, side lengths, house in the middle", () => {
    expect(plotAreaM2(plot)).toBe(1200);
    const d = sitePlanDrawing(modules, plot, 0, siteText(t));
    expect(words(d)).toEqual(expect.arrayContaining(["30 m", "40 m", "Teren", "Casă"]));
    const house = d.shapes.flatMap((s) => (s.k === "poly" && s.fill === "#C8956C" ? s.pts : []));
    const xs = house.map((p) => p[0]), ys = house.map((p) => p[1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(houseSize(modules).w);
    expect(Math.abs(Math.max(...xs) + Math.min(...xs))).toBeLessThan(3);
    expect(Math.min(...ys)).toBeGreaterThan(-20);
  });
  it("turns the house counter-clockwise like the Land step", () => {
    const one = [{ row: 0, col: 0 }, { row: 0, col: 1 }].map((c) => ({ ...modules[0], ...c, moduleType: "bedroom" })) as ModuleConfig[];
    const d = sitePlanDrawing(one, plot, 90, siteText(t));
    const [west, east] = d.shapes.flatMap((s) => (s.k === "poly" && s.fill === "#C8956C" ? [s.pts.reduce((a, p) => a + p[1], 0) / 4] : []));
    expect(east).toBeLessThan(west); // the eastern module ends up north
  });
  it("no plot: only the house", () => {
    expect(plotAreaM2([])).toBe(0);
    expect(words(sitePlanDrawing(modules, [], 0, siteText(t)))).not.toContain("Teren");
  });
});

it("cost line: doors and windows counted once per wall", () => {
  const o = countOpenings(modules);
  expect(o.doors).toBeGreaterThan(0);
  expect(o.windows).toBeGreaterThan(0);
  expect(t("cost.wallUpgrades", o)).toMatch(/^Uși, ferestre și deschideri \(\d+ (de )?uși, \d+ (de )?ferestre\)$/);
});
