"use client";

/** 1.08: "Include people" with the scene that will be drawn and a way to get another one. */
import { useLocale } from "next-intl";
import { useUiText } from "@/i18n/useUiText";
import { uiLocale } from "../../rules/uiText";
import type { LifeScene } from "./renderLife";

const NEXT = { ro: "Altă scenă", en: "Another scene", nl: "Andere scène" };
const NONE = { ro: "Camera aceasta arată mai bine fără oameni.", en: "This room looks better without people.", nl: "Deze kamer is mooier zonder mensen." };

export default function PeopleChoice({ on, onToggle, scene, onNext }: {
  on: boolean;
  onToggle: () => void;
  /** null = no scene fits this picture. */
  scene: LifeScene | null;
  /** Missing = only one scene fits. */
  onNext?: () => void;
}) {
  const tx = useUiText();
  const lang = uiLocale(useLocale());
  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2" data-testid="people-choice">
      <label className="flex cursor-pointer items-center justify-between">
        <span className="text-xs text-gray-700">{tx("Include People")}</span>
        <button type="button" role="switch" aria-checked={on} onClick={onToggle}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${on ? "bg-brand-amber-500" : "bg-gray-300"}`}>
          <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : "translate-x-0.5"}`} />
        </button>
      </label>
      {on && (
        <div className="mt-1 flex items-start justify-between gap-2 text-[11px] leading-snug text-gray-600">
          <span>{scene ? scene.label[lang] : NONE[lang]}</span>
          {scene && onNext && (
            <button type="button" onClick={onNext} className="shrink-0 font-medium text-brand-teal-800 underline">{NEXT[lang]}</button>
          )}
        </div>
      )}
    </div>
  );
}
