/**
 * 5.37: the likely permit route of a choice, from the existing decision table
 * (design/permits/route.ts). No legal rule is added here: this file only fills
 * in the inputs, says which of them stands in the way, and looks for a change
 * on the screen that leads to a simpler route.
 */
import { annexKindForRoomType, type AnnexKind } from "@/features/design/annex/annexTypes";
import { heightSpec, isP2Height } from "@/features/design/annex/moduleHeight";
import {
  ANNEX_NO_FORMALITIES_MAX_HEIGHT_M, ANNEX_NO_FORMALITIES_MAX_M2,
  checkPermitRoute, type PermitRoute, type RouteInputs, type RouteResult,
} from "@/features/design/permits/route";
import { footprint } from "@/features/design/sharedWalls";
import { shellModules, type Choice } from "./build";
import { findSetup } from "./setups";

/** What we ask about the plot; everything else comes from the design. */
export interface Site {
  setting: RouteInputs["setting"];
  attached: boolean;
  foundation: boolean;
  commercialUse: boolean;
  protectedZone: boolean;
  metropolitanZone: boolean;
}

/** Shown on the screen as "we assume": the usual case of an annex in a village yard. */
export const START_SITE: Site = {
  setting: "rural-intravilan", attached: false, foundation: false,
  commercialUse: false, protectedZone: false, metropolitanZone: false,
};
export const SITE_FLAGS = ["attached", "foundation", "commercialUse", "protectedZone", "metropolitanZone"] as const;

/** Short reason codes → i18n WHY. */
export type Why =
  | "ok" | "height" | "area" | "foundation"
  | "notRural" | "attached" | "commercialUse" | "protectedZone" | "metropolitanZone";

export interface RouteView extends RouteResult {
  /** Built area of everything with a roof or a deck, m². */
  areaM2: number;
  heightM: number;
  why: Why[];
}

const RANK: Record<PermitRoute, number> = { none: 0, notification: 1, unknown: 2, ac: 3 };
export const simplerThan = (a: PermitRoute, b: PermitRoute) => RANK[a] < RANK[b];

export function routeOf(c: Choice, site: Site): RouteView {
  const modules = shellModules(c);
  const areaM2 = footprint(modules).builtArea;
  const heightM = heightSpec(c.height).totalM;
  const kinds = [...new Set(modules.map((m) => annexKindForRoomType(m.moduleType)))].filter((k): k is AnnexKind => !!k);
  // two functions under one roof: the stricter answer counts, with the notes of both
  const results = kinds.map((annexType) => checkPermitRoute({
    kind: "annex", annexType, grossAreaM2: areaM2, annexHeightM: heightM,
    setting: site.setting, attached: site.attached, commercialUse: site.commercialUse,
    protectedZone: site.protectedZone, metropolitanZone: site.metropolitanZone,
    annexLightweight: !site.foundation,
  }));
  const worst = results.reduce((a, b) => (RANK[b.route] > RANK[a.route] ? b : a));
  const same = results.filter((r) => r.route === worst.route);
  return {
    ...worst,
    reasons: [...new Set(same.flatMap((r) => r.reasons))],
    notes: [...new Set(same.flatMap((r) => r.notes))],
    articles: [...new Set(same.flatMap((r) => r.articles))],
    areaM2, heightM,
    why: whyOf(worst, areaM2, heightM, site),
  };
}

function whyOf(r: RouteResult, areaM2: number, heightM: number, site: Site): Why[] {
  if (r.route === "none") return ["ok"];
  if (r.route === "ac") {
    const out: Why[] = [];
    if (r.reasons.includes("commercialUse")) out.push("commercialUse");
    if (r.reasons.includes("attachedExtension")) out.push("attached");
    if (r.reasons.includes("notRural")) out.push("notRural");
    if (r.reasons.includes("protectedZone")) out.push("protectedZone");
    if (r.reasons.includes("annexMetropolitan")) out.push("metropolitanZone");
    // these two close the notification only: what also closes "no formalities" belongs to the answer
    return out.some((w) => w === "protectedZone" || w === "metropolitanZone") ? [...out, ...limits(areaM2, heightM, site)] : out;
  }
  return limits(areaM2, heightM, site);
}

/** Conditions of "no formalities" (art. 299 (2) c)) this design does not meet. */
function limits(areaM2: number, heightM: number, site: Site): Why[] {
  const out: Why[] = [];
  if (heightM > ANNEX_NO_FORMALITIES_MAX_HEIGHT_M) out.push("height");
  if (areaM2 > ANNEX_NO_FORMALITIES_MAX_M2) out.push("area");
  if (site.foundation) out.push("foundation");
  return out;
}

export interface Simpler { choice: Choice; route: PermitRoute; changes: ("height" | "terrace" | "size")[] }

/** The smallest change on this screen that leads to a simpler route, if there is one. */
export function simplerChoice(c: Choice, site: Site): Simpler | null {
  const now = routeOf(c, site).route;
  if (now === "none") return null;
  const low = [...findSetup(c.use).heights].reverse().find(isP2Height); // sunk before low: more room inside
  const height = low && !isP2Height(c.height) ? { height: low } : null;
  const smaller = c.terrace ? { key: "terrace" as const, patch: { terrace: false } }
    : c.size === 2 ? { key: "size" as const, patch: { size: 1 as const } } : null;
  const tries: Simpler["changes"][] = [];
  if (height) tries.push(["height"]);
  if (smaller) tries.push([smaller.key]);
  if (height && smaller) tries.push(["height", smaller.key]);
  for (const changes of tries) {
    const choice: Choice = {
      ...c,
      ...(changes.includes("height") ? height : {}),
      ...(changes.some((k) => k !== "height") ? smaller!.patch : {}),
    };
    const { route } = routeOf(choice, site);
    if (simplerThan(route, now)) return { choice, route, changes };
  }
  return null;
}
