import { useTranslations } from "next-intl";
import type { RouteClass } from "../uses";

const TONE: Record<RouteClass, string> = {
  possible: "bg-brand-olive-100 text-brand-olive-800",
  unclear: "bg-amber-100 text-amber-900",
  veryUnclear: "bg-amber-100 text-amber-900",
  over20: "bg-amber-100 text-amber-900",
  permit: "bg-orange-100 text-orange-900",
};

export default function RouteChip({ route }: { route: RouteClass }) {
  const t = useTranslations("showcase.route");
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold leading-tight ${TONE[route]}`}>
      {t(`${route}.chip`)}
    </span>
  );
}
