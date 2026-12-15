/**
 * Pure geometry for the P2 drawing set: scale, vertical build-up, supports
 * per foundation variant, openings per façade. Metres unless noted.
 * Draft values (R10 §2, moduleHeight.ts), not checked by an engineer.
 */
import { heightSpec, isSunk } from "@/features/design/annex/moduleHeight";
import type { ModuleConfig, WallSide, WallType } from "@/features/design/store";
import { doorCentreM, resolveDoor } from "@/features/design/door";
import { withHouseDoors } from "@/features/design/houseDoors";
import type { FoundationVariant, PackageLevel, ProjectData } from "../types";
import { MODULE_EXT_M } from "../projectData";
import { FLAT_ROOF_M, FLOOR_CASSETTE_M, GROUND_GAP_M, MODULE_WALL_M } from "@/features/design/specs/moduleSpec";
import { GRID_PITCH_M, rowLength } from "@/features/design/sharedWalls";

/**
 * 5.33e: modules sit on the 2.75 m pitch (one shared wall on the grid axis,
 * sharedWalls.ts); every module keeps its 3.00 m box, so a single module is
 * drawn exactly as before. `PITCH_M` = 2.75, `spanM(n)` = n × 2.75 + 0.25.
 */
export const PITCH_M = GRID_PITCH_M;
export const spanM = rowLength;
/** Centre of a shared wall from the module edge, m (frame on the axis): 0.125. */
export const SHARED_AXIS_M = MODULE_WALL_M / 2;

/** North-west corner of a module in footprint metres (from the north-west corner of the bounding box). */
export function moduleXY(m: Pick<ModuleConfig, "row" | "col">, b: { minRow: number; minCol: number }): { x: number; y: number } {
  return { x: Math.round((m.col - b.minCol) * PITCH_M * 1e6) / 1e6, y: Math.round((m.row - b.minRow) * PITCH_M * 1e6) / 1e6 };
}

/** Outside size of the footprint (bounding box), m: one module 3.00 × 3.00, two in a row 5.75 × 3.00. */
export function footprintM(modules: ModuleConfig[]): { w: number; d: number } {
  if (!modules.length) return { w: 0, d: 0 };
  const b = gridBox(modules);
  return { w: spanM(b.maxCol - b.minCol + 1), d: spanM(b.maxRow - b.minRow + 1) };
}

/** Modules in a run of `lengthM` (façade / section): 3.00 → 1, 5.75 → 2. */
export const runCount = (lengthM: number) => Math.max(1, Math.round((lengthM - MODULE_WALL_M) / PITCH_M));

/**
 * Support lines along a run of n modules, m from its start: 0.20 in from an
 * outer edge, 1.50 in the middle of each module, and ONE line on the axis of
 * each shared wall (2.875 for two modules). One module: 0.20 · 1.50 · 2.80.
 */
export function supportLine(n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const o = i * PITCH_M;
    out.push(i === 0 ? 0.2 : o + SHARED_AXIS_M, o + MODULE_EXT_M / 2);
    if (i === n - 1) out.push(o + MODULE_EXT_M - 0.2);
  }
  return out.map((v) => Math.round(v * 1000) / 1000);
}

/**
 * Scale denominator for the whole set.
 * P3 / P4 (notification, permit): always 1:50 — CATUC Anexa 3 asks the
 * plans at 1:50, and the architect signs them.
 * P0–P2: the legal text sets no scale, so the drawing stays ~120 mm on A3:
 * a one-module annex (3 m) at 1:25 (the reused plan's texts stay readable),
 * up to 7.5 m at 1:50, larger at 1:100.
 */
export function setScale(p: Pick<ProjectData, "gridCols" | "gridRows">, level: PackageLevel = "P2"): number {
  if (level === "P3" || level === "P4") return 50;
  const extent = spanM(Math.max(p.gridCols, p.gridRows));
  if (extent <= 3.5) return 25;
  if (extent <= 7.5) return 50;
  return 100;
}

/** Real metres → paper millimetres at 1:denom. */
export const paper = (m: number, denom: number) => (m * 1000) / denom;

export const WALL_M = MODULE_WALL_M; // 5.18: one source (specs/moduleSpec.ts)

export interface BuildUp {
  /** Ground → underside of the floor cassette (supports zone); negative when sunk (5.28). */
  groundGap: number;
  /** 5.28: sunk low module in a drained gravel dish (sunkBase.ts). */
  sunk: boolean;
  floor: number;
  clear: number;
  roof: number;
  total: number;
  /** Levels relative to ±0,00 = finished floor. */
  groundLevel: number;
  topLevel: number;
}

