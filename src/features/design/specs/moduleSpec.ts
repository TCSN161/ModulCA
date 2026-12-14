/**
 * 5.18 — the module's technical spec, one source of truth for every screen
 * and document that states structure, sizes, heights or layers:
 * Technical → Specifications, the Technical drawings' constants and the P2
 * permit package geometry.
 *
 * Built from: layouts.ts (0.25 m walls → interior), annex/moduleHeight.ts
 * (height variants + vertical stack), R10 build-ups (tierBuildUps.ts), the P2 memoriu (C24
 * frame, 25 cm floor cassette). Draft values: not checked by an engineer.
 */
import { INTERIOR_MAX, INTERIOR_MIN } from "../layouts";
import {
  FLAT_ROOF_M, FLOOR_CASSETTE_M, GROUND_GAP_M, HEIGHT_ORDER, HEIGHT_ROUTE, MODULE_HEIGHTS, SUNK_DEPTH_M, type HeightVariant,
} from "../annex/moduleHeight";
import type { LocalText } from "../rules/types";

/** Module exterior side, m (3 × 3 m grid). */
export const MODULE_EXTERIOR_M = 3;
/** Wall thickness used by the app (plans, 3D, interior), m. */
export const MODULE_WALL_M = INTERIOR_MIN;
/** Clear interior side, m: 3.00 − 2 × 0.25 = 2.50. */
export const MODULE_INTERIOR_M = Math.round((INTERIOR_MAX - INTERIOR_MIN) * 100) / 100;
/** 5.33: axis-to-axis pitch of neighbouring modules (one shared wall), m: 3.00 − 0.25 = 2.75. Same as sharedWalls.ts GRID_PITCH_M. */
export const MODULE_GRID_PITCH_M = Math.round((MODULE_EXTERIOR_M - MODULE_WALL_M) * 100) / 100;
/** 5.23: the vertical stack lives in annex/moduleHeight.ts (totals computed there); re-exported here. */
export { FLAT_ROOF_M, FLOOR_CASSETTE_M, GROUND_GAP_M, SUNK_DEPTH_M };
/** Stud spacing, cm (max). */
export const STUD_SPACING_CM = 62.5;
export const TIMBER_CLASS = "C24";

export const mm = (m: number) => Math.round(m * 1000);
/** "2,50" (ro/nl) / "2.50" (en). */
export function fmtM(m: number, lang: keyof LocalText, digits = 2): string {
  const s = m.toFixed(digits);
  return lang === "en" ? s : s.replace(".", ",");
}

export interface SpecRow { label: LocalText; value: (lang: keyof LocalText) => string }

/** Dimension rows (Technical → Specifications, "Module dimensions"). */
export const DIMENSION_ROWS: SpecRow[] = [
  {
    label: { ro: "Exterior", en: "Exterior", nl: "Buitenmaat" },
    value: () => `${mm(MODULE_EXTERIOR_M)} × ${mm(MODULE_EXTERIOR_M)} mm`,
  },
  {
    label: { ro: "Interior liber", en: "Clear interior", nl: "Binnenmaat" },
    value: (l) => `${mm(MODULE_INTERIOR_M)} × ${mm(MODULE_INTERIOR_M)} mm (${fmtM(MODULE_INTERIOR_M ** 2, l)} m²)`,
  },
  {
    label: { ro: "Perete (în aplicație)", en: "Wall (in the app)", nl: "Wand (in de app)" },
    value: () => `${mm(MODULE_WALL_M)} mm`,
  },
  {
    // 5.33: one shared wall between neighbours (sharedWalls.ts): N modules = N × 2.75 + 0.25 m
    label: { ro: "Pas între module (perete comun)", en: "Module pitch (shared wall)", nl: "Moduleraster (gedeelde wand)" },
    value: (l) => {
      const pitch = MODULE_GRID_PITCH_M;
      const two = fmtM(2 * pitch + MODULE_WALL_M, l), three = fmtM(3 * pitch + MODULE_WALL_M, l);
      return `${mm(pitch)} mm · 2 = ${two} m · 3 = ${three} m`;
    },
  },
  {
    label: { ro: "Casetă pardoseală", en: "Floor cassette", nl: "Vloercassette" },
    value: () => `${mm(FLOOR_CASSETTE_M)} mm`,
  },
];

/** 5.23 / 5.28: low → sunk low → medium → tall (one order for every screen). */
export const HEIGHT_VARIANTS: HeightVariant[] = HEIGHT_ORDER;

