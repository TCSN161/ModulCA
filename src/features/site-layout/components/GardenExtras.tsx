"use client";

/** 5.39: "only the essentials" or "with recommended elements", and a switch for each element. Preview and Render. */
import { useLocale } from "next-intl";
import { uiLocale } from "@/features/design/rules/uiText";
import { useDesignStore } from "@/features/design/store";
import { possibleExtras, recommendedExtras } from "../extras";
import { EXTRA_TEXT, GARDEN_TEXT as T } from "../text";
import type { ExtraId, SiteLayout } from "../types";

export default function GardenExtras({ layout }: { layout: SiteLayout | null }) {
  const lang = uiLocale(useLocale());
  const modules = useDesignStore((s) => s.modules);
  const chosen = useDesignStore((s) => s.viewerPrefs.gardenExtras);
  const set = useDesignStore((s) => s.setGardenExtras);
  const possible = possibleExtras(modules);
  const on = (chosen ?? []).filter((e) => possible.includes(e));
  const missing = on.filter((e) => layout && !layout.extras?.includes(e));
  const toggle = (e: ExtraId) => set(possible.filter((x) => (x === e ? !on.includes(e) : on.includes(x))));
  const choice = (active: boolean) =>
    `min-h-9 flex-1 rounded-md px-2 py-1.5 text-[11px] font-medium leading-tight transition-colors ${active ? "bg-brand-teal-800 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`;

  return (
    <div data-testid="garden-extras" className="space-y-1.5">
      <div className="flex gap-1">
        <button type="button" aria-pressed={on.length === 0} onClick={() => set([])} className={choice(on.length === 0)}>{T.essential[lang]}</button>
        <button type="button" aria-pressed={on.length > 0} onClick={() => { if (!on.length) set(recommendedExtras(modules)); }} className={choice(on.length > 0)}>{T.recommended[lang]}</button>
      </div>
      {on.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1" role="group" aria-label={T.recommended[lang]}>
            {possible.map((e) => (
              <button key={e} type="button" aria-pressed={on.includes(e)} onClick={() => toggle(e)}
                className={`min-h-8 rounded-full border px-2.5 py-1 text-[11px] leading-tight transition-colors ${on.includes(e) ? "border-brand-teal-800 bg-brand-teal-50 font-medium text-brand-teal-800" : "border-gray-300 bg-white text-gray-600 hover:border-gray-400"}`}>
                <span aria-hidden>{on.includes(e) ? "✓ " : "+ "}</span>{EXTRA_TEXT[e][lang]}
              </button>
            ))}
          </div>
          {missing.length > 0 && <p className="text-[10px] leading-snug text-brand-amber-700">{T.noRoom[lang]} {missing.map((e) => EXTRA_TEXT[e][lang].toLowerCase()).join(", ")}.</p>}
          {(on.includes("deck") || on.includes("pergola")) && <p className="text-[10px] leading-snug text-gray-500">{T.roof[lang]}</p>}
        </>
      )}
    </div>
  );
}
