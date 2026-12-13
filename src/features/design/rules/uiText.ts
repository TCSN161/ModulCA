/**
 * A1 (5.10): UI strings for the rule warnings panel and the preset picker.
 * Kept next to the rules (RO / EN / NL day 1) instead of the shared message
 * files, so this feature does not touch the high-traffic locale JSONs.
 */
import type { Dir, LocalText, Severity } from "./types";

export type UiLocale = keyof LocalText;
export const uiLocale = (l: string): UiLocale => (l === "ro" || l === "nl" ? l : "en");

export const RULE_UI = {
  title: { ro: "Verificare amenajare", en: "Layout check", nl: "Indelingscontrole" },
  draft: { ro: "ciornă", en: "draft", nl: "concept" },
  draftHint: {
    ro: "Reguli orientative, care doar avertizează, nu blochează. Pentru adaptări, poți vorbi cu un specialist din echipa noastră sau dintre colaboratorii noștri.",
    en: "Indicative rules: they warn, they never block. For changes, you can talk to a specialist from our team or one of our collaborators.",
    nl: "Indicatieve regels: ze waarschuwen alleen. Voor aanpassingen kun je praten met een specialist uit ons team of een externe specialist met wie we samenwerken.",
  },
  clean: { ro: "Nicio problemă găsită.", en: "No issues found.", nl: "Geen problemen gevonden." },
  measured: { ro: "măsurat", en: "measured", nl: "gemeten" },
  // PRG-03 (R14 §11 C5, after LIV-06 in R1)
  noTable: {
    ro: "Casa nu are loc de masă: lipsește o masă de cel puțin 80 × 60 cm cu scaune, în bucătărie sau în living.",
    en: "The house has no place to eat: a table of at least 80 × 60 cm with chairs is missing in the kitchen or the living room.",
    nl: "Het huis heeft geen eetplek: in de keuken of woonkamer ontbreekt een tafel van minstens 80 × 60 cm met stoelen.",
  },
  needed: { ro: "necesar", en: "needed", nl: "nodig" },
  doorMisfit: {
    ro: "Nu se potrivește cu ușile acestui modul (în nicio rotire).",
    en: "Does not fit this module's doors (at any turn).",
    nl: "Past niet bij de deuren van deze module (in geen enkele stand).",
  },
  makeSolid: { ro: "Fă peretele {side} plin", en: "Make the {side} wall solid", nl: "Maak de {side}muur dicht" },
  roomOf: { ro: "cameră din {n} module", en: "room of {n} modules", nl: "kamer van {n} modules" },
  needsSolidWall: {
    ro: "Nu se potrivește: are nevoie de perete plin (fără fereastră sau deschidere) la",
    en: "Does not fit: needs a solid wall (no window or opening) on the",
    nl: "Past niet: heeft een dichte muur nodig (zonder raam of opening) aan",
  },
} satisfies Record<string, LocalText>;

export const ROTATE_UI = {
  button: { ro: "Rotește 90°", en: "Rotate 90°", nl: "Draai 90°" },
  hint: {
    ro: "Rotește tot mobilierul camerei; pereții, ușile și ferestrele rămân pe loc.",
    en: "Turns all the furniture in the room; walls, doors and windows stay put.",
    nl: "Draait alle meubels in de kamer; muren, deuren en ramen blijven staan.",
  },
  mirror: { ro: "Oglindește", en: "Mirror", nl: "Spiegelen" },
  mirrorHint: {
    ro: "Mută tot mobilierul în oglindă, stânga cu dreapta; pereții, ușile și ferestrele rămân pe loc.",
    en: "Mirrors all the furniture, left to right; walls, doors and windows stay put.",
    nl: "Spiegelt alle meubels, links naar rechts; muren, deuren en ramen blijven staan.",
  },
  suggestion: {
    ro: "La {angle} se potrivește mai bine cu pereții.",
    en: "At {angle} it fits the walls better.",
    nl: "Op {angle} past het beter bij de muren.",
  },
  apply: { ro: "Aplică", en: "Apply", nl: "Toepassen" },
} satisfies Record<string, LocalText>;

/** A2 (Costin, 8 Dec 2026): rooms of 2+ modules in Configure. */
export const ROOM_UI = {
  wallBetween: { ro: "Peretele dintre module", en: "Wall between modules", nl: "Muur tussen modules" },
  same: { ro: "Aceeași cameră (deschis)", en: "Same room (open)", nl: "Zelfde kamer (open)" },
  door: { ro: "Perete cu ușă", en: "Wall with door", nl: "Muur met deur" },
  solid: { ro: "Perete plin", en: "Full wall", nl: "Volle muur" },
  join: { ro: "Unește în cameră", en: "Join into one room", nl: "Samenvoegen tot één kamer" },
  separate: { ro: "Separă", en: "Separate", nl: "Scheiden" },
  selected: { ro: "{n} module selectate", en: "{n} modules selected", nl: "{n} modules geselecteerd" },
  multiHint: {
    ro: "Shift + clic pe module ca să selectezi mai multe. Clic pe linia dintre două module ca să alegi peretele.",
    en: "Shift + click modules to select several. Click the line between two modules to choose the wall.",
    nl: "Shift + klik op modules om er meerdere te kiezen. Klik op de lijn tussen twee modules om de muur te kiezen.",
  },
  room: { ro: "cameră · {n} module", en: "room · {n} modules", nl: "kamer · {n} modules" },
  close: { ro: "Închide", en: "Close", nl: "Sluiten" },
} satisfies Record<string, LocalText>;

export const SEVERITY_TEXT: Record<Severity, LocalText> = {
  block: { ro: "Problemă", en: "Problem", nl: "Probleem" },
  warn: { ro: "Atenție", en: "Warning", nl: "Let op" },
  recommend: { ro: "Sfat", en: "Tip", nl: "Tip" },
};

export const DIR_TEXT: Record<Dir, LocalText> = {
  north: { ro: "nord", en: "north", nl: "noord" },
  east: { ro: "est", en: "east", nl: "oost" },
  south: { ro: "sud", en: "south", nl: "zuid" },
  west: { ro: "vest", en: "west", nl: "west" },
};