export const HEIGHT_ROW_TEXT: Record<HeightVariant, LocalText> = {
  low: { ro: "Modul jos (P2)", en: "Low module (P2)", nl: "Lage module (P2)" },
  sunk: { ro: "Modul jos îngropat (P2, cuvă de pietriș)", en: "Low sunk module (P2, gravel dish)", nl: "Lage verzonken module (P2, grindbak)" },
  medium: { ro: "Modul mediu (P3)", en: "Medium module (P3)", nl: "Middelhoge module (P3)" },
  standard: { ro: "Modul înalt / standard (P3)", en: "Tall / standard module (P3)", nl: "Hoge / standaardmodule (P3)" },
};

/** "2,70 m liber · 3,30 m total" — P2 heights (low, sunk) say "≤ 2,50 m total". */
export function heightValue(v: HeightVariant, lang: keyof LocalText): string {
  const h = MODULE_HEIGHTS[v];
  const clear = { ro: "liber", en: "clear", nl: "vrij" }[lang];
  const total = { ro: "total", en: "total", nl: "totaal" }[lang];
  const sign = HEIGHT_ROUTE[v] === "P2" ? "≤ " : "";
  return `${fmtM(h.clearM, lang)} m ${clear} · ${sign}${fmtM(h.totalM, lang)} m ${total}`;
}

/** How every total is built: "0,15 sub modul + 0,25 podea + liber + 0,20 acoperiș plat" (+ the sunk exception). */
export const HEIGHT_STACK_TEXT: LocalText = {
  ro: `${fmtM(GROUND_GAP_M, "ro")} sub modul + ${fmtM(FLOOR_CASSETTE_M, "ro")} podea + înălțimea liberă + ${fmtM(FLAT_ROOF_M, "ro")} acoperiș plat; modulul jos îngropat stă cu ${fmtM(SUNK_DEPTH_M, "ro")} sub teren (−${fmtM(SUNK_DEPTH_M, "ro")} în loc de +${fmtM(GROUND_GAP_M, "ro")})`,
  en: `${fmtM(GROUND_GAP_M, "en")} under the module + ${fmtM(FLOOR_CASSETTE_M, "en")} floor + clear height + ${fmtM(FLAT_ROOF_M, "en")} flat roof; the low sunk module sits ${fmtM(SUNK_DEPTH_M, "en")} below ground (−${fmtM(SUNK_DEPTH_M, "en")} instead of +${fmtM(GROUND_GAP_M, "en")})`,
  nl: `${fmtM(GROUND_GAP_M, "nl")} onder de module + ${fmtM(FLOOR_CASSETTE_M, "nl")} vloer + vrije hoogte + ${fmtM(FLAT_ROOF_M, "nl")} plat dak; de lage verzonken module staat ${fmtM(SUNK_DEPTH_M, "nl")} onder het maaiveld (−${fmtM(SUNK_DEPTH_M, "nl")} i.p.v. +${fmtM(GROUND_GAP_M, "nl")})`,
};

