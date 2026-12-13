/** 5.38: ways out of the building (doors, open fronts, terraces) and what each use wants outside. */
import { ANNEX_ROOM_TYPES } from "@/features/design/annex/annexTypes";
import { heightSpec } from "@/features/design/annex/moduleHeight";
import { doorCentreM, resolveDoor } from "@/features/design/door";
import { cellKey, isOutdoor, OFFSET } from "@/features/design/houseWalls";
import { deriveWalls, MODULE_OUTER_M as M, moduleOrigin } from "@/features/design/sharedWalls";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { add, dist, dot } from "./geometry";
import type { Exit, Pt, SeatKind } from "./types";

const SIDES: WallSide[] = ["south", "west", "east", "north"];
export const OUT: Record<WallSide, Pt> = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

/** Only annex modules (and terraces): a small building in the garden of an existing house. */
export const isAnnexDesign = (modules: ModuleConfig[]) =>
  modules.some((m) => ANNEX_ROOM_TYPES.includes(m.moduleType)) &&
  modules.every((m) => ANNEX_ROOM_TYPES.includes(m.moduleType) || m.moduleType === "terrace");

export interface Program {
  annex: boolean;
  seat: SeatKind;
  /** Sitting area screened from view (sauna). */
  screen: boolean;
  parking: boolean;
  /** Artist studio: the north light stays free of trees. */
  northLight: boolean;
}

/** OWN assumptions: what is useful outside for each annex use. */
const ANNEX_SEAT: Record<string, SeatKind> = {
  "summer-kitchen": "dining", sauna: "lounge", workshop: "bench", "garden-office": "bench",
  "artist-studio": "bench", gazebo: "lounge", "garden-lounge": "lounge",
};

export function programFor(modules: ModuleConfig[]): Program {
  const has = (t: string) => modules.some((m) => m.moduleType === t);
  const annex = isAnnexDesign(modules);
  const first = modules.find((m) => ANNEX_SEAT[m.moduleType]);
  return {
    annex, seat: annex && first ? ANNEX_SEAT[first.moduleType] : "dining",
    screen: has("sauna"), parking: !annex, northLight: has("artist-studio"),
  };
}

const sideMiddle = (m: ModuleConfig, side: WallSide, along = M / 2): Pt => {
  const { x, z } = moduleOrigin(m.row, m.col);
  return side === "north" ? [x + along, z] : side === "south" ? [x + along, z + M] : side === "west" ? [x, z + along] : [x + M, z + along];
};

/** Main entrance first: hallway, then day rooms, then any other door; terraces last. */
const ENTRANCE = ["hallway", "living", "kitchen", "office", "storage", "bedroom"];
const rank = (e: Exit) => (e.kind === "terrace" ? 50 : 0) + (ENTRANCE.includes(e.moduleType) ? ENTRANCE.indexOf(e.moduleType) : 10);

/**
 * Every outside door, open front and terrace, entrance first. A door that opens
 * onto a terrace is reached over the terrace, so it is not an exit itself.
 * `north` picks the sunny free side of a terrace.
 */
export function exitsOf(modules: ModuleConfig[], north: Pt): Exit[] {
  const walls = deriveWalls(modules);
  const at = new Map(modules.map((m) => [cellKey(m.row, m.col), m]));
  const exits: Exit[] = [];
  const push = (m: ModuleConfig, side: WallSide, kind: Exit["kind"], along?: number) =>
    exits.push({ at: sideMiddle(m, side, along), side, out: OUT[side], kind, moduleType: m.moduleType, floorM: heightSpec(m.heightVariant).floorTopM });

  for (const m of modules) {
    if (isOutdoor(m.moduleType)) continue;
    const w = walls.get(cellKey(m.row, m.col))!;
    for (const side of SIDES) {
      if (w[side].role !== "exterior" || w[side].neighbour) continue;
      if (w[side].type === "door") push(m, side, "door", doorCentreM(side, resolveDoor(m, side).position));
      else if (w[side].type === "none" && !exits.some((e) => e.kind === "open" && e.side === side && dist(e.at, sideMiddle(m, side)) < M)) push(m, side, "open");
    }
  }

  // terraces and open gazebos: one way down per group of touching modules
  const seen = new Set<string>();
  for (const start of modules) {
    if (!isOutdoor(start.moduleType) || seen.has(cellKey(start.row, start.col))) continue;
    const group: ModuleConfig[] = [], queue = [start];
    while (queue.length) {
      const m = queue.pop()!, k = cellKey(m.row, m.col);
      if (seen.has(k)) continue;
      seen.add(k); group.push(m);
      for (const s of SIDES) {
        const n = at.get(cellKey(m.row + OFFSET[s][0], m.col + OFFSET[s][1]));
        if (n && isOutdoor(n.moduleType)) queue.push(n);
      }
    }
    const free = group.flatMap((m) => SIDES.filter((s) => {
      // the step down needs room: not into a one-module gap between two wings
      const one = at.has(cellKey(m.row + OFFSET[s][0], m.col + OFFSET[s][1]));
      const two = at.has(cellKey(m.row + 2 * OFFSET[s][0], m.col + 2 * OFFSET[s][1]));
      return !one && !two;
    }).map((side) => ({ m, side })));
    const best = free.sort((a, b) => dot(OUT[a.side], north) - dot(OUT[b.side], north))[0];
    if (best) push(best.m, best.side, "terrace");
  }
  return exits.map((e, i) => ({ e, i })).sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i).map(({ e }) => e);
}

/** Point `d` metres out from an exit. */
export const outFrom = (e: Exit, d: number): Pt => add(e.at, e.out, d);