/**
 * Vertical build-up from the one stack in moduleHeight.ts (5.23): 0.15 gap +
 * 0.25 floor + clear (1.90 / 2.40 / 2.70) + 0.20 flat roof = 2.50 / 3.00 / 3.30 m.
 * Pads and screw piles leave 0.15 m under the floor; a concrete slab 0.10 m.
 * 5.28 sunk: the cassette underside is 0.15 m BELOW the natural ground
 * (groundGap −0.15 → ground at −0.10 under the finished floor, top +2.50).
 */
export function buildUp(p: Pick<ProjectData, "heightVariant" | "foundation">): BuildUp {
  const h = heightSpec(p.heightVariant);
  const sunk = isSunk(p.heightVariant) && p.foundation !== "concrete";
  const groundGap = sunk ? h.baseM : p.foundation === "concrete" ? 0.1 : GROUND_GAP_M; // piles are cut to the same level as pads
  const floor = FLOOR_CASSETTE_M;
  const roof = FLAT_ROOF_M;
  const total = Math.round((groundGap + floor + h.clearM + roof) * 100) / 100;
  return {
    groundGap, sunk, floor, clear: h.clearM, roof, total,
    groundLevel: -(groundGap + floor),
    topLevel: Math.round((h.clearM + roof) * 100) / 100,
  };
}

/** Bounding box of the modules in grid units. */
export function gridBox(modules: ModuleConfig[]) {
  const rows = modules.map((m) => m.row);
  const cols = modules.map((m) => m.col);
  return { minRow: Math.min(...rows), maxRow: Math.max(...rows), minCol: Math.min(...cols), maxCol: Math.max(...cols) };
}

export interface Support {
  /** Centre, m, from the north-west corner of the footprint. */
  x: number;
  y: number;
}

/**
 * Point supports under every module: a 3 × 3 grid, 0.20 m in from the edge
 * (≤ 1.30 m spacing). 5.33e: under a shared wall ONE line on its axis
 * (0.125 from the module edge), used by both modules.
 * Concrete variant has no point supports (raft drawn as one slab).
 */
export function supports(modules: ModuleConfig[], f: FoundationVariant): Support[] {
  if (f === "concrete" || modules.length === 0) return [];
  const b = gridBox(modules);
  const seen = new Set<string>();
  const out: Support[] = [];
  const at = new Set(modules.map((m) => `${m.row},${m.col}`));
  const has = (r: number, c: number) => at.has(`${r},${c}`);
  const offs = (before: boolean, after: boolean) =>
    [before ? SHARED_AXIS_M : 0.2, MODULE_EXT_M / 2, after ? MODULE_EXT_M - SHARED_AXIS_M : MODULE_EXT_M - 0.2];
  for (const m of modules) {
    const { x: ox, y: oy } = moduleXY(m, b);
    const xs = offs(has(m.row, m.col - 1), has(m.row, m.col + 1));
    const ys = offs(has(m.row - 1, m.col), has(m.row + 1, m.col));
    for (const dx of xs) for (const dy of ys) {
      const x = Math.round((ox + dx) * 1000) / 1000;
      const y = Math.round((oy + dy) * 1000) / 1000;
      const k = `${x},${y}`;
      if (!seen.has(k)) { seen.add(k); out.push({ x, y }); }
    }
  }
  return out;
}

export interface Opening {
  kind: "door" | "window";
  /** Left edge from the façade's left end as seen from outside, m. */
  x: number;
  width: number;
  /** Sill and head above finished floor, m. */
  sill: number;
  head: number;
  /** 5.27 A7: hinge side as seen from outside (the dashed opening lines meet there). */
  hinge: "left" | "right";
}

/**
 * 5.29: door centre offset from the middle of the wall, m, along the grid axis
 * (x west → east for north / south walls, z north → south for east / west).
 * From the module's door data (door.ts), the same the app plan and 3D read.
 */
export function doorOffset(m: ModuleConfig, side: WallSide): number {
  return doorCentreM(side, resolveDoor(m, side).position, MODULE_EXT_M) - MODULE_EXT_M / 2;
}

/** Façade seen from outside: which modules face it and in which order (left → right). */
export function facadeModules(modules: ModuleConfig[], side: WallSide): ModuleConfig[] {
  const b = gridBox(modules);
  const edge = (m: ModuleConfig) =>
    side === "north" ? m.row === b.minRow : side === "south" ? m.row === b.maxRow : side === "west" ? m.col === b.minCol : m.col === b.maxCol;
  const order = (m: ModuleConfig) =>
    side === "south" ? m.col : side === "north" ? -m.col : side === "east" ? -m.row : m.row;
  return modules.filter(edge).sort((a, c) => order(a) - order(c));
}