/** Structure lines (Technical → Specifications, "Structure"). */
export const STRUCTURE_ROWS: { label: LocalText; value: LocalText }[] = [
  {
    label: { ro: "Structură", en: "Structure", nl: "Draagstructuur" },
    value: {
      ro: `Cadre din lemn de rășinoase ${TIMBER_CLASS}, montanți la max. ${fmtM(STUD_SPACING_CM, "ro", 1)} cm, contravântuite cu OSB`,
      en: `Softwood timber frame ${TIMBER_CLASS}, studs at max. ${fmtM(STUD_SPACING_CM, "en", 1)} cm, braced with OSB`,
      nl: `Houtskelet naaldhout ${TIMBER_CLASS}, stijlen h.o.h. max. ${fmtM(STUD_SPACING_CM, "nl", 1)} cm, geschoord met OSB`,
    },
  },
  {
    label: { ro: "Pardoseală", en: "Floor", nl: "Vloer" },
    value: {
      ro: `Casetă ${mm(FLOOR_CASSETTE_M) / 10} cm, ridicată de la sol: OSB 22, grinzi 200 + vată minerală, placă DHF bandată, plasă anti-rozătoare`,
      en: `${mm(FLOOR_CASSETTE_M) / 10} cm cassette, raised off the ground: OSB 22, 200 joists + mineral wool, taped DHF board, rodent mesh`,
      nl: `Cassette ${mm(FLOOR_CASSETTE_M) / 10} cm, vrij van de grond: OSB 22, balken 200 + minerale wol, afgeplakte DHF-plaat, knaagdiergaas`,
    },
  },
  {
    label: { ro: "Perete", en: "Wall", nl: "Wand" },
    value: {
      ro: `${mm(MODULE_WALL_M) / 10} cm asimetric (MVP): ≈ 5 cm spre interior (gips-fibră, șipci, membrană, OSB), cadru 10 cm cu vată, ≈ 10 cm spre exterior (fibră de lemn, membrană UV, șipci ventilate, lambriu). Varianta de 30 cm simetrică vine după MVP`,
      en: `${mm(MODULE_WALL_M) / 10} cm asymmetric (MVP): ≈ 5 cm inside the frame (gypsum fibre, battens, membrane, OSB), 10 cm frame with wool, ≈ 10 cm outside (wood fibre, UV membrane, ventilated battens, cladding). The 30 cm symmetric wall comes after the MVP`,
      nl: `${mm(MODULE_WALL_M) / 10} cm asymmetrisch (MVP): ≈ 5 cm binnen het skelet (gipsvezel, regels, membraan, OSB), skelet 10 cm met wol, ≈ 10 cm buiten (houtvezel, UV-membraan, geventileerde regels, gevelbekleding). De symmetrische wand van 30 cm komt na de MVP`,
    },
  },
  {
    label: { ro: "Acoperiș", en: "Roof", nl: "Dak" },
    value: {
      ro: `Plat (terasă, pantă 1,5–2 %) la toate înălțimile: grinzi de lemn, OSB, PIR, membrană EPDM; ${mm(FLAT_ROOF_M) / 10} cm. Acoperișul în pantă vine după MVP`,
      en: `Flat (1.5–2 % fall) on all heights: timber joists, OSB, PIR, EPDM membrane; ${mm(FLAT_ROOF_M) / 10} cm. Pitched roofs come after the MVP`,
      nl: `Plat (afschot 1,5–2 %) bij alle hoogtes: houten balken, OSB, PIR, EPDM-membraan; ${mm(FLAT_ROOF_M) / 10} cm. Hellende daken komen na de MVP`,
    },
  },
  {
    label: { ro: "Fundare", en: "Foundation", nl: "Fundering" },
    value: {
      ro: "Tălpi izolate, piloți înșurubați sau radier (la alegere); modulul jos îngropat: reazeme reglabile pe un pat de piatră spartă drenat, fără beton",
      en: "Pads, screw piles or a slab (to choose); low sunk module: adjustable supports on a drained crushed-stone bed, no concrete",
      nl: "Poeren, schroefpalen of een plaat (naar keuze); lage verzonken module: verstelbare steunen op een gedraineerd steenslagbed, zonder beton",
    },
  },
  {
    label: { ro: "Îmbinări", en: "Connections", nl: "Verbindingen" },
    value: {
      ro: "Mecanice (șuruburi, plăci metalice): construcție demontabilă",
      en: "Mechanical (screws, metal plates): demountable",
      nl: "Mechanisch (schroeven, metalen platen): demonteerbaar",
    },
  },
];

/** Standards lines (replace the old steel / SIP references). */
export const STANDARD_ROWS: LocalText[] = [
  { ro: `Lemn ${TIMBER_CLASS} după EN 338; calcul după EN 1995 (Eurocod 5)`, en: `Timber ${TIMBER_CLASS} to EN 338; design to EN 1995 (Eurocode 5)`, nl: `Hout ${TIMBER_CLASS} volgens EN 338; berekening volgens EN 1995 (Eurocode 5)` },
  { ro: "Lambriu din lemn: reacție la foc D-s2,d0 (Reg. UE 2024/1399)", en: "Timber cladding: reaction to fire D-s2,d0 (EU Reg. 2024/1399)", nl: "Houten gevelbekleding: brandreactie D-s2,d0 (EU-Verord. 2024/1399)" },
  // 5.23: no energy-label claim; U values are estimates only (R10 §8).
  {
    ro: "Termic: alcătuiri orientative; anexă independentă sub 50 m², cerințele minime Mc 001-2022 nu sunt obligatorii (Legea 372/2005 art. 8). Valorile U sunt estimări, nu valori garantate",
    en: "Thermal: orientative build-ups; a stand-alone annex under 50 m² is exempt from the Mc 001-2022 minimum requirements (Law 372/2005 art. 8). U values are estimates, not guaranteed values",
    nl: "Thermisch: indicatieve opbouwen; een vrijstaand bijgebouw onder 50 m² is vrijgesteld van de minimumeisen van Mc 001-2022 (Wet 372/2005 art. 8). U-waarden zijn schattingen, geen gegarandeerde waarden",
  },
];

/** Same wording as the P2 package ("orientativ"). */
export const DRAFT_NOTE: LocalText = {
  ro: "Alcătuiri orientative (R10, documentația furnizorilor), de confirmat de proiectant. Pentru detalii poți vorbi cu un specialist din echipa noastră sau dintre colaboratorii noștri.",
  en: "Orientative build-ups (orientativ, R10 supplier documentation), to be confirmed by the designer. For details you can talk to a specialist from our team or our partners.",
  nl: "Indicatieve opbouwen (orientativ, R10 leveranciersdocumentatie), te bevestigen door de ontwerper. Voor details kun je praten met een specialist van ons team of onze partners.",
};
