/** 5.38: small plane geometry for the garden sketch. No dependencies. */
import type { Pt } from "./types";

/** A convex polygon, a segment or a point, grown by `r` (circle = point + r, path piece = segment + half width). */
export interface Blob { pts: Pt[]; r: number }

export const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
export const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
export const len = (a: Pt) => Math.hypot(a[0], a[1]);
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const unit = (a: Pt): Pt => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
export const perp = (a: Pt): Pt => [-a[1], a[0]];
export const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Rectangle `w` along `u` and `d` across it, around its middle. */
export function rectAt(c: Pt, w: number, d: number, u: Pt = [1, 0]): Pt[] {
  const v = perp(u);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Pt[]).map(([i, j]) => add(add(c, u, (i * w) / 2), v, (j * d) / 2));
}
export const box = (x0: number, z0: number, x1: number, z1: number): Pt[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const middle = (pts: Pt[]): Pt => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

export const signedArea = (pts: Pt[]) =>
  pts.reduce((s, [x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]; return s + x * ny - nx * y; }, 0) / 2;

/** Centre of mass of a polygon (the mean of the corners drifts on uneven plots). */
export function centroid(pts: Pt[]): Pt {
  const a = signedArea(pts);
  if (Math.abs(a) < 1e-6) return [0, 0];
  let x = 0, y = 0;
  pts.forEach(([px, py], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const c = px * ny - nx * py;
    x += (px + nx) * c; y += (py + ny) * c;
  });
  return [x / (6 * a), y / (6 * a)];
}

export function inside(p: Pt, poly: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export function pointToSegment(p: Pt, a: Pt, b: Pt): number {
  const ab = sub(b, a), l2 = dot(ab, ab);
  const t = l2 ? Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2)) : 0;
  return dist(p, add(a, ab, t));
}

const cross = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
}
function segmentToSegment(a: Pt, b: Pt, c: Pt, d: Pt): number {
  if (segmentsCross(a, b, c, d)) return 0;
  return Math.min(pointToSegment(a, c, d), pointToSegment(b, c, d), pointToSegment(c, a, b), pointToSegment(d, a, b));
}

export const edges = (pts: Pt[]): [Pt, Pt][] =>
  pts.length === 1 ? [[pts[0], pts[0]]] : pts.length === 2 ? [[pts[0], pts[1]]] : pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);

/** Free space between two blobs; ≤ 0 = they touch or overlap. */
export function gap(a: Blob, b: Blob): number {
  if ((a.pts.length > 2 && inside(middle(b.pts), a.pts)) || (b.pts.length > 2 && inside(middle(a.pts), b.pts))) return -1;
  let best = Infinity;
  for (const [p, q] of edges(a.pts)) for (const [s, t] of edges(b.pts)) best = Math.min(best, segmentToSegment(p, q, s, t));
  return best - a.r - b.r;
}

/** Distance from a blob to the plot boundary from the inside; negative = it sticks out. */
export function insetIn(a: Blob, plot: Pt[]): number {
  if (a.pts.some((p) => !inside(p, plot))) return -1;
  let best = Infinity;
  for (const [p, q] of edges(a.pts)) for (const [s, t] of edges(plot)) best = Math.min(best, segmentToSegment(p, q, s, t));
  return best - a.r;
}

export function bounds(pts: Pt[]) {
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** Repeatable "random" number 0..1 from integers: the same plot always gets the same garden. */
export function noise(...n: number[]): number {
  const s = Math.sin(n.reduce((a, v, i) => a + v * (12.9898 + i * 65.233), 1.5)) * 43758.5453;
  return s - Math.floor(s);
}
