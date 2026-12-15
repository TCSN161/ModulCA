/** 5.38: the garden sketch as simple boxes, blobs and flat pieces for 3D. No Three.js here. House frame, y up, ground = 0. */
import { D } from "./dims";
import { add, dist, lerp, noise, perp, sub, unit } from "./geometry";
import { LAWN_3D, COLORS, DECK } from "./palette";
import { rows, strip } from "./planShapes";
import type { Item, Path, Pt, SiteLayout } from "./types";

type V3 = [number, number, number];
export interface Box3 { p: V3; s: V3; yaw: number; /** Lean around the box's own long axis x, radians. */ tilt?: number; color: string }
export interface Blob3 { p: V3; /** Half sizes. */ r: V3; color: string; yaw: number }
export interface Trunk3 { p: V3; r: number; h: number; color: string }
/** Flat piece with its top at `y`. */
export interface Flat3 { pts: Pt[]; y: number; color: string }
export interface Garden3DModel { lawn: Flat3; flats: Flat3[]; boxes: Box3[]; blobs: Blob3[]; trunks: Trunk3[] }

const yawOf = (u: Pt) => -Math.atan2(u[1], u[0]);

/** Hex colour made lighter / darker by `k` (−1..1). */
export function shade(hex: string, k: number): string {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${v.map((c) => Math.round(Math.max(0, Math.min(255, c + (k > 0 ? 255 - c : c) * k))).toString(16).padStart(2, "0")).join("")}`;
}

export function gardenModel(g: SiteLayout): Garden3DModel {
  const C = COLORS[g.style];
  const m: Garden3DModel = { lawn: { pts: g.frame.plot, y: 0, color: LAWN_3D }, flats: [], boxes: [], blobs: [], trunks: [] };
  const bar = (a: Pt, b: Pt, y: number, h: number, w: number, color: string) =>
    m.boxes.push({ p: [(a[0] + b[0]) / 2, y + h / 2, (a[1] + b[1]) / 2], s: [dist(a, b), h, w], yaw: yawOf(unit(sub(b, a))), color });

  for (const p of g.paths) {
    m.flats.push({ pts: strip(p), y: 0.012, color: g.style === "modern" ? shade(LAWN_3D, -0.12) : C.path });
    if (g.style === "modern") slabs(p, C.path, m.boxes);
  }
  for (const a of g.areas) {
    const [p0, p1, , p3] = a.pts;
    if (a.kind === "bed") m.flats.push({ pts: a.pts, y: 0.02, color: shade(C.soil, 0.15) });
    else if (a.kind === "parking") m.flats.push({ pts: a.pts, y: 0.016, color: C.parking });
    else if (a.kind === "play") { m.flats.push({ pts: a.pts, y: 0.018, color: C.play }); a.pts.forEach((p, i) => bar(p, a.pts[(i + 1) % 4], 0, 0.12, 0.12, C.timber)); }
    else if (a.kind === "landing") m.flats.push({ pts: a.pts, y: 0.05, color: C.landing });
    else if (a.kind === "veg") {
      m.flats.push({ pts: a.pts, y: 0.3, color: C.soil });
      a.pts.forEach((p, i) => bar(p, a.pts[(i + 1) % 4], 0, 0.36, 0.06, C.timber));
      rows(a.pts).forEach(([p, q], r) => {
        const n = 6;
        for (let i = 0; i < n; i++) {
          const c = lerp(p, q, (i + 0.5) / n), k = 0.11 + 0.06 * noise(r, i);
          m.blobs.push({ p: [c[0], 0.3 + k * 0.8, c[1]], r: [k, k * 1.1, k], yaw: 0, color: shade(C.leaf, r === 1 ? 0.22 : 0.05) });
        }
      });
    } else if (a.kind === "deck") deck(p0, p1, p3, DECK, m.boxes);
    else if (g.style === "modern") tiles(p0, p1, p3, C.seat, m.boxes);
    else deck(p0, p1, p3, C.seat, m.boxes);
  }
  for (const b of g.barriers) {
    if (b.kind === "hedge") {
      const n = Math.max(1, Math.round(dist(b.a, b.b) / 1.1));
      for (let i = 0; i < n; i++) bar(lerp(b.a, b.b, i / n), lerp(b.a, b.b, (i + 1) / n), 0, b.h * (0.97 + 0.05 * noise(i, b.a[0])), b.width * (0.94 + 0.1 * noise(i, b.a[1])), shade(C.hedge, 0.12 * noise(i, 4)));
    } else if (b.slats) {
      // vertical slats on two rails: one sees the garden through it
      const l = dist(b.a, b.b), n = Math.floor((l - 0.1) / (D.slat + D.slatGap)), t = unit(sub(b.b, b.a));
      for (const y of [0.12, b.h - 0.16]) bar(b.a, b.b, y, 0.05, 0.04, C.timber);
      for (let i = 0; i <= n; i++) {
        const c = lerp(b.a, b.b, (0.05 + (i * (l - 0.1)) / n) / l);
        bar(add(c, t, -D.slat / 2), add(c, t, D.slat / 2), 0.04, b.h - 0.04, 0.03, shade(C.timber, 0.1 + 0.08 * noise(i, 3)));
      }
      for (const c of [b.a, b.b]) bar(add(c, t, -0.04), add(c, t, 0.04), 0, b.h, 0.08, C.timber);
    } else {
      const n = 11, t = unit(sub(b.b, b.a));
      for (let i = 0; i < n; i++) bar(b.a, b.b, 0.08 + (i * (b.h - 0.08)) / n, (b.h / n) * 0.72, 0.03, shade(C.timber, 0.16));
      for (const c of [b.a, lerp(b.a, b.b, 0.5), b.b]) bar(add(c, t, -0.04), add(c, t, 0.04), 0, b.h, 0.08, C.timber);
    }
  }
  for (const p of g.plants) {
    const [x, z] = p.at, n = noise(x, z);
    if (p.kind === "shrub") {
      const color = g.style === "natural" && n > 0.82 ? "#B7A0B8" : shade(C.leaf, 0.2 * (n - 0.5));
      m.blobs.push({ p: [x, p.h * 0.42, z], r: [p.r, p.h * 0.58, p.r * (0.85 + 0.3 * noise(z, x))], yaw: n * 3, color });
      continue;
    }
    const trunk = p.h * 0.36;
    m.trunks.push({ p: [x, (p.h * 0.6) / 2, z], r: p.kind === "tree-large" ? 0.14 : 0.07, h: p.h * 0.6, color: C.timber });
    // crown = one big ball and three smaller ones around it
    const ch = (p.h - trunk) / 2, cy = trunk + ch;
    m.blobs.push({ p: [x, cy, z], r: [p.r * 0.82, ch * 0.95, p.r * 0.82], yaw: n * 6, color: C.crown });
    for (let i = 0; i < 3; i++) {
      const a = n * 6 + (i * 2 * Math.PI) / 3, k = 0.5 + 0.14 * noise(i, x, z);
      m.blobs.push({ p: [x + Math.cos(a) * p.r * 0.48, cy + ch * (0.28 * (i - 1) - 0.08), z + Math.sin(a) * p.r * 0.48], r: [p.r * k, ch * k * 1.05, p.r * k], yaw: a, color: shade(C.crown, (i - 1) * 0.09) });
    }
  }
  for (const i of g.items) furniture(i, C.timber, m);
  if (g.gate) for (const s of [1, -1]) {
    const c = add(g.gate.at, g.gate.along, (s * (g.gate.width + 0.12)) / 2);
    m.boxes.push({ p: [c[0], 0.6, c[1]], s: [0.12, 1.2, 0.12], yaw: yawOf(g.gate.along), color: C.timber });
  }
  return m;
}

/** Big slabs one stride apart (Neufert p. 435: slab spacing = length of stride), grass joints. */
function slabs(p: Path, color: string, out: Box3[]) {
  const w = p.width;
  for (let i = 1; i < p.pts.length; i++) {
    const [a, b] = [p.pts[i - 1], p.pts[i]], t = unit(sub(b, a)), l = dist(a, b);
    const from = i > 1 ? w / 2 : 0, to = i < p.pts.length - 1 ? l - w / 2 : l;
    if (i > 1) out.push({ p: [a[0], 0.02, a[1]], s: [w, 0.04, w], yaw: yawOf(t), color });
    const n = Math.floor((to - from) / 0.63 + 0.15);
    for (let k = 0; k < n; k++) {
      const len = (to - from) / n, c = add(a, t, from + (k + 0.5) * len);
      out.push({ p: [c[0], 0.02, c[1]], s: [len - 0.07, 0.04, w], yaw: yawOf(t), color: shade(color, 0.1 * (noise(k, i) - 0.5)) });
    }
  }
}

function tiles(o: Pt, x: Pt, y: Pt, color: string, out: Box3[]) {
  const nx = Math.round(dist(o, x) / 0.75), ny = Math.round(dist(o, y) / 0.75), u = unit(sub(x, o));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const c = add(lerp(o, x, (i + 0.5) / nx), sub(y, o), (j + 0.5) / ny);
    out.push({ p: [c[0], 0.025, c[1]], s: [dist(o, x) / nx - 0.02, 0.05, dist(o, y) / ny - 0.02], yaw: yawOf(u), color: shade(color, 0.08 * (noise(i, j) - 0.5)) });
  }
}

function deck(o: Pt, x: Pt, y: Pt, color: string, out: Box3[]) {
  const l = dist(o, x), n = Math.round(dist(o, y) / 0.15), u = unit(sub(x, o));
  for (let j = 0; j < n; j++) {
    const c = add(lerp(o, x, 0.5), sub(y, o), (j + 0.5) / n);
    out.push({ p: [c[0], 0.05, c[1]], s: [l, 0.1, dist(o, y) / n - 0.012], yaw: yawOf(u), color: shade(color, 0.12 * (noise(j, 2) - 0.5)) });
  }
}

const SEAT_TOP = 0.09;

function furniture(i: Item, timber: string, m: Garden3DModel) {
  const u: Pt = [Math.cos(i.rot), -Math.sin(i.rot)], v = perp(u);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, tilt = 0) => {
    const c = add(add(i.at, u, x), v, z);
    m.boxes.push({ p: [c[0], y + h / 2, c[1]], s: [w, h, d], yaw: i.rot, color, ...(tilt ? { tilt } : {}) });
  };
  const wood = "#B88A5E", pale = "#EDE8DC", y0 = SEAT_TOP;
  switch (i.kind) {
    case "table":
      box(0, y0 + i.h - 0.05, 0, i.w, 0.05, i.d, wood);
      for (const a of [1, -1]) box(a * (i.w / 2 - Math.min(0.2, i.w / 4)), y0, 0, 0.07, i.h - 0.05, i.d * 0.7, shade(timber, -0.1));
      break;
    case "chair":
      box(0, y0 + 0.4, 0, i.w, 0.05, i.d, pale);
      box(0, y0 + 0.45, i.d / 2 - 0.02, i.w, 0.38, 0.04, pale);
      for (const a of [1, -1]) for (const b of [1, -1]) box(a * (i.w / 2 - 0.03), y0, b * (i.d / 2 - 0.03), 0.04, 0.4, 0.04, timber);
      break;
    case "lounger":
      box(0, y0 + 0.2, i.d * 0.16, i.w, 0.1, i.d * 0.66, pale);
      box(0, y0 + 0.38, -i.d * 0.31, i.w, 0.08, i.d * 0.4, pale, 0.65);
      for (const b of [1, -0.4]) box(0, y0, b * i.d * 0.4, i.w * 0.9, 0.2, 0.06, timber);
      break;
    case "bench":
      box(0, y0 + i.h - 0.07, 0, i.w, 0.07, i.d, wood);
      for (const a of [1, -1]) box(a * (i.w / 2 - 0.15), y0, 0, 0.1, i.h - 0.07, i.d * 0.85, timber);
      break;
    case "sandpit":
      box(0, 0.02, 0, i.w, 0.1, i.d, "#EAD9A8");
      for (const a of [1, -1]) { box((a * i.w) / 2, 0, 0, 0.1, i.h, i.d + 0.1, wood); box(0, 0, (a * i.d) / 2, i.w + 0.1, i.h, 0.1, wood); }
      break;
    case "swing": {
      box(0, i.h - 0.1, 0, i.w, 0.1, 0.1, timber);
      for (const a of [1, -1]) for (const b of [1, -1]) box((a * i.w) / 2, 0, b * i.d * 0.25, 0.08, i.h - 0.02, 0.08, timber, -b * 0.29);
      box(0, 0.45, 0, 0.5, 0.04, 0.2, "#C8643C");
      for (const a of [1, -1]) box(a * 0.23, 0.47, 0, 0.015, i.h - 0.55, 0.015, "#5B5B58");
      break;
    }
    case "light":
      box(0, 0, 0, i.w, i.h - 0.1, i.d, "#4A4A46");
      box(0, i.h - 0.1, 0, i.w, 0.1, i.d, "#FFE3A3");
      break;
    case "pergola": {
      // open: posts inside the sitting area, two beams, slats on edge; no roof
      const x = i.w / 2 - 0.08, z = i.d / 2 - 0.08, n = Math.round((i.w - 0.16) / D.pergolaSlat);
      for (const a of [1, -1]) for (const b of [1, -1]) box(a * x, 0, b * z, 0.1, i.h - 0.12, 0.1, wood);
      for (const b of [1, -1]) box(0, i.h - 0.26, b * z, i.w, 0.14, 0.06, wood);
      for (let k = 0; k <= n; k++) box(-x + (2 * x * k) / n, i.h - 0.12, 0, 0.045, 0.12, i.d, shade(wood, 0.12));
      break;
    }
    case "barrel":
      m.trunks.push({ p: [i.at[0], i.h / 2, i.at[1]], r: i.w / 2, h: i.h, color: shade(timber, 0.1) });
      box(0, i.h, 0, i.w * 0.5, 0.03, i.d * 0.5, "#4A4A46");
      break;
    case "step":
      box(0, 0, 0, i.w, i.h, i.d, "#B89B78");
      break;
  }
}
