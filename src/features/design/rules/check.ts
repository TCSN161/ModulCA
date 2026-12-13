/**
 * Pure layout checker: room polygon + items (cm) + rules → violations.
 * No React, no store. Rules are data in ./rules.ts.
 */
import {
  depthProfile, faceOf, getSides, isFlat, longSides, maxSide, minSide, opposite,
  openingSpan, outsideRects, overlap1D, rectInPolygon, rectOverlap, zoneFromSide, type Rect, type Side,
} from "./geometry";
import { bedroomSet, headWall, hobSides, hobSink, notUnderWindow, oneSet, type Finding } from "./furnishingChecks";
import { FLAT_HEIGHT, FLOOR_OBSTACLE_MAX_BASE, LAYOUT_RULES } from "./rules";
import type {
  CheckSpec, Dir, LayoutRule, MinGrade, Opening, RoomInput, RuleItem, Severity, Violation,
} from "./types";

type Graded = "warn" | "block" | null;

/** value ≥ pass → ok; block ≤ value < pass → warn; value < block → block. */
export function gradeMin(value: number, g: MinGrade): Graded {
  const v = Math.round(value * 10) / 10;
  if (v >= g.pass) return null;
  return v >= g.block ? "warn" : "block";
}

function resolve(rule: LayoutRule, room: RoomInput, g: Exclude<Graded, null>): Severity {
  const base = room.modules >= 2 && rule.severityMultiModule ? rule.severityMultiModule : rule.severity;
  if (base === "block") return g;
  return base === "warn" ? "warn" : "recommend";
}

interface Ctx {
  room: RoomInput;
  sides: Side[];
  items: RuleItem[];
  targets: RuleItem[];
  rule: LayoutRule;
  out: Violation[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function push(c: Ctx, g: Exclude<Graded, null>, items: string[], detail: string, measured?: number, required?: number) {
  c.out.push({
    ruleId: c.rule.id, severity: resolve(c.rule, c.room, g), items, detail,
    ...(measured !== undefined ? { measured: r1(measured) } : {}),
    ...(required !== undefined ? { required } : {}),
  });
}

const report = (c: Ctx, f: Finding | null) => { if (f) push(c, f.grade, f.items, f.detail, f.measured, f.required); };

/** Floor obstacles: not flat and low enough to stand in the way. */
function obstacles(items: RuleItem[], self?: RuleItem, ignoreTags: string[] = []): Rect[] {
  return items.filter((o) =>
    o !== self && !isFlat(o, FLAT_HEIGHT) && o.base < FLOOR_OBSTACLE_MAX_BASE &&
    !o.tags.some((t) => ignoreTags.includes(t)) &&
    // stacked on / under the item itself (e.g. pegboard over a bench)
    !(self && overlap1D(o.x0, o.x1, self.x0, self.x1) > 2 && overlap1D(o.z0, o.z1, self.z0, self.z1) > 2));
}

function doors(c: Ctx): { o: Opening; side: Side; lo: number; hi: number }[] {
  return c.room.openings.filter((o) => o.kind === "door").map((o) => {
    const side = c.sides[o.side];
    return { o, side, ...openingSpan(o, side) };
  });
}

// ── Check implementations ────────────────────────────────────────────

const CHECKS: { [K in CheckSpec["type"]]: (c: Ctx, s: Extract<CheckSpec, { type: K }>) => void } = {
  inside(c, s) {
    const maxTop = Math.min(s.maxTop, c.room.ceiling);
    for (const it of c.targets) {
      if (!rectInPolygon(it, c.room.polygon)) push(c, "block", [it.id], "footprint leaves the room polygon");
      else if (it.top > maxTop + 1e-6) push(c, "block", [it.id], "taller than the ceiling", it.top, maxTop);
    }
  },

  overlap(c, s) {
    const solid = c.targets.filter((it) => !isFlat(it, s.flatHeight));
    for (let i = 0; i < solid.length; i++) {
      for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i], b = solid[j];
        const { dx, dz } = rectOverlap(a, b);
        const dy = overlap1D(a.base, a.top, b.base, b.top);
        if (dx > s.tolerance && dz > s.tolerance && dy > s.tolerance) {
          push(c, "block", [a.id, b.id], `3D overlap ${r1(dx)}×${r1(dz)}×${r1(dy)} cm`);
        }
      }
    }
  },

