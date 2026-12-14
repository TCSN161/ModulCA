"use client";

import { useLocale } from "next-intl";
import { useDesignStore, type ModuleConfig } from "../../store";
import { FINISH_LEVELS } from "@/shared/types";
import { useMoney } from "@/i18n/useMoney";
import { getPreset } from "../../layouts";
import { uiLocale } from "../../rules/uiText";
import { TERRACE_TEXT, isCoveredTerrace, isGrill, isTerrace } from "../../terraceRoof";

/** Terrace only: with or without a roof (terraceRoof.ts). */
export default function TerraceRoofPicker({ mod }: { mod: ModuleConfig }) {
  const updateModuleConfig = useDesignStore((s) => s.updateModuleConfig);
  const finishLevel = useDesignStore((s) => s.finishLevel);
  const { eur } = useMoney();
  const lang = uiLocale(useLocale());
  if (!isTerrace(mod.moduleType)) return null;

  const finish = FINISH_LEVELS.find((f) => f.id === finishLevel) ?? FINISH_LEVELS[1];
  const covered = isCoveredTerrace(mod);
  const hasGrill = !!getPreset(mod.moduleType, mod.layoutPreset)?.furniture.some((f) => isGrill(f.label));
  return (
    <div className="mb-5" data-testid="terrace-roof-picker">
      <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">{TERRACE_TEXT.label[lang]}</h4>
      <div className="space-y-1.5" role="radiogroup" aria-label={TERRACE_TEXT.label[lang]}>
        {([false, true] as const).map((roof) => (
          <button
            key={String(roof)}
            type="button"
            role="radio"
            aria-checked={covered === roof}
            onClick={() => updateModuleConfig(mod.row, mod.col, { terraceRoof: roof || undefined })}
            className={`flex w-full items-center justify-between rounded-lg border-2 px-3 py-2 text-left text-xs transition-all ${
              covered === roof ? "border-brand-amber-500 bg-brand-amber-50 text-brand-teal-800" : "border-gray-100 bg-white text-gray-600 hover:border-gray-200"
            }`}
          >
            <span>
              <span className="block font-semibold">{TERRACE_TEXT[roof ? "covered" : "open"][lang]}</span>
              <span className="block text-[11px] text-gray-500">{TERRACE_TEXT[roof ? "coveredAbout" : "openAbout"][lang]}</span>
            </span>
            <span className="ml-2 shrink-0 font-semibold">{eur(roof ? finish.terraceCovered : finish.terraceOpen)}</span>
          </button>
        ))}
      </div>
      {covered && hasGrill && (
        <p className="mt-1.5 text-[11px] font-semibold text-brand-teal-800" data-testid="terrace-grill-note">{TERRACE_TEXT.grill[lang]}</p>
      )}
      <p className="mt-1.5 text-[11px] leading-snug text-gray-500">{TERRACE_TEXT.area[lang]}</p>
    </div>
  );
}
