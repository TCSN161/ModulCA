/**
 * PT-3 — probable permit route under CATUC (Law 169/2026). Pure, no I/O.
 *
 * Source: KB `06-regulations/RO/catuc-169-2026.new.md` §3 + §3.1 and
 * `building-permit-process.new.md` §2, §4.1, §5 (Chat 2 F6, draft awaiting the
 * partner architect's review). The certificate of urbanism decides in the end
 * (art. 257), so the UI must call the result "probable".
 *
 * House → notification (art. 294 (2) a) (ii)) only if ALL hold: rural
 *   intravilan, outside protected zones, P or D+P, no basement, ≤ 150 m² gross.
 *   Otherwise AC (art. 259). Metropolitan-zone communes: the law text repeats
 *   the exclusion only for annexes, not houses → still notification, with a note.
 * Annex (outbuilding of a single-family house) →
 *   none (art. 299 (2) c)): rural, ≤ 20 m², ≤ 2.5 m, no foundation, demountable,
 *     wood/metal structure;
 *   notification (art. 294 (2) a) (i)): rural intravilan, outside protected
 *     zones, ≤ 50 m², NOT in a rural locality of a metropolitan zone;
 *   else AC.
 * Missing answers that the decision needs → "unknown" + `missing`.
 *
 * 5.12 (R3 `docs/research/2026-11-30-R3-annex-permits.md` §1–§3, §7; status
 * draft, not reviewed by an architect, Chat 2 still to confirm the ❓ points):
 *   commercial use → AC (not an annex of a dwelling, R3 §2 / §6b #1);
 *   F2 none (art. 299 (2) b) 4): demountable exterior terrace / pergola, outside
 *     protected built zones; no rural or area condition in the text ❓ (limits);
 *   attached to the house = extension of an existing building → AC
 *     (art. 259 (2) b), (3)), except N2 notification (art. 294 (2) b) (x)):
 *     bathroom / technical room ≤ 25 m², outside protected zones, no rural
 *     condition ❓ (does a new module count as an "extension of rooms");
 *   detached: F1 / N1 as above; the metropolitan exclusion applies to N1 only.
 *   Unknown attached → evaluated as detached + a note asking it.
 *
 * 5.13 (R3 §6d, Chat 2 session 2.15; draft):
 *   F2 needs `fixedRoof === false`: art. 299 (2) b) 4 names demountable outdoor
 *     terraces and pergolas; covered terraces are named separately (art. 299
 *     (2) c), 294 (2) a) (i)), so a fixed roof or an unanswered roof question
 *     continues to F1 / N1 / AC (§6d #7);
 *   detached F1 / N1: note `cumulativeArea` — the 20 / 50 m² limits are
 *     "cumulat"; until confirmed, add up the annexes on the plot (§6d #3 🟡);
 *   `annexUseUnclear` is not shown for a garage on N1: garages are named in
 *     art. 294 (2) a) (i) (§6d #1); still shown on F1;
 *   attached bathroom over 25 m² or attached summer kitchen (AC): note
 *     `kitchenBathExtension` — art. 294 (2) b) (iv) may allow notification
 *     (§6d #5 🟡, partner architect). The route stays AC.
 */

import type { AnnexKind } from "../annex/annexTypes";

export type { AnnexKind };
export type BuildingKind = "house" | "annex";
/** P = ground floor, D+P = semi-basement + ground floor, P+M = attic, P+1, P+2 or more */
export type Levels = "P" | "D+P" | "P+M" | "P+1" | "P+2+";
export type Setting = "rural-intravilan" | "urban" | "extravilan";
export type PermitRoute = "ac" | "notification" | "none" | "unknown";

export interface RouteInputs {
  kind: BuildingKind;
  levels: Levels;
  /** subsol (full basement). A semi-basement (demisol) is `levels: "D+P"`. */
  basement: boolean;
  /** suprafață desfășurată, m² */
  grossAreaM2: number;
  setting: Setting;
  /** protected zone or protection zone of a historic monument */
  protectedZone: boolean;
  /** rural locality inside a metropolitan zone (matters for annexes 20–50 m²) */
  metropolitanZone: boolean;
  /** annex only: height in m */
  annexHeightM: number;
  /** annex only: no foundation, provisional, demountable, wood or metal structure */
  annexLightweight: boolean;
  /** 5.12 annex only: function (R3 §2 rows) */
  annexType: AnnexKind;
  /** 5.12 annex only: joined to the house (= extension of an existing building) */
  attached: boolean;
  /** 5.12 annex only: shop, barber, rental… (not complementary to the dwelling) */
  commercialUse: boolean;
  /** 5.13 terrace / pergola only: fixed (permanent) roof = covered terrace, not F2 */
  fixedRoof: boolean;
}

