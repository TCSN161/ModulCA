/**
 * 5.38: indicative garden sketch around the modules. Pure data, metres.
 *
 * Frame ("house frame"): the same as the 3D viewer and the drawings. x west →
 * east, z north → south along the house walls, origin at moduleOrigin(0, 0).
 * The real north can be turned (Land step rotation): see SiteFrame.north.
 */
import type { WallSide } from "@/features/design/store";

export type Pt = [number, number];

/** What the user can choose; nothing stored = no garden (old projects). */
export type GardenStyle = "natural" | "modern" | "family";
export const GARDEN_STYLES: GardenStyle[] = ["natural", "modern", "family"];
export const isGardenStyle = (v: unknown): v is GardenStyle => GARDEN_STYLES.includes(v as GardenStyle);

/** 5.39: recommended elements the user can add (extras.ts). */
export type ExtraId = "deck" | "pergola" | "screen" | "barrel";
export const EXTRA_IDS: ExtraId[] = ["deck", "pergola", "screen", "barrel"];
export const isExtraId = (v: unknown): v is ExtraId => EXTRA_IDS.includes(v as ExtraId);

export interface SiteFrame {
  /** Plot corners in the house frame. */
  plot: Pt[];
  /** True = the user has not drawn a plot: an example one is used. */
  example: boolean;
  /** Unit vector to the real north in the house frame ([0, -1] without rotation). */
  north: Pt;
}

/** A way out of the building: a door, an open front or the free side of a terrace. */
export interface Exit {
  /** Middle of the opening on the outer wall face. */
  at: Pt;
  side: WallSide;
  /** Unit vector pointing away from the building. */
  out: Pt;
  kind: "door" | "open" | "terrace";
  moduleType: string;
  /** Finished floor above the ground, m (steps in 3D). */
  floorM: number;
}

export type SeatKind = "dining" | "lounge" | "bench";

export type AreaKind = "landing" | "seat" | "deck" | "parking" | "bed" | "veg" | "play";
export interface Area { kind: AreaKind; pts: Pt[] }

export interface Path { pts: Pt[]; width: number; /** main = from the gate to an entrance */ main: boolean }

export type PlantKind = "tree-large" | "tree-small" | "shrub";
export interface Plant { kind: PlantKind; at: Pt; /** crown radius */ r: number; h: number }

/** Straight clipped hedge or timber screen. */
export interface Barrier {
  kind: "hedge" | "screen"; a: Pt; b: Pt; width: number; h: number;
  /** Open vertical slats one sees through (the screen of the corner deck). */
  slats?: boolean;
}

export type ItemKind = "table" | "chair" | "lounger" | "bench" | "sandpit" | "swing" | "light" | "step" | "pergola" | "barrel";
/** Furniture: w along local x, d along local z, turned by `rot` (radians, y up, as Three.js). */
export interface Item { kind: ItemKind; at: Pt; w: number; d: number; h: number; rot: number }

export interface SiteLayout {
  style: GardenStyle;
  frame: SiteFrame;
  /** Middle of the gate on the boundary; null = no room for one. */
  gate: { at: Pt; along: Pt; width: number } | null;
  exits: Exit[];
  areas: Area[];
  paths: Path[];
  plants: Plant[];
  barriers: Barrier[];
  items: Item[];
  /** Outside doors that could not be reached on this plot (too tight). */
  unreached: number;
  /** 5.39: recommended elements that found a place; missing = none were asked for. */
  extras?: ExtraId[];
  /** The second deck sits in the inner corner of an L house, with a dining table. */
  cornerDeck?: boolean;
}
