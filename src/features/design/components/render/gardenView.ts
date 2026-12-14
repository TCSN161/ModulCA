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
const crosses = (a: V, b: V, c: V, d: V) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);

/** How far the picture turns from the house towards the terrace, so the house is not dead centre. */
const TURN_TO_GARDEN = 0.4;

/**
 * The garden as an architecture photographer takes it: eyes at 1.60 m, camera
 * level (walls stay vertical), two facades in view on the side of the
 * entrances, far enough for the garden around the house, where trees, screens
 * and furniture hide the house least. The spot is tried on an arc, so it is
 * the same for the same garden.
 */
export function gardenEyePose(house: FootprintBounds, layout: SiteLayout): CameraPose {
  const { cx, cz, span } = boundsCenter(house);
  const out = layout.exits.reduce((s, e) => [s[0] + e.out[0], s[1] + e.out[1]], [0, 0]);
  const front = Math.atan2(out[1] || (out[0] ? 0 : 1), out[0]);
  // the two corners and the middle of the house, seen from the spot
  const looks = (a: number): V[] => [-0.4, 0, 0.4].map((k) => [cx - Math.sin(a) * span * k, cz + Math.cos(a) * span * k]);
  const g = gardenBounds(house, layout);
  let best: { cost: number; at: V } | null = null;
  for (const far of [0, 1, -1, 2]) for (const turn of [35, -35, 20, -20, 50, -50, 5, -5, 65, -65]) {
    const a = front + (turn * Math.PI) / 180, d = span * 1.3 + 5.6 + far;
    const at: V = [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
    let cost = Math.abs(Math.abs(turn) - 35) / 100 + Math.abs(far) * 0.15;
    if (at[0] < g.minX || at[0] > g.maxX || at[1] < g.minZ || at[1] > g.maxZ) cost += 0.5;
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
    extra("deck") ? "a second timber deck" : "",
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