/** Why the route is what it is. Codes → i18n `permitRoute.reason.*`. */
export type RouteReason =
  | "notRural"
  | "protectedZone"
  | "basement"
  | "levels"
  | "areaOver150"
  | "houseQualifies"
  | "annexNoFormalities"
  | "annexQualifies"
  | "annexOver50"
  | "annexMetropolitan"
  // 5.12
  | "commercialUse"
  | "terracePergolaNoFormalities"
  | "attachedExtension"
  | "attachedSanitaryTechnical"
  | "sanitaryTechnicalOver25";

/** Extra notes to show with the result. Codes → i18n `permitRoute.note.*`. */
export type RouteNote =
  | "cuDecides"
  | "metropolitanHouse"
  | "notificationProject"
  | "notificationStudies"
  | "environmentalImpact"
  | "annexMaybeNoFormalities"
  | "heritageRulesApply"
  // 5.12
  | "attachedAsk"
  | "annexUseUnclear"
  | "terracePergolaLimits"
  | "sanitaryTechnicalNewModule"
  | "lowModuleHeight"
  | "terracePergolaMaybeNone"
  // 5.13
  | "cumulativeArea"
  | "kitchenBathExtension";

export interface RouteResult {
  route: PermitRoute;
  /** CATUC articles behind the result, in reading order */
  articles: string[];
  reasons: RouteReason[];
  notes: RouteNote[];
  /** inputs still needed when route = unknown */
  missing: (keyof RouteInputs)[];
}

export const HOUSE_NOTIFICATION_MAX_M2 = 150;
export const ANNEX_NOTIFICATION_MAX_M2 = 50;
export const ANNEX_NO_FORMALITIES_MAX_M2 = 20;
export const ANNEX_NO_FORMALITIES_MAX_HEIGHT_M = 2.5;

const ART_AC = "art. 259";
const ART_CU = "art. 257";
const ART_NOTIF_HOUSE = "art. 294 alin. (2) lit. a) pct. (ii)";
const ART_NOTIF_ANNEX = "art. 294 alin. (2) lit. a) pct. (i)";
const ART_NOTIF_PROC = "art. 295–298";
const ART_NONE = "art. 299 alin. (2) lit. c)";
const ART_NONE_TERRACE = "art. 299 alin. (2) lit. b) pct. 4";
const ART_NOTIF_SANITARY = "art. 294 alin. (2) lit. b) pct. (x)";
const ART_EXTENSION = "art. 259 alin. (2) lit. b), alin. (3)";

export const SANITARY_TECHNICAL_NOTIFICATION_MAX_M2 = 25;
/** "and the like" in art. 299 (2) c) / 294 (2) a) (i) is ❓ for these (R3 §2, §6 #1, #15). */
const USE_UNCLEAR: AnnexKind[] = [
  "gazebo", "sauna", "shed-workshop", "garden-office", "technical", "gym", "garage",
  // 5.19 E1 (R9 §2 🟡 ❓1)
  "artist-studio", "garden-lounge",
];

function isValidArea(a: unknown): a is number {
  return typeof a === "number" && Number.isFinite(a) && a > 0;
}

function unknown(missing: (keyof RouteInputs)[]): RouteResult {
  return { route: "unknown", articles: [ART_CU], reasons: [], notes: ["cuDecides"], missing };
}

function need(inp: Partial<RouteInputs>, keys: (keyof RouteInputs)[]): (keyof RouteInputs)[] {
  return keys.filter((k) => (k === "grossAreaM2" ? !isValidArea(inp[k]) : inp[k] === undefined));
}

export function checkPermitRoute(inp: Partial<RouteInputs>): RouteResult {
  if (!inp.kind) return unknown(["kind"]);
  return inp.kind === "annex" ? annexRoute(inp) : houseRoute(inp);
}

/** What a detached rural annex usually is: shown as "likely" until the owner answers (never saved as answers). */
const LIKELY_ASSUMPTIONS: Partial<RouteInputs> = {
  setting: "rural-intravilan", protectedZone: false, metropolitanZone: false, annexLightweight: true,
};

/**
 * 1.07: while the route is still "unknown", the route the annex would get in the
 * usual case (village, no protected zone, not metropolitan, demountable). Given
 * answers win over the assumptions. A use that the research (annexTypes
 * `likelyRoute`) puts on notification is never shown as "no formalities".
 * Null for houses and for anything already settled.
 */
