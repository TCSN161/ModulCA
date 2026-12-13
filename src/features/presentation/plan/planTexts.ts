/** 8.05: the words on the plans, in the presentation's language. */
import type { PresentationT } from "../i18n";
import { GARDEN_TEXT } from "@/features/site-layout/text";
import type { PlanText } from "./floorPlan";
import type { SiteText } from "./sitePlan";

const metres = (t: PresentationT) => (m: number) =>
  `${new Intl.NumberFormat(t.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(m)} m`;

export const planText = (t: PresentationT): PlanText => ({
  room: t.room, metres: metres(t), size: (a) => `${t.num(a)} × ${t.num(a)} m`, north: "N",
});

export const siteText = (t: PresentationT): SiteText => ({
  examplePlot: GARDEN_TEXT.examplePlot[t.locale], annex: GARDEN_TEXT.annex[t.locale],
  plot: t("site.plot"), house: t("site.house"), metres: (m) => `${t.num(Math.round(m * 10) / 10)} m`, north: "N",
});
