/**
 * Module heights — ONE data source (5.12 → 5.18 → 5.23 → 5.28).
 *
 * Costin, 8–9 Dec 2026 (docs/MCA-DOC-SISTEM-MODUL-DECIZII-2026-12-09.md §2):
 * four variants in the MVP, all with the same flat EPDM roof:
 *   low      ≤ 2.50 m total, ≈ 1.90 m clear — rural no-formalities route
 *            (CATUC art. 299 alin. (2) lit. c), P2); kept as the backup for
 *            small storage / sheds
 *   sunk     "jos îngropat" (5.28, R11): the low structure set 0.15 m into a
 *            drained gravel dish (no concrete = no foundation): cassette
 *            underside −0.15, top +0.10, ≈ 2.20 m clear, roof at +2.50 above
 *            the NATURAL ground → still P2. The R11 §5 site checklist is
 *            mandatory before sale (permit-package/siteChecklist.ts)
 *   medium     3.00 m total, ≈ 2.40 m clear — transport / flexibility balance
 *   standard   3.30 m total, ≈ 2.70 m clear — "tall", maximum comfort
 * medium and standard need a notification (P3) or a building permit.
 *
 * Totals are COMPUTED from the vertical stack (R10 §2):
 *   base (cassette underside vs natural ground: +0.15 on pads, −0.15 sunk)
 *   + floor cassette 0.25 + clear + flat roof 0.20.
 * Change a layer here and every label, spec row, drawing and P2 text follows.
 *
 * The id "standard" stays for the tall module so saved projects (no field =
 * "standard") do not change. Not reviewed by an engineer or an architect.
 */
import type { LocalText } from "../rules/types";

export type HeightVariant = "standard" | "medium" | "sunk" | "low";

/** Display order everywhere (pickers, specs): low → sunk low → medium → tall. */
export const HEIGHT_ORDER: HeightVariant[] = ["low", "sunk", "medium", "standard"];

/** Space ground → underside of the floor cassette (pads / screw piles), m. */
export const GROUND_GAP_M = 0.15;
/** 5.28 "jos îngropat": cassette underside BELOW the natural ground, m (R11 §2: −0.15). No ground gap. */
export const SUNK_DEPTH_M = 0.15;
/** Timber floor cassette, m (R10 §5). */
export const FLOOR_CASSETTE_M = 0.25;
/** Flat roof, m (R10 §2, §6): joists 120 + OSB 18 + PIR 60 + EPDM ≈ 0.199 — must equal the sum of the MVP roof layers (tierBuildUps.ts, tested). */
export const FLAT_ROOF_M = 0.2;

/** Clear height inside per variant, m — the only height that is typed. */
const CLEAR_M: Record<HeightVariant, number> = { low: 1.9, sunk: 2.2, medium: 2.4, standard: 2.7 };

/** Cassette underside relative to the natural ground, m: +gap on pads / piles, −depth when sunk. */
const BASE_M: Record<HeightVariant, number> = { low: GROUND_GAP_M, sunk: -SUNK_DEPTH_M, medium: GROUND_GAP_M, standard: GROUND_GAP_M };

