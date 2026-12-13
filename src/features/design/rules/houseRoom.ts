/**
 * A2 (R1 §10, Costin 8 Dec 2026): a room of 2+ modules = modules joined by
 * open walls ("shared" / "none" on BOTH sides). The checker gets ONE room:
 * the union of the module interiors plus the 25 cm of the (missing) shared
 * wall between joined modules (no wall is drawn there), the openings of every outer side, and
 * the items of every module in it. One module alone = `moduleCheckInput`.
 *
 * Room coordinates: cm, origin at the interior north-west corner of the
 * room's first column / row; module (r, c) starts at ((c - c0) · 275, (r - r0) · 275): shared walls, 5.33.
 */
import { DIRS, MODULE_INTERIOR, moduleCheckInput, moduleDoors, moduleRoom, standaloneWalls, type ModuleLike, type ModuleWalls } from "./adapt";
import { ceilingCm } from "../annex/moduleHeight";
import { GRID_PITCH_M } from "../sharedWalls";
import type { Dir, Opening, RoomInput, RoomType, RuleItem, Vec2 } from "./types";

export interface HouseModuleLike extends ModuleLike { row: number; col: number; label?: string }

/** Module to module, cm: one shared wall (sharedWalls.ts). */
const PITCH = GRID_PITCH_M * 100;
const STEP: Record<Dir, [number, number]> = { north: [-1, 0], south: [1, 0], west: [0, -1], east: [0, 1] };
const OPP: Record<Dir, Dir> = { north: "south", south: "north", east: "west", west: "east" };
/** moduleRoom() side index → direction (module polygon N, E, S, W). */
const SIDE_DIR: Dir[] = ["north", "east", "south", "west"];
const key = (r: number, c: number) => `${r},${c}`;
const isOpen = (t: string | undefined) => t === "shared" || t === "none";

/** Modules of the room the module at row/col is in (itself first). */
export function roomModules<M extends HouseModuleLike>(modules: M[], row: number, col: number): M[] {
  const byKey = new Map(modules.map((m) => [key(m.row, m.col), m]));
  const start = byKey.get(key(row, col));
  if (!start) return [];
  const seen = new Set([key(row, col)]);
  const out: M[] = [];
  const queue = [start];
  while (queue.length) {
    const m = queue.shift()!;
    out.push(m);
    for (const d of DIRS) {
      const k = key(m.row + STEP[d][0], m.col + STEP[d][1]);
      const n = byKey.get(k);
      if (!n || seen.has(k) || !isOpen(m.wallConfigs?.[d]) || !isOpen(n.wallConfigs?.[OPP[d]])) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  return out;
}

interface Rect { x0: number; x1: number; z0: number; z1: number }

/** Outline of a union of axis-aligned rects (clockwise, collinear points merged). */
export function unionOutline(rects: Rect[]): Vec2[] {
  const xs = [...new Set(rects.flatMap((r) => [r.x0, r.x1]))].sort((a, b) => a - b);
  const zs = [...new Set(rects.flatMap((r) => [r.z0, r.z1]))].sort((a, b) => a - b);
  const covered = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false;
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
    return rects.some((r) => cx > r.x0 && cx < r.x1 && cz > r.z0 && cz < r.z1);
  };
  const next = new Map<string, Vec2>();
  const p = (x: number, z: number) => `${x},${z}`;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    if (!covered(i, j)) continue;
    const [a, b, c, d] = [{ x: xs[i], z: zs[j] }, { x: xs[i + 1], z: zs[j] }, { x: xs[i + 1], z: zs[j + 1] }, { x: xs[i], z: zs[j + 1] }];
    if (!covered(i, j - 1)) next.set(p(a.x, a.z), b);
    if (!covered(i + 1, j)) next.set(p(b.x, b.z), c);
    if (!covered(i, j + 1)) next.set(p(c.x, c.z), d);
    if (!covered(i - 1, j)) next.set(p(d.x, d.z), a);
  }
  const startKey = [...next.keys()].sort((u, v) => {
    const [ux, uz] = u.split(",").map(Number), [vx, vz] = v.split(",").map(Number);
    return uz - vz || ux - vx;
  })[0];
  const [sx, sz] = startKey.split(",").map(Number);
  const loop: Vec2[] = [{ x: sx, z: sz }];
  for (let cur = next.get(startKey)!; p(cur.x, cur.z) !== startKey && loop.length <= next.size; cur = next.get(p(cur.x, cur.z))!) {
    loop.push(cur);
  }
  // drop points in the middle of a straight run
  return loop.filter((v, i) => {
    const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length];
    return !((a.x === v.x && v.x === b.x) || (a.z === v.z && v.z === b.z));
  });
}

