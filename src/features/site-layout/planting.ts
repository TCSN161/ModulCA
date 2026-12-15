/** 5.38: beds, hedges, trees, play area and lights of the three styles. */
import { D } from "./dims";
import type { Draft } from "./generate";
import { add, bounds, dist, dot, edges, inside, lerp, noise, perp, rectAt, signedArea, sub, unit } from "./geometry";
import { along } from "./route";
import type { Area, Plant, PlantKind, Pt } from "./types";

/** `screens` = the extra privacy screen (5.39), placed right after the one of the style. */
export function plantGarden(g: Draft, screens: (g: Draft) => void) {
  if (g.style === "family") { vegBeds(g); playArea(g); }
  screenBehindSeat(g);
  screens(g);
  borderBeds(g);
  boundary(g);
  if (g.style === "modern") treeRow(g, "tree-small", 4);
  if (g.style === "family") { treeRow(g, "tree-small", 3); trees(g, "tree-large", 1); }
  if (g.style === "natural") { trees(g, "tree-large", 3); trees(g, "tree-small", 4); }
  if (g.style !== "natural") trees(g, "tree-small", 2);
  shrubsOnBeds(g);
  if (g.style === "natural") shrubClumps(g);
  lights(g);
}

/** Points of a grid over the part of the plot that gets a garden. */
function zone(g: Draft, step: number): Pt[] {
  const p = bounds(g.frame.plot), h = bounds(g.board.house.flat()), out: Pt[] = [];
  const x0 = Math.max(p.x0, h.x0 - D.zone), x1 = Math.min(p.x1, h.x1 + D.zone), z0 = Math.max(p.z0, h.z0 - D.zone), z1 = Math.min(p.z1, h.z1 + D.zone);
  for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) if (inside([x, z], g.frame.plot)) out.push([x, z]);
  return out;
}

/** Cheapest free place for a rectangle. */
function bestRect(g: Draft, w: number, d: number, margin: number, cost: (c: Pt) => number): { c: Pt; u: Pt } | null {
  let best: { c: Pt; u: Pt; cost: number } | null = null;
  for (const c of zone(g, 0.5)) {
    const v = cost(c);
    if (best && v >= best.cost) continue;
    for (const u of [[1, 0], [0, 1]] as Pt[]) {
      if (!g.board.free({ pts: rectAt(c, w, d, u), r: 0 }, margin, { module: 1, landing: 0.6, path: 0.3, seat: 0.8, parking: 0.8, bed: 0.6, play: 1 })) continue;
      best = { c, u, cost: v };
      break;
    }
  }
  return best;
}

/** How much a point lies on the sunny side of the house, −1..1. */
const sunny = (g: Draft, c: Pt) => dot(unit(sub(c, g.houseAt)), g.south);

function vegBeds(g: Draft) {
  const n = g.program.annex ? 2 : 3;
  for (let k = n; k > 0; k--) {
    const w = k * D.vegW + (k - 1) * D.vegGap;
    const spot = bestRect(g, w, D.vegL, 1.5, (c) => dist(c, g.houseAt) - 5 * sunny(g, c) + (g.gate ? 0.2 * Math.max(0, 8 - dist(c, g.gate.at)) : 0));
    if (!spot) continue;
    for (let i = 0; i < k; i++) {
      const c = add(spot.c, spot.u, -w / 2 + D.vegW / 2 + i * (D.vegW + D.vegGap));
      area(g, { kind: "veg", pts: rectAt(c, D.vegW, D.vegL, spot.u) });
    }
    return;
  }
}

/** In sight of the sitting area, as far as possible from the gate (Neufert p. 155: easily supervised). */
function playArea(g: Draft) {
  const near = g.seat?.c ?? g.houseAt;
  const spot = bestRect(g, D.play, D.play, 1.6, (c) => dist(c, near) - (g.gate ? 0.4 * dist(c, g.gate.at) : 0));
  if (!spot) return;
  area(g, { kind: "play", pts: rectAt(spot.c, D.play, D.play, spot.u) });
  const at = (x: number, z: number) => add(add(spot.c, spot.u, x), perp(spot.u), z);
  const rot = -Math.atan2(spot.u[1], spot.u[0]);
  g.items.push({ kind: "sandpit", at: at(-D.play / 2 + D.sandpit / 2 + 0.3, 0.9), w: D.sandpit, d: D.sandpit, h: 0.2, rot });
  g.items.push({ kind: "swing", at: at(0.7, -0.6), w: 2, d: 1.2, h: 2, rot });
}

function area(g: Draft, a: Area) {
  g.areas.push(a);
  g.board.add(a.kind === "play" ? "play" : "bed", { pts: a.pts, r: 0 });
}

