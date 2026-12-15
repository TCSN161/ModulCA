/**
 * 5.38: one garden sketch for a plot, a house and a style. Pure and
 * deterministic: the same design always gets the same garden.
 *
 * Order = priority: house → landings at every exit → gate and parking → paths
 * to every exit → sitting area → style elements → hedges → trees → lights.
 * Every element is tested against what is already there (board.ts), so nothing
 * overlaps the modules, the doors, the terraces or the boundary.
 *
 * The gate side is a guess: we do not know where the street is (see text.ts).
 */
import type { ModuleConfig } from "@/features/design/store";
import { Board, type Clear } from "./board";
import { D } from "./dims";
import { exitsOf, outFrom, programFor, type Program } from "./exits";
import { extraScreen, placeCornerDeck, placeExtras } from "./extras";
import { furnish } from "./furnish";
import { add, bounds, dist, dot, edges, lerp, perp, rectAt, signedArea, sub, unit } from "./geometry";
import { plantGarden } from "./planting";
import { siteFrame } from "./plot";
import { along, route } from "./route";
import type { Exit, ExtraId, GardenStyle, Path, Pt, SiteLayout } from "./types";

export interface SiteInput {
  modules: ModuleConfig[];
  /** Plot drawn on the map (Land step); fewer than 3 points = example plot. */
  polygon: { lat: number; lng: number }[];
  rotationDeg: number;
}

export interface Draft extends SiteLayout {
  board: Board;
  program: Program;
  /** Unit vector to the real south. */
  south: Pt;
  houseAt: Pt;
  /** The exit that leads to the sitting area (terrace, living room door, open front). */
  gardenExit: Exit | null;
  /** Middle of the sitting area. */
  seat: { c: Pt; w: number; d: number; u: Pt } | null;
  /** 5.39: elements asked for; the second deck once it is placed. */
  wanted: ExtraId[];
  /** corner = in front of the inner corner of an L; from = the house corner its path starts at. */
  deck: { c: Pt; w: number; d: number; u: Pt; wall: Pt; corner?: boolean; from?: Pt } | null;
}

/** Edge margin of a path, m. */
const PATH_MARGIN = 0.4;

export function generateSite({ modules, polygon, rotationDeg }: SiteInput, style: GardenStyle, wanted: ExtraId[] = []): SiteLayout | null {
  if (modules.length === 0) return null;
  const program = programFor(modules);
  const frame = siteFrame(modules, polygon, rotationDeg, program.annex);
  const board = new Board(frame.plot, modules);
  const exits = exitsOf(modules, frame.north);
  const b = bounds(board.house.flat());
  const draft: Draft = {
    style, frame, exits, board, program, gate: null, areas: [], paths: [], plants: [], barriers: [], items: [], unreached: 0,
    south: [-frame.north[0], -frame.north[1]], houseAt: [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2],
    gardenExit: null, seat: null, wanted, deck: null, ...(wanted.length ? { extras: [] } : {}),
  };
  const landed = placeLandings(draft);
  // before the gate and the paths, so they go round it
  if (wanted.includes("deck")) placeCornerDeck(draft, modules);
  draft.gardenExit = landed.find((e) => e.kind === "terrace") ?? landed.find((e) => e.moduleType === "living") ?? landed.find((e) => e.kind === "open") ?? landed[0] ?? null;
  placeGate(draft, landed[0] ?? null);
  if (program.parking) placeParking(draft);
  placePaths(draft, landed);
  draft.unreached += exits.length - landed.length;
  placeSeat(draft);
  if (wanted.length) placeExtras(draft, modules, (c, d, pts, from) => joinToPaths(draft, c, d, pts, from ?? gateSide(draft)));
  plantGarden(draft, extraScreen);
  furnish(draft);
  const { board: _b, program: _p, south: _s, houseAt: _h, gardenExit: _g, seat: _c, wanted: _w, deck: _d, ...layout } = draft;
  void [_b, _p, _s, _h, _g, _c, _w, _d];
  return draft.deck?.corner ? { ...layout, cornerDeck: true } : layout;
}

