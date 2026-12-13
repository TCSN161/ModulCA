/**
 * How good is a door where it stands? Scores one door (position, swing, hinge)
 * against the furniture, walls and other doors of the two rooms it joins.
 * Used by houseDoors.ts to choose the door nobody chose by hand.
 *
 * Measures, cm, all from R14 (docs/research/2026-12-12-R14-principii-amplasare-camere.md):
 *  - the leaf's zone stays completely free ("Reguli comune", [MCA], rule GEN-03);
 *  - 60 free to walk through on the other side (one person, Neufert p. 29);
 *  - a bed keeps 90 + 30 from the door (GEN-04, [MCA]);
 *  - 90 left to pass beside a leaf that stands open in a hallway (Neufert p. 147);
 *  - bathrooms open outwards (West Dunbartonshire p. 11), storage too (Neufert p. 162).
 * No source was found for the other preferences (leaf against a wall, other
 * rooms open inwards, two leaves never meet): they are our own choice [MCA],
 * and so are all the points below, which only rank the options.
 */
import { DOOR_WIDTH_M, doorPlan, type Door } from "./door";
import { INTERIOR_MIN, type Facing } from "./layouts";
import { MODULE_INTERIOR, moduleRoom, type ModuleWalls } from "./rules/adapt";
import { checkLayout } from "./rules/check";
import { isFlat, rectOverlap, type Rect } from "./rules/geometry";
import { FLAT_HEIGHT, FLOOR_OBSTACLE_MAX_BASE, LAYOUT_RULES, TOLERANCE } from "./rules/rules";
import type { RoomType, RuleItem } from "./rules/types";

const LEAF = DOOR_WIDTH_M * 100;
const LEAF_THICK = 4;
const DOOR_HEAD = 210;
/** Walking through: one person (Neufert p. 29). */
const PASS = 60;
/** Bed kept clear of the door (GEN-04). */
const BED_WARN = 120;
/** Beside a leaf open in a hallway (Neufert p. 147). */
const HALL_PASS = 90;
/** A jamb this close to the side wall lets the open leaf rest against it. */
const CORNER = 12;

export const COST = {
  /** Something stands where the leaf or the person has to go. */
  blocked: 100,
  /** Two leaves meet, or an open leaf stands in front of another door. */
  doorClash: 50,
  hallBlocked: 30,
  bedNear: 10,
  /** The leaf opens over the floor in front of another door. */
  sharedFloor: 5,
  /** Opens into the room it should not (see `opensInto`). */
  wrongRoom: 6,
  wrongRoomWet: 3,
  /** Open leaf: in the middle of the room / over a window / against a wall (0). */
  leafInRoom: 4,
  leafOverWindow: 2,
} as const;

/** One of the two rooms of a door, as the score sees it (module interior, cm). */
export interface DoorRoom {
  type: string;
  /** Wall types as built (a shared wall: the resolved type). */
  walls: ModuleWalls;
  items: RuleItem[];
  ceiling: number;
}

/** A door seen from one of its rooms. */
export interface RoomDoor { side: Facing; door: Door }

/** Rectangle on the floor: along the wall lo–hi, from d0 to d1 into the room. */
function floorZone(side: Facing, lo: number, hi: number, d0: number, d1: number): Rect {
  const s = MODULE_INTERIOR;
  switch (side) {
    case "north": return { x0: lo, x1: hi, z0: d0, z1: d1 };
    case "south": return { x0: lo, x1: hi, z0: s - d1, z1: s - d0 };
    case "west": return { x0: d0, x1: d1, z0: lo, z1: hi };
    default: return { x0: s - d1, x1: s - d0, z0: lo, z1: hi };
  }
}

interface Along { lo: number; hi: number; hinge: number; free: number }
function along({ side, door }: RoomDoor): Along {
  const p = doorPlan(side, door);
  const cm = (m: number) => Math.round((m - INTERIOR_MIN) * 1000) / 10;
  return { lo: cm(p.from), hi: cm(p.to), hinge: cm(p.hinge), free: cm(p.free) };
}

const meets = (a: Rect, b: Rect) => {
  const { dx, dz } = rectOverlap(a, b);
  return dx > TOLERANCE && dz > TOLERANCE;
};

/**
 * In the way of a leaf or a person: everything below the door head that is not
 * flat. A shower counts even when its tray is level with the floor: the riser
 * and the screen stand on it.
 */
const inTheWay = (it: RuleItem) => it.base < DOOR_HEAD && (!isFlat(it, FLAT_HEIGHT) || it.tags.includes("shower"));

/** Items the door cannot live with in this room: under the leaf, or where you step through. */
export function doorBlockers(room: DoorRoom, d: RoomDoor): RuleItem[] {
  const { lo, hi } = along(d);
  const zone = floorZone(d.side, lo, hi, 0, d.door.swing === "in" ? LEAF : PASS);
  const bedZone = floorZone(d.side, lo, hi, 0, LEAF);
  return room.items.filter((it) => inTheWay(it) && meets(it, it.tags.includes("bed") ? bedZone : zone));
}

