/**
 * 1.08: the "with garden" view of the Render step: the whole house in its
 * garden sketch (5.38), seen from above. Pure maths and text.
 */
import type { ExtraId, GardenStyle, SiteLayout } from "@/features/site-layout/types";
import { boundsCenter, EYE_HEIGHT, type CameraPose, type FootprintBounds } from "./cameraPresets";

/** Garden shown at most this far around the house, m: on a large plot the house must stay readable. */
const AROUND_MAX = 9;

/** The part of the plot in the picture, house frame. */
export function gardenBounds(house: FootprintBounds, layout: SiteLayout): FootprintBounds {
  const xs = layout.frame.plot.map((p) => p[0]), zs = layout.frame.plot.map((p) => p[1]);
  return {
    minX: Math.max(Math.min(...xs), house.minX - AROUND_MAX), maxX: Math.min(Math.max(...xs), house.maxX + AROUND_MAX),
    minZ: Math.max(Math.min(...zs), house.minZ - AROUND_MAX), maxZ: Math.min(Math.max(...zs), house.maxZ + AROUND_MAX),
  };
}

/** From above, on the side of the entrances, so doors and paths are in view. */
export function gardenPose(house: FootprintBounds, layout: SiteLayout): CameraPose {
  const g = gardenBounds(house, layout);
  const { span } = boundsCenter(g);
  const { cx, cz } = boundsCenter(house);
  const out = layout.exits.reduce((s, e) => [s[0] + e.out[0], s[1] + e.out[1]], [0, 0]);
  const sx = out[0] < 0 ? -1 : 1, sz = out[1] < 0 ? -1 : 1;
  const d = span * 0.9 + 2.5;
  return { position: [cx + sx * d * 0.55, d * 0.62, cz + sz * d * 0.75], target: [cx, 0.8, cz], firstPerson: false };
}

