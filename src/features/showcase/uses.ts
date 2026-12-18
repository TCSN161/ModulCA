/**
 * Public "uses" catalogue (home page + /uses/[slug]).
 *
 * Every picture on those pages is a CONCEPT made from the data below: the plan
 * (PlanSvg) and the Blender render (docs/research/blender-3d/uses/) read the
 * same module list. No prices, lead times or built projects here: ModulCA has
 * none yet. Texts live in src/i18n/messages/*.json → showcase.uses.<slug>.
 */
import { getPreset, type FurnitureItem } from "@/features/design/layouts";
import { annexType, type AnnexKind } from "@/features/design/annex/annexTypes";
import type { HeightVariant } from "@/features/design/annex/moduleHeight";
import { builtAreaM2, rowLength } from "@/features/design/sharedWalls";

/**
 * Legal route as far as our research goes (R3, docs/research/2026-11-30-R3-annex-permits.md,
 * Romania only, NOT reviewed by an architect):
 * possible = named annex kind, can fit art. 299 (2) c) if all conditions hold;
 * unclear / veryUnclear = F1 ❓ / F1 ❓❓; permit = living use, AC.
 */
export type RouteClass = "possible" | "unclear" | "veryUnclear" | "permit";

export type ShowItem = FurnitureItem & { glb?: string };

export interface ShowModule {
  /** Configurator room type (MODULE_TYPES id). */
  type: string;
  /** Furniture from this configurator preset … */
  preset?: string;
  /** … or a concept arrangement that the configurator does not have yet. */
  items?: ShowItem[];
  /** Concept props added on top of the preset. */
  extra?: ShowItem[];
  /** South side of the module in the picture ("doors" = double doors, shown open). */
  front: "glass" | "open" | "solid" | "doors";
}

export interface UseCase {
  slug: string;
  /** Has a concept render in public/images/uses/<slug>.jpg. */
  render: boolean;
  route: RouteClass;
  /** West → east, 3 × 3 m each. */
  modules: ShowModule[];
  /**
   * 6.04: E1 annex use (annexTypes.ts). Turns on the marketing sections of the
   * page: benefits, height, route, package, add-ons, FAQ and "Vreau o anexă".
   */
  annex?: AnnexKind;
  /** 6.04: height we recommend for this use (always the taller option, moduleHeight.ts). */
  height?: HeightVariant;
}

const item = (
  id: string, label: string, x: number, z: number, width: number, depth: number, height: number,
  extra: Partial<ShowItem> = {},
): ShowItem => ({ id, label, x, z, width, depth, height, color: "#8B7355", ...extra });

const real = (name: string) => `/models/real/${name}.glb`;

const GYM: ShowItem[] = [
  item("rack", "Gym Rack", 0.3, 0.3, 1.35, 1.0, 2.1, { glb: real("gym-rack-135") }),
  item("dumbbells", "Dumbbell Rack", 1.7, 0.25, 1.0, 0.5, 0.8, { glb: real("dumbbell-rack-100") }),
  item("bench", "Gym Bench", 1.3, 1.35, 1.3, 0.55, 0.45, { glb: real("gym-bench-130") }),
  item("mat", "Yoga Mat", 0.35, 1.75, 0.61, 0.9, 0.05, { glb: real("floor-mat-100"), color: "#6B8E6B" }),
];

const TERRACE: ShowItem[] = [
  item("chair-w", "Outdoor Chair", 0.45, 1.25, 0.55, 0.55, 0.85, { glb: real("outdoor-chair-55"), facing: "east" }),
  item("side", "Side Table", 1.2, 1.3, 0.45, 0.45, 0.45),
  item("chair-e", "Outdoor Chair", 1.85, 1.25, 0.55, 0.55, 0.85, { glb: real("outdoor-chair-55"), facing: "west" }),
  item("planter", "Planter", 1.8, 0.3, 0.8, 0.4, 0.45, { glb: real("planter-80"), color: "#4F7942" }),
];

const ATELIER: ShowItem[] = [
  item("easel", "Easel", 0.45, 1.3, 0.7, 0.6, 1.65),
  item("table", "Work Table", 0.25, 0.25, 1.2, 0.6, 0.75, { glb: real("desk-120"), color: "#C8A165" }),
  item("shelf", "Wood Shelving", 1.65, 0.25, 0.89, 0.5, 1.79, { glb: real("shelving-wood-89"), color: "#C8A165" }),
  item("stool", "Bar Stool", 1.25, 1.3, 0.35, 0.35, 0.7, { glb: real("stool-bar-35") }),
];

const MUSIC: ShowItem[] = [
  item("speaker-w", "Speaker", 0.3, 0.27, 0.3, 0.3, 1.0, { color: "#262626" }),
  item("piano", "Stage Piano", 0.75, 0.3, 1.35, 0.42, 0.82, { color: "#1C1C19" }),
  item("speaker-e", "Speaker", 2.3, 0.27, 0.3, 0.3, 1.0, { color: "#262626" }),
  item("stool", "Bar Stool", 1.25, 0.95, 0.35, 0.35, 0.7, { glb: real("stool-bar-35") }),
  item("guitar", "Guitar", 0.35, 1.2, 0.4, 0.3, 1.05, { color: "#9A5A24" }),
  item("sofa", "Sofa", 1.9, 1.15, 0.85, 1.4, 0.78, { color: "#6E7E5A", facing: "west" }),
];

