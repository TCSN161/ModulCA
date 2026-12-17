import Link from "next/link";
import { useTranslations } from "next-intl";
import Footer from "@/features/shared/components/Footer";
import { estimatedBuiltAreaM2, GRID_PITCH_M, rowLength } from "@/features/design/sharedWalls";
import { softwareAppSchema, jsonLdScript } from "@/shared/lib/schema";
import { FEATURED_USES, OTHER_USES } from "../uses";
import SiteHeader from "./SiteHeader";
import Hero from "./Hero";
import PlatformShots from "./PlatformShots";
import UseCard from "./UseCard";
import ContactSection from "./Contact";
import Faq from "./Faq";
import ProcessSteps from "./ProcessSteps";
import { PriceIncludes, Steps } from "./Sections";

/** 5.36: one shared wall between neighbours (2.75 m pitch): 3.00 · 5.75 × 3.00 · 5.75 × 5.75 m. */
const SIZES = [
  { modules: 1, cols: 1, rows: 1 },
  { modules: 2, cols: 2, rows: 1 },
  { modules: 4, cols: 2, rows: 2 },
].map((s) => ({ ...s, width: rowLength(s.cols), depth: rowLength(s.rows), area: estimatedBuiltAreaM2(s.modules) }));

export default function HomePage() {
  const t = useTranslations("showcase");

  return (
    <div className="flex min-h-screen flex-col bg-brand-bone-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(softwareAppSchema()) }} />
      <SiteHeader />

      <main className="flex-1">
        <Hero />
        <ProcessSteps />

        <section id="uses" className="scroll-mt-20 px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="mb-3 text-2xl font-bold tracking-heading text-brand-charcoal sm:text-3xl">{t("usesSection.title")}</h2>
            <p className="mb-10 max-w-2xl text-sm leading-relaxed text-brand-gray sm:text-base">{t("usesSection.subtitle")}</p>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURED_USES.map((u) => (
                <UseCard key={u.slug} use={u} />
              ))}
            </div>
            <h3 className="mb-4 mt-12 text-lg font-bold text-brand-charcoal">{t("usesSection.more")}</h3>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {OTHER_USES.map((u) => (
                <UseCard key={u.slug} use={u} />
              ))}
            </div>
            <p className="mt-6 text-xs leading-relaxed text-brand-gray">{t("route.disclaimer")} <Link href="/contact" className="underline">{t("route.disclaimerLink")}</Link></p>
          </div>
        </section>

        <PlatformShots />

        <section id="sizes" className="scroll-mt-20 bg-brand-bone-200 px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="mb-3 text-2xl font-bold tracking-heading text-brand-charcoal sm:text-3xl">{t("sizes.title")}</h2>
            <p className="mb-10 max-w-2xl text-sm leading-relaxed text-brand-gray sm:text-base">{t("sizes.subtitle")}</p>
            <div className="grid gap-4 sm:grid-cols-3">
              {SIZES.map((s) => (
                <div key={s.modules} className="flex flex-col rounded-[12px] border border-brand-bone-300 bg-white p-6">
                  <svg viewBox="-0.2 -0.2 6.4 6.4" className="mb-4 h-28 w-full" aria-hidden="true">
                    {Array.from({ length: s.modules }, (_, i) => (
                      <rect
                        key={i}
                        x={(6 - s.width) / 2 + (i % s.cols) * GRID_PITCH_M}
                        y={(6 - s.depth) / 2 + Math.floor(i / s.cols) * GRID_PITCH_M}
                        width={3}
                        height={3}
                        fill="#E5E8D8"
                        stroke="#56642B"
                        strokeWidth={0.08}
                      />
                    ))}
                  </svg>
                  <p className="text-2xl font-extrabold tracking-heading text-brand-charcoal">
                    {t("size.short", { width: s.width, depth: s.depth, area: s.area })}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-brand-gray">{t(`sizes.m${s.modules}`)}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 max-w-3xl text-xs leading-relaxed text-brand-gray">{t("sizes.note")}</p>
          </div>
        </section>

        <Steps />
        <PriceIncludes />
        <Faq />
        <ContactSection subject={t("contact.subjectGeneral")} />

        <section id="for-builders" className="scroll-mt-20 border-t border-brand-bone-300/60 px-4 py-16">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="mb-3 text-2xl font-bold tracking-heading text-brand-charcoal">{t("builders.title")}</h2>
            <p className="mb-6 text-sm leading-relaxed text-brand-gray sm:text-base">{t("builders.text")}</p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/project/demo/choose" className="btn-secondary justify-center px-6 py-3 text-center text-sm">
                {t("builders.demo")}
              </Link>
              <Link href="/pricing" className="btn-secondary justify-center px-6 py-3 text-center text-sm">
                {t("builders.plans")}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