  doorSwing(c, s) {
    for (const d of doors(c)) {
      if (d.o.swing !== "in") continue;
      const zone = zoneFromSide(d.side, d.lo, d.hi, 0, d.hi - d.lo);
      for (const it of c.targets) {
        // a level shower tray still carries its riser and screen
        if ((isFlat(it, FLAT_HEIGHT) && !it.tags.includes("shower")) || it.base >= s.clearHeight) continue;
        const { dx, dz } = rectOverlap(it, zone);
        if (dx > s.tolerance && dz > s.tolerance) push(c, "block", [it.id], `in the swing zone of the door on side ${d.side.index}`);
      }
    }
  },

  doorCorridor(c, s) {
    for (const d of doors(c)) {
      for (const it of c.targets) {
        const inner = rectOverlap(it, zoneFromSide(d.side, d.lo, d.hi, 0, s.blockDepth));
        const outer = rectOverlap(it, zoneFromSide(d.side, d.lo, d.hi, s.blockDepth, s.warnDepth));
        if (inner.dx > s.tolerance && inner.dz > s.tolerance) push(c, "block", [it.id], `bed within ${s.blockDepth} cm straight in from the door on side ${d.side.index}`);
        else if (outer.dx > s.tolerance && outer.dz > s.tolerance) push(c, "warn", [it.id], `bed within ${s.warnDepth} cm straight in from the door on side ${d.side.index}`);
      }
    }
  },

  path(c, s) { checkPath(c, s); },

  clearFront(c, s) {
    for (const it of c.targets) {
      const face = faceOf(it, it.front);
      const obs = obstacles(c.items, it, s.ignoreTags);
      const prof = depthProfile(c.sides, face, it.front, obs);
      const depth = prof.length ? Math.min(...prof) : 0;
      const g = s.swingDepth && it.doorType !== "sliding" ? s.swingDepth : s.depth;
      const res = gradeMin(depth, g);
      if (res) push(c, res, [it.id], `free depth in front (${it.front}) ${r1(depth)} cm`, depth, g.pass);
    }
  },

  clearLongSide(c, s) {
    for (const it of c.targets) {
      if (minSide(it) < s.minWidth || maxSide(it) < s.minLength) {
        push(c, "block", [it.id], `bed ${r1(minSide(it))}×${r1(maxSide(it))} cm is below the adult minimum ${s.minWidth}×${s.minLength}`);
      }
      const obs = obstacles(c.items, it);
      let best = 0;
      for (const dir of longSides(it)) {
        const prof = depthProfile(c.sides, faceOf(it, dir), dir, obs);
        let run = 0;
        for (const d of prof) { run = d >= s.depth ? run + 1 : 0; best = Math.max(best, run); }
      }
      if (best < s.minRun) push(c, "block", [it.id], `longest long-side stretch with ${s.depth} cm free is ${best} cm`, best, s.minRun);
    }
  },

  minSize(c, s) {
    for (const it of c.targets) {
      const res = gradeMin(minSide(it), s.side);
      if (res) push(c, res, [it.id], `shortest side ${r1(minSide(it))} cm`, minSide(it), s.side.pass);
    }
  },

  windowHeight(c, s) {
    for (const o of c.room.openings) {
      if (o.kind !== "window") continue;
      const side = c.sides[o.side];
      const span = openingSpan(o, side);
      const zone = zoneFromSide(side, span.lo, span.hi, 0, s.zone);
      for (const it of c.targets) {
        // A2: items fully below the sill (high window) or above the head are fine
        if (isFlat(it, FLAT_HEIGHT) || it.base >= o.head || it.top <= o.sill) continue;
        const { dx, dz } = rectOverlap(it, zone);
        if (dx <= 1 || dz <= 1 || it.top <= s.okTop) continue;
        push(c, it.top > s.blockAbove ? "block" : "warn", [it.id], `top ${r1(it.top)} cm within ${s.zone} cm of the window on side ${o.side}`, it.top, s.okTop);
      }
    }
  },

