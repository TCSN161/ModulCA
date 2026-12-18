"use client";

/**
 * 5.37: the one-screen annex configurator. Choices on the left (a drawer on
 * phones), the 3D model in the middle, price and likely permit route always at
 * the bottom. Nothing is saved and no account is needed (saving comes in PR 3).
 */
import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import LanguageSwitcher from "@/features/shared/components/LanguageSwitcher";
import { uiLocale } from "@/features/design/rules/uiText";
import type { PermitRoute } from "@/features/design/permits/route";
import { buildChoice, priceOf, startChoice, type Choice } from "../build";
import { ROUTE_SHORT, UI, simplerText, whyText } from "../i18n";
import { START_SITE, routeOf, simplerChoice, type Site } from "../route";
import ChoicePanel from "./ChoicePanel";
import DetailsDialog from "./DetailsDialog";
import ModelView from "./ModelView";
import SummaryBar, { type Topic } from "./SummaryBar";

const noSubscribe = () => () => {};

export default function ConfiguratorPage({ use }: { use?: string }) {
  const lang = uiLocale(useLocale());
  const tUse = useTranslations("showcase.uses");
  // A tap before the page is interactive would tick the native radio without changing the state,
  // and a second tap on it would then do nothing: the choices wait for hydration.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [choice, setChoice] = useState<Choice>(() => startChoice(use));
  const [site, setSite] = useState<Site>(START_SITE);
  const [topic, setTopic] = useState<Topic | null>(null);
  /** Route before the last change, when that change moved it. */
  const [movedFrom, setMovedFrom] = useState<PermitRoute | null>(null);

  const modules = useMemo(() => buildChoice(choice), [choice]);
  const cost = useMemo(() => priceOf(choice), [choice]);
  const route = useMemo(() => routeOf(choice, site), [choice, site]);
  const simpler = useMemo(() => simplerChoice(choice, site), [choice, site]);

  const update = (next: Choice, nextSite: Site) => {
    setMovedFrom(routeOf(next, nextSite).route === route.route ? null : route.route);
    setChoice(next);
    setSite(nextSite);
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-brand-bone-100 text-brand-charcoal">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-brand-bone-300 px-4">
        <div className="flex min-w-0 items-baseline gap-3">
          <Link href="/" className="text-lg font-bold tracking-heading">Modul<span className="text-brand-olive-700">CA</span></Link>
          <h1 className="truncate text-sm font-semibold text-brand-gray">{UI.title[lang]}</h1>
          <span className="hidden rounded bg-brand-bone-200 px-1.5 py-0.5 text-[11px] font-semibold text-brand-gray sm:inline">{UI.draft[lang]}</span>
        </div>
        <LanguageSwitcher />
      </header>

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row-reverse">
        <div className="relative min-h-0 flex-1">
          <ModelView modules={modules} lang={lang} label={tUse(`${choice.use}.name`)} />
          <div aria-live="polite" className="pointer-events-none absolute inset-x-2 bottom-7 flex justify-center">
            {movedFrom && (
              <div className="pointer-events-auto flex max-w-xl items-start gap-3 rounded-[12px] border border-brand-bone-300 bg-white px-3 py-2 text-xs leading-snug shadow-subtle lg:p-3 lg:text-[13px]" data-testid="route-changed">
                <p>
                  <strong>{UI.routeChanged[lang]}: {ROUTE_SHORT[movedFrom][lang]} → {ROUTE_SHORT[route.route][lang]}</strong>
                  {/* on phones the reason is right below, in the bottom bar: spoken here, not shown twice */}
                  <span className="max-lg:sr-only">{" ("}{whyText(route.why, { h: route.heightM, a: route.areaM2 }, lang)}{")"}</span>.
                  {simpler && (
                    <>{" "}{simplerText(simpler, lang)}{" "}
                      <button type="button" onClick={() => update(simpler.choice, site)} className="font-semibold text-brand-olive-700 underline">{UI.simplerApply[lang]}</button>
                    </>
                  )}
                </p>
                <button type="button" onClick={() => setMovedFrom(null)} aria-label={UI.close[lang]} className="-m-2 flex h-9 w-9 shrink-0 items-center justify-center text-lg text-brand-gray">×</button>
              </div>
            )}
          </div>
        </div>
        <aside className="shrink-0 bg-brand-bone-100 lg:h-full lg:w-[360px] lg:border-r lg:border-brand-bone-300" aria-label={UI.groups[lang]} inert={!ready}>
          <ChoicePanel
            lang={lang} choice={choice} site={site} layoutId={modules[0].layoutPreset} simpler={simpler}
            onChoice={(c) => update(c, site)} onSite={(s) => update(choice, s)}
          />
        </aside>
      </main>

      <SummaryBar lang={lang} total={cost.grandTotal} route={route} onOpen={setTopic} />
      {topic && <DetailsDialog
        key={topic} topic={topic} lang={lang} cost={cost} route={route} simpler={simpler} sunk={choice.height === "sunk"}
        onSimpler={() => { if (simpler) update(simpler.choice, site); setTopic(null); }} onClose={() => setTopic(null)}
      />}
    </div>
  );
}
