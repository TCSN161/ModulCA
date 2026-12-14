"use client";

/** 1.08: the garden of the "with garden" view; the same choice as in the Preview step (5.38). */
import { useLocale } from "next-intl";
import { uiLocale } from "../../rules/uiText";
import { useDesignStore } from "../../store";
import { GARDEN_TEXT, STYLE_TEXT } from "@/features/site-layout/text";
import GardenExtras from "@/features/site-layout/components/GardenExtras";
import { useSiteLayout } from "@/features/site-layout/useSiteLayout";
import { GARDEN_STYLES } from "@/features/site-layout/types";

export default function GardenChoice() {
  const lang = uiLocale(useLocale());
  const chosen = useDesignStore((s) => s.viewerPrefs.garden);
  const setGarden = useDesignStore((s) => s.setGarden);
  const layout = useSiteLayout();
  return (
    <div data-testid="garden-choice" role="group" aria-label={GARDEN_TEXT.title[lang]}>
      <div className="flex gap-1">
        {GARDEN_STYLES.map((s) => (
          <button key={s} type="button" onClick={() => setGarden(s)} aria-pressed={chosen === s}
            className={`flex-1 rounded-md px-1 py-1.5 text-[11px] font-medium leading-tight transition-colors ${chosen === s ? "bg-brand-amber-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            {STYLE_TEXT[s][lang]}
          </button>
        ))}
      </div>
      {chosen && <div className="mt-1.5"><GardenExtras layout={layout} /></div>}
      <p className="mt-1 text-[10px] leading-snug text-gray-500">{GARDEN_TEXT.short[lang]}</p>
    </div>
  );
}
