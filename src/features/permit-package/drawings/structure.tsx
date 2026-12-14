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
import { isUncovered } from "@/features/design/terraceRoof";
import { MODULE_EXT_M } from "../projectData";
import { gridBox, moduleXY, PITCH_M, SHARED_AXIS_M, WALL_M } from "./geometry";
import { SHARED_WALL_BANDS, wallBandsFit, type Band } from "./layers";
import { FILL } from "./layerKit";
import { closedSide, planSides, sharedSpan, type PlanSides } from "./sharedPlan";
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

/**
 * One structural axis per grid line. An exterior wall has its frame 0.10 from
 * the outer face and a shared wall on the grid axis, 2.5 cm apart; where both
 * stand on the same line (the inner corner of an L) the whole line follows
 * the exterior wall, so posts and frames are always in line. If exterior
 * walls of the line face both ways (a Z), all its frames stay on the axis.
 */
export interface FrameLines { x: number[]; y: number[] }

export function frameLines(modules: ModuleConfig[]): FrameLines {
  const b = gridBox(modules), sides = planSides(modules);
  const line = (i: number, before: WallSide, after: WallSide, of: (m: ModuleConfig) => number) => {
    // the wall on line i is the `before` side of the modules after it and the `after` side of those before it
    const on = (s: WallSide, k: number) => modules.some((m) => of(m) === k && sides.get(cellKey(m.row, m.col))!.walls[s].role === "exterior");
    const low = on(before, i), high = on(after, i - 1);
    const shift = FRAME_AT_M + POST_M / 2 - SHARED_AXIS_M;
    return r3(i * PITCH_M + SHARED_AXIS_M + (low === high ? 0 : low ? shift : -shift));
  };
  const idx = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
  return {
    x: idx(b.maxCol - b.minCol + 1).map((i) => line(i, "west", "east", (m) => m.col - b.minCol)),
    y: idx(b.maxRow - b.minRow + 1).map((i) => line(i, "north", "south", (m) => m.row - b.minRow)),
  };
}

/** Structural axes around one module, from its own west / north edge, m. */
function moduleAxes(lines: FrameLines, m: ModuleConfig, b: { minRow: number; minCol: number }): Record<WallSide, number> {
  const o = moduleXY(m, b), c = m.col - b.minCol, r = m.row - b.minRow;
  return { west: r3(lines.x[c] - o.x), east: r3(lines.x[c + 1] - o.x), north: r3(lines.y[r] - o.y), south: r3(lines.y[r + 1] - o.y) };
}

export interface WallFrame { /** Faces of the posts at both ends, along the wall. */ span: [number, number]; /** Frame from the wall's outer face. */ at: number }

export function wallFrameOf(lines: FrameLines, m: ModuleConfig, b: { minRow: number; minCol: number }, side: WallSide): WallFrame {
  const ax = moduleAxes(lines, m, b), half = POST_M / 2;
  const [a, z]: WallSide[] = side === "north" || side === "south" ? ["west", "east"] : ["north", "south"];
  const axis = side === "north" || side === "west" ? ax[side] : MODULE_EXT_M - ax[side];
  return { span: [r3(ax[a] + half), r3(ax[z] - half)], at: r3(axis - half) };
}

/** Some shared wall has its frame off its middle, to stay in line with a façade. */
export function sharedOffAxis(modules: ModuleConfig[]): boolean {
  const b = gridBox(modules), lines = frameLines(modules), all = planSides(modules);
  return modules.some((m) => all.get(cellKey(m.row, m.col))!.shared.some((s) => Math.abs(wallFrameOf(lines, m, b, s).at + POST_M / 2 - WALL_M / 2) > 1e-6));
}

