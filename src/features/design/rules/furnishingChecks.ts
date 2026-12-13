/** Checks behind furnishingRules.ts. Pure: room + items → findings (check.ts grades and reports them). */
import { faceOf, openingSpan, opposite, overlap1D, rectOverlap, zoneFromSide, maxSide, minSide, type Rect, type Side } from "./geometry";
import type { CheckSpec, ItemTag, RoomInput, RuleItem } from "./types";

export interface Finding { grade: "warn" | "block"; items: string[]; detail: string; measured?: number; required?: number }
type Spec<K extends CheckSpec["type"]> = Extract<CheckSpec, { type: K }>;

/** Distance between two spans, 0 when they touch or overlap. */
const apart = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.max(a0, b0) - Math.min(a1, b1));

/** BED-01: a wall behind the head, without a window over it or a door next to it. */
export function headWall(room: RoomInput, sides: Side[], bed: RuleItem, s: Spec<"headWall">): Finding | null {
  const face = faceOf(bed, opposite[bed.front]);
  const wall = sides.find((w) => w.axis === face.axis && w.inward === bed.front &&
    Math.abs(w.at - face.at) <= s.reach && overlap1D(w.lo, w.hi, face.lo, face.hi) > 1);
  const bad = (detail: string): Finding => ({ grade: "warn", items: [bed.id], detail });
  if (!wall) return bad("no wall behind the bed head");
  for (const o of room.openings.filter((x) => x.side === wall.index)) {
    const { lo, hi } = openingSpan(o, wall);
    if (o.kind === "door" ? apart(lo, hi, face.lo, face.hi) < s.doorNear : overlap1D(lo, hi, face.lo, face.hi) > 1) {
      return bad(`bed head on the wall of a ${o.kind} (side ${wall.index})`);
    }
  }
  return null;
}

/** KIT-08: way along the worktop from hob to sink (round a corner both legs count). */
export function hobSink(hob: RuleItem, items: RuleItem[], s: Spec<"hobSink">): Finding | null {
  let worst: Finding | null = null;
  for (const sink of items.filter((i) => i.tags.includes("sink"))) {
    const d = apart(hob.x0, hob.x1, sink.x0, sink.x1) + apart(hob.z0, hob.z1, sink.z0, sink.z1);
    if (d + 0.05 >= s.gap.pass || (worst && worst.measured! <= d)) continue;
    worst = { grade: d < s.gap.block ? "block" : "warn", items: [hob.id, sink.id], detail: "worktop between hob and sink", measured: d, required: s.gap.pass };
  }
  return worst;
}

/** KIT-06: touching worktop on each side of the hob, along the same front (a corner counts). */
export function hobSides(hob: RuleItem, items: RuleItem[], s: Spec<"hobSides">): Finding | null {
  const alongX = hob.front === "north" || hob.front === "south";
  const lo = (r: Rect) => (alongX ? r.x0 : r.z0), hi = (r: Rect) => (alongX ? r.x1 : r.z1);
  const deep = (a: Rect, b: Rect) => (alongX ? overlap1D(a.z0, a.z1, b.z0, b.z1) : overlap1D(a.x0, a.x1, b.x0, b.x1));
  const tops = items.filter((o) => o !== hob && o.tags.includes("counter") && deep(o, hob) > 2);
  const reach = (dir: -1 | 1) => {
    let edge = dir < 0 ? lo(hob) : hi(hob), total = 0;
    for (let i = 0; i <= tops.length; i++) {
      const next = tops.find((o) => Math.abs((dir < 0 ? hi(o) : lo(o)) - edge) <= s.touch);
      if (!next) break;
      total += hi(next) - lo(next);
      edge = dir < 0 ? lo(next) : hi(next);
    }
    return total;
  };
  const least = Math.min(reach(-1), reach(1));
  return least + 0.05 >= s.min ? null : { grade: "warn", items: [hob.id], detail: "worktop on the narrower side of the hob", measured: least, required: s.min };
}

/** KIT-07: nothing of the item in front of a window. */
export function notUnderWindow(room: RoomInput, sides: Side[], it: RuleItem, s: Spec<"notUnderWindow">): Finding | null {
  for (const o of room.openings.filter((x) => x.kind === "window")) {
    const side = sides[o.side], { lo, hi } = openingSpan(o, side);
    const { dx, dz } = rectOverlap(it, zoneFromSide(side, lo, hi, 0, s.zone));
    if (dx > 1 && dz > 1) return { grade: "warn", items: [it.id], detail: `under the window on side ${o.side}` };
  }
  return null;
}

/** A table the house can eat at: at least 80 × 60 with a chair or a bench (LIV-06). */
export function diningTables(items: RuleItem[]): RuleItem[] {
  const seats = items.filter((i) => i.tags.includes("seat") || /bench/i.test(i.label));
  return items.filter((t) => t.tags.includes("table") && !/coffee|side/i.test(t.label) && maxSide(t) >= 79.9 && minSide(t) >= 59.9 && t.top >= 65 &&
    seats.some((c) => apart(t.x0, t.x1, c.x0, c.x1) + apart(t.z0, t.z1, c.z0, c.z1) <= 20));
}
/** A table for four or more: the one a room has once. */
const LARGE_TABLE = 119.9;

/** PRG-01: 2+ modules are one room with one set of furniture, not one set per module. */
export function oneSet(items: RuleItem[]): Finding[] {
  const tagged = (t: ItemTag) => items.filter((i) => i.tags.includes(t));
  const groups: [string, "warn" | "block", RuleItem[]][] = [
    ["hob", "block", tagged("hob")],
    ["sink", "block", tagged("sink")],
    // the screen, not the unit under it
    ["TV", "warn", tagged("tv").filter((i) => i.base > 0)],
    ["sofa", "warn", tagged("sofa")],
    ["large table", "warn", diningTables(items).filter((t) => maxSide(t) >= LARGE_TABLE)],
  ];
  return groups.filter(([, , g]) => g.length > 1)
    .map(([what, grade, g]) => ({ grade, items: g.map((i) => i.id), detail: `${g.length} × ${what} in one room` }));
}

/** PRG-02: a real bed and a wardrobe. */
export function bedroomSet(items: RuleItem[], s: Spec<"bedroomSet">): Finding[] {
  const out: Finding[] = [];
  const real = items.some((i) => i.tags.includes("bed") && minSide(i) >= s.width - 0.05 && maxSide(i) >= s.length - 0.05);
  if (!real) out.push({ grade: "warn", items: items.filter((i) => i.tags.includes("bed")).map((i) => i.id), detail: `no bed of ${s.width} × ${s.length}` });
  const wardrobes = items.filter((i) => i.tags.includes("wardrobe"));
  if (!wardrobes.length) out.push({ grade: "warn", items: [], detail: "no wardrobe" });
  return out;
}
