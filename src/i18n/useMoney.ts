"use client";

/**
 * Amounts and numbers in the reader's language: "12.420 €" (RO), "€ 12.420" (NL), "€12,420" (EN).
 * The locale comes from next-intl, the same on the server and in the browser (see BUG-ST20 in format.ts).
 */
import { useMemo } from "react";
import { useLocale } from "next-intl";
import { formatNumber } from "@/shared/lib/format";

const TAG: Record<string, string> = { ro: "ro-RO", en: "en-US", nl: "nl-NL" };
const tagOf = (locale: string) => TAG[locale] ?? "en-US";

/** Whole amounts without decimals, the others with two. */
export function eurText(n: number, locale: string): string {
  const v = Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  const digits = Number.isInteger(v) ? 0 : 2;
  return new Intl.NumberFormat(tagOf(locale), {
    style: "currency",
    currency: "EUR",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v);
}

export function useMoney() {
  const locale = useLocale();
  return useMemo(
    () => ({
      eur: (n: number) => eurText(n, locale),
      num: (n: number) => formatNumber(n, tagOf(locale)),
    }),
    [locale],
  );
}