/** The wall's bands with its frame `at` from the outer face: the layers beside it take up the difference. */
export function bandsWithFrameAt(bands: Band[], at: number): Band[] {
  const f = bands.findIndex((b) => b.kind === "frame");
  const diff = at - bandDepths(bands)[f][0];
  if (Math.abs(diff) < 1e-6) return bands;
  const pick = (from: number, to: number, kinds: Band["kind"][]) => {
    for (const k of kinds) for (let i = from; i < to; i++) if (bands[i].kind === k) return i;
    return from;
  };
  const out = pick(0, f, ["fibre", "batten"]), inn = pick(f + 1, bands.length, ["batten"]);
  return bands.map((b, i) => (i === out ? { ...b, m: b.m + diff } : i === inn ? { ...b, m: b.m - diff } : b));
}

/**
 * All 10 × 10 posts of the house (centres, footprint metres): one per grid
 * node that has a façade or a shared wall (§1a). Only a node inside one open
 * room has none drawn.
 */
export function framePosts(modules: ModuleConfig[]): { x: number; y: number }[] {
  if (!modules.length) return [];
  const b = gridBox(modules), sides = planSides(modules), lines = frameLines(modules);
  const out = new Map<string, { x: number; y: number }>();
  for (const m of modules) {
    const { walls } = sides.get(cellKey(m.row, m.col))!;
    for (const ns of ["north", "south"] as const) for (const we of ["west", "east"] as const) {
      if (walls[ns].role === "open" && walls[we].role === "open") continue;
      const i = m.col - b.minCol + (we === "east" ? 1 : 0), j = m.row - b.minRow + (ns === "south" ? 1 : 0);
      out.set(`${i},${j}`, { x: lines.x[i], y: lines.y[j] });
    }
  }
  return [...out.values()];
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
 * concave = the same at the inner corner of an L; open = it runs on into the
 * next module; cut = it ends (a side without wall).
 */
export type WallEnd = "mitre" | "concave" | "open" | "cut";

/** Layers of a wall in plan, from `from` to `to`. */
export function WallLayers({ at, from, to, bands, start, end, faces = true }: {
  at: At; from: number; to: number; bands: Band[]; start: WallEnd; end: WallEnd; /** Cut lines on both faces (the plan draws them per room). */ faces?: boolean;
}) {
  const depths = bandDepths(bands);
  const total = depths[depths.length - 1][1];
  const turn = (e: WallEnd, d: number) => (e === "mitre" ? d : e === "concave" ? total - d : 0);
  const s0 = (d: number) => from + turn(start, d);
  const s1 = (d: number) => to - turn(end, d);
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
      {faces && line(at(s0(0), 0), at(s1(0), 0), "o")}
      {faces && line(at(s0(total), total), at(s1(total), total), "i")}
      {start === "cut" && line(at(from, 0), at(from, total), "s")}
      {end === "cut" && line(at(to, 0), at(to, total), "e")}
    </g>
  );
}

const ENDS: Record<WallSide, [WallSide, WallSide]> = { north: ["west", "east"], south: ["west", "east"], west: ["north", "south"], east: ["north", "south"] };
const STEP: Record<WallSide, [number, number]> = { north: [-1, 0], south: [1, 0], west: [0, -1], east: [0, 1] };

/** How the exterior wall `side` of a module ends at the adjacent side. */
export function wallEnd(all: Map<string, PlanSides>, m: Pick<ModuleConfig, "row" | "col">, side: WallSide, adjacent: WallSide): WallEnd {
  const ps = all.get(cellKey(m.row, m.col))!;
  if (ps.ext.includes(adjacent)) return "mitre";
  if (ps.walls[adjacent].role === "exterior") return "cut";
  const diagonal = cellKey(m.row + STEP[side][0] + STEP[adjacent][0], m.col + STEP[side][1] + STEP[adjacent][1]);
  return all.has(diagonal) ? "concave" : "open";
}

/**
 * All walls of the house in plan: layers, cut lines of every room and façade,
 * then the timber. `wallAt` maps a wall of a module to paper (s, d), `at` the
 * footprint. Openings are drawn over it.
 */
