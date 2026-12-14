/** 5.38: words of the garden chooser, RO / EN / NL. */
import type { LocalText } from "@/features/design/rules/types";
import type { ExtraId, GardenStyle } from "./types";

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
  essential: { ro: "Doar esențialul", en: "Only the essentials", nl: "Alleen de basis" },
  recommended: { ro: "Cu elemente recomandate", en: "With recommended elements", nl: "Met aanbevolen elementen" },
  noRoom: { ro: "Nu am găsit loc pentru:", en: "No room found for:", nl: "Geen plaats gevonden voor:" },
  roof: {
    ro: "Terasa și pergola sunt descoperite și demontabile. Un acoperiș fix se poate aduna la limita de 20 m² pentru anexe.",
    en: "The deck and the pergola are open and can be taken apart. A fixed roof may count toward the 20 m² limit for annexes.",
    nl: "Het terras en de pergola zijn open en demonteerbaar. Een vast dak kan meetellen voor de grens van 20 m² voor bijgebouwen.",
  },
  examplePlot: { ro: "Teren exemplu", en: "Example plot", nl: "Voorbeeldperceel" },
  annex: { ro: "Anexă", en: "Annex", nl: "Bijgebouw" },
} satisfies Record<string, LocalText>;

export const STYLE_TEXT: Record<GardenStyle, LocalText> = {
  natural: { ro: "Grădină naturală", en: "Natural garden", nl: "Natuurlijke tuin" },
  modern: { ro: "Grădină modernă", en: "Modern garden", nl: "Moderne tuin" },
  family: { ro: "Grădină de familie", en: "Family garden", nl: "Familietuin" },
};

export const EXTRA_TEXT: Record<ExtraId, LocalText> = {
  deck: { ro: "Terasă", en: "Deck", nl: "Terras" },
  pergola: { ro: "Pergolă", en: "Pergola", nl: "Pergola" },
  screen: { ro: "Paravan", en: "Privacy screen", nl: "Privacyscherm" },
  barrel: { ro: "Butoi pentru ploaie", en: "Rain barrel", nl: "Regenton" },
};

/** One line per style: what is in the sketch. */
export const STYLE_HINT: Record<GardenStyle, LocalText> = {
  natural: { ro: "Alei curbe, arbuști, copaci grupați", en: "Curved paths, shrubs, groups of trees", nl: "Gebogen paden, struiken, boomgroepen" },
  modern: { ro: "Linii drepte, dale mari, gard viu tuns", en: "Straight lines, large slabs, clipped hedge", nl: "Rechte lijnen, grote tegels, strakke haag" },
  family: { ro: "Loc de joacă, straturi de legume, pomi", en: "Play area, vegetable beds, fruit trees", nl: "Speelplek, moestuinbakken, fruitbomen" },
};
