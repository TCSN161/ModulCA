import Image from "next/image";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { likelyPackage } from "../packageLine";
import { imagePath, sizeOf, type UseCase } from "../uses";
import PlanSvg from "./PlanSvg";

/** Two small cards per row on a phone, three on a large screen. */
export const USE_GRID = "grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3";

export default function UseCard({ use, priority = false }: { use: UseCase; priority?: boolean }) {
  const t = useTranslations("showcase");
  const tp = useTranslations("pricing.packages");
  const fmt = useFormatter();
  const size = sizeOf(use);
  const pack = likelyPackage(use);
  const name = t(`uses.${use.slug}.name`);

  return (
    <Link
      href={`/uses/${use.slug}`}
      className="group flex flex-col overflow-hidden rounded-[16px] border border-brand-bone-300 bg-white shadow-card transition-shadow hover:shadow-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-olive-700"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-brand-bone-200">
        {use.render ? (
          <>
            <Image
              src={imagePath(use.slug)}
              alt={t("concept.alt", { name })}
              fill
              sizes="(max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              priority={priority}
            />
            <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[9px] sm:px-2.5 sm:py-1 sm:text-[11px] font-medium text-white">
              {t("concept.badge")}
            </span>
          </>
        ) : (
          <div className="flex h-full items-center justify-center p-6">
            <PlanSvg use={use} label={t("plan.alt", { name })} className="max-h-full w-full" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-5">
        <h3 className="text-sm leading-snug sm:text-lg font-bold tracking-heading text-brand-charcoal">{name}</h3>
        <p className="hidden text-sm leading-relaxed text-brand-gray sm:block">{t(`uses.${use.slug}.tagline`)}</p>
        <div className="flex items-end justify-between gap-3">
          <p className="text-xs text-brand-gray">
            {t("size.short", { width: fmt.number(size.widthM), depth: fmt.number(size.depthM), area: fmt.number(size.areaM2) })}
          </p>
          {use.render && <PlanSvg use={use} label={t("plan.alt", { name })} className="hidden max-h-16 w-24 shrink-0 sm:block" />}
        </div>
        <p className="mt-auto border-t border-brand-bone-300 pt-2 text-xs font-semibold leading-snug text-brand-charcoal sm:text-sm" data-testid={`package-${use.slug}`}>
          {t(`package.${pack.route}`, { price: tp("eur", { n: pack.eur }) })}
        </p>
      </div>
    </Link>
  );
}