/** A paved square outside every exit; exits without room for one are dropped. */
function placeLandings(g: Draft): Exit[] {
  return g.exits.filter((e) => {
    for (const w of [e.kind === "door" ? D.landing : D.seatD * 0.8, 1.2, 1]) {
      const pts = rectAt(outFrom(e, D.landing / 2), w, D.landing, perp(e.out));
      if (!g.board.free({ pts, r: 0 }, 0, { landing: null })) continue;
      g.areas.push({ kind: "landing", pts });
      g.board.add("landing", { pts, r: 0 });
      return true;
    }
    return false;
  });
}

/** Unit vector from a boundary edge into the plot. */
export function inward(plot: Pt[], a: Pt, b: Pt): Pt {
  const n = perp(unit(sub(b, a)));
  return signedArea(plot) > 0 ? n : [-n[0], -n[1]];
}

/** On the boundary in front of the entrance; the natural and family styles move it aside, so the path is not a straight axis. */
function placeGate(g: Draft, main: Exit | null) {
  if (!main) return;
  const shift = { modern: 0, natural: 3.5, family: -2.5 }[g.style];
  const from = outFrom(main, D.landing), side = perp(main.out);
  let best: { score: number; at: Pt; along: Pt } | null = null;
  for (const [p, q] of edges(g.frame.plot)) {
    const l = dist(p, q), n = inward(g.frame.plot, p, q);
    for (let s = D.gateFromCorner; s <= l - D.gateFromCorner; s += 0.25) {
      const at = lerp(p, q, s / l);
      if (!g.board.free({ pts: [add(at, n, 1.2)], r: D.tightPathW / 2 }, 0.3)) continue;
      const v = sub(at, from);
      const score = dist(at, from) + (dot(v, main.out) < 0 ? 12 : 0) + 2 * Math.abs(dot(v, side) - shift);
      if (!best || score < best.score - 1e-9) best = { score, at, along: unit(sub(q, p)) };
    }
  }
  if (best) g.gate = { at: best.at, along: best.along, width: D.gateW };
}

/** One car next to the gate, square to the boundary (houses only). */
function placeParking(g: Draft) {
  if (!g.gate) return;
  const edge = edges(g.frame.plot).find(([p, q]) => Math.abs(dot(unit(sub(q, p)), g.gate!.along) - 1) < 1e-6 && dist(p, g.gate!.at) + dist(q, g.gate!.at) - dist(p, q) < 1e-3);
  if (!edge) return;
  const n = inward(g.frame.plot, ...edge);
  for (let off = 2.4; off <= 8; off += 0.4) for (const s of [1, -1]) {
    const foot = add(g.gate.at, g.gate.along, s * off);
    const pts = rectAt(add(foot, n, D.parkingL / 2 + 0.05), D.parkingW, D.parkingL, g.gate.along);
    if (!g.board.free({ pts, r: 0 }, 0.02, { module: 1, landing: 0.8 })) continue;
    g.areas.push({ kind: "parking", pts });
    g.board.add("parking", { pts, r: 0 });
    return;
  }
}

const PATH_CLEAR: Clear = { module: D.wallClear, landing: null, path: null, parking: 0.3, seat: null };

/** Gate → entrance, then every other exit from the nearest point of the network. */
function placePaths(g: Draft, exits: Exit[]) {
  if (!g.gate) { g.unreached = exits.length; return; }
  const edge = edges(g.frame.plot).find(([p, q]) => dist(p, g.gate!.at) + dist(q, g.gate!.at) - dist(p, q) < 1e-3)!;
  const inner = add(g.gate.at, inward(g.frame.plot, ...edge), 1.2);
  let network: Pt[] = [];
  exits.forEach((e, i) => {
    const widths = i === 0 ? [D.mainPathW, D.tightPathW, D.gardenPathW] : [g.program.annex ? D.gardenPathW : D.tightPathW, D.gardenPathW];
    // a landing that already lies on the network needs no path of its own
    if (network.some((p) => dist(p, outFrom(e, D.landing)) < 0.5)) return;
    for (const width of widths) {
      const pts = reach(g, network.length ? network : [inner], outFrom(e, D.landing + 0.1), width, outFrom(e, D.landing + 1.6)) ??
        reach(g, network.length ? network : [inner], outFrom(e, D.landing - 0.35), width);
      if (!pts) continue;
      const line = [...(network.length ? [] : [g.gate!.at]), ...pts, outFrom(e, 0.75)];
      addPath(g, { pts: line, width, main: i === 0 });
      network = [...network, ...along(pts, 0.4)];
      return;
    }
    g.unreached++;
  });
}

