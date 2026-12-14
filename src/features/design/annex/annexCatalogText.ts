/**
 * 5.19 — words for the annex catalogue data (annexTypes.ts): price group,
 * likely permit route (R9 §1 codes) and the "to be confirmed" mark.
 * The route line is information, not legal advice: the urbanism certificate decides.
 */
import type { LocalText } from "../rules/types";
import type { AnnexGroup, AnnexType, PermitCode } from "./annexTypes";

export const GROUP_TEXT: Record<AnnexGroup, LocalText> = {
  A: { ro: "deschisă / simplă", en: "open / simple", nl: "open / eenvoudig" },
  B: { ro: "închisă, echipată", en: "closed, equipped", nl: "gesloten, uitgerust" },
  C: { ro: "cu instalații", en: "with installations", nl: "met installaties" },
};

export const ROUTE_TEXT: Record<PermitCode, LocalText> = {
  F1: { ro: "fără formalități", en: "no formalities", nl: "zonder formaliteiten" },
  F2: { ro: "fără formalități (terasă / pergolă)", en: "no formalities (terrace / pergola)", nl: "zonder formaliteiten (terras / pergola)" },
  N1: { ro: "notificare", en: "notification", nl: "melding" },
  AC: { ro: "autorizație de construire", en: "building permit", nl: "bouwvergunning" },
};

export const CATALOG_TEXT = {
  route: { ro: "Traseu", en: "Route", nl: "Route" },
  likely: { ro: "traseu probabil, de confirmat", en: "likely route, to be confirmed", nl: "waarschijnlijke route, te bevestigen" },
  named: { ro: "numită de lege", en: "named by the law", nl: "door de wet genoemd" },
  /** The R9 assumptions behind every route line. */
  assumption: {
    ro: "Pentru o anexă separată de casă, la țară, sub 20 mp. Decide certificatul de urbanism.",
    en: "For an annex detached from the house, rural, under 20 m². The urbanism certificate decides.",
    nl: "Voor een bijgebouw los van het huis, op het platteland, onder 20 m². Het stedenbouwkundig certificaat beslist.",
  },
} satisfies Record<string, LocalText>;

type Lang = keyof LocalText;

/** "Traseu: notificare · traseu probabil, de confirmat" — empty when the type has no route. */
export function routeLine(a: AnnexType, lang: Lang): string {
  const r = a.likelyRoute;
  if (!r) return "";
  const mark = r.sure ? CATALOG_TEXT.named[lang] : CATALOG_TEXT.likely[lang];
  return `${CATALOG_TEXT.route[lang]}: ${ROUTE_TEXT[r.route][lang]} · ${mark}`;
}