  wallType(c, s) {
    for (const it of c.targets) {
      const mounted = it.base > 0;
      const tall = !mounted && it.top >= s.tallHeight;
      if (!mounted && !tall && !it.tags.some((t) => t === "wardrobe" || t === "tv")) continue;
      if (it.tags.includes("partition")) continue; // free-standing divider (5.12 sauna cabin)
      const back = opposite[it.front];
      const face = faceOf(it, back);
      const walls = c.sides.filter((w) => w.axis === face.axis && w.inward === it.front &&
        Math.abs(w.at - face.at) <= s.touch && overlap1D(w.lo, w.hi, face.lo, face.hi) > 1);
      if (!walls.length) {
        push(c, "block", [it.id], `${mounted ? "wall-mounted" : "wall-backed"} item has no wall behind it (${back})`);
        continue;
      }
      for (const w of walls) {
        for (const o of c.room.openings.filter((op) => op.side === w.index)) {
          const span = openingSpan(o, w);
          if (overlap1D(span.lo, span.hi, face.lo, face.hi) > 1 && overlap1D(o.sill, o.head, it.base, it.top) > 0) {
            push(c, "block", [it.id], `backed onto a ${o.kind} on side ${w.index}, not a solid wall`);
          }
        }
      }
    }
  },

  // 5.12 — every module has a roof; an item placed `outside` is not passed to the checker.
  notIndoors(c) {
    for (const it of c.targets) push(c, "block", [it.id], "stands inside the module, under the roof");
  },

  minCeiling(c, s) {
    if (c.room.ceiling + 1e-6 < s.height) {
      push(c, "block", c.targets.map((it) => it.id), `room clear height ${c.room.ceiling} cm`, c.room.ceiling, s.height);
    }
  },

  // ── 5.13, R1b §4.2 ──
  roomMinSize(c, s) {
    const xs = c.room.polygon.map((p) => p.x), zs = c.room.polygon.map((p) => p.z);
    const a = Math.max(...xs) - Math.min(...xs), b = Math.max(...zs) - Math.min(...zs);
    const short = Math.min(a, b), long = Math.max(a, b);
    const gs = gradeMin(short, s.short), gl = gradeMin(long, s.long);
    const g = gs === "block" || gl === "block" ? "block" : gs ?? gl;
    if (g) push(c, g, [], `room ${r1(short)}×${r1(long)} cm, needs ${s.short.pass}×${s.long.pass}`, gs ? short : long, gs ? s.short.pass : s.long.pass);
  },

  ceilingGrade(c, s) {
    const g = gradeMin(c.room.ceiling, s.height);
    if (g) push(c, g, [], `room clear height ${c.room.ceiling} cm`, c.room.ceiling, s.height.pass);
  },

  doorSwingOut(c, s) {
    const unless = s.unlessTag;
    if (unless && c.items.some((it) => it.tags.includes(unless))) return;
    for (const d of doors(c)) {
      if (d.o.swing === "in") push(c, "block", [], `door on side ${d.side.index} swings into the room`);
    }
  },

  adjacentRun(c, s) {
    const run = c.items.filter((o) => o.tags.some((t) => s.runTags.includes(t)));
    for (const it of c.targets) {
      const alongX = it.front === "north" || it.front === "south";
      const lo = (r: Rect) => (alongX ? r.x0 : r.z0), hi = (r: Rect) => (alongX ? r.x1 : r.z1);
      const same = run.filter((o) => o !== it && o.front === it.front &&
        (alongX ? overlap1D(o.z0, o.z1, it.z0, it.z1) : overlap1D(o.x0, o.x1, it.x0, it.x1)) > 2);
      // chain of touching run items on each side of the hob
      const reach = (dir: -1 | 1): number => {
        let edge = dir < 0 ? lo(it) : hi(it), total = 0;
        for (;;) {
          const next = same.find((o) => Math.abs((dir < 0 ? hi(o) : lo(o)) - edge) <= s.touch);
          if (!next) return total;
          total += hi(next) - lo(next);
          edge = dir < 0 ? lo(next) : hi(next);
          if (total > 1000) return total;
        }
      };
      const best = Math.max(reach(-1), reach(1));
      if (best < s.min) push(c, "block", [it.id], `worktop beside it ${r1(best)} cm`, best, s.min);
    }
  },

  itemGap(c, s) {
    const others = c.items.filter((o) => o.tags.some((t) => s.otherTags.includes(t)));
    for (const it of c.targets) {
      for (const o of others) {
        if (o === it) continue;
        const d = gap(it, o);
        if (d < s.min) push(c, "block", [it.id, o.id], `gap ${r1(d)} cm`, d, s.min);
      }
    }
  },

