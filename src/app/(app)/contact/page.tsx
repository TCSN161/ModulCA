import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import Footer from "@/features/shared/components/Footer";
import SiteHeader from "@/features/showcase/components/SiteHeader";
import ContactForm from "@/features/leads/components/ContactForm";
import NewsletterForm from "@/features/leads/components/NewsletterForm";
import { LEADS_UI as T } from "@/features/leads/i18n";
import { LEAD_TOPICS, type LeadTopic } from "@/features/leads/schema";
import { COMPANY } from "@/shared/config/company";
import { SITE_URL } from "@/shared/lib/schema";

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await getLocale()) as Locale;
  return {
    title: T.metaTitle[lang],
    description: T.metaDescription[lang],
    alternates: { canonical: `${SITE_URL}/contact` },
  };
}

/** 6.05 — /contact (also the public support URL). ?topic=<LeadTopic>&about=<text> prefill the form. */
export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const lang = (await getLocale()) as Locale;
  const q = await searchParams;
  const topic: LeadTopic = LEAD_TOPICS.find((k) => k === q.topic) ?? "annex";
  const about = typeof q.about === "string" && q.about ? `${q.about.slice(0, 200)}\n\n` : "";

  return (
    <div className="min-h-screen bg-brand-bone-100">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <h1 className="text-3xl font-bold tracking-heading text-brand-charcoal">{T.title[lang]}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-brand-gray sm:text-base">{T.intro[lang]}</p>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
          <section className="rounded-[16px] border border-brand-bone-300 bg-white p-5 sm:p-8">
            <ContactForm initialTopic={topic} initialMessage={about} />
          </section>
          <aside className="space-y-6">
            <section className="rounded-[16px] border border-brand-bone-300 bg-white p-5">
              <p className="text-sm font-semibold text-brand-charcoal">{T.replyTime[lang]}</p>
              <p className="mt-2 text-sm text-brand-gray">
                {T.directEmail[lang]}{" "}
                <a href={`mailto:${COMPANY.contact.email}`} className="font-semibold text-brand-olive-700 underline">{COMPANY.contact.email}</a>
              </p>
            </section>
            <section id="newsletter" className="scroll-mt-20 rounded-[16px] border border-brand-bone-300 bg-white p-5">
              <h2 className="text-lg font-bold tracking-heading text-brand-charcoal">{T.newsTitle[lang]}</h2>
              <p className="mb-4 mt-1 text-sm text-brand-gray">{T.newsText[lang]}</p>
              <NewsletterForm />
            </section>
          </aside>
        </div>
      </main>
      <div className="md:hidden"><Footer /></div>
    </div>
  );
}
