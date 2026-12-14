/**
 * 5.20: geometry derived from the design, no Three.js. Scene frame: x west →
 * east, z north → south (row 0 = north), y up, y = 0 natural ground, metres.
 * Wall openings mirror visualize/scene/WallBuilder.tsx (window = 70 % of the
 * side, sill 0.9; high window = highWindow3d; door = door.ts).
 */
import { heightSpec, FLAT_ROOF_M, FLOOR_CASSETTE_M, type HeightSpec } from "../../annex/moduleHeight";
import { DOOR_WIDTH_M, doorPlan, resolveDoor } from "../../door";
import { withHouseDoors } from "../../houseDoors";
import { getEffectiveThickness, type ModuleConfig, type WallConfigs, type WallThicknessConfigs, type WallType } from "../../store";
import { HIGH_WINDOW_M } from "../shared/highWindow3d";
import { WALL_M, deriveWalls, moduleOrigin, type WallRole } from "../../sharedWalls";
import { isTerrace, isUncovered } from "../../terraceRoof";
import type { Side, SectionAxis } from "../../viewerPrefs";

export const M = 3;
export const SIDES: Side[] = ["north", "east", "south", "west"];
export const WINDOW_SILL = 0.9;
export const CUT_HEIGHT = 1.2;

/** Rectangle on a wall: u along the side (module metres 0..3), y above the finished floor. */
export interface Rect { u0: number; u1: number; y0: number; y1: number }
export interface Opening extends Rect { kind: "window" | "door" }
export interface Box { p: [number, number, number]; s: [number, number, number] }

export interface SideInfo {
  side: Side;
  /** 5.33: the type built here (shared wall: the resolved type of both modules). */
  type: WallType;
  /** 5.33 (sharedWalls.ts): exterior / shared (one wall, built once) / open (same room). */
  role: WallRole;
  /** This module builds the wall (a shared wall: its owner only). */
  draws: boolean;
  /** No closed module on that side: gets cladding. */
  exterior: boolean;
  /** Lower closed neighbour: height (above this floor) from which the wall shows over its roof. */
  showsAbove?: number;
  /** The roof ends here although the deck goes on (open joint with a terrace without a roof): posts + edge board. */
  roofEdge?: boolean;
  thickness: number;
  opening?: Opening;
  /** Solid parts of the wall (empty for open / shared sides). */
  pieces: Rect[];
}

export interface ModuleInfo {
  key: string;
  module: ModuleConfig;
  x: number;
  z: number;
  heights: HeightSpec;
  /** Terrace without a roof: deck only. */
  open: boolean;
  /** Terrace, with or without a roof: timber boards as its floor. */
  deck: boolean;
  sides: SideInfo[];
}

export const hasWall = (t: WallType) => t !== "none" && t !== "shared";

/** a minus the hole, as up to four rectangles. */
export function subtractRect(a: Rect, hole: Rect): Rect[] {
  const u0 = Math.max(a.u0, hole.u0), u1 = Math.min(a.u1, hole.u1);
  const y0 = Math.max(a.y0, hole.y0), y1 = Math.min(a.y1, hole.y1);
  const eps = 1e-6;
  if (u1 - u0 <= eps || y1 - y0 <= eps) return [a];
  return [
    { u0: a.u0, u1: u0, y0: a.y0, y1: a.y1 },
    { u0: u1, u1: a.u1, y0: a.y0, y1: a.y1 },
    { u0, u1, y0: a.y0, y1: y0 },
    { u0, u1, y0: y1, y1: a.y1 },
  ].filter((r) => r.u1 - r.u0 > eps && r.y1 - r.y0 > eps);
}

export function openingOf(module: ModuleConfig, side: Side, heights: HeightSpec): Opening | undefined {
  const type = module.wallConfigs[side];
  if (type === "window") {
    return { kind: "window", u0: M * 0.15, u1: M * 0.85, y0: WINDOW_SILL, y1: heights.windowTopM };
  }
  if (type === "window-high") {
    const top = Math.min(HIGH_WINDOW_M.head, heights.clearM - 0.1);
    const u0 = (M - HIGH_WINDOW_M.width) / 2;
    return { kind: "window", u0, u1: u0 + HIGH_WINDOW_M.width, y0: top - HIGH_WINDOW_M.height, y1: top };
  }
  if (type === "door") {
    const plan = doorPlan(side, resolveDoor(module, side), DOOR_WIDTH_M, M);
    return { kind: "door", u0: plan.from, u1: plan.to, y0: 0, y1: heights.doorM };
  }
  return undefined;
}

