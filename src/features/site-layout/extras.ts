/**
 * 5.39: recommended extra elements of the garden sketch, each one a choice of
 * the user: a second open deck, a pergola over the sitting area, a privacy
 * screen and a rain barrel. No choice = the sketch of before.
 *
 * Deck and pergola have no roof and can be taken apart, so they stay on the
 * route without formalities (R3: art. 299 (2) b) 4); see `roof` in text.ts.
 */
import { deriveWalls } from "@/features/design/sharedWalls";
import { cellKey, isOutdoor } from "@/features/design/houseWalls";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { D } from "./dims";
import { OUT, programFor } from "./exits";
import type { Draft } from "./generate";
import { add, dist, dot, edges, middle, perp, pointToSegment, rectAt } from "./geometry";
import type { ExtraId, Pt } from "./types";

const SIDES: WallSide[] = ["south", "west", "east", "north"];

/** What is worth adding for this building; the sauna always has its own screen. */
export function recommendedExtras(modules: ModuleConfig[]): ExtraId[] {
  const p = programFor(modules);
  if (p.screen) return ["deck", "barrel"];
  return p.seat === "lounge" ? ["deck", "screen", "barrel"] : ["deck", "pergola", "screen", "barrel"];
}

/** What can be switched on at all. */
export const possibleExtras = (modules: ModuleConfig[]): ExtraId[] =>
  programFor(modules).screen ? ["deck", "pergola", "barrel"] : ["deck", "pergola", "screen", "barrel"];

interface Wall { mid: Pt; out: Pt; kind: "window" | "door" | "blank" }

/** Outer walls of closed modules, without the open fronts. */
function outerWalls(modules: ModuleConfig[], house: Pt[][]): Wall[] {
  const walls = deriveWalls(modules);
  return modules.flatMap((m, i) => {
    if (isOutdoor(m.moduleType)) return [];
    const w = walls.get(cellKey(m.row, m.col))!, c = middle(house[i]), half = dist(house[i][0], house[i][1]) / 2;
    return SIDES.filter((s) => w[s].role === "exterior" && !w[s].neighbour && w[s].type !== "none")
      .map((s) => ({ mid: add(c, OUT[s], half), out: OUT[s], kind: w[s].type === "window" ? "window" : w[s].type === "door" ? "door" : "blank" }));
  });
}

/** Deck, pergola and barrel: before the planting, which then keeps clear of them. `join` = paved way to it. */
export function placeExtras(g: Draft, modules: ModuleConfig[], join: (c: Pt, d: number, pts: Pt[]) => void) {
  const on = new Set(g.wanted);
  if (on.has("pergola") && g.seat) {
    const { c, w, d, u } = g.seat;
    g.items.push({ kind: "pergola", at: c, w, d, h: D.pergolaH, rot: -Math.atan2(u[1], u[0]) });
    g.extras!.push("pergola");
  }
  const walls = outerWalls(modules, g.board.house);
  if (on.has("deck") && placeDeck(g, walls.filter((w) => w.kind !== "door"), join)) g.extras!.push("deck");
  if (on.has("barrel") && placeBarrel(g, walls)) g.extras!.push("barrel");
}

