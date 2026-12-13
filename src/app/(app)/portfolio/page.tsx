/**
 * /portfolio — "Concepts". ModulCA has no built projects yet, so this lists the
 * concept uses (renders + plans from our modules) and says so. The earlier
 * showcase data (features/portfolio) presented invented projects as built.
 */
import Link from "next/link";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import Footer from "@/features/shared/components/Footer";
import SiteHeader from "@/features/showcase/components/SiteHeader";
import UseCard from "@/features/showcase/components/UseCard";
import ContactSection from "@/features/showcase/components/Contact";
import { USE_CASES } from "@/features/showcase/uses";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("showcase.concepts");
  return { title: t("metaTitle"), description: t("subtitle") };
}

export default function ConceptsPage() {
  const t = useTranslations("showcase");

  return (
    <div className="min-h-screen bg-brand-bone-100">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-3xl px-4 py-12 text-center sm:py-16">
          <p className="label-caps mb-3">{t("concepts.label")}</p>
          <h1 className="mb-4 text-3xl font-bold tracking-heading text-brand-charcoal md:text-4xl">{t("concepts.title")}</h1>
          <p className="text-base leading-relaxed text-brand-gray">{t("concepts.subtitle")}</p>
        </section>
        <section className="mx-auto max-w-6xl px-4 pb-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {USE_CASES.map((u) => (
              <UseCard key={u.slug} use={u} />
            ))}
          </div>
          <p className="mt-6 text-xs leading-relaxed text-brand-gray">{t("route.disclaimer")} <Link href="/contact" className="underline">{t("route.disclaimerLink")}</Link></p>
        </section>
        <ContactSection subject={t("contact.subjectGeneral")} />
      </main>
      <div className="md:hidden">
        <Footer />
      </div>
    </div>
  );
}
