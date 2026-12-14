/**
 * 1.08: the "with garden" view of the Render step: the whole house in its
 * garden sketch (5.38), seen from above. Pure maths and text.
 */
import type { ExtraId, GardenStyle, SiteLayout } from "@/features/site-layout/types";
import { boundsCenter, type CameraPose, type FootprintBounds } from "./cameraPresets";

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