/** Façade width, m. */
export function facadeWidth(modules: ModuleConfig[], side: WallSide): number {
  const b = gridBox(modules);
  const n = side === "north" || side === "south" ? b.maxCol - b.minCol + 1 : b.maxRow - b.minRow + 1;
  return spanM(n);
}

export function openings(modules: ModuleConfig[], side: WallSide, p: Pick<ProjectData, "heightVariant">): Opening[] {
  const b = gridBox(modules);
  const horizontal = side === "north" || side === "south";
  const total = facadeWidth(modules, side);
  return facadeModules(withHouseDoors(modules), side).flatMap((m) => {
    const o = openingOf(m, side, horizontal ? m.col - b.minCol : m.row - b.minRow, total, p);
    return o ? [o] : [];
  });
}

/** The door or window of one module's side, seen from outside; `idx` = its place along a façade `total` m long. */
export function openingOf(m: ModuleConfig, side: WallSide, idx: number, total: number, p: Pick<ProjectData, "heightVariant">): Opening | null {
  const h = heightSpec(p.heightVariant);
  const wt: WallType = m.wallConfigs?.[side] ?? "solid";
  if (wt !== "door" && wt !== "window") return null;
  const fromWestOrNorth = idx * PITCH_M;
  const width = wt === "door" ? 0.9 : 1.2;
  const off = wt === "door" ? doorOffset(m, side) : 0;
  const centre = fromWestOrNorth + MODULE_EXT_M / 2 + off;
  // Seen from outside: south and west run with the grid, north and east mirrored.
  const withGrid = side === "south" || side === "west";
  const c = withGrid ? centre : total - centre;
  // Doors: the door data's hinge (already seen from outside); windows: grid-start side.
  const hinge: Opening["hinge"] = wt === "door" ? resolveDoor(m, side).hinge : withGrid ? "left" : "right";
  return {
    kind: wt,
    x: Math.round((c - width / 2) * 100) / 100,
    width,
    sill: wt === "door" ? 0 : Math.max(0.6, Math.round((h.windowTopM - 1.0) * 100) / 100),
    head: wt === "door" ? h.doorM : h.windowTopM,
    hinge,
  };
}

export const SIDE_RO: Record<WallSide, string> = { north: "Nord", south: "Sud", east: "Est", west: "Vest" };

/**
 * 5.27 (A9): entrance steps from the ground to ±0,00 (finished floor), risers
 * ≤ 20 cm. Ground at −0,40 → one tread at −0,20. 5.28: the sunk module has
 * its floor only +0,10 above the natural ground → no step, a door grating
 * over the gravel strip instead (sunkBase.ts), so no treads.
 */
export function entranceSteps(bu: Pick<BuildUp, "groundLevel"> & { sunk?: boolean }): { risers: number; riser: number; treads: number[]; depth: number; extraWidth: number } {
  if (bu.sunk) return { risers: 0, riser: 0, treads: [], depth: 0.35, extraWidth: 0.3 };
  const drop = -bu.groundLevel;
  const risers = Math.max(1, Math.ceil(drop / 0.2 - 1e-6));
  const riser = drop / risers;
  const treads = Array.from({ length: risers - 1 }, (_, i) => Math.round(-(i + 1) * riser * 100) / 100);
  return { risers, riser, treads, depth: 0.35, extraWidth: 0.3 };
}

/**
 * 5.27 (A5): section A-A runs north–south (looking west) so it shows the roof
 * fall towards the north gutter; it cuts through the south door when there is
 * one (A9: the step), else through the middle column. x = m from the west edge.
 */
export function sectionCut(modules: ModuleConfig[]): { col: number; x: number } {
  const b = gridBox(modules);
  const door = withHouseDoors(modules).find((m) => m.row === b.maxRow && m.wallConfigs?.south === "door");
  if (door) {
    const col = door.col - b.minCol;
    return { col, x: Math.round((col * PITCH_M + MODULE_EXT_M / 2 + doorOffset(door, "south")) * 100) / 100 };
  }
  const col = Math.floor((b.maxCol - b.minCol) / 2);
  return { col, x: Math.round((col * PITCH_M + MODULE_EXT_M / 2) * 100) / 100 };
}

/** 5.27 (A5): downpipes on the north gutter: one up to 6 m of gutter, two beyond (at the ends). */
export function downpipeCount(modules: ModuleConfig[]): number {
  return facadeWidth(modules, "north") > 6 ? 2 : 1;
}
