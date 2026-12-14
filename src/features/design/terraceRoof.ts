/**
 * A terrace with or without a roof (Costin, 14 Dec 2026: "a terrace is one of
 * our modules without walls"). With a roof it has the floor, the posts and the
 * flat roof of a module and no walls; without one it is only the deck.
 *
 * Missing = no roof, so saved projects keep their shape. Built area and module
 * limit count a terrace as one module in both cases. The price is its own
 * (FINISH_LEVELS terraceOpen / terraceCovered); it already leaves the walls out.
 */
import type { FinishLevel } from "@/shared/types";
import type { UiLocale } from "./rules/uiText";

interface TerraceLike { moduleType: string; terraceRoof?: boolean }

export const isTerrace = (moduleType: string) => moduleType === "terrace";
export const isCoveredTerrace = (m: TerraceLike) => isTerrace(m.moduleType) && m.terraceRoof === true;
/** Only a deck: no posts, no roof. Every other module has a roof. */
export const isUncovered = (m: TerraceLike) => isTerrace(m.moduleType) && m.terraceRoof !== true;

/** Types sold without walls: their price already leaves the walls out. A gazebo is a covered terrace (Costin, 15 Dec 2026). */
export const pricedWithoutWalls = (moduleType: string) => isTerrace(moduleType) || moduleType === "gazebo";

/** Price of one module at a finish level, before its windows and doors. */
export const basePriceOf = (m: TerraceLike, f: FinishLevel) =>
  ({ walls: f.pricePerModule, posts: f.terraceCovered, deck: f.terraceOpen })[coverOf(m)];

/** Terraces next to the modules on a price list: how many of each, for the cost lines. */
export function priceGroups(modules: TerraceLike[]) {
  const covered = modules.filter((m) => coverOf(m) === "posts").length, open = modules.filter(isUncovered).length;
  return { rooms: modules.length - covered - open, covered, open };
}

/** ANX-01: a grill never stands under a roof. */
export const isGrill = (label: string) => /grill|bbq/i.test(label);

/**
 * English words for the image engine. An open roofed module beside rooms is the
 * house's covered terrace; "Gazebo" made the engine look for a garden pavilion.
 */
export function openModuleWords(m: TerraceLike, besideRooms: boolean): string | null {
  if (isCoveredTerrace(m) || (m.moduleType === "gazebo" && besideRooms)) return "covered terrace without walls under the same flat roof";
  return null;
}

type Tri = Record<UiLocale, string>;

export const TERRACE_TEXT: Record<"label" | "open" | "covered" | "openAbout" | "coveredAbout" | "grill" | "area", Tri> = {
  label: { ro: "Acoperișul terasei", en: "Terrace roof", nl: "Dak van het terras" },
  open: { ro: "Fără acoperiș", en: "Without a roof", nl: "Zonder dak" },
  covered: { ro: "Cu acoperiș", en: "With a roof", nl: "Met dak" },
  openAbout: { ro: "Doar podeaua din lemn, sub cerul liber", en: "Only the timber deck, under the open sky", nl: "Alleen het houten dek, onder de open lucht" },
  coveredAbout: {
    ro: "Podea, stâlpi și același acoperiș ca al casei, fără pereți",
    en: "Floor, posts and the same roof as the house, without walls",
    nl: "Vloer, staanders en hetzelfde dak als het huis, zonder wanden",
  },
  grill: {
    ro: "Grătarul nu stă sub acoperiș: pune-l în grădină, la cel puțin 61 cm de lemn.",
    en: "The grill does not stand under the roof: place it in the garden, at least 61 cm from timber.",
    nl: "De barbecue staat niet onder het dak: zet hem in de tuin, minstens 61 cm van hout.",
  },
  area: {
    ro: "Suprafața este aceeași în ambele variante, prețul diferă. Regulile pentru o terasă acoperită se confirmă la primărie.",
    en: "The area is the same for both options, the price is not. The rules for a covered terrace are confirmed with the town hall.",
    nl: "De oppervlakte is voor beide opties gelijk, de prijs niet. De regels voor een overdekt terras bevestigt de gemeente.",
  },
};

/** What stands above the floor: walls and a roof, posts and a roof, or nothing. */
export type ModuleCover = "walls" | "posts" | "deck";
export const coverOf = (m: TerraceLike): ModuleCover =>
  isUncovered(m) ? "deck" : isCoveredTerrace(m) || m.moduleType === "gazebo" ? "posts" : "walls";