type V = [number, number];
/** Distance from p to the segment a–b. */
function toSegment(p: V, a: V, b: V): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dz);
}
const side = (a: V, b: V, c: V) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
function inPolygon(p: V, pts: V[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const crosses = (a: V, b: V, c: V, d: V) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);

/** How far the picture turns from the house towards the terrace, so the house is not dead centre. */
const TURN_TO_GARDEN = 0.4;

/**
 * The garden as an architecture photographer takes it: eyes at 1.60 m, camera
 * level (walls stay vertical), two facades in view on the side of the
 * entrances, far enough for the garden around the house, where trees, screens
 * and furniture hide the house least. The spot is tried on an arc, so it is
 * the same for the same garden. An L house with a deck in front of its inner
 * corner is seen into that corner, the deck in front on the left, the house on
 * the right (Costin, 15 Dec 2026).
 */
export function gardenEyePose(house: FootprintBounds, layout: SiteLayout): CameraPose {
  const { cx, cz, span } = boundsCenter(house);
  const out = layout.exits.reduce((s, e) => [s[0] + e.out[0], s[1] + e.out[1]], [0, 0]);
  const deck = layout.cornerDeck ? layout.areas.find((a) => a.kind === "deck") : undefined;
  const toCorner = deck && [deck.pts.reduce((s, p) => s + p[0], 0) / deck.pts.length - cx, deck.pts.reduce((s, p) => s + p[1], 0) / deck.pts.length - cz];
  const xs = deck?.pts.map((p) => p[0]) ?? [], zs = deck?.pts.map((p) => p[1]) ?? [];
  const onDeck = (p: V) => !!deck && p[0] > Math.min(...xs) && p[0] < Math.max(...xs) && p[1] > Math.min(...zs) && p[1] < Math.max(...zs);
  const front = toCorner ? Math.atan2(toCorner[1], toCorner[0]) : Math.atan2(out[1] || (out[0] ? 0 : 1), out[0]);
  // the two corners and the middle of the house, seen from the spot
  const looks = (a: number): V[] => [-0.4, 0, 0.4].map((k) => [cx - Math.sin(a) * span * k, cz + Math.cos(a) * span * k]);
  const g = gardenBounds(house, layout);
  let best: { cost: number; at: V } | null = null;
  // into a corner straight on, both wings alike; else two facades at an angle
  const turns = toCorner ? [20, -20, 30, -30, 10, -10, 40, -40] : [35, -35, 20, -20, 50, -50, 5, -5, 65, -65], ideal = toCorner ? 20 : 35;
  // corner: the picture aims between house and deck
  const aim: V = toCorner ? [cx + toCorner[0] * 0.45, cz + toCorner[1] * 0.45] : [cx, cz];
  for (const far of [0, 1, -1, 2]) for (const turn of turns) {
    const a = front + (turn * Math.PI) / 180, d = (toCorner ? span * 1.1 + 5 : span * 1.3 + 5.6) + far; // the corner is a nearer subject
    const at: V = [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
    let cost = Math.abs(Math.abs(turn) - ideal) / 100 + Math.abs(far) * 0.15;
    if (at[0] < g.minX || at[0] > g.maxX || at[1] < g.minZ || at[1] > g.maxZ) cost += 0.5;
    if (layout.areas.some((r) => r.kind !== "landing" && inPolygon(at, r.pts))) cost += 4; // not on a bed, a deck or a terrace
    if (toCorner && !inPolygon(at, layout.frame.plot)) cost += 10; // inside the garden, not behind its hedge
    if (toCorner) {
      // the house to the right of the deck in the picture
      const v: V = [aim[0] - at[0], aim[1] - at[1]], right: V = [-v[1], v[0]];
      if (-toCorner[0] * right[0] - toCorner[1] * right[1] <= 0) cost += 3;
    }
    for (const p of layout.plants) {
      if (Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) < p.r + 0.6) cost += 10; // standing in the leaves
      if (p.h > 1.2) for (const l of looks(a)) if (toSegment(p.at, at, l) < p.r * 0.8) cost += 1;
    }
    for (const b of layout.barriers) {
      if (toSegment(at, b.a, b.b) < 0.6) cost += 10;
      if (b.h > 1.2) for (const l of looks(a)) if (crosses(at, l, b.a, b.b)) cost += 1.5;
    }
    for (const i of layout.items) {
      const r = Math.hypot(i.w, i.d) / 2;
      if (onDeck(i.at)) continue; // the table in the corner is what the picture is about
      if (Math.hypot(i.at[0] - at[0], i.at[1] - at[1]) < r + 0.4) cost += 4;
      for (const l of looks(a)) if (toSegment(i.at, at, l) < r * 0.7) cost += i.kind === "pergola" ? 0.8 : 0.3;
    }
    if (!best || cost < best.cost - 1e-9) best = { cost, at };
  }
  const at = best!.at;
  const near = layout.items.filter((i) => Math.hypot(i.at[0] - cx, i.at[1] - cz) < span + 5);
  const mean = (k: 0 | 1, c: number) => (near.length ? near.reduce((s, i) => s + i.at[k], 0) / near.length : c);
  // turn only sideways, at most so much that the whole house stays well inside the picture
  const dx = (cx - at[0]), dz = (cz - at[1]), len = Math.hypot(dx, dz) || 1;
  const aside = (mean(0, cx) - cx) * (-dz / len) + (mean(1, cz) - cz) * (dx / len);
  const move = Math.max(-0.12 * len, Math.min(0.12 * len, aside * TURN_TO_GARDEN));
  if (toCorner) return { position: [at[0], EYE_HEIGHT, at[1]], target: [aim[0], EYE_HEIGHT, aim[1]], firstPerson: false };
  return {
    position: [at[0], EYE_HEIGHT, at[1]], target: [cx - (dz / len) * move, EYE_HEIGHT, cz + (dx / len) * move],
    firstPerson: false,
  };
}

const STYLE_WORDS: Record<GardenStyle, string> = {
  natural: "natural garden with loose shrubs and flowers",
  modern: "modern garden with clipped hedges and clean lines",
  family: "family garden",
};

/** What the sketch shows, in words for the engine: only elements that are really in the picture. */
export function gardenWords(layout: SiteLayout): string {
  const area = (k: string) => layout.areas.some((a) => a.kind === k);
  const item = (k: string) => layout.items.some((i) => i.kind === k);
  const extra = (k: ExtraId) => !!layout.extras?.includes(k);
  const parts = [
    layout.paths.some((p) => p.main) ? "a paved path from the gate to the door" : layout.paths.length ? "paved paths" : "",
    area("seat") ? (item("lounger") ? "a terrace with loungers" : "a terrace with a table and seats") + (extra("pergola") ? " under an open slatted pergola" : "") : "",
    extra("deck") ? (layout.cornerDeck ? "a second timber deck with a dining table" : "a second timber deck") : "",
    extra("screen") ? "a timber screen" : "",
    extra("barrel") ? "a rain barrel" : "",
    area("bed") ? "planting beds" : "",
    area("veg") ? "raised vegetable beds" : "",
    item("sandpit") ? "a sandpit" : "",
    item("swing") ? "a swing" : "",
    area("parking") ? "a parking space" : "",
    layout.barriers.some((b) => b.kind === "hedge") ? "hedges" : "",
    layout.plants.some((p) => p.kind === "shrub") ? "shrubs" : "",
    layout.plants.some((p) => p.kind !== "shrub") ? "trees" : "",
  ].filter(Boolean);
  return `${STYLE_WORDS[layout.style]}: ${parts.join(", ")}`;
}
