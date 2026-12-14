"use client";

/**
 * 5.38: "no garden" + the three styles, each drawn small on the user's own
 * plot. The choice is kept with the project (viewerPrefs.garden).
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { uiLocale } from "@/features/design/rules/uiText";
import { useDesignStore } from "@/features/design/store";
import { useLandStore } from "@/features/land/store";
import PlanSvg from "@/features/presentation/plan/PlanSvg";
import type { Drawing } from "@/features/presentation/plan/shapes";
import { sitePlanDrawing } from "@/features/presentation/plan/sitePlan";
import { generateSite } from "../generate";
import { bounds } from "../geometry";
import { plotMetres, toMap } from "../plot";
import { GARDEN_TEXT as T, STYLE_HINT, STYLE_TEXT } from "../text";
import { GARDEN_STYLES, type GardenStyle, type SiteLayout } from "../types";
import { useSiteLayout } from "../useSiteLayout";
import GardenExtras from "./GardenExtras";

const NO_TEXT = { plot: "", house: "", north: "", metres: () => "" };

/** Plan of the plot without words, cropped to the boundary. */
function thumbOf(args: Parameters<typeof generateSite>[0], g: SiteLayout): Drawing {
  const { modules, polygon, rotationDeg } = args;
  const d = sitePlanDrawing(modules, polygon, rotationDeg, NO_TEXT, g);
  const b = bounds(g.frame.plot.map(toMap(modules, polygon.length >= 3 ? plotMetres(polygon) : [], rotationDeg)));
  // the north arrow stands outside the plot
  const shapes = d.shapes.filter((s) => s.k !== "text" && !(s.k === "poly" && s.pts.every((p) => p[0] > b.x1)));
  return { box: [b.x0 - 0.4, b.z0 - 0.4, b.x1 - b.x0 + 0.8, b.z1 - b.z0 + 0.8], shapes };
}

/** The three pictures, one per tick, so a phone stays responsive. */
function useThumbs(open: boolean): Partial<Record<GardenStyle, Drawing>> {
  const modules = useDesignStore((s) => s.modules);
  const extras = useDesignStore((s) => s.viewerPrefs.gardenExtras);
  const polygon = useLandStore((s) => s.polygon);
  const rotationDeg = useLandStore((s) => s.gridRotation);
  const [thumbs, setThumbs] = useState<Partial<Record<GardenStyle, Drawing>>>({});
  useEffect(() => {
    if (!open || modules.length === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = (i: number) => {
      timer = setTimeout(() => {
        const style = GARDEN_STYLES[i], args = { modules, polygon, rotationDeg };
        const g = generateSite(args, style, extras);
        if (g) setThumbs((t) => ({ ...t, [style]: thumbOf(args, g) }));
        if (i + 1 < GARDEN_STYLES.length) next(i + 1);
      }, 60);
    };
    next(0);
    return () => clearTimeout(timer);
  }, [open, modules, polygon, rotationDeg, extras]);
  return thumbs;
}

const PHONE = "(max-width: 767px)";
const usePhone = () => useSyncExternalStore(
  (cb) => { const m = window.matchMedia(PHONE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
  () => window.matchMedia(PHONE).matches,
  () => false,
);

export default function GardenPicker() {
  const lang = uiLocale(useLocale());
  const chosen = useDesignStore((s) => s.viewerPrefs.garden);
  const store = useDesignStore((s) => s.setGarden);
  const phone = usePhone();
  // null = by itself: on a phone the panel folds once a garden is chosen, so the 3D view stays free
  const [byHand, setOpen] = useState<boolean | null>(null);
  const open = byHand ?? !(phone && chosen);
  const setGarden = (s: GardenStyle | null) => { store(s); setOpen(null); };
  const layout = useSiteLayout();
  const thumbs = useThumbs(open);

  const card = (active: boolean) =>
    `flex w-[76px] shrink-0 flex-col items-center gap-1 rounded-lg border-2 p-1 transition-colors md:w-24 ${active ? "border-brand-amber-500 bg-brand-amber-50" : "border-gray-100 bg-white hover:border-gray-300"}`;

  return (
    <section data-testid="garden-picker" aria-label={T.title[lang]} className="max-w-full rounded-xl bg-white/95 p-2 shadow-md backdrop-blur-sm md:max-w-[440px]">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="text-xs font-bold text-brand-teal-800">{T.title[lang]}</h2>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="-my-1 rounded px-2 py-2 text-xs font-medium text-gray-600 underline hover:text-brand-teal-800">
          {open ? T.hide[lang] : T.change[lang]}
        </button>
      </div>
      {open && (
        <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1" role="group">
          <button onClick={() => setGarden(null)} aria-pressed={!chosen} className={card(!chosen)}>
            <span className="flex h-14 w-full items-center justify-center rounded bg-gray-50 text-gray-400 md:h-20" aria-hidden>
              <span className="h-4 w-4 bg-[#C8956C]" />
            </span>
            <span className="text-center text-[11px] font-medium leading-tight text-gray-700">{T.none[lang]}</span>
          </button>
          {GARDEN_STYLES.map((s) => (
            <button key={s} onClick={() => setGarden(s)} aria-pressed={chosen === s} title={STYLE_HINT[s][lang]} className={card(chosen === s)}>
              <span className="flex h-14 w-full items-center justify-center md:h-20">
                {thumbs[s] ? <PlanSvg drawing={thumbs[s]} label={STYLE_HINT[s][lang]} className="h-full w-full" /> : <span className="h-full w-full animate-pulse rounded bg-gray-100" />}
              </span>
              <span className="text-center text-[11px] font-medium leading-tight text-gray-700">{STYLE_TEXT[s][lang]}</span>
            </button>
          ))}
        </div>
      )}
      {chosen && open && <div className="px-1 pt-1"><GardenExtras layout={layout} /></div>}
      {chosen && (
        <p className="px-1 pt-1 text-[11px] leading-snug text-gray-600">
          {open ? (
            <>
              {T.note[lang]} {layout?.frame.example ? `${T.example[lang]} ` : ""}{T.guess[lang]}
              {layout && layout.unreached > 0 && <span className="text-brand-amber-700"> {T.tight[lang]}</span>}
            </>
          ) : T.short[lang]}
        </p>
      )}
    </section>
  );
}
