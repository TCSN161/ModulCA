"use client";

/** 5.37: the existing viewer (viewer/ViewerCanvas) fed with the choice on screen, never with the user's project. */
import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { buildHouse } from "@/features/design/components/viewer/houseModel";
import { CanvasErrorBoundary } from "@/features/design/components/visualize/scene/SceneHelpers";
import type { ModuleConfig } from "@/features/design/store";
import { facadeColor, type ViewId } from "@/features/design/viewerPrefs";
import { UI, type Lang } from "../i18n";

const ViewerCanvas = dynamic(() => import("@/features/design/components/viewer/ViewerCanvas"), { ssr: false });

const VIEWS = ["exterior", "interior", "plan"] as const satisfies readonly ViewId[];
const noop = () => {};

const chip = (on: boolean) =>
  `min-h-[40px] rounded-full px-4 text-sm font-semibold shadow-sm transition-colors ${
    on ? "bg-brand-olive-700 text-white" : "border border-brand-bone-300 bg-white/95 text-brand-charcoal hover:border-brand-olive-400"
  }`;

export default function ModelView({ modules, label, lang }: { modules: ModuleConfig[]; label: string; lang: Lang }) {
  const t = useTranslations("viewer3d");
  const [view, setView] = useState<(typeof VIEWS)[number]>("exterior");
  const [reset, setReset] = useState(0);
  const pad = useRef({ forward: 0, strafe: 0 });
  const house = useMemo(() => buildHouse(modules), [modules]);

  return (
    <div className="relative h-full min-h-0 w-full bg-[#f6f5f1]">
      {/* behind the canvas: seen only until the model is drawn over it */}
      <p className="absolute inset-0 flex items-center justify-center text-sm text-brand-gray">{UI.loading3d[lang]}</p>
      <div role="img" aria-label={`${UI.modelAlt[lang]}, ${t(`view.${view}`)}: ${label}`} className="relative h-full w-full">
        <CanvasErrorBoundary fallback={<p className="p-6 text-center text-sm text-brand-gray">{t("loadError")}</p>}>
          <ViewerCanvas
            house={house} view={view} side="south" axis="A" roomKey={null} fullHeight={false} panels={false} boards={false}
            facade={facadeColor(undefined)} resetNonce={reset} pad={pad} onReady={noop}
          />
        </CanvasErrorBoundary>
      </div>
      <div className="absolute inset-x-0 top-2 flex justify-center gap-1.5 px-2" role="group" aria-label={t("views")}>
        {VIEWS.map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={chip(view === v)}>
            {t(`view.${v}`)}
          </button>
        ))}
        <button type="button" onClick={() => setReset((n) => n + 1)} aria-label={t("resetCamera")} title={t("resetCamera")} className={`${chip(false)} px-3`}>
          <span aria-hidden>⟲</span>
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-1.5 left-2 text-[11px] text-brand-gray">{UI.concept[lang]}</p>
    </div>
  );
}
