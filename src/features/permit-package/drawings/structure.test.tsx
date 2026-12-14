// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ModuleConfig } from "@/features/design/store";
import { SAMPLE_MODULES, SAMPLE_P2, SAMPLE_P2_SUNK, SAMPLE_SUNK_MODULES } from "../sample";
import { SAMPLE_P3, SAMPLE_P3_MODULES } from "../sampleP3";
import { drawingSheets } from "../pdf/DrawingSet";
import { SHARED_WALL_BANDS, wallBandsFit } from "./layers";
import { planSides } from "./sharedPlan";
import { framePosts, frameSpan, joistCentres, wallEnd, wallTimbers } from "./structure";

const mod = (row: number, col: number, walls: Record<string, string>) =>
  ({ ...SAMPLE_MODULES[0], row, col, wallConfigs: { north: "solid", south: "solid", east: "solid", west: "solid", ...walls } }) as ModuleConfig;
const svg = (tree: unknown) => renderToStaticMarkup(<svg>{tree as never}</svg>);

describe("timber structure in the drawings", () => {
  it("one module: four 10 × 10 posts in the frame layer, 2.60 m frames between them", () => {
    const one = [mod(0, 0, {})];
    expect(framePosts(one)).toHaveLength(4);
    expect(framePosts(one)).toContainEqual({ x: 0.15, y: 0.15 });
    expect(framePosts(one)).toContainEqual({ x: 2.85, y: 2.85 });
    const ps = planSides(one).get("0,0")!;
    expect(frameSpan(ps, "north")).toEqual([0.2, 2.8]);
    expect(wallEnd(ps, "west")).toBe("mitre");
  });

  it("a solid wall: two frame sides of 5 cm and five uprights on each face panel (Costin's elevation)", () => {
    const t = wallTimbers(wallBandsFit(), 0.2, 2.8);
    expect(t.filter((x) => x.kind === "frame").map((x) => [x.s0, x.s1])).toEqual([[0.2, 0.25], [2.75, 2.8]]);
    const ext = t.filter((x) => x.kind === "panel" && x.d0 < 0.1);
    expect(ext.map((x) => x.s0)).toEqual([0.4, 0.85, 1.45, 2.05, 2.55]);
    expect(t.filter((x) => x.kind === "panel" && x.d0 > 0.2)).toHaveLength(5);
    for (const x of t) { expect(x.d0).toBeGreaterThanOrEqual(0); expect(x.d1).toBeLessThan(0.25); }
  });

  it("no timber is left inside an opening, and uprights stand on both its sides", () => {
    const t = wallTimbers(wallBandsFit(), 0.2, 2.8, [{ a: 0.9, w: 1.2 }]);
    for (const x of t) expect(x.s1 <= 0.9 || x.s0 >= 2.1).toBe(true);
    expect(t.some((x) => x.kind === "frame" && x.s1 === 0.9)).toBe(true);
    expect(t.some((x) => x.kind === "frame" && x.s0 === 2.1)).toBe(true);
  });

  it("modules side by side share the posts: 6 for two, 8 for an L of three; also where the room is open", () => {
    expect(framePosts([mod(0, 0, {}), mod(0, 1, {})])).toHaveLength(6);
    expect(framePosts([mod(0, 0, {}), mod(0, 1, {}), mod(1, 0, {})])).toHaveLength(8);
    expect(framePosts(SAMPLE_P3_MODULES)).toHaveLength(6);
    expect(wallTimbers(SHARED_WALL_BANDS, 0.2, 2.8).filter((x) => x.kind === "panel")).toHaveLength(10);
  });

  it("joists at most 62.5 cm apart", () => {
    const c = [0.2, ...joistCentres(), 2.8];
    for (let i = 1; i < c.length; i++) expect(c[i] - c[i - 1]).toBeLessThanOrEqual(0.625);
  });
});

describe("detail sheets A-08 and A-09", () => {
  const sheet = (inp: typeof SAMPLE_P2, m: ModuleConfig[], no: string) => svg(drawingSheets(inp, m).find((s) => s.info.number === no)!.tree);
  it("the joint between modules only when there are more", () => {
    expect(sheet(SAMPLE_P2, SAMPLE_MODULES, "A-08")).not.toContain("ÎNTRE MODULE");
    expect(sheet(SAMPLE_P3, SAMPLE_P3_MODULES, "A-08")).toContain("ÎNTRE MODULE");
  });
  it("the base shows the chosen support; the sunk module points to A-07", () => {
    expect(sheet(SAMPLE_P2, SAMPLE_MODULES, "A-09")).toContain("Reazem reglabil");
    expect(sheet(SAMPLE_P2_SUNK, SAMPLE_SUNK_MODULES, "A-09")).toContain("planșa A-07");
    const p = (foundation: string) => ({ ...SAMPLE_P3, project: { ...SAMPLE_P3.project, foundation } }) as typeof SAMPLE_P3;
    expect(sheet(p("screw-piles"), SAMPLE_P3_MODULES, "A-09")).toContain("Pilot metalic");
    expect(sheet(p("concrete"), SAMPLE_P3_MODULES, "A-09")).toContain("Radier de beton");
  });
  it("always says that the engineer confirms", () => {
    for (const no of ["A-08", "A-09"]) expect(sheet(SAMPLE_P2, SAMPLE_MODULES, no)).toContain("de confirmat de inginer");
  });
});
