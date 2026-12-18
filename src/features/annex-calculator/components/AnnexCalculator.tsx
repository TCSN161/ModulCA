"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { COUNTY_CENTROIDS } from "@/features/express/countyCentroids";
import { ROUTE_STEPS_DISCLAIMER } from "@/features/design/permits/routeSteps";
import AnnexBuiltLink from "@/features/regularization/components/AnnexBuiltLink";
import { CALC_TYPES, MAX_MODULES, MIN_MODULES, calculate, eur, routeDocuments, type Place, type PriceRange } from "../calc";
import type { CalcKind } from "../projectPrices";
import { CALC_TEXT as T, DURATION, PROJECT_LABEL, fill, type Lang } from "../text";

const COUNTIES = Object.values(COUNTY_CENTROIDS)
  .map((c) => c.name)
  .sort((a, b) => a.localeCompare(b, "ro"));

const ROUTE_STYLE = {
  none: "border-emerald-200 bg-emerald-50 text-emerald-900",
  notification: "border-emerald-200 bg-emerald-50 text-emerald-900",
  ac: "border-sky-200 bg-sky-50 text-sky-900",
  unknown: "border-gray-200 bg-gray-50 text-gray-700",
} as const;

const card = "rounded-[16px] border border-brand-bone-300 bg-white p-5 sm:p-6";
const h2 = "text-lg font-bold tracking-heading text-brand-charcoal";
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition ${
    on ? "border-brand-olive-700 bg-brand-olive-700 text-white" : "border-brand-bone-300 bg-white text-brand-charcoal hover:border-brand-olive-700"
  }`;

/** "Cât costă anexa mea": 3 questions → price range, probable route, steps, documents. */
export default function AnnexCalculator({ lang }: { lang: Lang }) {
  const tr = useTranslations("permitRoute");
  const [kind, setKind] = useState<CalcKind>("summer-kitchen");
  const [place, setPlace] = useState<Place>("rural");
  const [county, setCounty] = useState("");
  const [modules, setModules] = useState(2);

  const r = useMemo(() => calculate({ kind, place, modules }), [kind, place, modules]);
  const span = (p: PriceRange) => `${eur(p.low, lang)} – ${eur(p.high, lang)}`;
  const projectEur = r.project.from ? fill(T.projectFrom[lang], { x: eur(r.project.eur, lang) }) : eur(r.project.eur, lang);
  const modulesLabel = modules === 1 ? T.module1[lang] : fill(T.modules[lang], { n: modules });
  const notes = r.route.notes.filter((n) => n !== "lowModuleHeight");
  const docs = routeDocuments(r.steps, lang);

  const about = fill(T.offerAbout[lang], {
    type: r.type.label[lang],
    modules: modulesLabel,
    place: (place === "rural" ? T.rural : T.urban)[lang].toLowerCase(),
    county: county ? `, ${county}` : "",
    project: projectEur,
    execution: span(r.execution),
  });
  const offerHref = `/contact?topic=price&about=${encodeURIComponent(about)}`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
      {/* ── the 3 questions ── */}
      <section className={`${card} space-y-6`} aria-label={T.title[lang]}>
        <fieldset>
          <legend className={h2}>{T.q1[lang]}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {CALC_TYPES.map((a) => (
              <button key={a.id} type="button" aria-pressed={kind === a.id} className={chip(kind === a.id)} onClick={() => setKind(a.id)}>
                {a.label[lang]}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={h2}>{T.q2[lang]}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["rural", "urban"] as const).map((p) => (
              <button key={p} type="button" aria-pressed={place === p} className={chip(place === p)} onClick={() => setPlace(p)}>
                {T[p][lang]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-brand-gray">{T.placeHint[lang]}</p>
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-xs font-semibold text-brand-gray">{T.county[lang]}</span>
            <select
              value={county}
              onChange={(e) => setCounty(e.target.value)}
              className="w-full rounded-md border border-brand-bone-300 bg-white px-2 py-1.5 text-sm focus:border-brand-olive-700 focus:outline-none"
            >
              <option value="">{T.countyNone[lang]}</option>
              {COUNTIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </fieldset>

        <fieldset>
          <legend className={h2}>{T.q3[lang]}</legend>
          <div className="mt-3 flex items-center gap-3">
            <input
              type="range"
              min={MIN_MODULES}
              max={MAX_MODULES}
              value={modules}
              onChange={(e) => setModules(Number(e.target.value))}
              aria-label={T.q3[lang]}
              className="w-full accent-brand-olive-700"
            />
            <span className="w-24 shrink-0 text-right text-sm font-semibold text-brand-charcoal">{modulesLabel}</span>
          </div>
          <p className="mt-1 text-sm text-brand-charcoal">
            {fill(T.area[lang], { min: r.clearM2.min.toLocaleString(lang), max: r.clearM2.max.toLocaleString(lang), gross: r.grossM2.toLocaleString(lang) })}
          </p>
          <p className="mt-1 text-xs text-brand-gray">{T.moduleHint[lang]}</p>
        </fieldset>
      </section>

      {/* ── the answer ── */}
      <div className="space-y-6" aria-live="polite">
        <section className={card}>
          <h2 className={h2}>{T.priceTitle[lang]}</h2>
          <div className="mt-4 border-l-4 border-brand-olive-700 pl-4">
            <h3 className="font-semibold text-brand-charcoal">{T.projectTitle[lang]}</h3>
            <p className="mt-1 text-2xl font-bold text-brand-olive-700">{projectEur}</p>
            <p className="mt-1 text-sm font-semibold text-brand-charcoal">{PROJECT_LABEL[r.project.route][lang]}</p>
            <p className="mt-1 text-sm text-brand-gray">{T.projectGets[lang]}</p>
            <p className="mt-1 text-xs text-brand-gray">
              {T.projectFees[lang]} {T.projectInstallations[lang]}
            </p>
          </div>
          <div className="mt-5 border-l-4 border-brand-bone-400 pl-4">
            <h3 className="font-semibold text-brand-charcoal">{T.executionTitle[lang]}</h3>
            <p className="mt-1 text-2xl font-bold text-brand-olive-700">≈ {span(r.execution)}</p>
            <p className="mt-1 text-sm font-semibold text-brand-charcoal">
              {fill(T.priceTypical[lang], { x: eur(r.execution.typical, lang) })}
            </p>
            <p className="mt-1 text-sm text-brand-gray">{T.executionText[lang]}</p>
            <p className="mt-1 text-xs text-brand-gray">{T.executionNote[lang]}</p>
          </div>
          <p className="mt-4 text-xs text-brand-gray">{T.priceExcludes[lang]}</p>
        </section>

        <section className={card}>
          <h2 className={h2}>{T.routeTitle[lang]}</h2>
          <div className={`mt-3 rounded-lg border px-4 py-3 ${ROUTE_STYLE[r.route.route]}`}>
            <p className="font-semibold">{tr(`route.${r.route.route}`)}</p>
            {r.route.reasons.map((x) => (
              <p key={x} className="mt-1 text-sm">{tr(`reason.${x}`)}</p>
            ))}
          </div>
          <p className="mt-3 text-sm text-brand-charcoal">
            {fill((r.lowModule ? T.heightLow : T.heightTall)[lang], { h: r.heightM.toLocaleString(lang) })}
          </p>
          {r.unnamedUse && <p className="mt-2 text-sm text-brand-charcoal">{T.unnamedUse[lang]}</p>}
          {r.routeAssumed && <p className="mt-2 text-sm text-brand-gray">{T.assumed[lang]}</p>}
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-brand-gray">
            {notes.map((n) => (
              <li key={n}>{tr(`note.${n}`)}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-brand-gray">{fill(T.articles[lang], { a: r.route.articles.join(", ") })}</p>
        </section>

        {r.stepKey && (
          <section className={card}>
            <h2 className={h2}>{T.durationTitle[lang]}</h2>
            <p className="mt-2 text-sm text-brand-charcoal">{DURATION[r.stepKey][lang]}</p>
            <p className="mt-1 text-xs text-brand-gray">{T.buildTime[lang]}</p>

            <h3 className="mt-5 font-semibold text-brand-charcoal">{T.stepsTitle[lang]}</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-brand-charcoal">
              {r.steps.map((s) => (
                <li key={s.id}>
                  {s.title[lang]}
                  {!s.required && <span className="text-brand-gray"> ({T.ifNeeded[lang]})</span>}
                  {s.deadline && <span className="block text-xs text-brand-gray">{s.deadline[lang]}</span>}
                </li>
              ))}
            </ol>

            {docs.length > 0 && (
              <>
                <h3 className="mt-5 font-semibold text-brand-charcoal">{T.docsTitle[lang]}</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-brand-charcoal">
                  {docs.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        <section className={card}>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/project/new?start=annex"
              className="rounded-full bg-brand-olive-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-olive-800"
            >
              {T.cta3d[lang]}
            </Link>
            <Link
              href={offerHref}
              className="rounded-full border border-brand-olive-700 bg-white px-5 py-2.5 text-sm font-semibold text-brand-olive-700 hover:bg-brand-olive-50"
            >
              {T.ctaOffer[lang]}
            </Link>
          </div>
          <p className="mt-2 text-xs text-brand-gray">{T.ctaNote[lang]}</p>
          <p className="mt-4 text-xs text-brand-gray">{T.disclaimer[lang]}</p>
          <p className="mt-1 text-xs text-brand-gray">{ROUTE_STEPS_DISCLAIMER[lang]}</p>
        </section>

        <AnnexBuiltLink lang={lang} />
      </div>
    </div>
  );
}