export interface HeightSpec {
  /** Underside of the floor cassette relative to the natural ground, m (negative = sunk). */
  baseM: number;
  /** Top of the floor cassette (finished floor) relative to the natural ground, m. */
  floorTopM: number;
  /** Clear height inside, m (3D walls + rule checker ceiling). */
  clearM: number;
  /** Total height above the natural ground, m = base + floor + clear + roof. */
  totalM: number;
  /** Door leaf height, m (3D). */
  doorM: number;
  /** Window head, m (3D). Sill stays 0.9 m. */
  windowTopM: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Total height above the natural ground from the vertical stack, m (base = ground gap unless sunk). */
export const stackTotalM = (clearM: number, baseM = GROUND_GAP_M) => r2(baseM + FLOOR_CASSETTE_M + clearM + FLAT_ROOF_M);

function spec(v: HeightVariant, doorM: number, windowTopM: number): HeightSpec {
  const baseM = BASE_M[v];
  return { baseM, floorTopM: r2(baseM + FLOOR_CASSETTE_M), clearM: CLEAR_M[v], totalM: stackTotalM(CLEAR_M[v], baseM), doorM, windowTopM };
}

export const MODULE_HEIGHTS: Record<HeightVariant, HeightSpec> = {
  standard: spec("standard", 2.1, 2.1),
  medium: spec("medium", 2.1, 2.1),
  sunk: spec("sunk", 2.0, 2.0),
  low: spec("low", 1.8, 1.7),
};

/** Tall / standard module total height, m (computed: 3.30). */
export const STANDARD_TOTAL_M = MODULE_HEIGHTS.standard.totalM;

export function heightSpec(v: HeightVariant | undefined): HeightSpec {
  return MODULE_HEIGHTS[v ?? "standard"];
}

/** Is this the sunk variant (gravel dish, site checklist, base detail)? */
export const isSunk = (v: HeightVariant | undefined) => v === "sunk";

/** Checker ceiling in cm (rules/ work in cm). */
export const ceilingCm = (v: HeightVariant | undefined) => Math.round(heightSpec(v).clearM * 100);

/** Taller = higher total above ground; same total (low vs sunk) → more clear height wins. */
function taller(a: HeightVariant, b: HeightVariant): HeightVariant {
  const ha = heightSpec(a), hb = heightSpec(b);
  return hb.totalM > ha.totalM || (hb.totalM === ha.totalM && hb.clearM > ha.clearM) ? b : a;
}

/** The tallest variant of a set of modules (it sets the building height). */
export function tallestVariant(vs: (HeightVariant | undefined)[]): HeightVariant {
  if (!vs.length) return "standard";
  return vs.map((v) => v ?? "standard").reduce(taller);
}

/** Permit route each height can use: low / sunk → P2 (no formalities), medium / tall → P3 (notification) or more. */
export const HEIGHT_ROUTE: Record<HeightVariant, "P2" | "P3"> = { low: "P2", sunk: "P2", medium: "P3", standard: "P3" };

/** Both P2 heights (≤ 2.50 m above the natural ground). */
export const isP2Height = (v: HeightVariant | undefined) => HEIGHT_ROUTE[v ?? "standard"] === "P2";

/**
 * Costin, 9 Dec: the app always recommends the TALLER option —
 * low → sunk low → medium. Tall / standard is already the most comfortable.
 * Low stays selectable (backup for small storage).
 */
const RECOMMEND_LADDER: HeightVariant[] = ["low", "sunk", "medium"];

/** The next taller variant we recommend instead of `v` (within `allowed`), or undefined. */
export function recommendTaller(v: HeightVariant | undefined, allowed: HeightVariant[] = HEIGHT_ORDER): HeightVariant | undefined {
  const i = RECOMMEND_LADDER.indexOf(v ?? "standard");
  if (i < 0) return undefined;
  return RECOMMEND_LADDER.slice(i + 1).find((c) => allowed.includes(c));
}

/** "2,50" (ro/nl) / "2.50" (en). */
const m2 = (n: number, lang: keyof LocalText) => (lang === "en" ? n.toFixed(2) : n.toFixed(2).replace(".", ","));

const NAME: Record<HeightVariant, LocalText> = {
  low: { ro: "Jos", en: "Low", nl: "Laag" },
  sunk: { ro: "Jos îngropat", en: "Low, sunk", nl: "Laag, verzonken" },
  medium: { ro: "Mediu", en: "Medium", nl: "Middel" },
  standard: { ro: "Înalt / standard", en: "Tall / standard", nl: "Hoog / standaard" },
};

function optionText(v: HeightVariant): LocalText {
  const h = MODULE_HEIGHTS[v];
  const route = {
    low: { ro: "fără formalități", en: "no formalities", nl: "zonder formaliteiten" },
    sunk: { ro: "fără formalități, cu verificarea terenului", en: "no formalities, site check needed", nl: "zonder formaliteiten, terreincontrole nodig" },
    medium: { ro: "notificare", en: "notification", nl: "melding" },
    standard: { ro: "notificare", en: "notification", nl: "melding" },
  }[v];
  const sign = HEIGHT_ROUTE[v] === "P2" ? "≤ " : "";
  const out = {} as LocalText;
  for (const l of ["ro", "en", "nl"] as const) {
    const total = { ro: "total", en: "total", nl: "totaal" }[l];
    const clear = { ro: "liber", en: "clear", nl: "vrij" }[l];
    out[l] = `${NAME[v][l]} (${sign}${m2(h.totalM, l)} m ${total}, ~${m2(h.clearM, l)} m ${clear}) · ${route[l]}`;
  }
  return out;
}

const L = MODULE_HEIGHTS.low, S = MODULE_HEIGHTS.sunk, M = MODULE_HEIGHTS.medium, T = MODULE_HEIGHTS.standard;
const dish = (l: keyof LocalText) => m2(0.55, l);

export const HEIGHT_TEXT = {
  label: { ro: "Înălțimea modulului", en: "Module height", nl: "Modulehoogte" },
  standard: optionText("standard"),
  medium: optionText("medium"),
  sunk: optionText("sunk"),
  low: optionText("low"),
  /** Short note shown wherever the height is chosen. */
  note: {
    ro: `Toate înălțimile au acoperiș plat. Doar modulul jos și modulul jos îngropat (≤ ${m2(L.totalM, "ro")} m peste teren) pot intra la anexele fără formalități din mediul rural (CATUC art. 299 alin. (2) lit. c), dacă e ≤ 20 mp, fără fundație și demontabil). Modulul jos are doar ~${m2(L.clearM, "ro")} m înăuntru: bun pentru magazie, foișor, depozitare. Modulul jos îngropat stă cu ${m2(SUNK_DEPTH_M, "ro")} m sub teren, într-o cuvă de pietriș drenată (săpătură ≈ ${dish("ro")} m, fără beton), și are ~${m2(S.clearM, "ro")} m liber; cere verificarea terenului înainte de comandă. Pentru confort recomandăm modulul mediu (${m2(M.totalM, "ro")} m) sau înalt / standard (${m2(T.totalM, "ro")} m); acestea cer de obicei notificare (proiect simplificat semnat de arhitect, formular F-NOT_01, taxă, aprobare tacită în 15 zile lucrătoare, recepție) sau autorizație de construire (certificat de urbanism, proiect PAC, avize). Decide certificatul de urbanism.`,
    en: `All heights have a flat roof. Only the low and the low sunk module (≤ ${m2(L.totalM, "en")} m above ground) can fit the rural no-formalities annex route (CATUC art. 299 (2) c), if ≤ 20 m², without foundation and demountable). The low module has only ~${m2(L.clearM, "en")} m inside: fine for a shed, gazebo or storage. The low sunk module sits ${m2(SUNK_DEPTH_M, "en")} m below ground in a drained gravel dish (≈ ${dish("en")} m dig, no concrete) and has ~${m2(S.clearM, "en")} m clear; it needs a site check before ordering. For comfort we recommend the medium (${m2(M.totalM, "en")} m) or tall / standard module (${m2(T.totalM, "en")} m); they usually need a notification (simplified project signed by an architect, form F-NOT_01, fee, tacit approval after 15 working days, reception) or a building permit (urbanism certificate, PAC project, approvals). The urbanism certificate decides.`,
    nl: `Alle hoogtes hebben een plat dak. Alleen de lage en de lage verzonken module (≤ ${m2(L.totalM, "nl")} m boven het maaiveld) passen in de landelijke route zonder formaliteiten (CATUC art. 299 lid (2) c), bij ≤ 20 m², zonder fundering en demonteerbaar). De lage module heeft binnen maar ~${m2(L.clearM, "nl")} m: goed voor een schuur, prieel of opslag. De lage verzonken module staat ${m2(SUNK_DEPTH_M, "nl")} m onder het maaiveld in een gedraineerde grindbak (≈ ${dish("nl")} m graven, geen beton) en heeft ~${m2(S.clearM, "nl")} m vrij; vóór de bestelling is een terreincontrole nodig. Voor comfort raden we de middelhoge (${m2(M.totalM, "nl")} m) of hoge / standaardmodule (${m2(T.totalM, "nl")} m) aan; die vragen meestal een melding (vereenvoudigd project getekend door een architect, formulier F-NOT_01, leges, stilzwijgende goedkeuring na 15 werkdagen, oplevering) of een bouwvergunning (stedenbouwkundig certificaat, PAC-project, adviezen). Het stedenbouwkundig certificaat beslist.`,
  },
  notForType: {
    ro: "Nerecomandat pentru acest tip de cameră (înălțime prea mică).",
    en: "Not recommended for this room type (too low).",
    nl: "Niet aanbevolen voor dit kamertype (te laag).",
  },
  /** Badge on the recommended (taller) option. */
  recommended: { ro: "Recomandat", en: "Recommended", nl: "Aanbevolen" },
} satisfies Record<string, LocalText>;

/** "We recommend the taller option: …" (5.28, always up the ladder). */
export function recommendText(next: HeightVariant): LocalText {
  return {
    ro: `Recomandăm varianta mai înaltă: ${NAME[next].ro.toLowerCase()} (~${m2(MODULE_HEIGHTS[next].clearM, "ro")} m liber).`,
    en: `We recommend the taller option: ${NAME[next].en.toLowerCase()} (~${m2(MODULE_HEIGHTS[next].clearM, "en")} m clear).`,
    nl: `We raden de hogere optie aan: ${NAME[next].nl.toLowerCase()} (~${m2(MODULE_HEIGHTS[next].clearM, "nl")} m vrij).`,
  };
}

/** 3D walls (WallBuilder `heights`): wall = clear height, door leaf, window head. */
export function wallHeights(v: HeightVariant | undefined): { wall: number; door: number; windowTop: number } {
  const h = heightSpec(v);
  return { wall: h.clearM, door: h.doorM, windowTop: h.windowTopM };
}
