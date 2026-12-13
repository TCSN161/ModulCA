/**
 * SiteSlide: the plot as drawn on the map with the house footprint on it
 * (8.05, plan/sitePlan.ts; same drawing in the PDF) + location details.
 */
import { useMemo } from "react";
import type { ModuleConfig } from "@/features/design/store";
import { houseSize } from "../../plan/floorPlan";
import { plotAreaM2, sitePlanDrawing } from "../../plan/sitePlan";
import { siteText } from "../../plan/planTexts";
import PlanSvg from "../../plan/PlanSvg";
import { hasPlot } from "../../hooks/pdfPlan";
import { useSiteLayout } from "@/features/site-layout/useSiteLayout";
import { GARDEN_TEXT as G } from "@/features/site-layout/text";
import { SlideCard, SlideHeader, DetailRow } from "./shared";
import type { SlideContext } from "./types";

export interface SiteSlideProps extends SlideContext {
  slideNumber: number;
  modules: ModuleConfig[];
  mapCenter: { lat: number; lng: number };
  polygon: { lat: number; lng: number }[];
  gridRotation: number;
}

export default function SiteSlide(props: SiteSlideProps) {
  const { template: tmpl, slideNumber, modules, totalAreaSqm, usableAreaSqm, mapCenter, polygon, gridRotation, t } = props;
  const garden = useSiteLayout(); // 5.38: the sketch chosen in the Preview step, if any
  const drawing = useMemo(() => sitePlanDrawing(modules, polygon, gridRotation, siteText(t), garden), [modules, polygon, gridRotation, t, garden]);
  const plot = hasPlot(polygon);
  const size = houseSize(modules);

  return (
    <SlideCard bg={tmpl.bg} text={tmpl.text}>
      <SlideHeader accent={tmpl.accent} text={tmpl.text} number={slideNumber} title={t("site.title")} />
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mt-6">
        <div className="md:col-span-3">
          {!plot && modules.length > 0 && (
            <p className="mb-2 text-xs" style={{ color: tmpl.text, opacity: 0.6 }}>{garden ? G.example[t.locale] : t("site.noPlot")}</p>
          )}
          <div className="rounded-xl border border-gray-200 bg-white p-2">
            {modules.length > 0
              ? <PlanSvg drawing={drawing} label={t("site.planAria")} className="mx-auto h-auto max-h-[420px] w-full" />
              : <p className="p-12 text-center text-sm text-gray-500">{t("site.noModules")}</p>}
          </div>
          {garden && <p className="mt-2 text-[10px]" style={{ color: tmpl.text, opacity: 0.6 }}>{G.note[t.locale]} {G.guess[t.locale]}</p>}
          {plot && <p className="mt-2 text-[10px]" style={{ color: tmpl.text, opacity: 0.5 }}>{t("site.sketchNote")}</p>}
        </div>
        <div className="space-y-4 md:col-span-2">
          {plot && <DetailRow label={t("site.location")} value={`${mapCenter.lat.toFixed(4)}, ${mapCenter.lng.toFixed(4)}`} text={tmpl.text} />}
          <DetailRow label={t("site.terrainArea")} value={plot ? t("site.terrainFromMap", { area: t.num(plotAreaM2(polygon)) }) : t("site.terrainNone")} text={tmpl.text} />
          <DetailRow label={t("site.houseSize")} value={t("site.houseSizeValue", { w: t.num(size.w), h: t.num(size.h) })} text={tmpl.text} />
          <DetailRow label={t("site.gridConfig")} value={t("site.modulesPlaced", { count: modules.length })} text={tmpl.text} />
          {plot && <DetailRow label={t("site.gridRotation")} value={`${gridRotation}°`} text={tmpl.text} />}
          <DetailRow label={t("site.totalBuilt")} value={`${t.num(totalAreaSqm)} m²`} text={tmpl.text} />
          <DetailRow label={t("site.usable")} value={`${t.num(usableAreaSqm)} m²`} text={tmpl.text} />
        </div>
      </div>
    </SlideCard>
  );
}