const NEIGHBOUR: Record<Side, [number, number]> = { north: [-1, 0], south: [1, 0], west: [0, -1], east: [0, 1] };

/**
 * 5.33: modules on the 2.75 m pitch (sharedWalls.ts). Each keeps its 3 × 3 m
 * box, so neighbours overlap by one wall: a shared wall is built once, by its
 * owner, symmetric and 25 cm; the other module has no pieces on that side.
 * Its door is the one door of the house (houseDoors.ts).
 */
export function buildHouse(rawModules: ModuleConfig[]): ModuleInfo[] {
  const modules = withHouseDoors(rawModules);
  const byKey = new Map(modules.map((m) => [`${m.row},${m.col}`, m]));
  const walls = deriveWalls(modules);
  return modules.map((module) => {
    const heights = heightSpec(module.heightVariant);
    const thick = getEffectiveThickness(module);
    const key = `${module.row},${module.col}`;
    const sides = SIDES.map((side): SideInfo => {
      const w = walls.get(key)![side];
      const [dr, dc] = NEIGHBOUR[side];
      const next = byKey.get(`${module.row + dr},${module.col + dc}`);
      const opening = w.draws ? openingOf(module, side, heights) : undefined;
      const full: Rect = { u0: 0, u1: M, y0: 0, y1: heights.clearM };
      const exterior = w.role === "exterior" && w.draws;
      const roofEdge = w.role === "open" && !!next && !isUncovered(module) && isUncovered(next);
      const roofNext = next && w.role !== "exterior" ? heightSpec(next.heightVariant).totalM : null;
      return {
        side, type: w.type, role: w.role, draws: w.draws, opening, exterior,
        ...(roofNext !== null && roofNext < heights.totalM - 0.01 ? { showsAbove: roofNext - heights.floorTopM } : {}),
        ...(roofEdge ? { roofEdge, showsAbove: heights.clearM } : {}),
        thickness: w.role === "exterior" ? thick[side] / 100 : WALL_M,
        pieces: !w.draws || !hasWall(w.type) ? [] : opening ? subtractRect(full, opening) : [full],
      };
    });
    const { x, z } = moduleOrigin(module.row, module.col);
    return { key, module, heights, x, z, open: isUncovered(module), deck: isTerrace(module.moduleType), sides };
  });
}

/** 5.33: what this module builds itself: shared walls it does not own → none; shared walls 25 cm. */
export function builtWalls(h: ModuleInfo): { walls: WallConfigs; thick: WallThicknessConfigs } {
  const walls = {} as WallConfigs, thick = { ...getEffectiveThickness(h.module) };
  for (const s of h.sides) {
    walls[s.side] = s.draws || s.role === "open" ? s.type : "none";
    if (s.role !== "exterior") thick[s.side] = 25;
  }
  return { walls, thick };
}

/**
 * 5.33: floor / ceiling / deck of a module in its own coordinates, stopping on
 * the axis of shared and open sides (the neighbour covers the other half) and,
 * for a terrace, at the face of the room's wall, so overlapping modules never
 * draw the same strip twice (no band across a door). One module: 0..3.
 */
export function slabRect(info: ModuleInfo): { x0: number; x1: number; z0: number; z1: number } {
  const cut = (side: Side) => {
    const s = info.sides.find((x) => x.side === side)!;
    if (s.role !== "exterior") return WALL_M / 2;
    return s.draws ? 0 : WALL_M;
  };
  return { x0: cut("west"), x1: M - cut("east"), z0: cut("north"), z1: M - cut("south") };
}

/** Free corners of an open roofed module, where its posts stand (module metres). Not against a room: its wall is there. */
export function freeCorners(h: ModuleInfo): [number, number][] {
  if (h.open) return [];
  const free = new Set(h.sides.filter((s) => s.roofEdge || (s.role === "exterior" && s.draws && s.type === "none")).map((s) => s.side));
  const at = { north: POST_AXIS, west: POST_AXIS, south: M - POST_AXIS, east: M - POST_AXIS };
  return ([["north", "west"], ["north", "east"], ["south", "west"], ["south", "east"]] as const)
    .filter(([a, b]) => free.has(a) && free.has(b)).map(([a, b]) => [at[b], at[a]]);
}
const POST_AXIS = 0.1;

