"use client";

/**
 * Translations for the fixed texts of the project steps (Preview … Finalize).
 *
 * The English text stays in the component; `ui.<key>` in ro.json / nl.json
 * replaces it on screen. A text without an entry falls back to `data.*`
 * (useDataText) and then to itself, so labels typed by the user pass through.
 * `uiText.test.ts` checks that every tx("…") in the code has RO and NL.
 */
import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { dataKey, useDataText } from "./useDataText";

export function useUiText() {
  const t = useTranslations("ui");
  const data = useDataText();
  return useCallback(
    (text: string): string => {
      const key = dataKey(text);
      return key && t.has(key) ? (t.raw(key) as string) : data(text);
    },
    [t, data],
  );
}
