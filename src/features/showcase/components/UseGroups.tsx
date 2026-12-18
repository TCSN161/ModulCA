import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { USE_GROUPS, sizeOf } from "../uses";
import UseCard, { USE_GRID } from "./UseCard";
import UseTabs from "./UseTabs";

/** Home page: every example, grouped by the number of modules. The first group is open. */
export default function UseGroups() {
  const t = useTranslations("showcase");
  const fmt = useFormatter();

  const tabs = USE_GROUPS.map(({ modules, uses }) => {
    const sizes = new Set(uses.map((u) => {
      const s = sizeOf(u);
      return t("size.short", { width: fmt.number(s.widthM), depth: fmt.number(s.depthM), area: fmt.number(s.areaM2) });
    }));
    return {
      id: `m${modules}`,
      label: t("usesSection.tab", { count: modules }),
      count: t("usesSection.examples", { count: uses.length }),
      panel: (
        <>
          <p className="mb-4 text-sm font-semibold text-brand-charcoal">{fmt.list(sizes, { type: "disjunction" })}</p>
          <div className={uses.length > 2 ? USE_GRID : "grid gap-4 sm:grid-cols-2 sm:gap-6"}>
            {uses.map((u) => <UseCard key={u.slug} use={u} />)}
          </div>
        </>
      ),
    };
  });

  return (
    <>
      <UseTabs tabs={tabs} label={t("usesSection.title")} />
      <PackageNote />
    </>
  );
}

/** Goes under any list of use cards: what the package line means, and what it does not promise. */
export function PackageNote() {
  const t = useTranslations("showcase");
  return (
    <p className="mt-6 max-w-4xl text-xs leading-relaxed text-brand-gray">
      {t("package.note")} {t("route.disclaimer")}{" "}
      <Link href="/contact" className="underline">{t("route.disclaimerLink")}</Link>
    </p>
  );
}