export interface HouseBounds { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number }

export function houseBounds(house: ModuleInfo[]): HouseBounds {
  if (house.length === 0) return { minX: 0, maxX: M, minZ: 0, maxZ: M, minY: 0, maxY: 3 };
  return {
    minX: Math.min(...house.map((h) => h.x)), maxX: Math.max(...house.map((h) => h.x + M)),
    minZ: Math.min(...house.map((h) => h.z)), maxZ: Math.max(...house.map((h) => h.z + M)),
    minY: Math.min(0, ...house.map((h) => h.heights.baseM)),
    maxY: Math.max(...house.map((h) => h.heights.totalM)),
  };
}

/**
 * Box in module-local coordinates for a rectangle on a side. d0..d1 = depth
 * measured from the outer face of the module inward (negative = outside).
 */
export function sideBox(side: Side, r: Rect, d0: number, d1: number): Box {
  const along = (r.u0 + r.u1) / 2, len = r.u1 - r.u0;
  const y = (r.y0 + r.y1) / 2, h = r.y1 - r.y0;
  const across = side === "south" || side === "east" ? M - (d0 + d1) / 2 : (d0 + d1) / 2;
  const t = d1 - d0;
  return side === "north" || side === "south"
    ? { p: [along, y, across], s: [len, h, t] }
    : { p: [across, y, along], s: [t, h, len] };
}

/** Footprint of everything a horizontal cut at `y` (above the floor) goes through. */
export function planCaps(info: ModuleInfo, y = CUT_HEIGHT): { walls: Box[]; glass: Box[] } {
  const walls: Box[] = [], glass: Box[] = [];
  const flat = (side: Side, u0: number, u1: number, d0: number, d1: number) =>
    sideBox(side, { u0, u1, y0: y - 0.005, y1: y + 0.005 }, d0, d1);
  for (const s of info.sides) {
    for (const p of s.pieces) if (p.y0 <= y && p.y1 > y) walls.push(flat(s.side, p.u0, p.u1, 0, s.thickness));
    const o = s.opening;
    if (o?.kind === "window" && o.y0 <= y && o.y1 > y) glass.push(flat(s.side, o.u0, o.u1, s.thickness * 0.4, s.thickness * 0.6));
  }
  return { walls, glass };
}

/** Section line: through the middle of the row (A, east–west) or column (B) with most modules. */
export function sectionAt(house: ModuleInfo[], axis: SectionAxis): number {
  const count = new Map<number, number>();
  for (const h of house) {
    const k = axis === "A" ? h.z : h.x;
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const best = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return (best?.[0] ?? 0) + M / 2;
}

/** Filled areas of a section, scene coordinates; thin boxes just on the kept side of the cut. */
export function sectionCaps(house: ModuleInfo[], axis: SectionAxis, at: number): Box[] {
  const out: Box[] = [];
  for (const h of house) {
    const start = axis === "A" ? h.z : h.x;
    if (at < start || at > start + M) continue;
    const local = at - start;
    const base = axis === "A" ? h.x : h.z;
    const cap = (a0: number, a1: number, y0: number, y1: number) => {
      const a = base + (a0 + a1) / 2, y = (y0 + y1) / 2;
      out.push(axis === "A"
        ? { p: [a, y, at - 0.003], s: [a1 - a0, y1 - y0, 0.004] }
        : { p: [at - 0.003, y, a], s: [0.004, y1 - y0, a1 - a0] });
    };
    const { floorTopM: floor, clearM } = h.heights;
    cap(0, M, floor - FLOOR_CASSETTE_M, floor);
    if (!h.open) cap(0, M, floor + clearM, floor + clearM + FLAT_ROOF_M);
    // the two walls running across the cut line
    const crossed: Side[] = axis === "A" ? ["west", "east"] : ["north", "south"];
    for (const s of h.sides) {
      if (!crossed.includes(s.side)) continue;
      const far = s.side === "east" || s.side === "south";
      for (const p of s.pieces) {
        if (p.u0 > local || p.u1 < local) continue;
        cap(far ? M - s.thickness : 0, far ? M : s.thickness, floor + p.y0, floor + p.y1);
      }
    }
  }
  return out;
}
