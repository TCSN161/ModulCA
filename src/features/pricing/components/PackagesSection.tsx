import Link from "next/link";
import { useTranslations } from "next-intl";
import StatusChip from "@/features/showcase/components/StatusChip";
import { PROJECT_PRICES_EUR } from "@/features/annex-calculator/projectPrices";

/** Price group of the shared list (annex calculator) → its name on this page. */
const PACKAGE_GROUPS = [["A", "simple"], ["B", "closed"], ["C", "installations"]] as const;

const ROUTES = [
  { id: "none", status: "first" },
  { id: "notification", status: "soon" },
] as const;

/** "Construiesc o anexă": packages, paid once. Not on sale yet, so no buy button. */
export default function PackagesSection() {
  const t = useTranslations("pricing.packages");
  const eur = (n: number) => t("eur", { n });

  return (
    <section id="packages" className="scroll-mt-20" data-testid="packages-section">
      <h2 className="text-2xl font-bold tracking-heading text-brand-charcoal">{t("title")}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-brand-gray sm:text-base">{t("subtitle")}</p>

      <div className="mt-5 flex flex-col gap-4 rounded-[12px] border border-brand-amber-200 bg-brand-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-relaxed text-brand-charcoal">
          <strong>{t("notOnSale")}</strong> {t("notOnSaleText")}
        </p>
        <Link
          href={`/contact?topic=annex&about=${encodeURIComponent(t("contactAbout"))}`}
          className="btn-primary min-h-[44px] shrink-0 justify-center px-6 py-3 text-center text-sm"
        >
          {t("cta")}
        </Link>
      </div>

      <div className="mt-5 space-y-4">
        {ROUTES.map(({ id, status }) => (
          <article key={id} className="rounded-[16px] border border-brand-bone-300 bg-white p-5 sm:p-6" data-testid={`package-${id}`}>
            <RouteHead title={t(`${id}.title`)} text={t(`${id}.text`)} status={status} />
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              {PACKAGE_GROUPS.map(([group, g]) => (
                <div key={g} className="flex items-center justify-between gap-3 rounded-[12px] bg-brand-bone-100 px-4 py-3 sm:block sm:p-4">
                  <dt>
                    <span className="block text-sm font-semibold text-brand-charcoal">{t(`group.${g}.title`)}</span>
                    <span className="block text-xs text-brand-gray">{t(`group.${g}.example`)}</span>
                  </dt>
                  <dd className="whitespace-nowrap text-2xl font-extrabold tracking-heading text-brand-charcoal sm:mt-2">
                    {eur(PROJECT_PRICES_EUR[id][group])}
                  </dd>
                </div>
              ))}
            </dl>
            {id === "notification" && <p className="mt-3 text-sm text-brand-gray">{t("notification.priceNote")}</p>}
          </article>
        ))}

        <article className="rounded-[16px] border border-brand-bone-300 bg-white p-5 sm:p-6" data-testid="package-permit">
          <RouteHead title={t("permit.title")} text={t("permit.text")} status="request" />
          <p className="mt-4 text-2xl font-extrabold tracking-heading text-brand-charcoal">
            {t("from", { price: eur(PROJECT_PRICES_EUR.ac.A) })}
            <span className="text-base font-normal tracking-normal text-brand-gray">, {t("permit.priceNote")}</span>
          </p>
        </article>
      </div>

      <p className="mt-4 max-w-3xl text-xs leading-relaxed text-brand-gray">{t("note")}</p>
    </section>
  );
}

function RouteHead({ title, text, status }: { title: string; text: string; status: "first" | "soon" | "request" }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-lg font-bold text-brand-charcoal">{title}</h3>
        <StatusChip status={status} />
      </div>
      <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-brand-gray">{text}</p>
    </>
  );
}
