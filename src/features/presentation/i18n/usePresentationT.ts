"use client";

/** Presentation translator for React: loads the catalogue texts of the locale in the background (8.05). */
import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/i18n/config";
import { loadDataText, type DataText } from "./dataText";
import { presentationT, type PresentationT } from "./index";

export function usePresentationT(locale: Locale): PresentationT {
  const [loaded, setLoaded] = useState<{ locale: Locale; data: DataText } | null>(null);
  useEffect(() => {
    let alive = true;
    loadDataText(locale).then((data) => { if (alive) setLoaded({ locale, data }); }).catch(() => { /* English names stay */ });
    return () => { alive = false; };
  }, [locale]);
  const data = loaded?.locale === locale ? loaded.data : undefined;
  return useMemo(() => presentationT(locale, data), [locale, data]);
}
