import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { CALC_TEXT } from "@/features/annex-calculator/text";
import Footer from "@/features/shared/components/Footer";
import SiteHeader from "@/features/showcase/components/SiteHeader";
import RegularizationForm from "@/features/regularization/components/RegularizationForm";
import { REGULARIZATION_UI as T } from "@/features/regularization/i18n";
import AnnexCalculatorLink from "@/features/annex-calculator/components/AnnexCalculatorLink";
import { SITE_URL } from "@/shared/lib/schema";

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await getLocale()) as Locale;
  return {
    title: T.metaTitle[lang],
    description: T.metaDescription[lang],
    alternates: { canonical: `${SITE_URL}/anexa-construita` },
  };
}

/** Waiting list for annexes already built without papers (approved 17 Dec 2026). A list, not a service: no prices, no dates. */
export default async function AnnexBuiltPage() {
  const lang = (await getLocale()) as Locale;

  return (
    <div className="min-h-screen bg-brand-bone-100">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-label text-brand-amber-600">{T.kicker[lang]}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-heading text-brand-charcoal sm:text-4xl">{T.title[lang]}</h1>
        <p className="mt-3 text-sm leading-relaxed text-brand-gray sm:text-base">{T.intro[lang]}</p>
        <div className="mt-6">
          <a href="#regularization-form" className="btn-primary min-h-[44px]">{T.ctaForm[lang]}</a>
        </div>

        <section className="mt-10 rounded-[16px] border border-brand-bone-300 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold tracking-heading text-brand-charcoal">{T.lawTitle[lang]}</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-brand-charcoal">
            {T.law.map((l) => (
              <li key={l.en} className="flex gap-2">
                <span aria-hidden="true" className="text-brand-teal-800">•</span>
                <span>{l[lang]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-brand-gray">{T.lawNote[lang]}</p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold tracking-heading text-brand-charcoal">{T.stepsTitle[lang]}</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {T.steps.map((s, i) => (
              <li key={s.en} className="rounded-[16px] border border-brand-bone-300 bg-white p-5">
                <span className="text-2xl font-bold text-brand-amber-600">{i + 1}</span>
                <p className="mt-1 text-sm leading-relaxed text-brand-charcoal">{s[lang]}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-8 rounded-[16px] border border-brand-teal-800/20 bg-brand-teal-800/5 p-5 sm:p-6">
          <h2 className="font-bold text-brand-teal-800">{T.honestTitle[lang]}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-brand-charcoal">{T.honestText[lang]}</p>
        </section>

        <section id="regularization-form" className="mt-10 scroll-mt-20 rounded-[16px] border border-brand-bone-300 bg-white p-5 sm:p-8">
          <h2 className="text-xl font-bold tracking-heading text-brand-charcoal">{T.formTitle[lang]}</h2>
          <p className="mb-5 mt-1 text-sm text-brand-gray">{T.formText[lang]}</p>
          <RegularizationForm />
        </section>

        <div className="mt-8">
          <p className="mb-3 text-sm text-brand-gray">{CALC_TEXT.linkIntro[lang]}</p>
          <AnnexCalculatorLink lang={lang} />
        </div>
      </main>
      <div className="md:hidden"><Footer /></div>
    </div>
  );
}
