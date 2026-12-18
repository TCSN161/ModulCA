import { useTranslations } from "next-intl";

/** first = we start selling with it; soon = follows; request = we talk first. */
export type UseStatus = "first" | "soon" | "request";

const TONE: Record<UseStatus, string> = {
  first: "bg-brand-olive-700 text-white",
  soon: "bg-white text-brand-charcoal border border-brand-bone-400",
  request: "bg-brand-bone-200 text-brand-charcoal border border-brand-bone-400",
};

/** When a package goes on sale (pricing page). */
export default function StatusChip({ status }: { status: UseStatus }) {
  const t = useTranslations("showcase.status");
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold leading-tight ${TONE[status]}`} data-testid={`status-${status}`}>
      {t(status)}
    </span>
  );
}
