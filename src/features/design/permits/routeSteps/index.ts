/**
 * PT-2 — step-by-step texts per permit route, for the PermitTracker card.
 * Chat 2 (session 2.15), checked against the CATUC text; see
 * `docs/research/2026-11-30-R3-annex-permits.md` §6d and the R3b note.
 * Status: DRAFT, not reviewed by an architect or lawyer. Always show
 * `ROUTE_STEPS_DISCLAIMER` with the steps.
 */

import type { RouteResult } from "../route";
import { F1_STEPS, F2_STEPS } from "./noFormalities";
import { N1_STEPS, N2_STEPS, NH_STEPS } from "./notification";
import { AC_STEPS } from "./permit";
import { t, type RouteStep, type StepRouteKey, type StepText } from "./types";

export type { RouteStep, StepLang, StepRouteKey, StepText } from "./types";

export const ROUTE_STEPS_STATUS = "draft";

export const ROUTE_STEPS: Record<StepRouteKey, RouteStep[]> = {
  F1: F1_STEPS,
  F2: F2_STEPS,
  N1: N1_STEPS,
  N2: N2_STEPS,
  NH: NH_STEPS,
  AC: AC_STEPS,
};

export const ROUTE_STEPS_DISCLAIMER: StepText = t(
  "Informații orientative, care nu înlocuiesc consultanța de specialitate. Decid certificatul de urbanism și primăria. Pentru detalii sau adaptări, poți vorbi cu un specialist din echipa noastră sau dintre colaboratorii noștri.",
  "Indicative information; it does not replace specialist advice. The urbanism certificate and the town hall decide. For details or changes, you can talk to a specialist from our team or one of our collaborators.",
  "Indicatieve informatie; deze vervangt geen deskundig advies. Het stedenbouwkundig attest en het gemeentehuis beslissen. Voor details of aanpassingen kun je praten met een specialist uit ons team of een externe specialist met wie we samenwerken.",
);

/** Which step list belongs to a route result; null when the route is still unknown. */
export function stepRouteKey(result: Pick<RouteResult, "route" | "reasons">): StepRouteKey | null {
  const has = (r: RouteResult["reasons"][number]) => result.reasons.includes(r);
  if (result.route === "ac") return "AC";
  if (result.route === "none") return has("terracePergolaNoFormalities") ? "F2" : "F1";
  if (result.route === "notification") {
    if (has("attachedSanitaryTechnical")) return "N2";
    return has("houseQualifies") ? "NH" : "N1";
  }
  return null;
}
