/** 5.38: the garden sketch as plain plan shapes (same list for the slide, the PDF and the small pictures of the chooser). */
import type { Shape } from "@/features/presentation/plan/shapes";
import { add, dist, perp, rectAt, sub, unit } from "./geometry";
import { COLORS, DECK } from "./palette";
import type { Item, Path, Pt, SiteLayout } from "./types";

type Map = (p: Pt) => Pt;

const round = (v: number) => Math.round(v * 100) / 100;

/** Circle as a path: polygons of 24 corners would make the PDF heavy. */
function circle([x, y]: Pt, r: number): string {
  return `M${round(x - r)} ${round(y)}a${round(r)} ${round(r)} 0 1 0 ${round(2 * r)} 0a${round(r)} ${round(r)} 0 1 0 ${round(-2 * r)} 0Z`;
}

/** Outline of a path strip (both edges, mitred). */
export function strip(p: Path): Pt[] {
  const { pts, width } = p, left: Pt[] = [], right: Pt[] = [];
  pts.forEach((c, i) => {
    const a = i > 0 ? unit(sub(c, pts[i - 1])) : null, b = i < pts.length - 1 ? unit(sub(pts[i + 1], c)) : null;
    const t = unit(a && b ? add(a, b) : (a ?? b)!);
    const n = perp(t), ref = perp((a ?? b)!);
    const k = Math.min(1.5, 1 / Math.max(0.4, n[0] * ref[0] + n[1] * ref[1])) * (width / 2);
    left.push(add(c, n, k)); right.push(add(c, n, -k));
  });
  return [...left, ...right.reverse()];
}

/** Corners of a piece of furniture in plan. */
export const itemCorners = (i: Item): Pt[] => rectAt(i.at, i.w, i.d, [Math.cos(i.rot), -Math.sin(i.rot)]);

/** `at` = house frame → drawing; `u` = 1 % of the drawing (line widths). Draw before the house. */
export function gardenShapes(g: SiteLayout, at: Map, u: number): Shape[] {
  const C = COLORS[g.style], out: Shape[] = [];
  const poly = (pts: Pt[], fill: string, stroke?: string, width = 0.12) => out.push({ k: "poly", pts: pts.map(at), fill, ...(stroke ? { stroke, width: width * u } : {}) });
  const line = (a: Pt, b: Pt, stroke: string, width: number) => out.push({ k: "poly", open: true, pts: [at(a), at(b)], stroke, width });

  for (const p of g.paths) poly(strip(p), C.path);
  for (const a of g.areas) {
    if (a.kind === "bed") poly(a.pts, C.bed);
    else if (a.kind === "veg") { poly(a.pts, C.soil, C.timber, 0.35); rows(a.pts).forEach(([p, q]) => line(p, q, C.leaf, 0.22)); }
    else poly(a.pts, a.kind === "parking" ? C.parking : a.kind === "play" ? C.play : a.kind === "seat" ? C.seat : a.kind === "deck" ? DECK : C.landing, C.edge);
  }
  for (const b of g.barriers) {
    if (b.kind === "hedge") poly(rectAt(add(b.a, sub(b.b, b.a), 0.5), dist(b.a, b.b) + b.width, b.width, unit(sub(b.b, b.a))), C.hedge);
    else line(b.a, b.b, C.timber, 0.14);
  }
  for (const i of g.items) {
    if (i.kind === "light") out.push({ k: "path", d: circle(at(i.at), 0.16), fill: "#F2B544" });
    else if (i.kind === "barrel") out.push({ k: "path", d: circle(at(i.at), i.w / 2), fill: "#7FA3B5", stroke: C.timber, width: 0.15 * u });
    else if (i.kind !== "step" && i.kind !== "pergola") poly(itemCorners(i), i.kind === "sandpit" ? "#EAD9A8" : "#FFFFFF", C.timber);
  }
  // drawn over the furniture: one sees it from above
  for (const i of g.items) if (i.kind === "pergola") {
    const [a, b, c, d] = itemCorners(i), n = Math.round(i.w / 0.6);
    for (let k = 0; k <= n; k++) line(add(a, sub(b, a), k / n), add(d, sub(c, d), k / n), C.timber, 0.07);
    line(a, b, C.timber, 0.12); line(d, c, C.timber, 0.12);
  }
  for (const p of g.plants) if (p.kind === "shrub") out.push({ k: "path", d: circle(at(p.at), p.r), fill: C.leaf, opacity: 0.85 });
  for (const p of g.plants) {
    if (p.kind === "shrub") continue;
    const c = at(p.at);
    out.push({ k: "path", d: circle(c, p.r), fill: C.crown, stroke: C.hedge, width: 0.18 * u, opacity: 0.72 });
    out.push({ k: "path", d: circle(c, 0.16), fill: C.timber });
  }
  if (g.gate) for (const s of [1, -1]) out.push({ k: "path", d: circle(at(add(g.gate.at, g.gate.along, (s * g.gate.width) / 2)), 0.2), fill: C.timber });
  return out;
}

/** Three planting rows along a raised bed. */
export function rows([a, b, c, d]: Pt[]): [Pt, Pt][] {
  const [p, q, r, s] = dist(a, b) < dist(b, c) ? [a, b, c, d] : [b, c, d, a];
  return [0.25, 0.5, 0.75].map((t) => {
    const from = add(p, sub(q, p), t), to = add(s, sub(r, s), t);
    return [add(from, sub(to, from), 0.08), add(from, sub(to, from), 0.92)];
  });
}