function reach(g: Draft, from: Pt[], to: Pt, width: number, via?: Pt, clear: Clear = PATH_CLEAR): Pt[] | null {
  const soft = g.style === "natural";
  const base = { from, width, soft, margin: PATH_MARGIN, clear };
  if (soft && via && g.board.free({ pts: [via, to], r: width / 2 }, PATH_MARGIN, clear)) {
    const pts = route(g.board, { ...base, to: via, last: to });
    if (pts) return pts;
  }
  return route(g.board, { ...base, to });
}

function addPath(g: Draft, p: Path) { g.paths.push(p); g.board.addPath(p); }

/**
 * Sitting area: sunny, close to the garden exit, away from the gate. First
 * choice: against the house next to the exit. A terrace already is a place to
 * sit, so there the second one goes further into the garden.
 */
function placeSeat(g: Draft) {
  const e = g.gardenExit;
  if (!e) return;
  const full: [number, number] = g.program.seat === "dining" ? [D.seatL, D.seatD] : g.program.seat === "lounge" ? [D.loungeL, D.loungeD] : [2.8, 2.1];
  const far = e.kind === "terrace";
  const from = outFrom(e, D.landing), t = perp(e.out);
  let best: { cost: number; c: Pt; w: number; d: number; u: Pt; pts: Pt[] } | null = null;
  for (const k of [1, 0.85, 0.7]) {
    const [w, d] = [full[0] * k, full[1] * k];
    const spots: { c: Pt; u: Pt; bonus: number }[] = [];
    if (!far) for (const s of [1, -1]) spots.push({ c: add(outFrom(e, d / 2 + 0.02), t, s * ((e.kind === "door" ? D.landing : D.seatD * 0.8) / 2 + w / 2 + 0.02)), u: t, bonus: 5 });
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
      const c: Pt = [from[0] + i * 0.5, from[1] + j * 0.5];
      for (const u of [[1, 0], [0, 1]] as Pt[]) spots.push({ c, u, bonus: 0 });
    }
    for (const s of spots) {
      const away = dist(s.c, from);
      const sun = dot(unit(sub(s.c, g.houseAt)), g.south);
      const cost = Math.abs(away - (far ? 6 : 2.5)) - 4 * sun - s.bonus - 0.3 * Math.min(10, g.gate ? dist(s.c, g.gate.at) : 10);
      if (best && cost >= best.cost) continue;
      const pts = rectAt(s.c, w, d, s.u);
      if (!g.board.free({ pts, r: 0 }, 1.4, { module: s.bonus ? 0 : 0.8, path: 0.15, parking: 1, deck: 0.5 })) continue;
      best = { cost, c: s.c, w, d, u: s.u, pts };
    }
    if (best) break;
  }
  if (!best) return;
  g.seat = best;
  g.areas.push({ kind: "seat", pts: best.pts });
  joinToPaths(g, best.c, best.d, best.pts, from);
  g.board.add("seat", { pts: best.pts, r: 0 });
}

/** Joined by its own narrow path from the side nearest to `from`, unless it already touches paving. */
function joinToPaths(g: Draft, c: Pt, d: number, pts: Pt[], from: Pt) {
  const touches = Math.min(g.board.distance("landing", c), g.board.distance("path", c)) < d / 2 + 0.5;
  if (touches || !g.paths.length) return;
  const net = g.paths.flatMap((p) => along(p.pts, 0.4));
  const door = [...pts.map((p, i, a) => lerp(p, a[(i + 1) % 4], 0.5))].sort((a, b) => dist(a, from) - dist(b, from))[0];
  const out = unit(sub(door, c));
  // the path to a deck may end on its boards
  const line = reach(g, net, add(door, out, 0.3), D.gardenPathW, undefined, { ...PATH_CLEAR, deck: null });
  if (line) addPath(g, { pts: [...line, add(door, out, -0.1)], width: D.gardenPathW, main: false });
}
const gateSide = (g: Draft): Pt => g.gate?.at ?? g.houseAt;

