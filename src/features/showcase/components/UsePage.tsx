import Image from "next/image";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import Footer from "@/features/shared/components/Footer";
import { USE_CASES, imagePath, sizeOf, type UseCase } from "../uses";
import SiteHeader from "./SiteHeader";
import PlanSvg from "./PlanSvg";
import RouteChip from "./RouteChip";
import UseCard, { USE_GRID } from "./UseCard";
import { PackageNote } from "./UseGroups";
import ContactSection, { ContactButtons } from "./Contact";
import Faq from "./Faq";
import { PriceIncludes, Steps } from "./Sections";
import AnnexUseSections from "./AnnexUseSections";
import AnnexUseFaq from "./AnnexUseFaq";
import { ANNEX_START_HREF } from "../links";

/** Template of /uses/[slug]. E1 annex uses (use.annex) get the 6.04 marketing sections. */
export default function UsePage({ use }: { use: UseCase }) {
  const t = useTranslations("showcase");
  const name = t(`uses.${use.slug}.name`);
  const annex = !!use.annex;
  const size = sizeOf(use);
  const fmt = useFormatter(); // 5.36: 5,75 m in RO / NL
  const subject = t("contact.subjectUse", { name });
  const startHref = `/project/new?use=${use.slug}`;
  // the same size first
  const sameSize = (u: UseCase) => u.modules.length === use.modules.length;
  const others = USE_CASES.filter((u) => u.slug !== use.slug);
  const related = [...others.filter(sameSize), ...others.filter((u) => !sameSize(u))].slice(0, 3);

  const facts = [
    { label: t("detail.modules"), value: String(size.modules) },
    { label: t("detail.exterior"), value: `${fmt.number(size.widthM)} × ${fmt.number(size.depthM)} m` },
    { label: t("detail.area"), value: `${fmt.number(size.areaM2)} m²` },
    { label: t("detail.height"), value: t("detail.heightValue") },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-brand-bone-100">
      <SiteHeader />
      <main className="flex-1">
        <section className="px-4 pb-10 pt-6 sm:pt-10">
          <div className="mx-auto max-w-6xl">
            <Link href="/#uses" className="text-sm font-semibold text-brand-olive-700 hover:underline">
              ← {t("detail.back")}
            </Link>
            {annex && <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-brand-olive-700">{name}</p>}
            <h1 className={`mb-3 text-3xl font-extrabold tracking-heading text-brand-charcoal sm:text-5xl ${annex ? "mt-2" : "mt-4"}`}>
              {annex ? t(`uses.${use.slug}.headline`) : name}
            </h1>
            <p className="mb-6 max-w-2xl text-base leading-relaxed text-brand-gray sm:text-lg">{t(`uses.${use.slug}.intro`)}</p>

            <figure className="overflow-hidden rounded-[16px] border border-brand-bone-300 bg-white">
              {use.render ? (
                <div className="relative aspect-[4/3] lg:aspect-[16/10]">
                  <Image src={imagePath(use.slug)} alt={t("concept.alt", { name })} fill priority sizes="(max-width: 1152px) 100vw, 1152px" className="object-cover" />
                </div>
              ) : (
                <div className="p-6 sm:p-10">
                  <PlanSvg use={use} label={t("plan.alt", { name })} className="mx-auto max-h-[420px] w-full" />
                </div>
              )}
              <figcaption className="px-5 py-3 text-xs leading-relaxed text-brand-gray">
                {use.render ? t("concept.caption") : t("plan.caption")}
              </figcaption>
            </figure>

            <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {facts.map((f) => (
                <div key={f.label} className="rounded-[12px] border border-brand-bone-300 bg-white p-4">
                  <dt className="text-xs text-brand-gray">{f.label}</dt>
                  <dd className="mt-1 text-lg font-bold text-brand-charcoal">{f.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              {annex && (
                <Link href={ANNEX_START_HREF} className="btn-primary min-h-[44px] justify-center px-7 py-3 text-center text-sm">
                  {t("annexPage.ctaButton")}
                </Link>
              )}
              <Link
                href={startHref}
                className={`${annex ? "btn-outline" : "btn-primary"} min-h-[44px] justify-center px-7 py-3 text-center text-sm`}
              >
                {t("detail.start")}
              </Link>
              <ContactButtons subject={subject} />
            </div>
            <p className="mt-3 text-xs text-brand-gray">{t("detail.startNote")}</p>
          </div>
        </section>

        <section className="px-4 py-10">
          <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-2">
            <div className="rounded-[16px] border border-brand-bone-300 bg-white p-6">
              <h2 className="mb-4 text-xl font-bold tracking-heading text-brand-charcoal">{t("detail.fits")}</h2>
              <ul className="mb-5 space-y-2 text-sm leading-relaxed text-brand-gray">
                {(["fit1", "fit2", "fit3"] as const).map((k) => (
                  <li key={k} className="flex gap-2">
                    <span className="text-brand-olive-700">✓</span>
                    {t(`uses.${use.slug}.${k}`)}
                  </li>
                ))}
              </ul>
              {use.render && (
                <figure>
                  <PlanSvg use={use} label={t("plan.alt", { name })} className="w-full" />
                  <figcaption className="mt-2 text-xs text-brand-gray">{t("plan.caption")}</figcaption>
                </figure>
              )}
            </div>
            <div className="rounded-[16px] border border-brand-bone-300 bg-white p-6">
              <h2 className="mb-3 text-xl font-bold tracking-heading text-brand-charcoal">{t("detail.route")}</h2>
              <RouteChip route={use.route} />
              <p className="mt-4 text-sm leading-relaxed text-brand-gray">
                {annex ? t(`uses.${use.slug}.route`) : t(`route.${use.route}.text`)}
              </p>
              {use.route !== "over20" && <p className="mt-3 text-sm leading-relaxed text-brand-gray">{t("route.height")}</p>}
              {annex && <p className="mt-3 text-sm leading-relaxed text-brand-gray">{t("annexPage.routeNote")}</p>}
              <p className="mt-3 text-xs leading-relaxed text-brand-gray">{t("route.disclaimer")} <Link href="/contact" className="underline">{t("route.disclaimerLink")}</Link></p>
            </div>
          </div>
        </section>

        <AnnexUseSections use={use} />
        <Steps />
        <PriceIncludes />
        {annex ? <AnnexUseFaq use={use} /> : <Faq keys={["permit", "foundation", "time", "price", "included"]} />}

        <section className="px-4 py-16">
          <div className="mx-auto max-w-6xl">
            <h2 className="mb-6 text-2xl font-bold tracking-heading text-brand-charcoal">{t("detail.related")}</h2>
            <div className={USE_GRID}>
              {related.map((u) => (
                <UseCard key={u.slug} use={u} />
              ))}
            </div>
            <PackageNote />
          </div>
        </section>
        <ContactSection subject={subject} />
      </main>
      <Footer />
    </div>
  );
}