  freeArea(c, s) {
    for (const it of c.targets) {
      const prof = depthProfile(c.sides, faceOf(it, it.front), it.front, obstacles(c.items, it, s.ignoreTags));
      const area = prof.reduce((a, d) => a + d, 0);
      if (area < s.min) push(c, "block", [it.id], `free area in front ${r1(area / 10000)} m²`, area, s.min);
    }
  },

  // ── 2.23, R14 §11 B ──
  headWall(c, s) { for (const it of c.targets) report(c, headWall(c.room, c.sides, it, s)); },
  hobSink(c, s) { for (const it of c.targets) report(c, hobSink(it, c.items, s)); },
  hobSides(c, s) { for (const it of c.targets) report(c, hobSides(it, c.items, s)); },
  notUnderWindow(c, s) { for (const it of c.targets) report(c, notUnderWindow(c.room, c.sides, it, s)); },
  oneSet(c) { for (const f of oneSet(c.items)) report(c, f); },
  bedroomSet(c, s) { for (const f of bedroomSet(c.items, s)) report(c, f); },

  doorWidth(c, s) {
    for (const d of doors(c)) {
      const w = d.hi - d.lo;
      if (w + 1e-6 < s.min) push(c, "block", [], `door on side ${d.side.index} is ${r1(w)} cm wide`, w, s.min);
    }
  },
};

// ── GEN-05: grid flood fill ──────────────────────────────────────────

interface Face { at: number; lo: number; hi: number; dir: Dir }

function pathTargets(c: Ctx): { id: string; faces: Face[] }[] {
  const t: { id: string; faces: Face[] }[] = [];
  const f = (it: RuleItem, dir: Dir): Face => ({ ...faceOf(it, dir), dir });
  const desks = c.items.filter((i) => i.tags.includes("desk"));
  for (const it of c.items) {
    if (it.tags.includes("bed")) t.push({ id: it.id, faces: longSides(it).map((d) => f(it, d)) });
    else if (it.tags.includes("wardrobe") || it.tags.includes("fixture")) t.push({ id: it.id, faces: [f(it, it.front)] });
    else if (it.tags.includes("seat") && desks.some((d) => gap(it, d) <= 40)) {
      t.push({ id: it.id, faces: (["north", "south", "east", "west"] as Dir[]).map((d) => f(it, d)) });
    }
  }
  return t;
}

function gap(a: Rect, b: Rect): number {
  const gx = Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1));
  const gz = Math.max(0, Math.max(a.z0, b.z0) - Math.min(a.z1, b.z1));
  return Math.max(gx, gz);
}

