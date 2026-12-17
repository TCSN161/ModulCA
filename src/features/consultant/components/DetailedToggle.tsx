"use client";

import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";

type T = Record<Locale, string>;

/** 17 Dec 2026: cheap model by default, stronger model only on request (RO + EN + NL). */
export const DETAILED_TEXT: Record<"label" | "hint" | "capped", T> = {
  label: { ro: "Analiză detaliată", en: "Detailed analysis", nl: "Gedetailleerde analyse" },
  hint: {
    ro: "Model mai puternic, pentru întrebări complexe (autorizații, structură). Răspunde mai lent.",
    en: "Stronger model for complex questions (permits, structure). Answers more slowly.",
    nl: "Sterker model voor complexe vragen (vergunningen, constructie). Antwoordt trager.",
  },
  capped: {
    ro: "Ai atins bugetul AI al lunii: răspunsurile vin acum de la modelul rapid. Se resetează pe 1 ale lunii.",
    en: "You have reached this month's AI budget: answers now come from the fast model. It resets on the 1st.",
    nl: "Je hebt het AI-budget van deze maand bereikt: antwoorden komen nu van het snelle model. Het wordt op de 1e gereset.",
  },
};

export function useDetailedText(): { label: string; hint: string; capped: string } {
  const lang = (useLocale() as Locale) || "en";
  const pick = (t: T) => t[lang] ?? t.en;
  return { label: pick(DETAILED_TEXT.label), hint: pick(DETAILED_TEXT.hint), capped: pick(DETAILED_TEXT.capped) };
}

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
  capped: boolean;
}

/** Shown to paid plans only. When the budget is reached the toggle is off and a note explains why. */
export default function DetailedToggle({ checked, onChange, capped }: Props) {
  const t = useDetailedText();
  return (
    <div className="max-w-3xl mx-auto mb-2 flex flex-col gap-1">
      <label className="inline-flex items-center gap-2 text-xs text-brand-gray cursor-pointer select-none" title={t.hint}>
        <input
          type="checkbox"
          checked={checked && !capped}
          disabled={capped}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 rounded border-brand-bone-300 text-brand-olive-700 focus:ring-brand-olive-500 disabled:opacity-40"
        />
        <span className="font-semibold">{t.label}</span>
        <span className="hidden md:inline text-brand-gray/60">— {t.hint}</span>
      </label>
      {capped && <p className="text-[11px] text-brand-amber-700">{t.capped}</p>}
    </div>
  );
}
