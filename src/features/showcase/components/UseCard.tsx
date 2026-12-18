import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { imagePath, saleStatus, sizeOf, type UseCase } from "../uses";
import PlanSvg from "./PlanSvg";
import RouteChip from "./RouteChip";
import StatusChip from "./StatusChip";

export default function UseCard({ use, priority = false }: { use: UseCase; priority?: boolean }) {
  const t = useTranslations("showcase");
  const size = sizeOf(use);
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
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              priority={priority}
            />
            <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white">
              {t("concept.badge")}
            </span>
          </>
        ) : (
          <div className="flex h-full items-center justify-center p-6">
            <PlanSvg use={use} label={t("plan.alt", { name })} className="max-h-full w-full" />
          </div>
        )}
        <span className="absolute left-2 top-2">
          <StatusChip status={saleStatus(use)} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-lg font-bold tracking-heading text-brand-charcoal">{name}</h3>
        <p className="text-sm leading-relaxed text-brand-gray">{t(`uses.${use.slug}.tagline`)}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-brand-charcoal">
              {t("size.short", { width: size.widthM, depth: size.depthM, area: size.areaM2 })}
            </p>
            <RouteChip route={use.route} />
          </div>
          {use.render && <PlanSvg use={use} label={t("plan.alt", { name })} className="w-24 shrink-0" />}
        </div>
      </div>
    </Link>
  );
}