export function likelyAnnexRoute(inp: Partial<RouteInputs>, useRoute?: "F1" | "F2" | "N1" | "AC"): RouteResult | null {
  if (inp.kind !== "annex" || checkPermitRoute(inp).route !== "unknown") return null;
  const known = Object.fromEntries(Object.entries(inp).filter(([, v]) => v !== undefined)) as Partial<RouteInputs>;
  const filled = { ...LIKELY_ASSUMPTIONS, ...known };
  const r = checkPermitRoute(filled);
  if (r.route === "unknown") return null;
  if (r.route === "none" && useRoute === "N1") return checkPermitRoute({ ...filled, annexLightweight: false });
  return r;
}

function houseRoute(inp: Partial<RouteInputs>): RouteResult {
  const missing = need(inp, ["levels", "basement", "grossAreaM2", "setting", "protectedZone"]);
  // Any one known disqualifier already means AC, even with other answers missing.
  const reasons: RouteReason[] = [];
  if (inp.setting !== undefined && inp.setting !== "rural-intravilan") reasons.push("notRural");
  if (inp.protectedZone === true) reasons.push("protectedZone");
  if (inp.basement === true) reasons.push("basement");
  if (inp.levels !== undefined && inp.levels !== "P" && inp.levels !== "D+P") reasons.push("levels");
  if (isValidArea(inp.grossAreaM2) && inp.grossAreaM2 > HOUSE_NOTIFICATION_MAX_M2) reasons.push("areaOver150");

  if (reasons.length > 0) {
    return { route: "ac", articles: [ART_AC, ART_NOTIF_HOUSE, ART_CU], reasons, notes: ["cuDecides"], missing: [] };
  }
  if (missing.length > 0) return unknown(missing);

  const notes: RouteNote[] = ["cuDecides", "notificationProject", "notificationStudies", "environmentalImpact"];
  if (inp.metropolitanZone === true) notes.splice(1, 0, "metropolitanHouse");
  return {
    route: "notification",
    articles: [ART_NOTIF_HOUSE, ART_NOTIF_PROC, ART_CU],
    reasons: ["houseQualifies"],
    notes,
    missing: [],
  };
}

function annexRoute(inp: Partial<RouteInputs>): RouteResult {
  const type = inp.annexType;
  const ac = (reasons: RouteReason[], articles: string[], notes: RouteNote[] = ["cuDecides"]): RouteResult =>
    ({ route: "ac", articles: [...articles, ART_CU], reasons, notes, missing: [] });

  // Commercial use is not an annex of a dwelling (R3 §2 "small commercial", §6b #1).
  if (inp.commercialUse === true) return ac(["commercialUse"], [ART_AC]);

  // F2: demountable exterior terrace / pergola, outside protected built zones (art. 299 (2) b) 4).
  if (type === "terrace-pergola" && inp.annexLightweight === true && inp.protectedZone === false && inp.fixedRoof === false) {
    return {
      route: "none",
      articles: [ART_NONE_TERRACE, ART_CU],
      reasons: ["terracePergolaNoFormalities"],
      notes: ["cuDecides", "terracePergolaLimits"],
      missing: [],
    };
  }

  // Attached to the house = extension of an existing building (R3 §3).
  if (inp.attached === true) return attachedRoute(inp, ac);

  const r = detachedRoute(inp);
  const extra: RouteNote[] = [];
  if (inp.attached === undefined) extra.push("attachedAsk");
  const named = type === "garage" && r.route === "notification"; // art. 294 (2) a) (i) names garages
  if (type && USE_UNCLEAR.includes(type) && !named && (r.route === "none" || r.route === "notification")) extra.push("annexUseUnclear");
  if (r.route === "none" || r.route === "notification") extra.push("cumulativeArea");
  if (
    r.route !== "none" && isValidArea(inp.grossAreaM2) && inp.grossAreaM2 <= ANNEX_NO_FORMALITIES_MAX_M2 &&
    typeof inp.annexHeightM === "number" && inp.annexHeightM > ANNEX_NO_FORMALITIES_MAX_HEIGHT_M &&
    inp.setting === "rural-intravilan"
  ) extra.push("lowModuleHeight");
  if (
    type === "terrace-pergola" && r.route !== "none" && inp.annexLightweight !== false &&
    inp.protectedZone !== true && inp.fixedRoof !== true
  ) {
    extra.push("terracePergolaMaybeNone");
  }
  return extra.length ? { ...r, notes: [...r.notes, ...extra] } : r;
}

