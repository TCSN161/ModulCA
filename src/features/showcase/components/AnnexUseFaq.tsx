import Link from "next/link";
import { useTranslations } from "next-intl";
import { ANNEX_START_HREF } from "../links";
import type { UseCase } from "../uses";

const QUESTIONS = ["1", "2", "3", "4"] as const;

/**
 * 6.04 — FAQ of an E1 annex use page (3–4 questions of its own + "have you
 * built these?") and the call to action into "Vreau o anexă".
 */
export default function AnnexUseFaq({ use }: { use: UseCase }) {
  const t = useTranslations("showcase");
  const k = (key: string) => `uses.${use.slug}.${key}`;
  const items = [
    ...QUESTIONS.filter((n) => t.has(k(`q${n}`))).map((n) => ({ id: n, q: t(k(`q${n}`)), a: t(k(`a${n}`)) })),
    { id: "built", q: t("faq.built.q"), a: t("faq.built.a") },
  ];

  return (
    <>
      <section id="faq" className="scroll-mt-20 bg-brand-bone-200 px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-8 text-2xl font-bold tracking-heading text-brand-charcoal sm:text-3xl">
            {t("annexPage.faqTitle")}
          </h2>
          <div className="space-y-3">
            {items.map((it) => (
              <details key={it.id} className="group rounded-[12px] border border-brand-bone-300 bg-white px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-brand-charcoal sm:text-base">
                  {it.q}
                  <span aria-hidden="true" className="text-xl leading-none text-brand-olive-700 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-brand-gray">{it.a}</p>
              </details>
            ))}
          </div>
          <Link href="/faq" className="mt-6 inline-block text-sm font-semibold text-brand-olive-700 hover:underline">
            {t("faq.all")}
          </Link>
        </div>
      </section>

      <section className="px-4 py-16">
        <div className="mx-auto max-w-3xl rounded-[16px] border border-brand-bone-300 bg-white p-8 text-center">
          <h2 className="mb-3 text-2xl font-bold tracking-heading text-brand-charcoal">{t("annexPage.ctaTitle")}</h2>
          <p className="mb-6 text-sm leading-relaxed text-brand-gray sm:text-base">{t("annexPage.ctaText")}</p>
          <Link href={ANNEX_START_HREF} className="btn-primary inline-flex min-h-[44px] justify-center px-7 py-3 text-sm">
            {t("annexPage.ctaButton")}
          </Link>
          <p className="mt-4 text-xs leading-relaxed text-brand-gray">{t("annexPage.concept")}</p>
        </div>
      </section>
    </>
  );
}