/** Against a wall without a door, sunny side and window first. */
function placeDeck(g: Draft, walls: Wall[], join: (c: Pt, d: number, pts: Pt[]) => void): boolean {
  const best = [...walls].sort((a, b) => score(g, b) - score(g, a));
  for (const [w, d] of [[D.deckW, D.deckD], [D.deckW, D.deckMinD], [D.deckMinW, D.deckMinD]]) {
    for (const { mid, out } of best) {
      const c = add(mid, out, d / 2 + 0.02), u = perp(out), pts = rectAt(c, w, d, u);
      if (!g.board.free({ pts, r: 0 }, 1, { module: 0.01, landing: 0.02, path: 0.1, seat: 0.5, parking: 0.6 })) continue;
      g.areas.push({ kind: "deck", pts });
      join(c, d, pts);
      g.board.add("seat", { pts, r: 0 });
      g.deck = { c, w, d, u, wall: out };
      const rot = -Math.atan2(u[1], u[0]);
      g.items.push({ kind: "bench", at: add(c, out, -d / 2 + 0.4), w: 1.6, d: 0.45, h: 0.45, rot });
      g.items.push({ kind: "table", at: add(c, out, 0.2), w: 0.6, d: 0.6, h: 0.45, rot });
      return true;
    }
  }
  return false;
}
/** Equal walls: the one the garden view looks at (gardenView.ts: from the side of the doors, else from the right). */
const score = (g: Draft, w: Wall) => 2 * dot(w.out, g.south) + (w.kind === "window" ? 1 : 0) + 0.2 * (g.exits.reduce((n, e) => n + e.out[0], 0) < 0 ? -w.out[0] : w.out[0]);

/** At a corner of the building: beside an entrance, where one uses it, else in the shade. */
function placeBarrel(g: Draft, walls: Wall[]): boolean {
  const r = D.barrel / 2;
  const spots = walls.flatMap(({ mid, out, kind }) => [1, -1].map((s) => ({
    at: add(add(mid, out, r + 0.06), perp(out), s * (1.5 - r - 0.05)), cost: dot(out, g.south) - (kind === "door" ? 3 : kind === "blank" ? 0.5 : 0),
  }))).sort((a, b) => a.cost - b.cost);
  const spot = spots.find((s) => g.board.free({ pts: [s.at], r }, 0.4, { module: 0.05, landing: 0.1, path: 0.1, seat: 0.1, parking: 0.3 }));
  if (!spot) return false;
  g.items.push({ kind: "barrel", at: spot.at, w: D.barrel, d: D.barrel, h: D.barrelH, rot: 0 });
  g.board.add("bed", { pts: [spot.at], r });
  return true;
}

/**
 * Privacy screen: beside the sitting area if it has none yet, else beside the
 * deck; toward the nearest neighbour, never toward the sun or the street.
 */
export function extraScreen(g: Draft) {
  if (!g.wanted.includes("screen") || g.program.screen) return;
  const spots = [g.barriers.some((b) => b.kind === "screen") ? null : g.seat, g.deck, g.seat];
  const neighbours = edges(g.frame.plot).filter(([p, q]) => !(g.gate && pointToSegment(g.gate.at, p, q) < 1e-3));
  for (const s of spots) {
    if (!s) continue;
    const { c, w, d, u } = s, v = perp(u);
    const sides = ([[v, d, w, u], [[-v[0], -v[1]], d, w, u], [u, w, d, v], [[-u[0], -u[1]], w, d, v]] as [Pt, number, number, Pt][])
      .map(([n, depth, length, t]) => ({ n, mid: add(c, n, depth / 2 + 0.2), length, t }))
      .filter((k) => dot(k.n, g.south) < 0.5)
      .sort((a, b) => toNeighbour(a.mid, neighbours) - toNeighbour(b.mid, neighbours));
    for (const k of sides) {
      // beside a wall the screen starts a little away from it, so both ends are tried shorter
      for (const length of [k.length, k.length - 0.6, k.length - 1]) for (const shift of [0, 0.3, -0.3]) {
        const m = add(k.mid, k.t, shift), a = add(m, k.t, -length / 2), b = add(m, k.t, length / 2);
        if (length < 1.2 || !g.board.free({ pts: [a, b], r: 0.06 }, 0.4, { module: 0.15, seat: 0.1, landing: 0.2, path: 0.2, bed: 0.15 })) continue;
        g.barriers.push({ kind: "screen", a, b, width: 0.1, h: D.screenH });
        g.board.add("barrier", { pts: [a, b], r: 0.06 });
        g.extras!.push("screen");
        return;
      }
    }
  }
}
const toNeighbour = (p: Pt, list: [Pt, Pt][]) => Math.min(Infinity, ...list.map(([a, b]) => pointToSegment(p, a, b)));
