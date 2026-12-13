/** 5.38: words of the garden chooser, RO / EN / NL. */
import type { LocalText } from "@/features/design/rules/types";
import type { GardenStyle } from "./types";

export const GARDEN_TEXT = {
  title: { ro: "Grădina din jur", en: "The garden around", nl: "De tuin eromheen" },
  change: { ro: "Schimbă", en: "Change", nl: "Wijzig" },
  short: { ro: "Schiță orientativă, neinclusă în estimare.", en: "Indicative sketch, not included in the estimate.", nl: "Indicatieve schets, niet in de raming inbegrepen." },
  hide: { ro: "Ascunde", en: "Hide", nl: "Verberg" },
  none: { ro: "Fără grădină", en: "No garden", nl: "Geen tuin" },
  note: {
    ro: "Schiță orientativă. Plantele, pavajul și mobilierul de exterior nu sunt incluse în estimare. Le putem adapta cu un specialist din echipa noastră sau cu un colaborator.",
    en: "Indicative sketch. Plants, paving and outdoor furniture are not included in the estimate. We can adapt them with a specialist from our team or one of our collaborators.",
    nl: "Indicatieve schets. Planten, bestrating en tuinmeubilair zijn niet in de raming inbegrepen. We kunnen ze aanpassen met een specialist uit ons team of een van onze partners.",
  },
  guess: {
    ro: "Poarta și poziția construcției sunt presupuneri.",
    en: "The gate and the position of the building are assumptions.",
    nl: "De poort en de plaats van het gebouw zijn aannames.",
  },
  example: {
    ro: "Nu ai desenat terenul, așa că folosim un teren exemplu.",
    en: "You have not drawn your plot, so we use an example plot.",
    nl: "Je hebt je perceel nog niet getekend, dus we gebruiken een voorbeeldperceel.",
  },
  tight: {
    ro: "Terenul este prea strâns: unele alei sau elemente lipsesc din schiță.",
    en: "The plot is too tight: some paths or elements are missing from the sketch.",
    nl: "Het perceel is te krap: sommige paden of elementen ontbreken in de schets.",
  },
  examplePlot: { ro: "Teren exemplu", en: "Example plot", nl: "Voorbeeldperceel" },
  annex: { ro: "Anexă", en: "Annex", nl: "Bijgebouw" },
} satisfies Record<string, LocalText>;

export const STYLE_TEXT: Record<GardenStyle, LocalText> = {
  natural: { ro: "Grădină naturală", en: "Natural garden", nl: "Natuurlijke tuin" },
  modern: { ro: "Grădină modernă", en: "Modern garden", nl: "Moderne tuin" },
  family: { ro: "Grădină de familie", en: "Family garden", nl: "Familietuin" },
};

/** One line per style: what is in the sketch. */
export const STYLE_HINT: Record<GardenStyle, LocalText> = {
  natural: { ro: "Alei curbe, arbuști, copaci grupați", en: "Curved paths, shrubs, groups of trees", nl: "Gebogen paden, struiken, boomgroepen" },
  modern: { ro: "Linii drepte, dale mari, gard viu tuns", en: "Straight lines, large slabs, clipped hedge", nl: "Rechte lijnen, grote tegels, strakke haag" },
  family: { ro: "Loc de joacă, straturi de legume, pomi", en: "Play area, vegetable beds, fruit trees", nl: "Speelplek, moestuinbakken, fruitbomen" },
};
