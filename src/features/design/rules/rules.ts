/**
 * First batch of layout rules (R1 §12), coded as data. Order follows the
 * A0 hand-over: GEN-01..03, then GEN-04/05, BED-02/05, KIT-01, BTH-01/04,
 * OFF-02, then GEN-07/13.
 *
 * Every number is the R1 value in cm. status "draft" = no architect review.
 * NL texts are our own draft translation (R1 has RO + EN only).
 *
 * Interpretations made while coding (to confirm with Costin / the architect):
 *  - "Floor obstacle" = item that is not flat (height ≤ 5 on the floor) and has
 *    base < 100 cm. Wall-mounted items higher up (mirror at 105, boiler at 120)
 *    do not block standing or walking space. GEN-02/03 keep their own limits.
 *  - Item-driven rules (BED/KIT/BTH/OFF) run wherever the tagged item appears.
 *  - GEN-13 on a window: only the part of the wall between sill and head is
 *    open, so a grab bar below the sill is on solid wall.
 *  - KIT-01: work faces are counters, sink and hob fronts (one cook, 100).
 *    The island is an obstacle, not a work face (island aisles: R1 §10, 2+ modules).
 *
 * Decided by Costin, 30 Nov 2026 (A1, 5.10): wardrobes default to sliding doors
 * (BED-05 needs 60, adapt.ts sets doorType); movable seats (stools, chairs)
 * stay floor obstacles for KIT-01, GEN-05 and GEN-07.
 */
import { FURNISHING_RULES } from "./furnishingRules";
import type { LayoutRule } from "./types";

export const FLOOR_OBSTACLE_MAX_BASE = 100;
export const FLAT_HEIGHT = 5;
export const TOLERANCE = 2;