export const USE_CASES: UseCase[] = [
  {
    slug: "garden-office", render: true, route: "veryUnclear",
    annex: "garden-office", height: "medium",
    modules: [
      { type: "garden-office", preset: "desk-sofa", front: "glass" },
      { type: "terrace", items: TERRACE, front: "open" },
    ],
  },
  {
    slug: "guest-room", render: true, route: "permit",
    modules: [
      { type: "bedroom", preset: "alcove-guest", front: "glass" },
      { type: "bathroom", preset: "standard", front: "solid" },
    ],
  },
  {
    slug: "sauna", render: true, route: "unclear",
    annex: "sauna", height: "medium",
    modules: [
      { type: "sauna", preset: "cabin", front: "glass" },
      { type: "gazebo", preset: "loungers", front: "open" },
    ],
  },
  {
    slug: "art-studio", render: true, route: "veryUnclear",
    annex: "artist-studio", height: "medium",
    modules: [
      { type: "workshop", items: ATELIER, front: "glass" },
      { type: "garden-office", preset: "writer", front: "glass" },
    ],
  },
  {
    slug: "home-gym", render: true, route: "veryUnclear",
    modules: [
      { type: "garden-office", items: GYM, front: "glass" },
      { type: "garden-office", preset: "yoga", front: "glass" },
    ],
  },
  {
    slug: "lounge", render: true, route: "possible",
    annex: "garden-lounge", height: "sunk",
    modules: [
      { type: "summer-kitchen", preset: "line", front: "open" },
      { type: "gazebo", preset: "lounge", front: "open" },
    ],
  },
  {
    slug: "music-room", render: true, route: "veryUnclear",
    modules: [{ type: "living", items: MUSIC, front: "glass" }],
  },
  {
    slug: "craft-workshop", render: true, route: "unclear",
    annex: "shed-workshop", height: "sunk",
    modules: [{ type: "workshop", preset: "workbench", front: "glass" }],
  },
  {
    slug: "library", render: true, route: "veryUnclear",
    modules: [{
      type: "living", preset: "window-seat", front: "glass",
      extra: [
        item("cushion-w", "Cushion", 0.35, 0.3, 0.45, 0.2, 0.34, { color: "#A8662F", mountY: 0.45 }),
        item("cushion-m", "Cushion", 1.0, 0.3, 0.45, 0.2, 0.34, { color: "#56642B", mountY: 0.45 }),
        item("cushion-e", "Cushion", 1.65, 0.3, 0.45, 0.2, 0.34, { color: "#D9CBB0", mountY: 0.45 }),
      ],
    }],
  },
  {
    slug: "playroom", render: true, route: "veryUnclear",
    modules: [{
      type: "living", preset: "dining-nook", front: "glass",
      extra: [item("game", "Board Game", 0.93, 1.0, 0.5, 0.5, 0.03, { color: "#2F5D50", mountY: 0.75 })],
    }],
  },
  {
    slug: "summer-kitchen", render: true, route: "possible",
    annex: "summer-kitchen", height: "sunk",
    modules: [{ type: "summer-kitchen", preset: "line", front: "open" }],
  },
  {
    slug: "garden-storage", render: true, route: "possible",
    annex: "shed-workshop", height: "sunk",
    modules: [{ type: "workshop", preset: "garden-shed", front: "doors" }],
  },
  {
    // 6.04: E1 gazebo / covered terrace.
    slug: "gazebo", render: true, route: "possible",
    annex: "gazebo", height: "sunk",
    modules: [{ type: "gazebo", preset: "picnic", front: "open" }],
  },
];

/** 6.04: the use pages that carry the full marketing copy (E1 annex types). */
export const ANNEX_USES = USE_CASES.filter((u) => u.annex);

/** 18 Dec 2026: the home page leads with the first package; the rest opens under "see all". */
const FEATURED = ["gazebo", "garden-storage", "summer-kitchen"];
export const FEATURED_USES = FEATURED.map((slug) => USE_CASES.find((u) => u.slug === slug)!);
export const OTHER_USES = USE_CASES.filter((u) => !FEATURED.includes(u.slug));

/** first = we start selling with it; soon = follows; request = we talk first. */
export type UseStatus = "first" | "soon" | "request";

/**
 * When the file for this use goes on sale, from the likely route (annexTypes.ts):
 * "first" is one of the three we start with, on a likely no-formalities route that the research calls
 * possible. Uses that are not an annex type, and living use, are on request.
 */
export function saleStatus(u: UseCase): UseStatus {
  if (!u.annex || u.route === "permit") return "request";
  const likely = annexType(u.annex)?.likelyRoute?.route;
  return FEATURED.includes(u.slug) && u.route === "possible" && likely === "F1" ? "first" : "soon";
}

export function findUse(slug: string | null | undefined): UseCase | undefined {
  return USE_CASES.find((u) => u.slug === slug);
}

export function moduleItems(m: ShowModule): ShowItem[] {
  if (m.items) return m.items;
  const preset = m.preset ? getPreset(m.type, m.preset)?.furniture ?? [] : [];
  return m.extra ? [...preset, ...m.extra] : preset;
}

/**
 * Exterior size of the composition: modules side by side, one shared wall
 * between neighbours (5.36: 1 → 3.00, 2 → 5.75 m; 9.00 / 17.25 m²).
 */
export function sizeOf(u: UseCase) {
  const n = u.modules.length;
  return { modules: n, widthM: rowLength(n), depthM: rowLength(1), areaM2: estimatedRowAreaM2(n) };
}

const estimatedRowAreaM2 = (n: number) => builtAreaM2(Array.from({ length: n }, (_, col) => ({ row: 0, col })));

export const imagePath = (slug: string) => `/images/uses/${slug}.jpg`;

/** Public contact. WhatsApp shows only when a number is configured. */
export const CONTACT_EMAIL = "contact@modulca.eu";

export function mailtoHref(subject: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}

export function whatsappHref(text: string, number = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER): string | null {
  const digits = (number ?? "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}
