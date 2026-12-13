/**
 * 5.38: path finding on the plot (A* on a grid), so a path reaches its door
 * around the building. Straight with few turns, or soft curves (natural style).
 */
import type { Board, Clear } from "./board";
import { bounds, dist, inside, lerp } from "./geometry";
import type { Pt } from "./types";

const CELL = 0.5;
const MAX_CELLS = 130;

interface Node { i: number; j: number; dir: number; cost: number; est: number }

class Heap {
  private a: Node[] = [];
  get size() { return this.a.length; }
  push(n: Node) {
    const a = this.a; a.push(n);
    for (let i = a.length - 1; i > 0;) { const p = (i - 1) >> 1; if (a[p].est <= a[i].est) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop(): Node {
    const a = this.a, top = a[0], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1; let m = i;
        if (l < a.length && a[l].est < a[m].est) m = l;
        if (l + 1 < a.length && a[l + 1].est < a[m].est) m = l + 1;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

const DIRS: Pt[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

export interface RouteOptions { from: Pt[]; to: Pt; width: number; soft: boolean; margin: number; clear: Clear; /** Added after `to`, so a soft path arrives square to the door. */ last?: Pt }

/** Way from any of `from` to `to`, both ends included; null = no way of that width. */
export function route(board: Board, o: RouteOptions): Pt[] | null {
  const b = bounds(board.plot);
  const cell = Math.max(CELL, Math.max(b.x1 - b.x0, b.z1 - b.z0) / MAX_CELLS);
  // the grid runs through the target, so a path in front of a door is straight
  const at = (i: number, j: number): Pt => [o.to[0] + i * cell, o.to[1] + j * cell];
  const r = o.width / 2;
  const lim = { i0: Math.ceil((b.x0 - o.to[0]) / cell), i1: Math.floor((b.x1 - o.to[0]) / cell), j0: Math.ceil((b.z0 - o.to[1]) / cell), j1: Math.floor((b.z1 - o.to[1]) / cell) };
  const key = (i: number, j: number) => `${i},${j}`;
  const memo = new Map<string, boolean>();
  const ok = (i: number, j: number) => {
    if (i < lim.i0 || i > lim.i1 || j < lim.j0 || j > lim.j1) return false;
    const k = key(i, j);
    let v = memo.get(k);
    if (v === undefined) memo.set(k, (v = board.free({ pts: [at(i, j)], r }, o.margin, o.clear)));
    return v;
  };
  if (!ok(0, 0)) return null;

  const turn = o.soft ? 0.15 : 3;
  const dirs = o.soft ? 8 : 4;
  const open = new Heap();
  const best = new Map<string, number>();
  const came = new Map<string, { prev: string | null; p: Pt }>();
  const h = (i: number, j: number) => (o.soft ? Math.hypot(i, j) : Math.abs(i) + Math.abs(j)) * cell;
  for (const s of o.from) {
    const i = Math.round((s[0] - o.to[0]) / cell), j = Math.round((s[1] - o.to[1]) / cell);
    if (!ok(i, j)) continue;
    const k = `${i},${j},-1`;
    if (best.has(k)) continue;
    best.set(k, 0); came.set(k, { prev: null, p: s });
    open.push({ i, j, dir: -1, cost: 0, est: h(i, j) });
  }
  while (open.size) {
    const n = open.pop(), k = `${n.i},${n.j},${n.dir}`;
    if (n.cost > best.get(k)!) continue;
    if (n.i === 0 && n.j === 0) {
      const back: Pt[] = [];
      for (let c: string | null = k; c; c = came.get(c)!.prev) back.push(came.get(c)!.p);
      back.reverse();
      back[back.length - 1] = o.to;
      if (o.last) back.push(o.last);
      return finish(back, board, o, r);
    }
    for (let d = 0; d < dirs; d++) {
      const i = n.i + DIRS[d][0], j = n.j + DIRS[d][1];
      if (!ok(i, j)) continue;
      if (d > 3 && (!ok(n.i, j) || !ok(i, n.j))) continue;
      const cost = n.cost + cell * Math.hypot(...DIRS[d]) + (n.dir >= 0 && n.dir !== d ? turn : 0);
      const nk = `${i},${j},${d}`;
      if (cost >= (best.get(nk) ?? Infinity)) continue;
      best.set(nk, cost); came.set(nk, { prev: k, p: at(i, j) });
      open.push({ i, j, dir: d, cost, est: cost + h(i, j) });
    }
  }
  return null;
}

/** Same line with fewer points; the soft style also cuts corners and rounds them. */
function finish(pts: Pt[], board: Board, o: RouteOptions, r: number): Pt[] {
  const clear = (a: Pt, b: Pt) => inside(lerp(a, b, 0.5), board.plot) && board.free({ pts: [a, b], r }, o.margin, o.clear);
  if (!o.soft) return straighten(pts);
  const out: Pt[] = [pts[0]];
  for (let i = 0; i < pts.length - 1;) {
    let j = pts.length - 1;
    while (j > i + 1 && !clear(pts[i], pts[j])) j--;
    out.push(pts[j]); i = j;
  }
  let line = out;
  for (let pass = 0; pass < 3; pass++) {
    const next: Pt[] = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      if (i > 0) next.push(lerp(line[i], line[i + 1], 0.25));
      if (i < line.length - 2) next.push(lerp(line[i], line[i + 1], 0.75));
    }
    next.push(line[line.length - 1]);
    if (!next.slice(1).every((p, i) => clear(next[i], p))) break;
    line = next;
  }
  return line;
}

export function straighten(pts: Pt[]): Pt[] {
  return pts.filter((p, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const a = pts[i - 1], b = pts[i + 1];
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-6;
  });
}

/** Points every `step` metres along a line (both ends included). */
export function along(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const n = Math.max(1, Math.ceil(dist(pts[i - 1], pts[i]) / step));
    for (let k = 1; k <= n; k++) out.push(lerp(pts[i - 1], pts[i], k / n));
  }
  return out;
}