/** Privacy: timber screen (sauna always) or hedge behind the sitting area, never on its sunny side. */
function screenBehindSeat(g: Draft) {
  if (!g.seat || (g.style === "natural" && !g.program.screen)) return;
  const { c, w, d, u } = g.seat, v = perp(u);
  const sides = ([[v, d, w, u], [[-v[0], -v[1]], d, w, u], [u, w, d, v], [[-u[0], -u[1]], w, d, v]] as [Pt, number, number, Pt][])
    .map(([n, depth, length, t]) => ({ n, mid: add(c, n, depth / 2 + 0.2), length, t }))
    .filter((s) => dot(s.n, g.south) < 0.5)
    // toward the gate first: that is where people look in from
    .sort((a, b) => (g.gate ? dist(a.mid, g.gate.at) - dist(b.mid, g.gate.at) : 0));
  for (const s of sides) {
    const a = add(s.mid, s.t, -s.length / 2), b = add(s.mid, s.t, s.length / 2);
    if (!g.board.free({ pts: [a, b], r: 0.06 }, 0.4, { module: 0.6, seat: 0.1, landing: 0.4, path: 0.2, bed: 0.2 })) continue;
    g.barriers.push({ kind: "screen", a, b, width: 0.1, h: D.screenH });
    g.board.add("barrier", { pts: [a, b], r: 0.06 });
    return;
  }
}

/** Planting strips: along the house walls and the main path (modern, family) or loose islands (natural). */
function borderBeds(g: Draft) {
  const clear = { module: 0.25, landing: 0.15, path: 0.2, seat: 0.2, parking: 0.4, barrier: 0.2, bed: 0.4, play: 0.6 };
  if (g.style === "natural") {
    const near = [g.seat?.c, ...g.areas.filter((a) => a.kind === "landing").map((a) => a.pts[0]), ...g.paths.map((p) => p.pts[Math.floor(p.pts.length / 2)])].filter((p): p is Pt => !!p);
    for (const [i, n] of near.slice(0, 5).entries()) {
      let best: { c: Pt; d: number; pts: Pt[] } | null = null;
      for (const c of zone(g, 0.5)) {
        const d = dist(c, n);
        if (d > 7 || (best && d >= best.d)) continue;
        const pts = island(c, 1.5 + 0.5 * noise(i, 3), 0.9 + 0.3 * noise(i, 7), noise(i, 11) * Math.PI);
        if (g.board.free({ pts, r: 0 }, 0.8, clear)) best = { c, d, pts };
      }
      if (best) area(g, { kind: "bed", pts: best.pts });
    }
    return;
  }
  // along the main path, opposite the parking
  const main = g.paths.find((p) => p.main);
  if (main && g.style === "modern") {
    for (const [a, b] of main.pts.slice(1).map((q, i) => [main.pts[i], q] as [Pt, Pt])) {
      const t = unit(sub(b, a)), n = perp(t), l = dist(a, b);
      if (l < 3) continue;
      for (const s of [1, -1]) for (let k = Math.min(6, l - 1.5); k >= 2; k -= 0.5) {
        const pts = rectAt(add(lerp(a, b, 0.5), n, s * (main.width / 2 + 0.25 + D.bedW / 2)), k, D.bedW, t);
        if (g.board.free({ pts, r: 0 }, 1.3, clear)) { area(g, { kind: "bed", pts }); break; }
      }
    }
  }
  // at the foot of the walls, where no door, landing or path is
  for (const m of g.board.house) {
    const c = add(m[0], sub(m[2], m[0]), 0.5);
    for (const n of [[0, 1], [1, 0], [-1, 0], [0, -1]] as Pt[]) {
      const pts = rectAt(add(c, n, 1.5 + 0.3 + 0.35), 2.6, 0.7, perp(n));
      if (g.board.free({ pts, r: 0 }, 1.2, { ...clear, bed: 0.1 })) area(g, { kind: "bed", pts });
    }
  }
}

/** Soft oval, convex. */
function island(c: Pt, a: number, b: number, rot: number): Pt[] {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  return Array.from({ length: 16 }, (_, i) => {
    const t = (i / 16) * 2 * Math.PI, x = a * Math.cos(t), z = b * Math.sin(t);
    return [c[0] + x * cos - z * sin, c[1] + x * sin + z * cos] as Pt;
  });
}

