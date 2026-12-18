import { useTranslations } from "next-intl";
import type { UseStatus } from "../uses";

const TONE: Record<UseStatus, string> = {
  first: "bg-brand-olive-700 text-white",
  soon: "bg-white text-brand-charcoal border border-brand-bone-400",
  request: "bg-brand-bone-200 text-brand-charcoal border border-brand-bone-400",
};

/** When we will sell the file for this use (not which papers it needs: that is RouteChip). */
export default function StatusChip({ status }: { status: UseStatus }) {
  const t = useTranslations("showcase.status");
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold leading-tight ${TONE[status]}`} data-testid={`status-${status}`}>
      {t(status)}
    </span>
  );
}
