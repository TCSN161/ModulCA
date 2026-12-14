/**
 * 1.08 — the timber structure of the module as it is built (Costin, 8–9 Dec
 * 2026, docs/MCA-DOC-SISTEM-MODUL-DECIZII-2026-12-09.md §1, §1a, §4; same
 * numbers as scripts/blender/module_structure.py): 10 × 10 corner posts,
 * frames between them with 5 × 10 sides and 10 × 10 top / bottom beams, and
 * two face panels with uprights on a fixed grid. One drawing of a wall for
 * the 1:25 plan and for the 1:5 details, with the layers turned at corners.
 * Wall frame: s along the wall, d from the outer face inwards, metres.
 * Orientative: sections and fixings are confirmed by the engineer.
 */
import { cellKey } from "@/features/design/houseWalls";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { MODULE_EXT_M } from "../projectData";
import { gridBox, moduleXY, SHARED_AXIS_M } from "./geometry";
import type { Band } from "./layers";
import { FILL } from "./layerKit";
import { nodePosts, planSides, type PlanSides } from "./sharedPlan";
import { LW } from "./svgKit";

export const POST_M = 0.1;
/** Frame sides 5 × 10 cm, top and bottom beams 10 × 10 cm. */
export const FRAME_SIDE_M = 0.05;
export const FRAME_BEAM_M = 0.1;
/** Outer face of the exterior frame from the outer face of the wall. */
export const FRAME_AT_M = 0.1;
/** Frame between two corner posts: 3.00 − 2 × (0.10 + 0.10). */
export const FRAME_LEN_M = 2.6;
/** Uprights of the face panels along a 2.60 m frame (Costin's elevation, 9 Dec). */
export const PANEL_UPRIGHTS: [number, number][] = [[0.2, 0.25], [0.65, 0.75], [1.25, 1.35], [1.85, 1.95], [2.35, 2.4]];
const PANEL_DEPTH_M = 0.05;
/** Floor and roof joists at ≤ 62.5 cm: five bays in the 2.60 m between the edge beams. */
export const JOIST_BAYS = Math.ceil(FRAME_LEN_M / 0.625);
export const joistCentres = () => Array.from({ length: JOIST_BAYS - 1 }, (_, i) => FRAME_AT_M + POST_M + ((i + 1) * FRAME_LEN_M) / JOIST_BAYS);

export type Pt = [number, number];
export type At = (s: number, d: number) => Pt;
const poly = (pts: Pt[]) => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
const r3 = (v: number) => Math.round(v * 1000) / 1000;

export interface Timber { s0: number; s1: number; d0: number; d1: number; kind: "post" | "frame" | "panel" }

/** Depth of each band from the outer face: [d0, d1]. */
export function bandDepths(bands: Band[]): [number, number][] {
  let d = 0;
  return bands.map((b) => { const from = d; d += b.m; return [from, d]; });
}

/**
 * Timbers of one wall cut in plan, between the faces of two posts (`from`,
 * `to`): frame sides, uprights beside each opening, and the panel uprights
 * that no opening takes away.
 */
export function wallTimbers(bands: Band[], from: number, to: number, openings: { a: number; w: number }[] = []): Timber[] {
  const depth = bandDepths(bands);
  const [f0, f1] = depth[bands.findIndex((b) => b.kind === "frame")];
  const side = FRAME_SIDE_M;
  const out: Timber[] = [
    { s0: from, s1: from + side, d0: f0, d1: f1, kind: "frame" },
    { s0: to - side, s1: to, d0: f0, d1: f1, kind: "frame" },
  ];
  for (const o of openings) {
    for (const s0 of [o.a - side, o.a + o.w]) {
      if (s0 >= from + side - 1e-6 && s0 + side <= to - side + 1e-6) out.push({ s0, s1: s0 + side, d0: f0, d1: f1, kind: "frame" });
    }
  }
  const shift = from + (to - from - FRAME_LEN_M) / 2;
  const free = PANEL_UPRIGHTS.map(([a, b]) => [a + shift, b + shift]).filter(([a, b]) =>
    openings.every((o) => b <= o.a + 1e-6 || a >= o.a + o.w - 1e-6));
  bands.forEach((b, i) => {
    // exterior panel: 5 cm against the frame, in the wood-fibre layer; interior: flat, in the service battens
    const d = b.kind === "fibre" ? [f0 - PANEL_DEPTH_M, f0] : b.kind === "batten" && b.zone === "interior" ? depth[i] : null;
    if (d) for (const [a, c] of free) out.push({ s0: a, s1: c, d0: d[0], d1: d[1], kind: "panel" });
  });
  return out.map((t) => ({ ...t, s0: r3(t.s0), s1: r3(t.s1), d0: r3(t.d0), d1: r3(t.d1) }));
}

/** Post face along a wall, from the module's edge: 0.20 at a corner, 0.175 on the axis of a joint. */
const postFace = (ps: PlanSides, adjacent: WallSide) => (ps.walls[adjacent].role === "exterior" ? FRAME_AT_M : SHARED_AXIS_M - POST_M / 2) + POST_M;