/** Hedge 0.50 m inside the boundary with openings at the gate and the car; low on the gate side. */
function boundary(g: Draft) {
  if (g.style === "natural") return;
  const { plot } = g.frame;
  const h = bounds(g.board.house.flat());
  const ccw = signedArea(plot) > 0;
  for (const [p, q] of edges(plot)) {
    const t = unit(sub(q, p)), n: Pt = ccw ? perp(t) : [-perp(t)[0], -perp(t)[1]], l = dist(p, q);
    const front = !!g.gate && dist(p, g.gate.at) + dist(q, g.gate.at) - l < 1e-3;
    const off = D.hedgeToBoundary + D.hedgeW / 2;
    const step = l / Math.max(1, Math.round(l / 0.5));
    let run: Pt | null = null, last: Pt | null = null;
    const close = () => {
      if (run && last && dist(run, last) > 0.8) {
        g.barriers.push({ kind: "hedge", a: run, b: last, width: D.hedgeW, h: front ? D.frontHedgeH : g.style === "modern" ? D.hedgeH : 1.2 });
        g.board.add("barrier", { pts: [run, last], r: D.hedgeW / 2 });
      }
      run = last = null;
    };
    for (let s = off; s <= l - off + 1e-9; s += step) {
      const c = add(add(p, t, s), n, off);
      const near = c[0] > h.x0 - 30 && c[0] < h.x1 + 30 && c[1] > h.z0 - 30 && c[1] < h.z1 + 30;
      const ok = near && g.board.free({ pts: [c], r: D.hedgeW / 2 }, D.hedgeToBoundary - 0.02, { module: 0.8, path: 0.15, parking: 0.2, barrier: null, landing: 0.3 })
        && !(g.gate && dist(c, g.gate.at) < g.gate.width / 2 + 0.9);
      if (!ok) close();
      else { run ??= c; last = c; }
    }
    close();
  }
}

const CROWN: Record<PlantKind, [number, number]> = { "tree-large": [2.4, 7], "tree-small": [1.3, 3.8], shrub: [0.5, 0.8] };

/**
 * Sun and view rules for trees (OWN): no large tree between the south and the
 * house or the sitting area, small ones stay 6 m away there; the south-east
 * corner stays low, so the house is visible in the default 3D view; the artist
 * studio keeps its north light.
 */
export function treeAllowed(g: Pick<Draft, "south" | "houseAt" | "seat" | "program">, kind: PlantKind, c: Pt): boolean {
  const v = sub(c, g.houseAt), s = dot(unit(v), g.south);
  if (kind === "tree-large") {
    if (s > 0.5 || v[0] + v[1] > 3) return false;
    if (g.seat && dist(c, g.seat.c) < 10 && dot(unit(sub(c, g.seat.c)), g.south) > 0.5) return false;
  } else if (kind === "tree-small" && s > 0.5 && Math.abs(dot(v, g.south)) < 9) return false;
  if (g.program.northLight && s < -0.6 && dist(c, g.houseAt) < 14) return false;
  return !(v[0] > 1 && v[1] > 1 && kind !== "shrub" && Math.abs(v[0] - v[1]) < 5);
}

function treeFits(g: Draft, kind: PlantKind, c: Pt, r: number): boolean {
  if (!treeAllowed(g, kind, c)) return false;
  const large = kind === "tree-large";
  const trunk = { pts: [c], r: 0.12 };
  return g.board.free(trunk, large ? D.treeLargeToBoundary : D.treeSmallToBoundary, {
    module: large ? D.treeLargeToBuilding : D.treeSmallToBuilding,
    path: D.treeToPaving, seat: g.extras?.includes("pergola") ? r + 0.2 : D.treeToPaving, landing: D.treeToPaving, parking: 1, bed: 0.3, play: 0.4, barrier: 0.4, tree: r * 0.9, shrub: null,
  });
}

function plant(g: Draft, kind: PlantKind, at: Pt, k = 1) {
  const [r, h] = CROWN[kind];
  const p: Plant = { kind, at, r: r * k, h: h * (0.5 + k / 2) };
  g.plants.push(p);
  g.board.add(kind === "shrub" ? "shrub" : "tree", { pts: [at], r: p.r });
}

/** Loose trees: framing the house from the edges, in small groups. */
function trees(g: Draft, kind: PlantKind, n: number) {
  const [r] = CROWN[kind];
  const spots = zone(g, 1);
  for (let i = 0; i < n; i++) {
    const k = 0.85 + 0.3 * noise(i, kind.length);
    let best: { c: Pt; cost: number } | null = null;
    for (const c of spots) {
      const group = g.board.distance("tree", c);
      const cost = Math.abs(dist(c, g.houseAt) - (kind === "tree-large" ? 11 : 9)) * 0.5
        + (i % 2 ? Math.min(6, group) * 0.4 : -Math.min(12, group === Infinity ? 12 : group) * 0.5)
        + 2.5 * noise(Math.round(c[0] * 2), Math.round(c[1] * 2), i);
      if (best && cost >= best.cost) continue;
      if (treeFits(g, kind, c, r * k)) best = { c, cost };
    }
    if (best) plant(g, kind, best.c, k);
  }
}

