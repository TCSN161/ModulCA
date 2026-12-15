/**
 * 1.08 — gazebos and terraces in the permit sheets (Costin, 15 Dec 2026): a
 * terrace is a module without walls; under a roof its open sides have posts,
 * 5 × 10 frame sides and a 10 × 10 top beam, without a roof it is only its
 * floor. Closed projects never reach this code (singleModuleFingerprint and
 * sharedWallsDrawings pin them).
 */
// @vitest-environment node
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { SAMPLE_MODULES, SAMPLE_P2 } from "../sample";
import { SAMPLE_P3, SAMPLE_P3_MODULES } from "../sampleP3";
import { buildProjectData } from "../projectData";
import { drawingSheets } from "../pdf/DrawingSet";
import { Axonometry } from "./axonometry";
import { facadeSlots } from "./elevationOpen";
import { insulationLineRo, openCells } from "./openModules";

type Walls = Record<WallSide, string>;
const mod = (row: number, col: number, walls: Walls, extra: Partial<ModuleConfig> = {}) =>
  ({ ...SAMPLE_MODULES[0], row, col, wallConfigs: walls, ...extra }) as ModuleConfig;
const OPEN_SIDES = { north: "none", south: "none", east: "none", west: "none" };
const room = mod(0, 0, { north: "solid", south: "door", east: "window", west: "solid" });
const terrace = (roof: boolean) => mod(1, 0, { ...OPEN_SIDES, north: "shared" }, { moduleType: "terrace", label: "TERRACE", terraceRoof: roof || undefined });

const GAZEBO = [mod(0, 0, OPEN_SIDES, { moduleType: "gazebo", label: "GAZEBO" })];
const COVERED = [room, terrace(true)];
const UNCOVERED = [room, terrace(false)];

const inputs = (modules: ModuleConfig[]) => ({ ...SAMPLE_P2, project: buildProjectData(modules, { projectNo: "T", projectTitle: "T", date: "2026-12-15" }) });
const sheets = (modules: ModuleConfig[], inp = inputs(modules)) =>
  Object.fromEntries(drawingSheets(inp, modules).map((s) => [s.info.number, renderToStaticMarkup(<svg>{s.tree as never}</svg>)]));
const axo = (modules: ModuleConfig[]) =>
  renderToStaticMarkup(<svg><Axonometry modules={modules} project={inputs(modules).project} view="se" x={0} y={0} w={100} h={80} /></svg>);
const count = (s: string, needle: string) => s.split(needle).length - 1;
const WALL_LEGEND = "PERETE 25 cm";
const CUT_TIMBER = /fill="#E6C28C"/g; // a frame member cut across (TimberMark)

describe("1.08 a lone gazebo", () => {
  const s = sheets(GAZEBO);
  it("section: posts, frame sides and the cut top beams, no wall and no wall legend", () => {
    expect(s["A-03"]).toContain('data-open="section"');
    expect(s["A-03"]).not.toContain(WALL_LEGEND);
    expect(s["A-03"]).toContain("ACOPERIȘ (de sus în jos)");
    // two seen posts (west corners), the two cut top beams of the north and south sides
    expect(count(s["A-03"], 'fill="#D9A866"')).toBe(2);
    expect(s["A-03"].match(CUT_TIMBER)!.length).toBeGreaterThanOrEqual(4);
    expect(s["A-03"]).not.toContain("pereți —");
  });
  it("façades: an open portal on every side, no boarded wall, no joinery note", () => {
    expect(count(s["A-04"], 'data-testid="open-portal"')).toBe(2);
    expect(count(s["A-05"], 'data-testid="open-portal"')).toBe(2);
    expect(s["A-04"]).not.toContain("Tâmplărie");
    expect(s["A-04"]).toContain("fără pereți");
  });
  it("roof plan: one covered module with its gutter; plan: no wall legend", () => {
    expect(s["A-06"]).toContain('data-open="roof"');
    expect(s["A-06"]).toContain("jgheab semirotund");
    expect(s["A-06"]).not.toContain("terasă fără acoperiș");
    expect(s["A-01"]).not.toContain("Perete exterior 25 cm");
    expect(s["A-01"]).toContain("Structură din lemn, fără pereți");
  });
  it("axonometry: the floor, four posts and four top beams under the roof", () => {
    const a = axo(GAZEBO);
    expect(a).toContain('data-open="axo"');
    expect(count(a, 'fill="#C9A77A"')).toBe(2); // the floor: front face and top
    expect(count(a, 'fill="#8E6234"')).toBe(8); // side face of 4 posts + 4 beams
  });
  it("insulation names only floor and roof", () => {
    expect(insulationLineRo(GAZEBO)).not.toMatch(/pereți/);
    expect(insulationLineRo(GAZEBO)).toMatch(/pardoseală — .*; acoperiș — /);
  });
});

