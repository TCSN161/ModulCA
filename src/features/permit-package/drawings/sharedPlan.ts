/**
 * 5.33e — the shared-wall rule (design/sharedWalls.ts) turned into plan
 * geometry for the permit drawings: which sides of a module are drawn as
 * exterior walls, which shared wall it draws (the owner only, once), where
 * the open joints are, and the axes (posts and frames: structure.tsx). Footprint
 * metres from the north-west corner of the bounding box. A single module
 * has only exterior sides, so its drawings are unchanged.
 */
import { deriveWalls, type ModuleWalls } from "@/features/design/sharedWalls";
import { cellKey } from "@/features/design/houseWalls";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { MODULE_EXT_M } from "../projectData";
import { PITCH_M, SHARED_AXIS_M, spanM, WALL_M } from "./geometry";

const SIDES: WallSide[] = ["north", "south", "east", "west"];

export interface PlanSides {
  walls: ModuleWalls;
  /** Exterior walls this module draws (as before: not where its own type is "none"). */
  ext: WallSide[];
  /** Shared walls this module draws (it is the owner). */
  shared: WallSide[];
  /** Open joints (same room) this module marks: south / east only, so each joint once. */
  open: WallSide[];
}

export function planSides(modules: ModuleConfig[]): Map<string, PlanSides> {
  const all = deriveWalls(modules);
  const out = new Map<string, PlanSides>();
  for (const m of modules) {
    const walls = all.get(cellKey(m.row, m.col))!;
    out.set(cellKey(m.row, m.col), {
      walls,
      ext: SIDES.filter((s) => walls[s].role === "exterior" && walls[s].draws && m.wallConfigs?.[s] !== "none"),
      shared: SIDES.filter((s) => walls[s].role === "shared" && walls[s].draws),
      open: SIDES.filter((s) => walls[s].role === "open" && (s === "south" || s === "east") && walls[s].neighbour),
    });
  }
  return out;
}

/** Some wall (exterior or shared, whoever draws it) closes this side. */
export const closedSide = (ps: PlanSides, s: WallSide) => ps.ext.includes(s) || ps.walls[s].role === "shared";

/**
 * Span of a shared wall along its own direction, m from the module's
 * west / north edge. Shared walls stop at the inner face of an exterior
 * wall; a north–south shared wall also stops at an east–west wall (shared
 * or exterior), so east–west walls run through the nodes.
 */
export function sharedSpan(ps: PlanSides, side: WallSide): [number, number] {
  const horizontal = side === "north" || side === "south";
  const [a, b]: WallSide[] = horizontal ? ["west", "east"] : ["north", "south"];
  const stop = (s: WallSide) => (horizontal ? ps.ext.includes(s) : closedSide(ps, s));
  return [stop(a) ? WALL_M : 0, stop(b) ? MODULE_EXT_M - WALL_M : MODULE_EXT_M];
}

/**
 * Grid axes of a run of n modules, m: the outer faces at both ends (as for
 * one module: 0 and 3.00) and the axis of each shared wall between them.
 * Two modules: 0 · 2.875 · 5.75.
 */
export function axisPositions(n: number): number[] {
  return Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i === n ? spanM(n) : Math.round((i * PITCH_M + SHARED_AXIS_M) * 1000) / 1000));
}

/** Wall / room breakpoints of a run: 0 · 0.25 · 2.75 · 3.00 · 5.50 · 5.75 … (25 | 250 | 25 | 250 | 25). */
export function wallBreaks(n: number): number[] {
  return Array.from({ length: n + 1 }, (_, i) => [i * PITCH_M, i * PITCH_M + WALL_M]).flat().map((v) => Math.round(v * 100) / 100);
}