function attachedRoute(
  inp: Partial<RouteInputs>,
  ac: (r: RouteReason[], a: string[], n?: RouteNote[]) => RouteResult,
): RouteResult {
  const type = inp.annexType;
  if (type === undefined) return unknown(["annexType"]);
  const sanitary = type === "bathroom" || type === "technical";
  // art. 294 (2) b) (iv) "renovarea și extinderea bucătăriei / băii" may cover houses 🟡 (R3 §6d #5)
  const kitchenBath: RouteNote[] = ["cuDecides", "kitchenBathExtension"];
  if (!sanitary) {
    return ac(["attachedExtension"], [ART_EXTENSION, ART_NOTIF_SANITARY], type === "summer-kitchen" ? kitchenBath : undefined);
  }
  if (!isValidArea(inp.grossAreaM2)) return unknown(["grossAreaM2"]);
  if (inp.grossAreaM2 > SANITARY_TECHNICAL_NOTIFICATION_MAX_M2) {
    return ac(["sanitaryTechnicalOver25"], [ART_EXTENSION, ART_NOTIF_SANITARY], type === "bathroom" ? kitchenBath : undefined);
  }
  if (inp.protectedZone === true) return ac(["protectedZone"], [ART_EXTENSION, ART_NOTIF_SANITARY]);
  if (inp.protectedZone === undefined) return unknown(["protectedZone"]);
  return {
    route: "notification",
    articles: [ART_NOTIF_SANITARY, ART_NOTIF_PROC, ART_CU],
    reasons: ["attachedSanitaryTechnical"],
    notes: ["cuDecides", "sanitaryTechnicalNewModule"],
    missing: [],
  };
}

/** Detached annex: F1 (art. 299 (2) c)) → N1 (art. 294 (2) a) (i)) → AC. */
function detachedRoute(inp: Partial<RouteInputs>): RouteResult {
  const base = need(inp, ["grossAreaM2", "setting", "protectedZone"]);
  if (inp.setting !== undefined && inp.setting !== "rural-intravilan") {
    return { route: "ac", articles: [ART_AC, ART_CU], reasons: ["notRural"], notes: ["cuDecides"], missing: [] };
  }
  if (base.length > 0) return unknown(base);
  const area = inp.grossAreaM2 as number;

  // art. 299 (2) c): no formalities. Protected zones are not excluded by the
  // article, but heritage rules still apply (art. 299 (3)). No metropolitan
  // exclusion here: it closes art. 294 (2) a) (i) only (R3 §6b #2).
  const smallEnough = area <= ANNEX_NO_FORMALITIES_MAX_M2;
  if (
    smallEnough &&
    inp.annexLightweight === true &&
    typeof inp.annexHeightM === "number" &&
    inp.annexHeightM <= ANNEX_NO_FORMALITIES_MAX_HEIGHT_M
  ) {
    return {
      route: "none",
      articles: [ART_NONE, ART_CU],
      reasons: ["annexNoFormalities"],
      notes: inp.protectedZone ? ["cuDecides", "heritageRulesApply"] : ["cuDecides"],
      missing: [],
    };
  }
  const maybeNone: RouteNote[] =
    smallEnough && (inp.annexLightweight === undefined || inp.annexHeightM === undefined)
      ? ["annexMaybeNoFormalities"]
      : [];

  if (inp.protectedZone) {
    return { route: "ac", articles: [ART_AC, ART_NOTIF_ANNEX, ART_CU], reasons: ["protectedZone"], notes: ["cuDecides", ...maybeNone], missing: [] };
  }
  if (area > ANNEX_NOTIFICATION_MAX_M2) {
    return { route: "ac", articles: [ART_AC, ART_NOTIF_ANNEX, ART_CU], reasons: ["annexOver50"], notes: ["cuDecides"], missing: [] };
  }
  if (inp.metropolitanZone === undefined) {
    const r = unknown(["metropolitanZone"]);
    return { ...r, notes: [...r.notes, ...maybeNone] };
  }
  if (inp.metropolitanZone) {
    return { route: "ac", articles: [ART_AC, ART_NOTIF_ANNEX, ART_CU], reasons: ["annexMetropolitan"], notes: ["cuDecides", ...maybeNone], missing: [] };
  }
  return {
    route: "notification",
    articles: [ART_NOTIF_ANNEX, ART_NOTIF_PROC, ART_CU],
    reasons: ["annexQualifies"],
    notes: ["cuDecides", ...maybeNone],
    missing: [],
  };
}