/** Absolute points of a module-local opening (module polygon N, E, S, W). */
function openingSegment(o: Opening, ox: number, oz: number): [Vec2, Vec2] {
  const s = MODULE_INTERIOR;
  const corners: Vec2[] = [{ x: 0, z: 0 }, { x: s, z: 0 }, { x: s, z: s }, { x: 0, z: s }];
  const a = corners[o.side], b = corners[(o.side + 1) % 4];
  const len = Math.abs(b.x - a.x) + Math.abs(b.z - a.z);
  const at = (t: number) => ({ x: ox + a.x + ((b.x - a.x) * t) / len, z: oz + a.z + ((b.z - a.z) * t) / len });
  return [at(o.from), at(o.to)];
}

/** The outline side that contains the segment, with from/to measured from its first vertex. */
function placeOnOutline(poly: Vec2[], seg: [Vec2, Vec2]): { side: number; from: number; to: number } | null {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const along = (q: Vec2) => (a.z === b.z ? (q.x - a.x) * Math.sign(b.x - a.x) : (q.z - a.z) * Math.sign(b.z - a.z));
    const len = Math.abs(b.x - a.x) + Math.abs(b.z - a.z);
    const onLine = a.z === b.z ? seg.every((q) => q.z === a.z) : seg.every((q) => q.x === a.x);
    if (!onLine) continue;
    const [f, t] = seg.map(along).sort((u, v) => u - v);
    if (f >= -1e-6 && t <= len + 1e-6) return { side: i, from: f, to: t };
  }
  return null;
}

export interface HouseRoomInput {
  room: RoomInput;
  items: RuleItem[];
  /** Item id → label for items of the other modules (ids are "row,col:id"). */
  labels: Record<string, string>;
  /** Modules in the room, the given one first. */
  modules: HouseModuleLike[];
}

/** Checker input for the room the module at row/col belongs to. */
export function houseRoomCheckInput(all: HouseModuleLike[], row: number, col: number): HouseRoomInput | null {
  const members = roomModules(all, row, col);
  if (members.length === 0) return null;
  const self = members[0];
  if (members.length === 1) return { ...moduleCheckInput(self), labels: {}, modules: members };

  const inRoom = new Set(members.map((m) => key(m.row, m.col)));
  const r0 = Math.min(...members.map((m) => m.row)), c0 = Math.min(...members.map((m) => m.col));
  const origin = (m: HouseModuleLike) => ({ x: (m.col - c0) * PITCH, z: (m.row - r0) * PITCH });
  const joined = (m: HouseModuleLike, d: Dir) => {
    const k = key(m.row + STEP[d][0], m.col + STEP[d][1]);
    const n = members.find((o) => key(o.row, o.col) === k);
    return !!n && isOpen(m.wallConfigs?.[d]) && isOpen(n.wallConfigs?.[OPP[d]]);
  };

  // Floor: interiors + the wall gap toward joined neighbours (+ the corner of a joined 2 × 2)
  const rects: Rect[] = [];
  for (const m of members) {
    const { x, z } = origin(m);
    rects.push({ x0: x, x1: x + MODULE_INTERIOR, z0: z, z1: z + MODULE_INTERIOR });
    if (joined(m, "east")) rects.push({ x0: x + MODULE_INTERIOR, x1: x + PITCH, z0: z, z1: z + MODULE_INTERIOR });
    if (joined(m, "south")) rects.push({ x0: x, x1: x + MODULE_INTERIOR, z0: z + MODULE_INTERIOR, z1: z + PITCH });
    if ([key(m.row, m.col + 1), key(m.row + 1, m.col), key(m.row + 1, m.col + 1)].every((k) => inRoom.has(k))) {
      rects.push({ x0: x + MODULE_INTERIOR, x1: x + PITCH, z0: z + MODULE_INTERIOR, z1: z + PITCH });
    }
  }
  const polygon = unionOutline(rects);

  // Openings of every side that is not open toward a module of this room
  const ceiling = Math.min(...members.map((m) => ceilingCm(m.heightVariant)));
  const openings: Opening[] = [];
  const items: RuleItem[] = [];
  const labels: Record<string, string> = {};
  for (const m of members) {
    const type = m.moduleType as RoomType;
    const walls: ModuleWalls = m.wallConfigs ? { ...standaloneWalls(type), ...m.wallConfigs } as ModuleWalls : standaloneWalls(type);
    const { x, z } = origin(m);
    for (const o of moduleRoom(type, walls, ceiling, moduleDoors(m)).openings) {
      if (joined(m, SIDE_DIR[o.side])) continue; // open toward the same room
      const placed = placeOnOutline(polygon, openingSegment(o, x, z));
      if (placed) openings.push({ ...o, ...placed });
    }
    const own = m === self;
    for (const it of moduleCheckInput(m).items) {
      const id = own ? it.id : `${key(m.row, m.col)}:${it.id}`;
      if (!own) labels[id] = `${it.label}${m.label ? ` (${m.label})` : ""}`;
      items.push({ ...it, id, x0: it.x0 + x, x1: it.x1 + x, z0: it.z0 + z, z1: it.z1 + z });
    }
  }
  return {
    room: { type: self.moduleType as RoomType, polygon, openings, ceiling, modules: members.length },
    items,
    labels,
    modules: members,
  };
}
