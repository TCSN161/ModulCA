/**
 * One opening between two modules = one door: one leaf, the same place, hinge
 * and swing from both rooms. This file decides every door of a house once, so
 * the plans, the 3D views, the permit drawings and the rules all show it alike.
 *
 * - Which wall has a door and who builds it: sharedWalls.ts (not repeated here).
 * - What the user chose, on either of the two modules, is kept. If both
 *   modules hold a choice, the one that builds the wall wins.
 * - Whatever was not chosen is picked from the furniture of both rooms
 *   (doorScore.ts). A door to the outside moves from where the layout wants it
 *   only when it would hit something: the façade is not ours to rearrange.
 *
 * Nothing is written to the project. `withHouseDoors(modules)` returns the same
 * modules with `doors` filled in on both sides of each door, so `resolveDoor`
 * answers the same for every reader.
 */
import {
  DOOR_HINGES, DOOR_POSITIONS, DOOR_SWINGS, autoDoor, cleanDoorSpec, defaultHinge, mirrorDoor,
  type Door, type DoorSpec,
} from "./door";
import { OPPOSITE, SIDES, cellKey, neighbourKey } from "./houseWalls";
import type { Facing } from "./layouts";
import { getModuleLayout } from "./layoutRotation";
import { doorBlockers, doorCostInRoom, pathCost, wrongWayCost, type DoorRoom, type RoomDoor } from "./doorScore";
import { ceilingCm } from "./annex/moduleHeight";
import { moduleCheckInput, type ModuleWalls } from "./rules/adapt";
import { deriveWalls } from "./sharedWalls";
import type { ModuleConfig } from "./store";

export interface HouseDoor {
  /** The module that builds the wall, and its side. */
  row: number;
  col: number;
  side: Facing;
  /** The module on the other side (none = outside). */
  next?: { row: number; col: number; outdoor: boolean };
  /** Between two closed rooms. */
  interior: boolean;
  /** Seen from the building module; `mirrorDoor` for the other room. */
  door: Door;
  /** Furniture the door still hits: no better place was found (or the user wants it here). */
  blockedBy: { row: number; col: number; id: string; label: string }[];
}

interface Opening extends Omit<HouseDoor, "door" | "blockedBy"> {
  key: string;
  nextKey?: string;
  options: Door[];
  base: Door;
}

/** Cost of moving a front door away from where the layout puts it (below one real obstacle). */
const FACADE_MOVE = 8;
const MAX_PASSES = 4;

function openingsOf(modules: ModuleConfig[]): Opening[] {
  const byKey = new Map(modules.map((m) => [cellKey(m.row, m.col), m]));
  const walls = deriveWalls(modules);
  const auto = (m: ModuleConfig, side: Facing) => autoDoor(getModuleLayout(m).preset, m.moduleType, side);
  const out: Opening[] = [];
  for (const m of modules) {
    const key = cellKey(m.row, m.col);
    for (const side of SIDES) {
      const w = walls.get(key)![side];
      if (w.type !== "door" || !w.draws) continue;
      const interior = w.role === "shared";
      const nextKey = w.neighbour && cellKey(w.neighbour.row, w.neighbour.col);
      const other = interior ? byKey.get(nextKey!)! : undefined;
      const wish = { ...(other ? mirrorDoor(auto(other, OPPOSITE[side])) : {}), ...auto(m, side) };
      const chosen: DoorSpec = { ...(other ? mirrorDoor(cleanDoorSpec(other.doors?.[OPPOSITE[side]])) : {}), ...cleanDoorSpec(m.doors?.[side]) };
      const position = chosen.position ?? wish.position ?? "center";
      const base: Door = {
        position,
        swing: chosen.swing ?? wish.swing ?? "in",
        hinge: chosen.hinge ?? (chosen.position ? undefined : wish.hinge) ?? defaultHinge(side, position),
      };
      // a swing the layout asks for (sauna: outwards) is a rule, not a wish
      const swings = chosen.swing ?? wish.swing ? [base.swing] : DOOR_SWINGS;
      const options = [base, ...DOOR_POSITIONS.flatMap((p) => swings.flatMap((swing) =>
        // hinge at the near corner first: it wins a tie
        [...DOOR_HINGES].sort((h) => (h === defaultHinge(side, p) ? -1 : 1)).map((hinge): Door => ({ position: p, swing, hinge }))))]
        .filter((d) => (!chosen.position || d.position === chosen.position) && (!chosen.hinge || d.hinge === chosen.hinge));
      out.push({ row: m.row, col: m.col, side, key, interior, ...(w.neighbour ? { next: w.neighbour, nextKey } : {}), options, base });
    }
  }
  return out;
}

