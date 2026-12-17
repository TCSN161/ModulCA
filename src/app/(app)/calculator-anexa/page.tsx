import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import SiteHeader from "@/features/showcase/components/SiteHeader";
import Footer from "@/features/shared/components/Footer";
import AnnexCalculator from "@/features/annex-calculator/components/AnnexCalculator";
import { CALC_TEXT as T } from "@/features/annex-calculator/text";
import { uiLocale } from "@/features/design/rules/uiText";
import { SITE_URL } from "@/shared/lib/schema";

export async function generateMetadata(): Promise<Metadata> {
  const lang = uiLocale(await getLocale());
  return {
    title: T.metaTitle[lang],
    description: T.metaDescription[lang],
    alternates: { canonical: `${SITE_URL}/calculator-anexa` },
  };
}

/** "Cât costă anexa mea" — public calculator, no account (competitor analysis 17 Dec 2026, action 1). */
export default async function AnnexCalculatorPage() {
  const lang = uiLocale(await getLocale());
  return (
    <div className="min-h-screen bg-brand-bone-100">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <h1 className="text-3xl font-bold tracking-heading text-brand-charcoal">{T.title[lang]}</h1>
        <p className="mb-8 mt-2 max-w-2xl text-sm leading-relaxed text-brand-gray sm:text-base">{T.intro[lang]}</p>
        <AnnexCalculator lang={lang} />
      </main>
      <div className="md:hidden"><Footer /></div>
    </div>
  );
}