/** Faces of the two posts at the ends of a module's wall. */
export function frameSpan(ps: PlanSides, side: WallSide): [number, number] {
  const [a, b]: WallSide[] = side === "north" || side === "south" ? ["west", "east"] : ["north", "south"];
  return [r3(postFace(ps, a)), r3(MODULE_EXT_M - postFace(ps, b))];
}

/**
 * All 10 × 10 posts of the house (centres, footprint metres): the corners of
 * every module on the façade and the nodes of the shared walls (§1a: one post
 * per grid node). Only a node inside one open room has none drawn.
 */
export function framePosts(modules: ModuleConfig[]): { x: number; y: number }[] {
  if (!modules.length) return [];
  const b = gridBox(modules), sides = planSides(modules);
  const out = nodePosts(modules);
  const add = (p: { x: number; y: number }) => {
    if (!out.some((q) => Math.abs(q.x - p.x) < 0.06 && Math.abs(q.y - p.y) < 0.06)) out.push(p);
  };
  for (const m of modules) {
    const ps = sides.get(cellKey(m.row, m.col))!, o = moduleXY(m, b);
    const off = (s: WallSide) => (ps.walls[s].role === "exterior" ? FRAME_AT_M + POST_M / 2 : SHARED_AXIS_M);
    for (const ns of ["north", "south"] as const) for (const we of ["west", "east"] as const) {
      if (ps.walls[ns].role !== "exterior" && ps.walls[we].role !== "exterior") continue;
      add({
        x: r3(we === "west" ? o.x + off(we) : o.x + MODULE_EXT_M - off(we)),
        y: r3(ns === "north" ? o.y + off(ns) : o.y + MODULE_EXT_M - off(ns)),
      });
    }
  }
  return out;
}

const TIMBER_FILL = { post: "#D9A866", frame: "#E6C28C", panel: "#F0DDBC" };

/** A piece of timber cut across: filled, with the crossed diagonals of a cut section. */
export function TimberMark({ at, t }: { at: At; t: Timber }) {
  const c = [at(t.s0, t.d0), at(t.s1, t.d0), at(t.s1, t.d1), at(t.s0, t.d1)];
  const line = (a: Pt, b: Pt, k: string) => <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#000" strokeWidth={0.07} />;
  return (
    <g>
      <polygon points={poly(c)} fill={TIMBER_FILL[t.kind]} stroke="#000" strokeWidth={t.kind === "post" ? LW.mid : LW.thin} />
      {line(c[0], c[2], "a")}
      {t.kind !== "panel" && line(c[1], c[3], "b")}
    </g>
  );
}

/**
 * mitre = the wall turns the corner here and its layers meet the next wall's;
 * open = it runs on into the next module; cut = it ends (a side without wall).
 */
export type WallEnd = "mitre" | "open" | "cut";

/** Layers of a wall in plan, from `from` to `to`. */
export function WallLayers({ at, from, to, bands, start, end }: { at: At; from: number; to: number; bands: Band[]; start: WallEnd; end: WallEnd }) {
  const depths = bandDepths(bands);
  const total = depths[depths.length - 1][1];
  const s0 = (d: number) => from + (start === "mitre" ? d : 0);
  const s1 = (d: number) => to - (end === "mitre" ? d : 0);
  const unit = Math.hypot(at(1, 0)[0] - at(0, 0)[0], at(1, 0)[1] - at(0, 0)[1]); // paper mm per metre
  const line = (a: Pt, b: Pt, k: string, w = LW.cut) => <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#000" strokeWidth={w} />;
  return (
    <g>
      {bands.map((b, i) => {
        const [d0, d1] = depths[i];
        const mid = (d0 + d1) / 2, t = d1 - d0;
        const wool = b.kind === "frame" || b.kind === "wool";
        const step = Math.max(0.6 / unit, t * 0.7);
        const n = Math.max(1, Math.floor((s1(mid) - s0(mid)) / step));
        const [m0, m1] = [at(s0(mid), mid), at(s1(mid), mid)];
        return (
          <g key={i}>
            <polygon points={poly([at(s0(d0), d0), at(s1(d0), d0), at(s1(d1), d1), at(s0(d1), d1)])} fill={FILL[b.kind]} stroke="#444" strokeWidth={0.05} />
            {wool && <polyline points={poly(Array.from({ length: n + 1 }, (_, k) => at(s0(mid) + k * step, d0 + t * (k % 2 ? 0.9 : 0.1))))} fill="none" stroke="#555" strokeWidth={0.08} />}
            {b.kind === "batten" && <line x1={m0[0]} y1={m0[1]} x2={m1[0]} y2={m1[1]} stroke="#777" strokeWidth={0.06} strokeDasharray="0.8 0.6" />}
          </g>
        );
      })}
      {line(at(s0(0), 0), at(s1(0), 0), "o")}
      {line(at(s0(total), total), at(s1(total), total), "i")}
      {start === "cut" && line(at(from, 0), at(from, total), "s")}
      {end === "cut" && line(at(to, 0), at(to, total), "e")}
    </g>
  );
}

/** How an exterior wall of a module ends at the adjacent side. */
export function wallEnd(ps: PlanSides, adjacent: WallSide): WallEnd {
  return ps.ext.includes(adjacent) ? "mitre" : ps.walls[adjacent].role === "exterior" ? "cut" : "open";
}