function solve(modules: ModuleConfig[]): HouseDoor[] {
  const openings = openingsOf(modules);
  if (openings.length === 0) return [];
  const walls = deriveWalls(modules);
  const rooms = new Map<string, DoorRoom>(modules.map((m) => {
    const key = cellKey(m.row, m.col);
    const built = Object.fromEntries(SIDES.map((s) => [s, walls.get(key)![s].type])) as ModuleWalls;
    return [key, { type: m.moduleType, walls: built, items: moduleCheckInput(m).items, ceiling: ceilingCm(m.heightVariant) }];
  }));

  const picked = openings.map((o) => o.base);
  /** The doors of a room, with the given one replaced (seen from that room). */
  const doorsOf = (key: string, skip: number): RoomDoor[] => openings.flatMap((o, i) => {
    if (i === skip) return [];
    if (o.key === key) return [{ side: o.side, door: picked[i] }];
    return o.nextKey === key ? [{ side: OPPOSITE[o.side], door: mirrorDoor(picked[i]) }] : [];
  });

  const choose = (i: number): Door => {
    const o = openings[i];
    const here = rooms.get(o.key)!, there = o.nextKey ? rooms.get(o.nextKey) : undefined;
    const othersHere = doorsOf(o.key, i), othersThere = o.nextKey ? doorsOf(o.nextKey, i) : [];
    let best = o.options[0], bestCost = Infinity;
    for (const door of o.options) {
      const mine: RoomDoor = { side: o.side, door };
      const theirs: RoomDoor = { side: OPPOSITE[o.side], door: mirrorDoor(door) };
      let cost = doorCostInRoom(here, mine, othersHere, o.interior);
      if (there) cost += doorCostInRoom(there, theirs, othersThere, o.interior);
      if (o.interior) cost += door.swing === "in" ? wrongWayCost(here.type, there!.type) : wrongWayCost(there!.type, here.type);
      else cost += FACADE_MOVE * (Number(door.position !== o.base.position) + Number(door.swing !== o.base.swing)
        + Number(door.hinge !== (door.position === o.base.position ? o.base.hinge : defaultHinge(o.side, door.position))));
      if (cost >= bestCost) continue;
      cost += pathCost(here, [...othersHere, mine]);
      if (o.interior && cost < bestCost) cost += pathCost(there!, [...othersThere, theirs]);
      if (cost < bestCost) { best = door; bestCost = cost; }
    }
    return best;
  };

  // each door against the others where they stand now, until nothing moves
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let moved = false;
    openings.forEach((o, i) => {
      if (o.options.length < 2) return;
      const door = choose(i);
      if (JSON.stringify(door) !== JSON.stringify(picked[i])) { picked[i] = door; moved = true; }
    });
    if (!moved) break;
  }

  return openings.map(({ key, nextKey, row, col, side, next, interior }, i) => {
    const hits = (k: string | undefined, d: RoomDoor) => (k && rooms.get(k) ? doorBlockers(rooms.get(k)!, d) : []).map((it) => {
      const [row, col] = k!.split(",").map(Number);
      return { row, col, id: it.id, label: it.label };
    });
    const door = picked[i];
    const blockedBy = [...hits(key, { side, door }), ...hits(nextKey, { side: OPPOSITE[side], door: mirrorDoor(door) })];
    return { row, col, side, ...(next ? { next } : {}), interior, door, blockedBy };
  });
}

const DOORS = new WeakMap<ModuleConfig[], HouseDoor[]>();
const FILLED = new WeakMap<ModuleConfig[], ModuleConfig[]>();

/** Every door of the house, once. */
export function houseDoors(modules: ModuleConfig[]): HouseDoor[] {
  let out = DOORS.get(modules);
  if (!out) DOORS.set(modules, out = solve(modules));
  return out;
}

/**
 * The same modules, each knowing its doors as they are built, from either side.
 * For drawing and checking only: never save the result (it would turn the
 * automatic doors into choices).
 */
export function withHouseDoors(modules: ModuleConfig[]): ModuleConfig[] {
  const hit = FILLED.get(modules);
  if (hit) return hit;
  const doors = new Map<string, Partial<Record<Facing, Door>>>();
  const put = (row: number, col: number, side: Facing, door: Door) => {
    const k = cellKey(row, col);
    doors.set(k, { ...doors.get(k), [side]: door });
  };
  for (const d of houseDoors(modules)) {
    put(d.row, d.col, d.side, d.door);
    if (d.next) put(d.next.row, d.next.col, OPPOSITE[d.side], mirrorDoor(d.door));
  }
  const out = modules.map((m) => {
    const own = doors.get(cellKey(m.row, m.col));
    return own ? { ...m, doors: { ...m.doors, ...own } } : m;
  });
  FILLED.set(modules, out);
  FILLED.set(out, out);
  return out;
}

/** One module with its doors as built in the house (itself when the house does not hold it). */
export function moduleWithHouseDoors(modules: ModuleConfig[], mod: ModuleConfig): ModuleConfig {
  const i = modules.findIndex((m) => m.row === mod.row && m.col === mod.col);
  if (i < 0) return mod;
  // the caller's module may be a draft newer than the list
  return { ...mod, doors: withHouseDoors(modules)[i].doors };
}

/**
 * The user's choice for a door, written on both modules of the wall so it reads
 * the same from either room. `null` = back to automatic.
 */
export function withDoorChoice(modules: ModuleConfig[], row: number, col: number, side: Facing, patch: DoorSpec | null): ModuleConfig[] {
  const next = neighbourKey(row, col, side);
  const set = (m: ModuleConfig, s: Facing, p: DoorSpec | null): ModuleConfig => {
    const { [s]: old, ...rest } = m.doors ?? {};
    return { ...m, doors: p ? { ...rest, [s]: cleanDoorSpec({ ...old, ...p }) } : rest };
  };
  return modules.map((m) => {
    if (m.row === row && m.col === col) return set(m, side, patch);
    return cellKey(m.row, m.col) === next ? set(m, OPPOSITE[side], patch && mirrorDoor(patch)) : m;
  });
}
