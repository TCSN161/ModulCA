/**
 * 5.20: small, optional project data of the 3D viewer: the facade colour and
 * the views saved for the Render step (stage E2). Only camera + view type are
 * stored, never images. Missing = nothing chosen (old projects unchanged).
 */

import { EXTRA_IDS, isGardenStyle, type ExtraId, type GardenStyle } from "@/features/site-layout/types";

export type ViewId = "plan" | "exterior" | "interior" | "rooms" | "facade" | "section" | "axo" | "structure";
export const VIEW_IDS: ViewId[] = ["plan", "exterior", "interior", "rooms", "facade", "section", "axo", "structure"];

export type Side = "north" | "east" | "south" | "west";
export type SectionAxis = "A" | "B";

export interface SavedView {
  id: string;
  view: ViewId;
  /** Camera position and look-at point, scene metres. */
  position: [number, number, number];
  target: [number, number, number];
  /** Perspective cameras: vertical field of view, degrees. */
  fov?: number;
  /** Orthographic cameras: pixels per metre at the moment of saving. */
  zoom?: number;
  /** Canvas size when saved: the Render step reuses its shape. */
  size?: [number, number];
  side?: Side;
  axis?: SectionAxis;
  /** "row,col" of the room (rooms view). */
  room?: string;
  /** Interior view: walls shown full height instead of cut. */
  fullHeight?: boolean;
  /** Structure view: face panels / OSB boards shown. */
  panels?: boolean;
  boards?: boolean;
  /** Small JPEG data URI of what was on screen (≤ 240 px), for the list in the Render step. */
  thumb?: string;
  createdAt: number;
}

export interface ViewerPrefs {
  facade?: string;
  savedViews?: SavedView[];
  /** 5.38: garden sketch around the modules; missing = none. */
  garden?: GardenStyle;
  /** 5.39: recommended elements switched on in the garden; missing = only the essentials. */
  gardenExtras?: ExtraId[];
}

export const MAX_SAVED_VIEWS = 12;
export const THUMB_MAX_SIDE = 240;
/** About 45 KB of image: anything bigger is not a thumbnail and is dropped. */
const THUMB_MAX_CHARS = 60_000;

const isThumb = (v: unknown): v is string => typeof v === "string" && v.startsWith("data:image/") && v.length <= THUMB_MAX_CHARS;

/** Vertical timber boards in six stains (first = default). */
export const FACADE_COLORS = [
  { id: "larch", color: "#c49a6c" },
  { id: "honey", color: "#a9713f" },
  { id: "walnut", color: "#6f4e37" },
  { id: "silver", color: "#a8a49b" },
  { id: "charcoal", color: "#46433f" },
  { id: "white", color: "#e4ded2" },
] as const;

export function facadeColor(id: string | undefined): string {
  return (FACADE_COLORS.find((f) => f.id === id) ?? FACADE_COLORS[0]).color;
}

const vec3 = (v: unknown): v is [number, number, number] =>
  Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n));

/** Load guard: unknown shapes are dropped, valid entries kept. */
export function cleanViewerPrefs(v: unknown): ViewerPrefs {
  if (!v || typeof v !== "object") return {};
  const { facade, savedViews, garden, gardenExtras } = v as Record<string, unknown>;
  const out: ViewerPrefs = {};
  if (FACADE_COLORS.some((f) => f.id === facade)) out.facade = facade as string;
  if (isGardenStyle(garden)) out.garden = garden;
  const extras = Array.isArray(gardenExtras) ? EXTRA_IDS.filter((e) => gardenExtras.includes(e)) : [];
  if (extras.length) out.gardenExtras = extras;
  if (Array.isArray(savedViews)) {
    const ok = (savedViews as Partial<SavedView>[]).filter(
      (s) => !!s && typeof s.id === "string" && VIEW_IDS.includes(s.view as ViewId) && vec3(s.position) && vec3(s.target),
    ) as SavedView[];
    if (ok.length) {
      out.savedViews = ok.slice(-MAX_SAVED_VIEWS).map(({ thumb, ...rest }) => (isThumb(thumb) ? { ...rest, thumb } : rest));
    }
  }
  return out;
}

export function removeSavedView(prefs: ViewerPrefs, id: string): ViewerPrefs {
  return { ...prefs, savedViews: (prefs.savedViews ?? []).filter((s) => s.id !== id) };
}

/** Newest last; the oldest drops out past the limit. */
export function addSavedView(prefs: ViewerPrefs, view: SavedView): ViewerPrefs {
  return { ...prefs, savedViews: [...(prefs.savedViews ?? []), view].slice(-MAX_SAVED_VIEWS) };
}
