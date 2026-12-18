"use client";

/** 5.37: price and likely route, always on screen; each opens its explanation. */
import { ROUTE_SHORT, UI, euro, whyText, type Lang } from "../i18n";
import type { RouteView } from "../route";

export type Topic = "price" | "route";

export default function SummaryBar({ lang, total, route, onOpen }: { lang: Lang; total: number; route: RouteView; onOpen: (t: Topic) => void }) {
  const item = "flex min-h-[60px] flex-col justify-center px-4 py-2 text-left hover:bg-brand-bone-200 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-olive-700";
  const label = "text-[11px] font-semibold text-brand-gray";
  return (
    <div className="grid shrink-0 grid-cols-[auto_1fr] divide-x divide-brand-bone-300 border-t border-brand-bone-300 bg-white pb-[env(safe-area-inset-bottom)] lg:grid-cols-[360px_1fr]" data-testid="configurator-summary">
      <button type="button" onClick={() => onOpen("price")} className={item} aria-haspopup="dialog">
        <span className={label}>{UI.price[lang]}</span>
        <span className="whitespace-nowrap text-xl font-extrabold tracking-heading text-brand-charcoal lg:text-2xl" data-testid="configurator-price">≈ {euro(total, lang)}</span>
        <span className="text-[11px] font-semibold text-brand-olive-700 underline">{UI.details[lang]}</span>
      </button>
      <button type="button" onClick={() => onOpen("route")} className={item} aria-haspopup="dialog">
        <span className={label}>{UI.route[lang]}</span>
        <span className={`text-sm font-bold leading-tight lg:text-lg ${route.route === "none" ? "text-brand-olive-700" : "text-brand-charcoal"}`} data-testid="configurator-route">{ROUTE_SHORT[route.route][lang]}</span>
        <span className="text-[11px] leading-snug text-brand-gray lg:text-xs">
          {whyText(route.why, { h: route.heightM, a: route.areaM2 }, lang)}{" · "}
          <span className="font-semibold text-brand-olive-700 underline">{UI.details[lang]}</span>
        </span>
      </button>
    </div>
  );
}
