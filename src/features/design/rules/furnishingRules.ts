/**
 * 2.23: what makes a furnished room a good one (R14 §11 B,
 * docs/research/2026-12-12-R14-principii-amplasare-camere.md; ids from R1
 * where the rule was already named there). rules.ts adds them to LAYOUT_RULES.
 *
 * They judge furniture only. Which walls get a door or a window is still
 * decided without them (houseWalls.ts), so the same house keeps the same price.
 */
import type { LayoutRule } from "./types";

export const FURNISHING_RULES: LayoutRule[] = [
  {
    id: "BED-01", rooms: "any", severity: "warn",
    // head up to 35 off the wall (headboard shelf); door nearer than one door width = same wall [MCA]
    check: { type: "headWall", reach: 35, doorNear: 90 },
    appliesTo: { itemTags: ["bed"] },
    text: {
      ro: "Capul patului stă pe un perete plin, nu sub fereastră și nu lângă ușă.",
      en: "The bed head is against a solid wall, not under a window and not beside a door.",
      nl: "Het hoofdeinde staat tegen een dichte wand, niet onder een raam en niet naast een deur.",
    },
    source: "WD p. 10; MCA (R14 §10, §11 B)", status: "draft",
  },
  {
    id: "KIT-08", rooms: "any", severity: "block",
    check: { type: "hobSink", gap: { pass: 60, block: 1 } },
    appliesTo: { itemTags: ["hob"] },
    text: {
      ro: "Între plită și chiuvetă rămân cel puțin 60 cm de blat; niciodată lipite.",
      en: "At least 60 cm of worktop between hob and sink; never side by side.",
      nl: "Minstens 60 cm werkblad tussen kookplaat en spoelbak; nooit tegen elkaar.",
    },
    source: "Neufert 4th p. 149 (R14 §11 B)", status: "draft",
  },
  {
    id: "KIT-06", rooms: "any", severity: "warn",
    check: { type: "hobSides", min: 30, touch: 2 },
    appliesTo: { itemTags: ["hob"] },
    text: {
      ro: "Plita are blat de cel puțin 30 cm pe ambele laturi.",
      en: "The hob has at least 30 cm of worktop on both sides.",
      nl: "De kookplaat heeft aan beide kanten minstens 30 cm werkblad.",
    },
    source: "Neufert 4th p. 149 (R14 §11 B)", status: "draft",
  },
  {
    id: "KIT-07", rooms: "any", severity: "warn",
    check: { type: "notUnderWindow", zone: 40 },
    appliesTo: { itemTags: ["hob"] },
    text: {
      ro: "Plita nu stă sub fereastră.",
      en: "The hob is not under a window.",
      nl: "De kookplaat staat niet onder een raam.",
    },
    source: "Neufert 4th p. 150; MCA (R14 §10)", status: "draft",
  },
  {
    id: "PRG-01", rooms: "any", severity: "block",
    check: { type: "oneSet" },
    text: {
      ro: "O încăpere are o singură plită, o singură chiuvetă, un singur televizor, o singură canapea și o singură masă mare.",
      en: "One room has one hob, one sink, one TV, one sofa and one large table.",
      nl: "Eén ruimte heeft één kookplaat, één spoelbak, één tv, één bank en één grote tafel.",
    },
    source: "MCA (R14 §11 B)", status: "draft",
  },
  {
    id: "PRG-02", rooms: ["bedroom"], severity: "warn",
    check: { type: "bedroomSet", width: 90, length: 200 },
    text: {
      ro: "Dormitorul are un pat de cel puțin 90 × 200 cm și un dulap.",
      en: "The bedroom has a bed of at least 90 × 200 cm and a wardrobe.",
      nl: "De slaapkamer heeft een bed van minstens 90 × 200 cm en een kledingkast.",
    },
    source: "Neufert 4th p. 158; KB:bedrooms (R14 §11 B)", status: "draft",
  },
];
