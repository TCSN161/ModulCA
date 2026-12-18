import Link from "next/link";
import { useTranslations } from "next-intl";

const STEPS = ["configure", "price", "dossier", "track"] as const;

/** The permit tracker opens straight from the landing page (TechnicalPage reads `?permit=1`). */
export const TRACKER_HREF = "/project/demo/technical?permit=1";

/** 17 Dec 2026: how we work in 4 steps, ending in the permit tracker. */
export default function ProcessSteps() {
  const t = useTranslations("showcase.process");
  return (
    <section id="process" className="scroll-mt-20 bg-brand-bone-200 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-3 text-2xl font-bold tracking-heading text-brand-charcoal sm:text-3xl">{t("title")}</h2>
        <p className="mb-10 max-w-2xl text-sm leading-relaxed text-brand-gray sm:text-base">{t("subtitle")}</p>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s} className="rounded-[12px] border border-brand-bone-300 bg-white p-5">
              <span className="text-3xl font-extrabold text-brand-olive-500">{i + 1}</span>
              <h3 className="mb-1 mt-3 text-base font-bold text-brand-charcoal">{t(`${s}.title`)}</h3>
              <p className="mb-3 text-xs font-semibold text-brand-olive-700">{t(`${s}.who`)}</p>
              <p className="text-sm leading-relaxed text-brand-gray">{t(`${s}.text`)}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Link href={TRACKER_HREF} className="btn-secondary px-6 py-3 text-sm" data-testid="landing-tracker-link">
            {t("trackerCta")}
          </Link>
          <p className="text-xs leading-relaxed text-brand-gray">{t("trackerNote")}</p>
        </div>
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-brand-gray">{t("producerNote")}</p>
      </div>
    </section>
  );
}
