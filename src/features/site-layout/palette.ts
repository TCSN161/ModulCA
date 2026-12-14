/** 5.38: colours of the garden, shared by the plan and the 3D view. */
import type { GardenStyle } from "./types";

export interface GardenColors {
  lawn: string; path: string; landing: string; seat: string; parking: string; bed: string; soil: string; play: string;
  hedge: string; leaf: string; crown: string; timber: string; edge: string;
}

const BASE: GardenColors = {
  lawn: "#C9DBB2", path: "#DDD3BF", landing: "#D3CBBB", seat: "#C9A57C", parking: "#CFCBC2", bed: "#A9BE8B", soil: "#8A6B4F", play: "#DCC49A",
  hedge: "#5F7F4C", leaf: "#6F9256", crown: "#86A66A", timber: "#7A5A3E", edge: "#B5AC9B",
};

/** 5.39: the second deck is timber in every style. */
export const DECK = "#C9A57C";

/** Lawn in 3D: daylight washes the pale paper green of the plan out to grey. */
export const LAWN_3D = "#8FAE66";

export const COLORS: Record<GardenStyle, GardenColors> = {
  natural: BASE,
  modern: { ...BASE, path: "#D4D2CC", landing: "#CBC9C3", seat: "#BDBAB2", bed: "#9DB184", hedge: "#4F7145", leaf: "#7F9A6B", crown: "#7D9C68", edge: "#A9A79F" },
  family: { ...BASE, path: "#D8B99C", landing: "#D0B195", seat: "#C9A57C", leaf: "#7A9E55", crown: "#8DB068", edge: "#B79A80" },
};