describe("1.08 a house with a covered terrace", () => {
  const s = sheets(COVERED);
  it("the terrace's open sides have posts; its side to the house is the house's wall", () => {
    const t = openCells(COVERED).get("1,0")!;
    expect(t.look).toEqual({ north: "house", south: "portal", east: "portal", west: "portal" });
  });
  it("section: the house walls stay, the terrace is cut through its top beam under one roof", () => {
    expect(s["A-03"]).toContain(WALL_LEGEND);
    expect(s["A-03"]).toContain('data-open="section"');
    expect(count(s["A-03"], 'fill="#D9A866"')).toBe(1); // the terrace's south-west post; the other stands in the house wall
    expect(s["A-03"]).toContain("jgheab Ø125");
  });
  it("façades: the south shows only the terrace's portal, east and west the house wall beside it", () => {
    expect(facadeSlots(COVERED, "south")).toMatchObject([{ wall: room, front: [COVERED[1]], roofed: true }]);
    expect(count(s["A-04"], 'data-testid="open-portal"')).toBe(1);
    expect(count(s["A-05"], 'data-testid="open-portal"')).toBe(2);
    expect(s["A-04"]).toContain("Tâmplărie");
  });
  it("roof plan: the roof covers both modules, no deck drawn", () => {
    expect(s["A-06"]).not.toContain("terasă fără acoperiș");
    expect(s["A-06"]).toContain("Acoperiș, de sus în jos");
  });
});

describe("1.08 a house with a terrace without a roof", () => {
  const s = sheets(UNCOVERED);
  it("section: roof and gutter only over the house, nothing above the deck", () => {
    expect(count(s["A-03"], 'fill="#D9A866"')).toBe(0);
    expect(s["A-03"]).toContain("Terasa fără acoperiș are doar pardoseala");
    expect(facadeSlots(UNCOVERED, "east").map((x) => x.roofed)).toEqual([true, false]);
  });
  it("façades: no portal, the deck in front of the house", () => {
    expect(s["A-04"]).not.toContain('data-testid="open-portal"');
    expect(s["A-05"]).not.toContain('data-testid="open-portal"');
    expect(s["A-04"]).toContain('data-open="elevation"');
  });
  it("roof plan: the deck dashed, the roof over the house only", () => {
    expect(s["A-06"]).toContain("terasă fără acoperiș");
    expect(s["A-06"]).toContain("Terasa fără acoperiș (linie întreruptă)");
  });
  it("axonometry: the deck has no posts", () => {
    expect(count(axo(UNCOVERED), 'fill="#8E6234"')).toBe(0);
  });
});

describe("1.08 closed projects are untouched", () => {
  it("no open-module drawing reaches a project of rooms", () => {
    for (const [inp, mods] of [[SAMPLE_P2, SAMPLE_MODULES], [SAMPLE_P3, SAMPLE_P3_MODULES]] as const) {
      const all = Object.values(sheets(mods as ModuleConfig[], inp)).join("") + axo(mods as ModuleConfig[]);
      expect(all).not.toContain("data-open");
    }
  });
});
