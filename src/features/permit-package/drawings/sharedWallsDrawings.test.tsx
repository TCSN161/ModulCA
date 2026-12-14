/**
 * 5.33e — multi-module permit drawings on the 2.75 m pitch with ONE shared
 * wall between neighbours (design/sharedWalls.ts). Single modules are pinned
 * by singleModuleFingerprint.test.tsx.
 */
// @vitest-environment node
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { SAMPLE_MODULES, SAMPLE_P2 } from "../sample";
import { SAMPLE_P3, SAMPLE_P3_MODULES } from "../sampleP3";
import { buildProjectData } from "../projectData";
import { siteLayoutFor } from "../sitePlan";
import { electricalLayout } from "../electrical";
import { memoriuP2 } from "../memoriu";
import { drawingSheets } from "../pdf/DrawingSet";
import { facadeWidth, footprintM, openings, sectionCut, setScale, supportLine, supports } from "./geometry";
import { SHARED_WALL_BANDS } from "./layers";
import { axisPositions, nodePosts, planSides, sharedSpan, wallBreaks } from "./sharedPlan";
import { moduleOpenings } from "./planFloor";

type Walls = Record<WallSide, string>;
const mod = (row: number, col: number, walls: Walls, extra: Partial<ModuleConfig> = {}) =>
  ({ ...SAMPLE_MODULES[0], row, col, wallConfigs: walls, ...extra }) as ModuleConfig;

/** Two closed rooms in a row with a solid wall between them. */
const TWO = [
  mod(0, 0, { north: "solid", south: "door", east: "solid", west: "window" }),
  mod(0, 1, { north: "window", south: "window", east: "window", west: "solid" }),
];
/** 2 × 2, all inner walls solid. */
const GRID = [
  mod(0, 0, { north: "solid", south: "solid", east: "solid", west: "solid" }),
  mod(0, 1, { north: "solid", south: "solid", east: "solid", west: "solid" }),
  mod(1, 0, { north: "solid", south: "door", east: "solid", west: "solid" }),
  mod(1, 1, { north: "solid", south: "solid", east: "solid", west: "solid" }),
];
const svg = (tree: unknown) => renderToStaticMarkup(<svg>{tree as never}</svg>);
const sheet = (inp: typeof SAMPLE_P2, modules: ModuleConfig[], no: string) => drawingSheets(inp, modules).find((s) => s.info.number === no)!;
const inputs = (modules: ModuleConfig[]) => ({ ...SAMPLE_P2, project: buildProjectData(modules, { projectNo: "T", projectTitle: "T", date: "2026-12-11" }) });

describe("5.33e geometry on the 2.75 m pitch", () => {
  it("footprint and façades: n × 2.75 + 0.25 (2 → 5.75, 3 → 8.50)", () => {
    expect(footprintM(TWO)).toEqual({ w: 5.75, d: 3 });
    expect(footprintM(GRID)).toEqual({ w: 5.75, d: 5.75 });
    expect(facadeWidth(TWO, "south")).toBe(5.75);
    expect(facadeWidth([...TWO, mod(0, 2, TWO[1].wallConfigs as Walls)], "north")).toBe(8.5);
  });
  it("scale from the real extent: 2 modules 1:50, 3 in a row 1:100 (8.50 m > 7.50)", () => {
    expect(setScale({ gridCols: 2, gridRows: 1 })).toBe(50);
    expect(setScale({ gridCols: 3, gridRows: 1 })).toBe(100);
  });
  it("openings of the second module sit 2.75 m further, not 3.00", () => {
    const south = openings(TWO, "south", SAMPLE_P2.project);
    const win = south.find((o) => o.kind === "window")!;
    expect(win.x).toBeCloseTo(2.75 + 1.5 - 0.6, 6);
  });
  it("section A-A through the second column: centre at 2.75 + 1.50", () => {
    const tw = [TWO[0], { ...TWO[1] }].map((m) => ({ ...m, wallConfigs: { ...m.wallConfigs, south: "window" } }) as ModuleConfig);
    expect(sectionCut([...tw, mod(0, 2, TWO[1].wallConfigs as Walls)])).toEqual({ col: 1, x: 4.25 });
  });
  it("supports: one line on the shared axis (2.875), 15 under two modules", () => {
    expect(supportLine(1)).toEqual([0.2, 1.5, 2.8]);
    expect(supportLine(2)).toEqual([0.2, 1.5, 2.875, 4.25, 5.55]);
    expect(supports(TWO, "pads")).toHaveLength(15);
    expect(supports(GRID, "pads")).toHaveLength(25);
  });
});

