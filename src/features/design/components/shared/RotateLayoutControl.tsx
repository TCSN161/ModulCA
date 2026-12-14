"use client";

/**
 * Turn the selected room's furniture by 90° or mirror it (Configure and Visualize). Shows
 * the better-fitting turn as a suggestion; it is applied only on click.
 */
import { useDeferredValue, useMemo } from "react";
import { useLocale } from "next-intl";
import { useModuleText } from "@/i18n/useModuleText";
import { useDesignStore, type ModuleConfig } from "../../store";
import { addRotation, normalizeRotation, type LayoutRotation } from "../../layoutRotation";
import { suggestRotation } from "../../rules/suggestRotation";
import { ROTATE_UI, uiLocale } from "../../rules/uiText";

export default function RotateLayoutControl({ module }: { module: ModuleConfig }) {
  const { roomLabel } = useModuleText();
  const lang = uiLocale(useLocale());
  const updateModuleConfig = useDesignStore((s) => s.updateModuleConfig);
  const rotation = normalizeRotation(module.layoutRotation);
  // Four rule checks: let them lag a frame while a piece is dragged
  const deferred = useDeferredValue(module);
  const suggestion = useMemo(() => suggestRotation(deferred), [deferred]);

  const turnTo = (layoutRotation: LayoutRotation) =>
    updateModuleConfig(module.row, module.col, { layoutRotation });

  return (
    <div className="flex max-w-full flex-col items-center gap-1" data-testid="rotate-layout">
      <div className="flex items-stretch gap-1">
      <button
        type="button"
        onClick={() => turnTo(addRotation(rotation, 90))}
        title={ROTATE_UI.hint[lang]}
        className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs font-semibold text-brand-teal-800 shadow-sm transition-colors hover:border-brand-teal-800"
      >
        <span aria-hidden className="text-base leading-none">↻</span>
        <span>{ROTATE_UI.button[lang]} · {roomLabel(module.moduleType, module.label)}</span>
        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500" data-testid="rotate-angle">
          {rotation}°
        </span>
      </button>
      <button
        type="button"
        onClick={() => updateModuleConfig(module.row, module.col, { layoutMirrored: !module.layoutMirrored })}
        title={ROTATE_UI.mirrorHint[lang]}
        aria-pressed={!!module.layoutMirrored}
        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold text-brand-teal-800 shadow-sm transition-colors hover:border-brand-teal-800 ${module.layoutMirrored ? "border-brand-amber-500 bg-brand-amber-50" : "border-gray-200 bg-white/95"}`}
        data-testid="mirror-layout"
      >
        <span aria-hidden className="text-base leading-none">⇋</span>
        <span>{ROTATE_UI.mirror[lang]}</span>
      </button>
      </div>
      {suggestion !== null && (
        <div className="flex items-center gap-2 rounded-lg border border-brand-amber-300 bg-brand-amber-50 px-2.5 py-1.5 text-[11px] text-brand-amber-700 shadow-sm" data-testid="rotate-suggestion">
          <span>{ROTATE_UI.suggestion[lang].replace("{angle}", `${suggestion}°`)}</span>
          <button type="button" onClick={() => turnTo(suggestion)} className="font-bold underline">
            {ROTATE_UI.apply[lang]}
          </button>
        </div>
      )}
    </div>
  );
}