function checkPath(c: Ctx, s: Extract<CheckSpec, { type: "path" }>) {
  // Entries: the doors. A module without a door (bathroom off a hallway,
  // terrace) is entered through its open sides (shared / none walls, A1):
  // those count as one entry, reaching a target from any of them is enough.
  const realDoors = doors(c);
  const openSides = c.room.openings.filter((o) => o.kind === "open").map((o) => {
    const side = c.sides[o.side];
    return { o, side, ...openingSpan(o, side) };
  });
  const ds = realDoors.length ? realDoors : openSides;
  const grouped = !realDoors.length;
  if (!ds.length) return;
  const xs = c.room.polygon.map((p) => p.x), zs = c.room.polygon.map((p) => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const g = s.grid;
  const nx = Math.floor((maxX - minX) / g) + 1, nz = Math.floor((maxZ - minZ) / g) + 1;
  const obs = obstacles(c.items);
  const holes = outsideRects(c.room.polygon);
  const widths: number[] = [];
  for (let w = s.width.pass; w >= 30; w -= 5) widths.push(w);
  const near = (cx: number, cz: number, face: Face, w: number) => {
    const along = face.dir === "north" || face.dir === "south" ? cx : cz;
    const d = face.dir === "north" ? face.at - cz : face.dir === "south" ? cz - face.at : face.dir === "west" ? face.at - cx : cx - face.at;
    return along >= face.lo - 1e-6 && along <= face.hi + 1e-6 && d >= -1e-6 && d <= w / 2 + g;
  };
  const doorFace = (d: (typeof ds)[number], w: number): Face => {
    const m = (d.lo + d.hi) / 2, half = Math.max(0, (d.hi - d.lo - w) / 2 + g);
    return { at: d.side.at, lo: m - half, hi: m + half, dir: d.side.inward };
  };

  // reach[w][entry] = set of reachable cells (one entry per door, or all open sides together)
  const entries = grouped ? [ds] : ds.map((d) => [d]);
  const reachCache = new Map<number, { walk: Uint8Array; seen: Uint8Array[] }>();
  const solve = (w: number) => {
    const hit = reachCache.get(w);
    if (hit) return hit;
    const walk = new Uint8Array(nx * nz);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const cx = minX + i * g, cz = minZ + k * g;
      const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - w / 2, z1 = cz + w / 2;
      if (x0 < minX || x1 > maxX || z0 < minZ || z1 > maxZ) continue;
      const hits = (o: Rect, by: number) => Math.min(o.x1, x1) - Math.max(o.x0, x0) > by && Math.min(o.z1, z1) - Math.max(o.z0, z0) > by;
      if (holes.some((h) => hits(h, 0)) || obs.some((o) => hits(o, 0.5))) continue;
      walk[i * nz + k] = 1;
    }
    const seen = entries.map((group) => {
      const vis = new Uint8Array(nx * nz);
      const q: number[] = [];
      const faces = group.map((d) => doorFace(d, w));
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        if (walk[i * nz + k] && faces.some((face) => near(minX + i * g, minZ + k * g, face, w))) { vis[i * nz + k] = 1; q.push(i * nz + k); }
      }
      while (q.length) {
        const cur = q.pop()!;
        const i = Math.floor(cur / nz), k = cur % nz;
        for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + di, nk = k + dk;
          if (ni < 0 || nk < 0 || ni >= nx || nk >= nz) continue;
          const n = ni * nz + nk;
          if (walk[n] && !vis[n]) { vis[n] = 1; q.push(n); }
        }
      }
      return vis;
    });
    const res = { walk, seen };
    reachCache.set(w, res);
    return res;
  };
  const reaches = (w: number, di: number, faces: Face[]) => {
    const { seen } = solve(w);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      if (seen[di][i * nz + k] && faces.some((f) => near(minX + i * g, minZ + k * g, f, w))) return true;
    }
    return false;
  };

  const targets = pathTargets(c);
  if (grouped) {
    const sidesLabel = ds.map((d) => d.side.index).join("+");
    for (const t of targets) {
      const best = widths.find((w) => reaches(w, 0, t.faces)) ?? 0;
      const res = gradeMin(best, s.width);
      if (res) push(c, res, [t.id], `from the open side(s) ${sidesLabel} to ${t.id}: widest clear path ${best} cm`, best, s.width.pass);
    }
    return;
  }
  ds.forEach((d, di) => {
    const all = [
      ...targets,
      ...ds.filter((_, j) => j !== di).map((o, j) => ({ id: `door@side${o.side.index}#${j}`, faces: [doorFace(o, s.width.pass)] })),
    ];
    for (const t of all) {
      const best = widths.find((w) => reaches(w, di, t.faces)) ?? 0;
      const res = gradeMin(best, s.width);
      if (res) push(c, res, t.id.startsWith("door@") ? [] : [t.id],
        `from the door on side ${d.side.index} to ${t.id}: widest clear path ${best} cm`, best, s.width.pass);
    }
  });
}

// ── Entry point ──────────────────────────────────────────────────────

/** Run every applicable rule; violations come back in rule order. */
export function checkLayout(room: RoomInput, items: RuleItem[], rules: LayoutRule[] = LAYOUT_RULES): Violation[] {
  const sides = getSides(room.polygon);
  const out: Violation[] = [];
  for (const rule of rules) {
    if (rule.rooms !== "any" && !rule.rooms.includes(room.type)) continue;
    const tags = rule.appliesTo?.itemTags;
    const targets = tags ? items.filter((it) => it.tags.some((t) => tags.includes(t))) : items;
    if (tags && !targets.length) continue;
    const ctx: Ctx = { room, sides, items, targets, rule, out };
    (CHECKS[rule.check.type] as (c: Ctx, s: CheckSpec) => void)(ctx, rule.check);
  }
  return out;
}