/** Trees in a straight line, 4 m apart. */
function treeRow(g: Draft, kind: PlantKind, n: number) {
  const s = D.fruitTreeSpacing, [r] = CROWN[kind];
  for (let k = n; k >= 2; k--) {
    let best: { pts: Pt[]; cost: number } | null = null;
    for (const c of zone(g, 1)) for (const u of [[1, 0], [0, 1]] as Pt[]) {
      const pts = Array.from({ length: k }, (_, i) => add(c, u, i * s));
      const mid = lerp(pts[0], pts[k - 1], 0.5);
      const cost = Math.abs(dist(mid, g.houseAt) - 8) + 3 * sunny(g, mid);
      if (best && cost >= best.cost) continue;
      if (pts.every((p) => treeFits(g, kind, p, r))) best = { pts, cost };
    }
    if (best) { best.pts.forEach((p) => plant(g, kind, p)); return; }
  }
}

function shrubsOnBeds(g: Draft) {
  const decks = g.areas.filter((a) => a.kind === "deck");
  g.areas.filter((a) => a.kind === "bed").forEach((a, bi) => {
    const b = bounds(a.pts), step = g.style === "natural" ? 0.75 : 0.65;
    for (let x = b.x0 + 0.32, i = 0; x <= b.x1 - 0.2; x += step, i++) for (let z = b.z0 + 0.32, j = 0; z <= b.z1 - 0.2; z += step, j++) {
      // natural islands: loose, different sizes; the clipped styles: an even row
      const loose = g.style === "natural" ? 0.5 : 0;
      const at: Pt = [x + loose * (noise(bi, i, j, 1) - 0.5) + loose * 0.7 * (j % 2), z + loose * (noise(bi, i, j, 2) - 0.5)];
      if (!inside(at, a.pts) || decks.some((d) => inside(at, d.pts))) continue;
      const k = g.style !== "natural" ? 0.62 : 0.45 + 0.6 * noise(bi, i, j) ** 2;
      g.plants.push({ kind: "shrub", at, r: 0.5 * k, h: 0.8 * k });
    }
  });
}

/** Natural boundary: loose groups of shrubs instead of a clipped hedge. */
function shrubClumps(g: Draft) {
  const { plot } = g.frame, ccw = signedArea(plot) > 0, h = bounds(g.board.house.flat());
  edges(plot).forEach(([p, q], e) => {
    const t = unit(sub(q, p)), n: Pt = ccw ? perp(t) : [-perp(t)[0], -perp(t)[1]], l = dist(p, q);
    for (let s = 1.2, i = 0; s < l - 1; s += 1.05, i++) {
      if (noise(e, Math.floor(i / 4)) < 0.3) continue; // openings between the groups
      const k = 1.1 + 0.8 * noise(e, i, 5), r = 0.5 * k;
      const c = add(add(p, t, s), n, D.hedgeToBoundary + r + 0.25 * noise(e, i, 9));
      if (c[0] < h.x0 - 30 || c[0] > h.x1 + 30 || c[1] < h.z0 - 30 || c[1] > h.z1 + 30) continue;
      if (!g.board.free({ pts: [c], r }, D.hedgeToBoundary - 0.02, { module: 0.8, path: 0.4, parking: 0.4, landing: 0.3, tree: null, shrub: null, seat: 0.2 })) continue;
      if (g.gate && dist(c, g.gate.at) < 1.8) continue;
      plant(g, "shrub", c, k);
    }
  });
}

/** Low bollards along the paths, one side then the other. */
function lights(g: Draft) {
  let side = 1;
  for (const p of g.paths) {
    const pts = along(p.pts, 0.5);
    let run = D.lightEvery - 1.2;
    for (let i = 1; i < pts.length - 1; i++) {
      run += dist(pts[i - 1], pts[i]);
      if (run < D.lightEvery || g.items.filter((x) => x.kind === "light").length >= 14) continue;
      const n = perp(unit(sub(pts[i], pts[i - 1])));
      const spot = [side, -side].map((s) => add(pts[i], n, s * (p.width / 2 + 0.18)))
        .find((c) => g.board.free({ pts: [c], r: 0.06 }, 0.2, { path: 0.05, light: 1.5, shrub: 0, tree: null }));
      if (!spot) continue;
      g.items.push({ kind: "light", at: spot, w: 0.1, d: 0.1, h: D.lightH, rot: 0 });
      g.board.add("light", { pts: [spot], r: 0.06 });
      side = -side; run = 0;
    }
  }
}