/** The open leaf (90°) as it stands in the room it opens into. */
function openLeaf(d: RoomDoor, a: Along): Rect {
  const t = a.free > a.hinge ? LEAF_THICK : -LEAF_THICK;
  return floorZone(d.side, Math.min(a.hinge, a.hinge + t), Math.max(a.hinge, a.hinge + t), 0, LEAF);
}

/** Two doors of the same room: do they disturb each other? */
function doorPairCost(p: RoomDoor, q: RoomDoor): number {
  const a = along(p), b = along(q);
  const swing = (d: RoomDoor, s: Along) => (d.door.swing === "in" ? floorZone(d.side, s.lo, s.hi, 0, LEAF) : null);
  const front = (d: RoomDoor, s: Along) => floorZone(d.side, s.lo, s.hi, 0, PASS);
  const sp = swing(p, a), sq = swing(q, b);
  if (sp && sq && meets(sp, sq)) return COST.doorClash;
  // an open leaf is thinner than the tolerance of `meets`: plain overlap here
  const stands = (leaf: Rect, zone: Rect) => { const o = rectOverlap(leaf, zone); return o.dx > 0 && o.dz > TOLERANCE; };
  if (sp && stands(openLeaf(p, a), front(q, b))) return COST.doorClash;
  if (sq && stands(openLeaf(q, b), front(p, a))) return COST.doorClash;
  return (sp && meets(sp, front(q, b))) || (sq && meets(sq, front(p, a))) ? COST.sharedFloor : 0;
}

/** Where the leaf rests when the door stands open: against a wall is best. */
function restCost(room: DoorRoom, d: RoomDoor, a: Along): number {
  const atLow = a.hinge <= CORNER, atHigh = a.hinge >= MODULE_INTERIOR - CORNER;
  if (!atLow && !atHigh) return COST.leafInRoom;
  const horizontal = d.side === "north" || d.side === "south";
  const wall = room.walls[horizontal ? (atLow ? "west" : "east") : (atLow ? "north" : "south")];
  if (wall === "none" || wall === "shared") return COST.leafInRoom;
  return wall === "window" ? COST.leafOverWindow : 0;
}

/** Everything about the door that can be read on one side of the wall, without the path search. */
export function doorCostInRoom(room: DoorRoom, d: RoomDoor, others: RoomDoor[], soft: boolean): number {
  const a = along(d);
  let cost = doorBlockers(room, d).length * COST.blocked;
  const bedZone = floorZone(d.side, a.lo, a.hi, LEAF, BED_WARN);
  if (room.items.some((it) => it.tags.includes("bed") && meets(it, bedZone))) cost += COST.bedNear;
  for (const o of others) cost += doorPairCost(d, o);
  if (d.door.swing === "out" || !soft) return cost;
  const rest = restCost(room, d, a);
  if (room.type === "hallway" && rest === COST.leafInRoom) {
    const beside = floorZone(d.side, a.lo, a.hi, LEAF, LEAF + HALL_PASS);
    if (room.items.some((it) => it.base < FLOOR_OBSTACLE_MAX_BASE && !isFlat(it, FLAT_HEIGHT) && meets(it, beside))) cost += COST.hallBlocked;
  }
  return cost + rest;
}

/** From circulation to the rooms at the end of it; a door opens into the later one. */
const DEPTH = ["hallway", "living", "kitchen", "office", "bedroom"];
/** Rooms whose door opens outwards (R14: bathroom, storage). */
const OPENS_OUT = ["bathroom", "storage"];

/** Points for opening into `into` rather than into `from`. */
export function wrongWayCost(into: string, from: string): number {
  const wet = OPENS_OUT.includes(into), wetFrom = OPENS_OUT.includes(from);
  if (wet !== wetFrom) return wet ? COST.wrongRoomWet : 0;
  const depth = (t: string) => (DEPTH.includes(t) ? DEPTH.indexOf(t) : DEPTH.length);
  return depth(into) < depth(from) ? COST.wrongRoom : 0;
}

const PATH_RULES = LAYOUT_RULES.filter((r) => r.check.type === "path");
const PATH_MEMO = new Map<string, number>();

/** GEN-05 in one room with its doors where they are: every use side can be walked to. */
export function pathCost(room: DoorRoom, doors: RoomDoor[]): number {
  const key = [room.type, ...Object.values(room.walls), ...doors.map((d) => `${d.side}${d.door.position}`).sort(),
    ...room.items.map((i) => `${i.label}:${i.x0},${i.x1},${i.z0},${i.z1},${i.base},${i.top},${i.front}`)].join("|");
  const hit = PATH_MEMO.get(key);
  if (hit !== undefined) return hit;
  const input = moduleRoom(room.type as RoomType, room.walls, room.ceiling, Object.fromEntries(doors.map((d) => [d.side, d.door])));
  const cost = checkLayout(input, room.items, PATH_RULES)
    .reduce((sum, v) => sum + (v.severity === "block" ? COST.blocked : COST.bedNear), 0);
  if (PATH_MEMO.size > 3000) PATH_MEMO.clear();
  PATH_MEMO.set(key, cost);
  return cost;
}
