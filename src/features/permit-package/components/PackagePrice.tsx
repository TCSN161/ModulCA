/**
 * Price block of the package page (rule of 18 Dec 2026). P2: one price, all
 * ModulCA's. P3: ModulCA's part (paid here) + the signatures (estimate, billed
 * directly by the architect and engineer) + total. No struck-through price and
 * no percentage: the full price was never charged. Numbers come from the quote.
 */
import type { UiLocale } from "@/features/design/rules/uiText";
import { SALES_UI, SALES_UI_P3 } from "../sales/i18n";
import type { PackageQuote } from "../sales/pricing";

/** "99 €" (narrowSymbol: Romanian would print "99 EUR" otherwise). */
export const money = (cents: number, lang: string) =>
  new Intl.NumberFormat(lang === "en" ? "en-IE" : lang === "nl" ? "nl-NL" : "ro-RO", {
    style: "currency", currency: "EUR", currencyDisplay: "narrowSymbol", minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);

const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

export default function PackagePrice({ quote, lang }: { quote: PackageQuote; lang: UiLocale }) {
  const vars = { n: quote.launchBuyers, price: money(quote.partCents, lang), full: money(quote.fullCents, lang) };
  const note = quote.launch ? SALES_UI.launchNote : quote.premiumDiscount ? SALES_UI.premiumNote : null;
  const credit = quote.creditCents ?? 0;
  const signatures = quote.signaturesCents ?? 0;
  const approx = (cents: number) => `${SALES_UI_P3.approx[lang]} ${money(cents, lang)}`;
  const noteLine = note && (
    <p className="text-sm text-gray-700" data-testid="price-note">
      {fill(note[lang], vars)}{quote.launch && ` ${fill(SALES_UI.launchLeft[lang], { n: quote.launchLeft })}`}
    </p>
  );
  const row = "flex items-baseline justify-between gap-4";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xs uppercase tracking-wide text-gray-500">{(signatures ? SALES_UI_P3.payNow : SALES_UI.price)[lang]}</span>
        <span className="text-2xl font-bold text-gray-900" data-testid="p2-price">{money(quote.amountCents, lang)}</span>
        <span className="text-xs text-gray-600">{SALES_UI.group[lang]}: {quote.group}</span>
      </div>

      {signatures > 0 && (
        <div className="space-y-1 rounded-lg bg-gray-50 p-3 text-sm text-gray-700" data-testid="p3-breakdown">
          <div className={row}>
            <span>{SALES_UI_P3.ourPart[lang]}</span>
            <span className="whitespace-nowrap font-semibold">{money(quote.partCents, lang)}</span>
          </div>
          {noteLine}
          {credit > 0 && (
            <div className={row} data-testid="p3-credit">
              <span>{SALES_UI_P3.credit[lang]}</span>
              <span className="whitespace-nowrap font-semibold">−{money(credit, lang)}</span>
            </div>
          )}
          <div className={row} data-testid="p3-signatures">
            <span>{SALES_UI_P3.signatures[lang]}</span>
            <span className="whitespace-nowrap font-semibold">{approx(signatures)}</span>
          </div>
          <div className={`${row} border-t border-gray-200 pt-1 font-bold text-gray-900`} data-testid="p3-total">
            <span>{SALES_UI_P3.total[lang]}</span>
            <span className="whitespace-nowrap">{approx(quote.amountCents + signatures)}</span>
          </div>
        </div>
      )}

      {!signatures && noteLine}
    </div>
  );
}
