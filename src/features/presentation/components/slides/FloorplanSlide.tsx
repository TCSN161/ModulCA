/**
 * FloorplanSlide: the real ground-floor plan (8.05): walls once, doors,
 * windows, furniture and room names, drawn by plan/floorPlan.ts (the PDF uses
 * the same drawing), plus a legend of room types with counts and area.
 */
import { useMemo } from "react";
import type { ModuleConfig } from "@/features/design/store";
import { MODULE_TYPES, MODULE_EXTERIOR_AREA } from "@/shared/types";
import { floorPlanDrawing, houseSize } from "../../plan/floorPlan";
import { planText } from "../../plan/planTexts";
import PlanSvg from "../../plan/PlanSvg";
import { SlideCard, SlideHeader } from "./shared";
import type { SlideContext } from "./types";

export interface FloorplanSlideProps extends SlideContext {
  slideNumber: number;
  modules: ModuleConfig[];
}

export default function FloorplanSlide({ template: tmpl, slideNumber, modules, totalAreaSqm, usableAreaSqm, t }: FloorplanSlideProps) {
  const drawing = useMemo(() => floorPlanDrawing(modules, planText(t)), [modules, t]);
  const size = houseSize(modules);
  const types = Array.from(new Set(modules.map((m) => m.moduleType)));

  return (
    <SlideCard bg={tmpl.bg} text={tmpl.text}>
      <SlideHeader accent={tmpl.accent} text={tmpl.text} number={slideNumber} title={t("floorplan.title")} />
      {modules.length === 0 ? (
        <p className="mt-12 text-center text-sm" style={{ color: tmpl.text, opacity: 0.5 }}>{t("floorplan.noModules")}</p>
      ) : (
        <>
          <p className="mt-4 text-center text-xs" style={{ color: tmpl.text, opacity: 0.6 }}>
            {t("floorplan.summary", {
              w: t.num(size.w), h: t.num(size.h),
              total: t.num(totalAreaSqm), usable: t.num(usableAreaSqm),
            })}
          </p>
          <div className="mt-4 rounded-lg border border-gray-200 bg-white p-2">
            <PlanSvg drawing={drawing} label={t("floorplan.planAria")} className="mx-auto h-auto max-h-[560px] w-full" />
          </div>
          <p className="mt-2 text-center text-[10px]" style={{ color: tmpl.text, opacity: 0.5 }}>{t("floorplan.key")}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-4">
            {types.map((type) => {
              const count = modules.filter((m) => m.moduleType === type).length;
              return (
                <div key={type} className="flex items-center gap-2 text-xs" style={{ color: tmpl.text }}>
                  <div className="h-3 w-3 rounded" style={{ backgroundColor: MODULE_TYPES.find((m) => m.id === type)?.color }} />
                  <span>{t("floorplan.legend", { type: t.moduleType(type), count, area: count * MODULE_EXTERIOR_AREA })}</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </SlideCard>
  );
}
