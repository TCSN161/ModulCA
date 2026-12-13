/**
 * 8.05: translations of catalogue data (styles, materials, products) for the
 * presentation. The app shows them with useDataText(); the presentation has its
 * own language switch and a PDF outside the React tree, so it loads the same
 * `data` messages for its own locale, on demand (English is the source text).
 */
import type { Locale } from "@/i18n/config";
import { dataKey } from "@/i18n/useDataText";

export type DataText = Record<string, string>;

export async function loadDataText(locale: Locale): Promise<DataText> {
  if (locale === "ro") return (await import("@/i18n/messages/ro.json")).default.data;
  if (locale === "nl") return (await import("@/i18n/messages/nl.json")).default.data;
  return {};
}

/** The text in the presentation's language, first letter as in the original; unknown text (typed by the user) unchanged. */
export function dataText(data: DataText, text: string): string {
  const hit = data[dataKey(text)];
  if (!hit) return text;
  const first = text[0];
  return first && first !== first.toLowerCase() ? hit[0].toLocaleUpperCase() + hit.slice(1) : hit;
}
