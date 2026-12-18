/**
 * 5.37: what each use starts from. The uses, their names and the recommended
 * height come from showcase/uses.ts; room types from annexTypes.ts; furniture
 * from the annex presets. Only the choice of presets lives here, so every
 * state of the screen is a furnished room, never an empty module.
 */
import { annexType, type AnnexKind } from "@/features/design/annex/annexTypes";
import { allowedHeights } from "@/features/design/annex/annexStart";
import type { HeightVariant } from "@/features/design/annex/moduleHeight";
import type { WallConfigs } from "@/features/design/store";
import { ANNEX_USES } from "@/features/showcase/uses";

export interface UseSetup {
  /** Same slug as /uses/[slug]. */
  slug: string;
  kind: AnnexKind;
  roomType: string;
  /** Height we start with (the recommended one). */
  height: HeightVariant;
  heights: HeightVariant[];
  preset: string;
  /** The module added by "2 modules": its type, furniture and changed walls (`mainWalls`: of the first module then). */
  second: { roomType: string; preset: string; walls?: Partial<WallConfigs>; mainWalls?: Partial<WallConfigs> };
  /** Offer the covered terrace (a gazebo is already one). */
  terrace: boolean;
}

/**
 * One room of two modules needs one front door; the other module gets a window
 * or a solid wall there. Which one has the door is what the rules engine finds
 * clean with this furniture (tested: no state has a blocked finding).
 */
const WINDOW: Partial<WallConfigs> = { south: "window" };
const SOLID: Partial<WallConfigs> = { south: "solid" };

const PICKS: Record<string, Pick<UseSetup, "preset" | "second"> & { terrace?: boolean }> = {
  "garden-office": { preset: "desk-sofa", second: { roomType: "garden-office", preset: "desk-shelf", walls: WINDOW } },
  sauna: { preset: "cabin", second: { roomType: "garden-lounge", preset: "sofa" } },
  "art-studio": { preset: "easel", second: { roomType: "artist-studio", preset: "drawing", walls: SOLID } },
  lounge: { preset: "sofa", second: { roomType: "garden-lounge", preset: "dining" } },
  "craft-workshop": { preset: "creative", second: { roomType: "workshop", preset: "workbench", mainWalls: WINDOW } },
  "summer-kitchen": { preset: "line", second: { roomType: "garden-lounge", preset: "dining" } },
  "garden-storage": { preset: "garden-shed", second: { roomType: "workshop", preset: "workbench", mainWalls: SOLID } },
  gazebo: { preset: "picnic", second: { roomType: "gazebo", preset: "lounge" }, terrace: false },
};

/** The module added by "covered terrace": open on its free sides, with a roof. */
export const TERRACE = { roomType: "gazebo", preset: "lounge" } as const;

export const SETUPS: UseSetup[] = ANNEX_USES.flatMap((u) => {
  const annex = u.annex ? annexType(u.annex) : undefined;
  const pick = PICKS[u.slug];
  if (!annex?.roomType || !pick) return [];
  return [{
    slug: u.slug,
    kind: annex.kind,
    roomType: annex.roomType,
    height: u.height ?? "medium",
    heights: allowedHeights(annex),
    preset: pick.preset,
    second: pick.second,
    terrace: pick.terrace ?? true,
  }];
});

export const DEFAULT_USE = "garden-office";

export function findSetup(slug: string | null | undefined): UseSetup {
  return SETUPS.find((s) => s.slug === slug) ?? SETUPS.find((s) => s.slug === DEFAULT_USE)!;
}