describe("5.33e shared walls drawn once", () => {
  it("the solid wall between two rooms: one owner (the west module), symmetric 7.5 | 10 | 7.5", () => {
    const s = planSides(TWO);
    expect(s.get("0,0")!.shared).toEqual(["east"]);
    expect(s.get("0,1")!.shared).toEqual([]);
    expect(s.get("0,1")!.ext).not.toContain("west");
    expect(sharedSpan(s.get("0,0")!, "east")).toEqual([0.25, 2.75]);
    const m = SHARED_WALL_BANDS.map((b) => b.m);
    expect(m.reduce((a, b) => a + b, 0)).toBeCloseTo(0.25, 9);
    expect(m.slice(0, 3).reduce((a, b) => a + b, 0)).toBeCloseTo(0.075, 9);
    expect(SHARED_WALL_BANDS[3]).toMatchObject({ kind: "frame", zone: "cadru" });
    expect(m[3]).toBeCloseTo(0.1, 9);
    expect(SHARED_WALL_BANDS.some((b) => b.kind === "cladding")).toBe(false);
  });
  it("an interior door written on both modules is ONE door, drawn by its owner", () => {
    const both = [
      mod(0, 0, { north: "solid", south: "solid", east: "door", west: "solid" }),
      mod(0, 1, { north: "solid", south: "solid", east: "solid", west: "door" }),
    ];
    const s = planSides(both);
    const doors = both.flatMap((m) => moduleOpenings(m).filter((o) => s.get(`${m.row},${m.col}`)!.shared.includes(o.side)));
    expect(doors).toHaveLength(1);
  });
  it("posts 10 × 10: on the exterior frame line at the façade, on the axis at a 4-way node", () => {
    expect(nodePosts(TWO)).toEqual([{ x: 2.875, y: 0.15 }, { x: 2.875, y: 2.85 }]);
    const g = nodePosts(GRID);
    expect(g).toContainEqual({ x: 2.875, y: 2.875 });
    expect(g).toHaveLength(5); // 4 T nodes on the façades + the centre
    expect(nodePosts(SAMPLE_MODULES)).toEqual([]);
  });
  it("open joint (one room, the P3 sample): no wall, no post, the axis dashed", () => {
    const s = planSides(SAMPLE_P3_MODULES);
    expect(s.get("0,0")!.open).toEqual(["east"]);
    expect(s.get("0,0")!.shared).toEqual([]);
    expect(nodePosts(SAMPLE_P3_MODULES)).toEqual([]);
  });
  it("axes and wall chain: 0 · 2.875 · 5.75 and 25 | 250 | 25 | 250 | 25", () => {
    expect(axisPositions(1)).toEqual([0, 3]);
    expect(axisPositions(2)).toEqual([0, 2.875, 5.75]);
    expect(wallBreaks(2)).toEqual([0, 0.25, 2.75, 3, 5.5, 5.75]);
  });
});

describe("5.33e sheets of a two-module package", () => {
  it("A-01 plan dimensions say 575 (never 600) and the note explains the shared wall", () => {
    const a01 = svg(sheet(inputs(TWO), TWO, "A-01").tree);
    expect(a01).toContain(">575<");
    expect(a01).not.toContain(">600<");
    expect(a01).toContain("Perete comun între module 25 cm");
    expect(a01).toContain("stâlpi 10×10 la colțuri și noduri");
  });
  it("P3 sample (open plan, 2 medium modules): every sheet uses 5.75 m", () => {
    expect(SAMPLE_P3.project.builtAreaM2).toBe(17.25);
    for (const no of ["A-01", "A-02", "A-04", "A-06"]) {
      const s = svg(sheet(SAMPLE_P3, SAMPLE_P3_MODULES, no).tree);
      expect(s, no).toContain(">575<");
      expect(s, no).not.toContain(">600<");
    }
    expect(siteLayoutFor(SAMPLE_P3).annex.w).toBe(5.75);
  });
  it("A-03 section across two rows cuts the shared wall once", () => {
    const col = [
      mod(0, 0, { north: "solid", south: "solid", east: "solid", west: "solid" }),
      mod(1, 0, { north: "solid", south: "door", east: "solid", west: "solid" }),
    ];
    const open = col.map((m, i) => ({ ...m, wallConfigs: { ...m.wallConfigs, [i ? "north" : "south"]: "shared" } }) as ModuleConfig);
    const solid = svg(sheet(inputs(col), col, "A-03").tree);
    const none = svg(sheet(inputs(open), open, "A-03").tree);
    expect(solid.length).toBeGreaterThan(none.length);
    // the cut shared wall sits 2.75 m from the north face (25 cm, symmetric bands), drawn once
    expect(solid.match(/fill="#E9E9E9"/g)!.length - none.match(/fill="#E9E9E9"/g)!.length).toBe(2);
  });
  it("electrical points of the second module on the pitch", () => {
    const lights = electricalLayout(TWO).points.filter((p) => p.kind === "light").map((p) => p.x).sort();
    expect(lights).toEqual([1.5, 4.25]);
  });
  it("written part: dimensions in plan 5,75 × 3,00 m", () => {
    const text = JSON.stringify(memoriuP2(SAMPLE_P3));
    expect(text).toContain("5,75 × 3,00 m");
    expect(text).not.toContain("6,00 × 3,00");
  });
});