export function HousePlan({ modules, at, wallAt, openings }: {
  modules: ModuleConfig[]; at: At; wallAt: (m: ModuleConfig, side: WallSide) => At; openings: (m: ModuleConfig, side: WallSide) => { a: number; w: number }[];
}) {
  const all = planSides(modules), b = gridBox(modules), lines = frameLines(modules);
  const walls = modules.flatMap((m) => {
    const ps = all.get(cellKey(m.row, m.col))!;
    return [...ps.ext, ...ps.shared].map((side) => {
      const ext = ps.ext.includes(side), frame = wallFrameOf(lines, m, b, side);
      return { m, ps, side, ext, frame, at: wallAt(m, side), bands: bandsWithFrameAt(ext ? wallBandsFit() : SHARED_WALL_BANDS, frame.at), key: `${m.row},${m.col},${side}` };
    });
  });
  // an open side under a roof has its frame too: one 5 × 10 side on each post (Costin, 15 Dec 2026)
  const portals = modules.filter((m) => !isUncovered(m)).flatMap((m) => {
    const { walls: w } = all.get(cellKey(m.row, m.col))!;
    return (Object.keys(ENDS) as WallSide[]).filter((s) => w[s].role === "exterior" && w[s].draws && w[s].type === "none").flatMap((side) => {
      const f = wallFrameOf(lines, m, b, side);
      return [f.span[0], f.span[1] - FRAME_SIDE_M].map((s0): { at: At; key: string; t: Timber } => ({
        at: wallAt(m, side), key: `o${m.row},${m.col},${side},${s0}`, t: { s0, s1: s0 + FRAME_SIDE_M, d0: f.at, d1: f.at + POST_M, kind: "frame" },
      }));
    });
  });
  const line = (a: Pt, z: Pt, k: string) => <line key={k} x1={a[0]} y1={a[1]} x2={z[0]} y2={z[1]} stroke="#000" strokeWidth={LW.cut} />;
  const P = MODULE_EXT_M;
  return (
    <g>
      {/* Shared walls first: at an inner corner the façade layers turn over them. */}
      {[...walls].sort((x, y) => Number(x.ext) - Number(y.ext)).map((w) => {
        const [a, z] = ENDS[w.side];
        const [from, to] = w.ext ? [0, P] : sharedSpan(w.ps, w.side);
        return <WallLayers key={w.key} at={w.at} from={from} to={to} bands={w.bands} faces={false}
          start={w.ext ? wallEnd(all, w.m, w.side, a) : "open"} end={w.ext ? wallEnd(all, w.m, w.side, z) : "open"} />;
      })}
      {walls.filter((w) => w.ext).map((w) => {
        const [a, z] = ENDS[w.side].map((e) => (wallEnd(all, w.m, w.side, e) === "concave" ? WALL_M : 0));
        return line(w.at(a, 0), w.at(P - z, 0), `o${w.key}`);
      })}
      {/* The inner face of every wall, as seen from its room. */}
      {modules.flatMap((m) => {
        const ps = all.get(cellKey(m.row, m.col))!;
        return (Object.keys(ENDS) as WallSide[]).filter((s) => closedSide(ps, s)).map((s) => {
          const [a, z] = ENDS[s].map((e) => (closedSide(ps, e) ? WALL_M : 0));
          const f = wallAt(m, s);
          return line(f(a, WALL_M), f(P - z, WALL_M), `i${m.row},${m.col},${s}`);
        });
      })}
      {walls.flatMap((w) => wallTimbers(w.bands, ...w.frame.span, openings(w.m, w.side)).map((t, i) => <TimberMark key={`${w.key}${i}`} at={w.at} t={t} />))}
      {portals.map((o) => <TimberMark key={o.key} at={o.at} t={o.t} />)}
      {framePosts(modules).map((q, i) => (
        <TimberMark key={`p${i}`} at={(x, y) => at(q.x + x, q.y + y)} t={{ s0: -POST_M / 2, s1: POST_M / 2, d0: -POST_M / 2, d1: POST_M / 2, kind: "post" }} />
      ))}
    </g>
  );
}
