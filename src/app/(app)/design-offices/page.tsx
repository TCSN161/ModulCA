import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import Footer from "@/features/shared/components/Footer";
import SiteHeader from "@/features/showcase/components/SiteHeader";
import OfficeForm from "@/features/offices/components/OfficeForm";
import { OFFICES_UI as T } from "@/features/offices/i18n";
import { getTierConfig } from "@/features/auth/types";
import { SITE_URL } from "@/shared/lib/schema";

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await getLocale()) as Locale;
  return {
    title: T.metaTitle[lang],
    description: T.metaDescription[lang],
    alternates: { canonical: `${SITE_URL}/design-offices` },
  };
}

/** €49.99 / €149.90 — same format as the pricing page. */
const eur = (n: number) => `€${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Offer for small design offices (competitor analysis 17 Dec 2026, action 10). Prices and limits read from ACCOUNT_TIERS. */
export default async function DesignOfficesPage() {
  const lang = (await getLocale()) as Locale;
  const plans = (["architect", "constructor"] as const).map((id) => {
    const tier = getTierConfig(id);
    return { id, tier, label: lang === "ro" ? tier.labelRo : tier.label, forText: id === "architect" ? T.architectFor : T.constructorFor };
  });
  const planLabels = { architect: plans[0].label, constructor: plans[1].label };

  return (
    <div className="min-h-screen bg-brand-bone-100">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-label text-brand-amber-600">{T.kicker[lang]}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-heading text-brand-charcoal sm:text-4xl">{T.title[lang]}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-brand-gray sm:text-base">{T.intro[lang]}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#office-form" className="btn-primary min-h-[44px]">{T.ctaForm[lang]}</a>
          <Link href="/pricing" className="inline-flex min-h-[44px] items-center rounded-lg border border-brand-bone-300 bg-white px-4 text-sm font-semibold text-brand-charcoal hover:border-brand-teal-800">
            {T.ctaPricing[lang]}
          </Link>
        </div>

        <section className="mt-12">
          <h2 className="text-xl font-bold tracking-heading text-brand-charcoal">{T.whatTitle[lang]}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {T.what.map((w) => (
              <div key={w.title.en} className="rounded-[16px] border border-brand-bone-300 bg-white p-5">
                <h3 className="font-semibold text-brand-charcoal">{w.title[lang]}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-brand-gray">{w.text[lang]}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-[16px] border border-brand-teal-800/20 bg-brand-teal-800/5 p-5 sm:p-6">
          <h2 className="font-bold text-brand-teal-800">{T.signTitle[lang]}</h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-brand-charcoal">{T.signText[lang]}</p>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-bold tracking-heading text-brand-charcoal">{T.plansTitle[lang]}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {plans.map(({ id, tier, label, forText }) => (
              <div key={id} className="rounded-[16px] border border-brand-bone-300 bg-white p-5" data-testid={`office-plan-${id}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-lg font-bold" style={{ color: tier.color }}>{label}</h3>
                  {tier.priceMonthly != null && (
                    <p className="text-lg font-bold text-brand-charcoal">
                      {eur(tier.priceMonthly)}<span className="text-xs font-normal text-brand-gray">{T.perMonth[lang]}</span>
                    </p>
                  )}
                </div>
                <p className="mt-1 text-sm text-brand-gray">{forText[lang]}</p>
                <ul className="mt-3 space-y-1 text-sm text-brand-charcoal">
                  <li>{tier.features.maxModules} {T.modules[lang]}</li>
                  <li>
                    {tier.features.aiRendersPerMonth === -1 ? T.unlimited[lang] : tier.features.aiRendersPerMonth} {T.images[lang]}
                  </li>
                  {tier.features.maxProjects === -1 && <li>{T.projectsUnlimited[lang]}</li>}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-brand-gray">
            <Link href="/pricing" className="font-semibold text-brand-olive-700 underline">{T.plansMore[lang]}</Link>
          </p>
        </section>

        <section id="office-form" className="mt-12 scroll-mt-20 rounded-[16px] border border-brand-bone-300 bg-white p-5 sm:p-8">
          <h2 className="text-xl font-bold tracking-heading text-brand-charcoal">{T.formTitle[lang]}</h2>
          <p className="mb-5 mt-1 text-sm text-brand-gray">{T.formText[lang]}</p>
          <OfficeForm planLabels={planLabels} />
        </section>
      </main>
      <div className="md:hidden"><Footer /></div>
    </div>
  );
}