/** The rules the walls of a house are chosen with (houseWalls.ts). */
export const ROOM_RULES: LayoutRule[] = [
  // ── 1. Already enforced by layouts.overlap.test.ts ─────────────────
  {
    id: "GEN-01", rooms: "any", severity: "block",
    check: { type: "inside", maxTop: 270 },
    text: {
      ro: "Mobila stă în interiorul pereților.",
      en: "Furniture stays inside the walls.",
      nl: "Meubels blijven binnen de muren.",
    },
    source: "CODE", status: "draft",
  },
  {
    id: "GEN-02", rooms: "any", severity: "block",
    check: { type: "overlap", tolerance: TOLERANCE, flatHeight: FLAT_HEIGHT },
    text: {
      ro: "Obiectele nu se suprapun.",
      en: "Items do not overlap.",
      nl: "Objecten overlappen elkaar niet.",
    },
    source: "CODE", status: "draft",
  },
  {
    id: "GEN-03", rooms: "any", severity: "block",
    check: { type: "doorSwing", clearHeight: 210, tolerance: TOLERANCE },
    text: {
      ro: "Nimic în raza de deschidere a ușii.",
      en: "Door swing area stays free.",
      nl: "Het draaivlak van de deur blijft vrij.",
    },
    source: "CODE; KB:doors-windows", status: "draft",
  },

  // ── 2. Geometry only ────────────────────────────────────────────────
  {
    id: "GEN-04", rooms: "any", severity: "block",
    check: { type: "doorCorridor", blockDepth: 90, warnDepth: 120, tolerance: TOLERANCE },
    appliesTo: { itemTags: ["bed"] },
    text: {
      ro: "Patul nu stă în traseul ușii.",
      en: "A bed never sits in the door path.",
      nl: "Een bed staat nooit in de looproute van de deur.",
    },
    source: "MCA (Costin's rule)", status: "draft",
  },
  {
    id: "GEN-05", rooms: "any", severity: "block",
    check: { type: "path", width: { pass: 60, block: 55 }, grid: 5 },
    text: {
      ro: "Există un traseu liber de la ușă la fiecare loc de folosire.",
      en: "A clear path links the door to every use side.",
      nl: "Een vrije looproute verbindt de deur met elke gebruikszijde.",
    },
    source: "KB:bedrooms (60 side); MCA", status: "draft",
  },
  {
    id: "BED-02", rooms: "any", severity: "block",
    check: { type: "clearLongSide", depth: 60, minRun: 120, minWidth: 80, minLength: 200 },
    appliesTo: { itemTags: ["bed"] },
    text: {
      ro: "Cel puțin o latură lungă a patului este accesibilă.",
      en: "At least one long side of the bed is accessible.",
      nl: "Minstens één lange zijde van het bed is bereikbaar.",
    },
    source: "KB:bedrooms, clearances", status: "draft",
  },
  {
    id: "BED-05", rooms: "any", severity: "block",
    // Sliding doors: B < 60. Swing doors (default): B < 60, W 60–79.
    check: { type: "clearFront", depth: { pass: 60, block: 60 }, swingDepth: { pass: 80, block: 60 } },
    appliesTo: { itemTags: ["wardrobe"] },
    text: {
      ro: "Spațiu liber în fața dulapului.",
      en: "Clear space in front of the wardrobe.",
      nl: "Vrije ruimte voor de kledingkast.",
    },
    source: "KB:bedrooms; MCA", status: "draft",
  },
  {
    id: "KIT-01", rooms: "any", severity: "block", severityMultiModule: "block",
    check: { type: "clearFront", depth: { pass: 100, block: 90 } },
    appliesTo: { itemTags: ["worktop"] },
    text: {
      ro: "Culoarul de lucru din bucătărie este suficient de lat.",
      en: "The kitchen work aisle is wide enough.",
      nl: "Het werkpad in de keuken is breed genoeg.",
    },
    source: "KB:kitchens (120), clearances (90); NKBA (107 / 122)", status: "draft",
  },
  {
    id: "BTH-01", rooms: "any", severity: "block",
    check: { type: "clearFront", depth: { pass: 60, block: 55 } },
    appliesTo: { itemTags: ["toilet"] },
    text: {
      ro: "Spațiu liber în fața vasului WC.",
      en: "Clear space in front of the toilet.",
      nl: "Vrije ruimte voor het toilet.",
    },
    source: "KB:bathrooms; NKBA (53 min, 76 recommended)", status: "draft",
  },
  {
    id: "BTH-04", rooms: "any", severity: "block",
    check: { type: "minSize", side: { pass: 80, block: 75 } },
    appliesTo: { itemTags: ["shower"] },
    text: {
      ro: "Cabina de duș are dimensiunea minimă.",
      en: "The shower has the minimum size.",
      nl: "De douche heeft de minimale afmeting.",
    },
    source: "KB:bathrooms; NKBA (76 / 91)", status: "draft",
  },
  {
    id: "OFF-02", rooms: "any", severity: "block",
    check: { type: "clearFront", depth: { pass: 80, block: 70 }, ignoreTags: ["seat"] },
    appliesTo: { itemTags: ["desk"] },
    text: {
      ro: "Spațiu pentru scaun în spatele biroului.",
      en: "Room for the chair behind the desk.",
      nl: "Ruimte voor de stoel achter het bureau.",
    },
    source: "KB:home-office (100); MCA", status: "draft",
  },

  // ── 3. Needs wall type per side ─────────────────────────────────────
  {
    id: "GEN-07", rooms: "any", severity: "block",
    check: { type: "windowHeight", zone: 40, okTop: 90, blockAbove: 120 },
    text: {
      ro: "Nimic înalt în fața ferestrei.",
      en: "Nothing tall in front of a window.",
      nl: "Niets hoogs voor een raam.",
    },
    source: "CODE (sill 90); MCA", status: "draft",
  },
  {
    id: "GEN-13", rooms: "any", severity: "block",
    check: { type: "wallType", touch: 5, tallHeight: 150 },
    text: {
      ro: "Mobila care cere perete și obiectele suspendate stau doar pe perete plin.",
      en: "Wall-backed and wall-mounted items need a solid wall segment.",
      nl: "Meubels tegen de muur en wandobjecten hangen alleen aan een dichte muur.",
    },
    source: "CODE (mountY); MCA", status: "draft",
  },

  // ── 4. Annexes (5.12, B0 2026-12-02) ────────────────────────────────
  {
    // every room type has a roof except the open terrace (deck); a terrace with a
    // roof leaves its grill out (layoutRotation.ts getModuleLayout)
    id: "ANX-01", severity: "block",
    rooms: ["bedroom", "kitchen", "bathroom", "living", "office", "storage", "hallway",
      "gazebo", "summer-kitchen", "sauna", "workshop", "garden-office", "artist-studio", "garden-lounge"],
    check: { type: "notIndoors" },
    appliesTo: { itemTags: ["grill"] },
    text: {
      ro: "Grătarul stă în afara acoperișului, la cel puțin 61 cm de materiale combustibile (și deasupra).",
      en: "The grill stands outside the roof line, at least 61 cm from combustibles (also above).",
      nl: "De barbecue staat buiten de dakrand, minstens 61 cm van brandbare materialen (ook erboven).",
    },
    source: "B0 §0 #2 (Weber gas grill manuals: 61 cm all sides and above, not under overhead combustible construction); stricter than R1 TER-02",
    status: "draft",
  },
  {
    id: "ANX-02", rooms: "any", severity: "block",
    check: { type: "minCeiling", height: 200 },
    appliesTo: { itemTags: ["sauna-heater"] },
    text: {
      ro: "Încălzitorul de saună cere o cameră de cel puțin 2,0 m înălțime (nu în modulul jos).",
      en: "The sauna heater needs a room at least 2.0 m high (not in the low module).",
      nl: "De saunakachel vraagt een ruimte van minstens 2,0 m hoog (niet in de lage module).",
    },
    source: "B0 §1.3 S6 (Harvia Vega BC60 manual: room height ≥ 200 cm)",
    status: "draft",
  },

  // ── 5. Annex functions from Neufert (5.13, R1b §4.2) ──────────────────
  // Page refs = Neufert 4th ed. (R1b). A planning handbook, not law: all draft.
  {
    id: "SAU-02", rooms: ["sauna"], severity: "block",
    check: { type: "ceilingGrade", height: { pass: 200, block: 180 } },
    text: {
      ro: "Sauna are cel puțin 2,0 m înălțime liberă (sub 1,80 m nu se poate).",
      en: "The sauna has at least 2.0 m clear height (below 1.80 m it does not work).",
      nl: "De sauna heeft minstens 2,0 m vrije hoogte (onder 1,80 m gaat het niet).",
    },
    source: "Neufert 4th p. 373, 372 (R1b §4.2)", status: "draft",
  },
  {
    id: "SAU-03", rooms: ["sauna"], severity: "warn",
    check: { type: "minSize", side: { pass: 50, block: 50 } },
    appliesTo: { itemTags: ["sauna-bench"] },
    text: {
      ro: "Banca de saună are 50–60 cm adâncime.",
      en: "A sauna bench is 50–60 cm deep.",
      nl: "Een saunabank is 50–60 cm diep.",
    },
    source: "Neufert 4th p. 372 (R1b §4.2)", status: "draft",
  },
  {
    // the module door of a sauna module opens into the changing area when the
    // cabin is split off by a partition; the cabin door itself is not modelled yet
    id: "SAU-05", rooms: ["sauna"], severity: "block",
    check: { type: "doorSwingOut", unlessTag: "partition" },
    text: {
      ro: "Ușa cabinei de saună se deschide spre exterior.",
      en: "The sauna cabin door opens outwards.",
      nl: "De deur van de saunacabine draait naar buiten open.",
    },
    source: "Neufert 4th p. 372 (drawings) (R1b §4.2)", status: "draft",
  },
  {
    id: "SUM-01", rooms: ["summer-kitchen"], severity: "warn",
    check: { type: "adjacentRun", runTags: ["counter"], min: 30, touch: 2 },
    appliesTo: { itemTags: ["hob"] },
    text: {
      ro: "Lângă plită rămân cel puțin 30 cm de blat.",
      en: "At least 30 cm of worktop next to the hob.",
      nl: "Minstens 30 cm werkblad naast de kookplaat.",
    },
    source: "Neufert 4th p. 149 (R1b §4.2)", status: "draft",
  },
  {
    id: "SUM-02", rooms: ["summer-kitchen"], severity: "warn",
    check: { type: "itemGap", otherTags: ["sink"], min: 60 },
    appliesTo: { itemTags: ["hob"] },
    text: {
      ro: "Între plită și chiuvetă rămân cel puțin 60 cm de blat.",
      en: "At least 60 cm of worktop between hob and sink.",
      nl: "Minstens 60 cm werkblad tussen kookplaat en spoelbak.",
    },
    source: "Neufert 4th p. 149 (R1b §4.2)", status: "draft",
  },
  {
    id: "WSH-01", rooms: "any", severity: "warn",
    // the work stool belongs at the bench (same as OFF-02 and the desk chair)
    check: { type: "clearFront", depth: { pass: 90, block: 70 }, ignoreTags: ["seat"] },
    appliesTo: { itemTags: ["workbench"] },
    text: {
      ro: "Spațiu liber de lucru în fața bancului de lucru.",
      en: "Free working space in front of the workbench.",
      nl: "Vrije werkruimte voor de werkbank.",
    },
    source: "MCA value; Neufert 4th p. 28 gives 66–71 body depth (R1b §4.2)", status: "draft",
  },
  {
    id: "OFF-05", rooms: ["office", "garden-office"], severity: "recommend",
    check: { type: "freeArea", min: 15000, ignoreTags: ["seat"] },
    appliesTo: { itemTags: ["desk"] },
    text: {
      ro: "La biroul de lucru rămân cel puțin 1,5 m² liberi pentru mișcare.",
      en: "At least 1.5 m² of free movement area at the workstation.",
      nl: "Minstens 1,5 m² vrije bewegingsruimte bij de werkplek.",
    },
    source: "Neufert 4th p. 236 (R1b §4.2)", status: "draft",
  },
  {
    id: "BTH-10", rooms: "any", severity: "warn",
    check: { type: "clearFront", depth: { pass: 55, block: 55 } },
    appliesTo: { itemTags: ["tub"] },
    text: {
      ro: "Spațiu liber de cel puțin 55 cm lângă cadă.",
      en: "At least 55 cm free beside the bathtub.",
      nl: "Minstens 55 cm vrij naast het bad.",
    },
    source: "Neufert 4th p. 161 (R1b §4.2)", status: "draft",
  },
  {
    id: "BTH-11", rooms: ["bathroom"], severity: "recommend",
    check: { type: "roomMinSize", short: { pass: 160, block: 160 }, long: { pass: 200, block: 200 } },
    text: {
      ro: "Cea mai mică baie cu duș are 1,60 × 2,00 m.",
      en: "The smallest shower room is 1.60 × 2.00 m.",
      nl: "De kleinste doucheruimte is 1,60 × 2,00 m.",
    },
    source: "Neufert 4th p. 161 (R1b §4.2)", status: "draft",
  },
  {
    id: "GAR-01", rooms: ["garage"], severity: "block",
    check: { type: "roomMinSize", short: { pass: 250, block: 250 }, long: { pass: 500, block: 500 } },
    text: {
      ro: "Garajul are cel puțin 2,50 × 5,00 m liber (comod: 2,90 m lățime).",
      en: "The garage is at least 2.50 × 5.00 m clear (comfortable: 2.90 m wide).",
      nl: "De garage is minstens 2,50 × 5,00 m vrij (comfortabel: 2,90 m breed).",
    },
    source: "Neufert 4th p. 166, 391 (R1b §4.2)", status: "draft",
  },
  {
    id: "GAR-02", rooms: "any", severity: "block",
    check: { type: "minCeiling", height: 220 },
    appliesTo: { itemTags: ["car"] },
    text: {
      ro: "Garajul are cel puțin 2,20 m înălțime liberă.",
      en: "The garage has at least 2.20 m clear height.",
      nl: "De garage heeft minstens 2,20 m vrije hoogte.",
    },
    source: "Neufert 4th p. 166 (R1b §4.2)", status: "draft",
  },
  {
    id: "SHP-01", rooms: ["shop"], severity: "block",
    check: { type: "roomMinSize", short: { pass: 400, block: 400 }, long: { pass: 400, block: 400 } },
    text: {
      ro: "Magazinul are cel puțin 4,0 m lățime liberă (comod: 5,0 m).",
      en: "The shop is at least 4.0 m wide clear (comfortable: 5.0 m).",
      nl: "De winkel is minstens 4,0 m vrij breed (comfortabel: 5,0 m).",
    },
    source: "Neufert 4th p. 260 (R1b §4.2)", status: "draft",
  },
  {
    id: "SHP-02", rooms: ["shop"], severity: "warn",
    check: { type: "path", width: { pass: 120, block: 90 }, grid: 5 },
    text: {
      ro: "Clienții au un culoar de cel puțin 1,20 m.",
      en: "Customers have a passage at least 1.20 m wide.",
      nl: "Klanten hebben een doorgang van minstens 1,20 m.",
    },
    source: "Neufert 4th p. 260, 22 (R1b §4.2)", status: "draft",
  },
  {
    id: "SHP-03", rooms: ["shop"], severity: "warn",
    check: { type: "doorWidth", min: 100 },
    text: {
      ro: "Ușa de ieșire are cel puțin 1,00 m lățime liberă.",
      en: "The exit door is at least 1.00 m wide clear.",
      nl: "De uitgangsdeur is minstens 1,00 m vrij breed.",
    },
    source: "Neufert 4th p. 255 (R1b §4.2)", status: "draft",
  },
];

/** Every rule, in the order findings are listed. */
export const LAYOUT_RULES: LayoutRule[] = [...ROOM_RULES, ...FURNISHING_RULES];

/**
 * 5.13: R1b §4.2 rules not coded — the model lacks the data. SAU-01 cabin
 * footprint and SAU-04 headroom above the upper bench need the cabin as its own
 * room (partition) and the seat height of a bench set with a backrest; WSH-02
 * needs a machine tag; OFF-04 a desk-side passage check (GEN-05 covers the path
 * to the desk); GYM-01/02 are item data, not rules; SUM-03 = KIT-01.
 */
export const R1B_DEFERRED_RULE_IDS = ["SAU-01", "SAU-04", "WSH-02", "OFF-04", "GYM-01", "GYM-02", "SUM-03"];

/** Rules R1 §12 puts later: the model lacks the data they need. */
export const DEFERRED_RULE_IDS = ["GEN-11", "GEN-12", "BTH-05", "BTH-06", "KIT-09"];
