"use client";

/** 5.37: what the price covers, or why this route. Mounted = open. Native <dialog>: focus stays inside, Esc closes it. */
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { ProjectCost } from "@/features/design/projectCost";
import { DEFAULT_TIER, tierBuildUp } from "@/features/design/specs/tierBuildUps";
import { ROUTE_SHORT, UI, euro, metres, simplerText, whyText, type Lang } from "../i18n";
import type { RouteView, Simpler } from "../route";
import type { Topic } from "./SummaryBar";

interface Props {
  topic: Topic;
  lang: Lang;
  cost: ProjectCost;
  route: RouteView;
  simpler: Simpler | null;
  sunk: boolean;
  onSimpler: () => void;
  onClose: () => void;
}

export default function DetailsDialog(props: Props) {
  const { topic, lang, onClose } = props;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal?.();
  }, []);

  return (
    <dialog
      ref={ref} onClose={onClose} aria-labelledby="cfg-details-title"
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-[16px] bg-white p-0 text-brand-charcoal backdrop:bg-black/40 sm:m-auto sm:max-w-lg sm:rounded-[16px]"
    >
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 id="cfg-details-title" className="text-lg font-bold tracking-heading">{UI[topic][lang]}</h2>
          <button type="button" onClick={onClose} className="-mr-2 -mt-2 min-h-[44px] px-2 text-sm font-semibold text-brand-olive-700">{UI.close[lang]}</button>
        </div>
        {topic === "price" ? <Price {...props} /> : <Route {...props} />}
      </div>
    </dialog>
  );
}

const Title = ({ children }: { children: ReactNode }) => <h3 className="mb-1 mt-4 text-sm font-bold">{children}</h3>;
const Text = ({ children }: { children: ReactNode }) => <p className="text-sm leading-relaxed text-brand-gray">{children}</p>;

function Price({ lang, cost }: Props) {
  const rows: [string, number][] = [
    [`${UI.modulesLine[lang]} × ${cost.totalModules}`, cost.moduleCost],
    [UI.openings[lang], cost.wallUpgradeCost + cost.thicknessUpgradeCost],
    [UI.shared[lang], -cost.sharedWallDiscount],
    [UI.fee[lang], cost.designFee],
  ];
  return (
    <>
      <table className="w-full text-sm">
        <tbody>
          {rows.filter(([, n]) => Math.round(n) !== 0).map(([label, n]) => (
            <tr key={label} className="border-b border-brand-bone-200">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-brand-gray">{label}</th>
              <td className="whitespace-nowrap py-2 text-right font-semibold">{euro(n, lang)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row" className="py-2 pr-3 text-left font-bold">{UI.sum[lang]}</th>
            <td className="whitespace-nowrap py-2 text-right text-base font-bold">{euro(cost.grandTotal, lang)}</td>
          </tr>
        </tbody>
      </table>
      <Title>{UI.covers[lang]}</Title>
      <Text>{UI.coversText[lang]}</Text>
      <p className="mt-1 text-xs text-brand-gray">{UI.wallNote[lang].replace("{u}", metres(tierBuildUp(DEFAULT_TIER).u.wall, lang))}</p>
      <Title>{UI.notCovers[lang]}</Title>
      <Text>{UI.notCoversText[lang]}</Text>
      <p className="mt-4 text-xs leading-relaxed text-brand-gray">{UI.priceNote[lang]}</p>
    </>
  );
}

function Route({ lang, route, simpler, sunk, onSimpler }: Props) {
  const t = useTranslations("permitRoute");
  // the general "the certificate decides" line closes the text below
  const notes = route.notes.filter((n) => n !== "cuDecides" && n !== "lowModuleHeight");
  return (
    <>
      <p className="text-base font-bold">{ROUTE_SHORT[route.route][lang]}</p>
      <Title>{UI.whyTitle[lang]}</Title>
      <p className="text-sm leading-relaxed first-letter:uppercase">{whyText(route.why, { h: route.heightM, a: route.areaM2 }, lang)}.</p>
      {route.reasons.map((r) => <Text key={r}>{t(`reason.${r}`)}</Text>)}
      {simpler && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-[12px] bg-brand-olive-50 p-3 text-sm">
          <span>{simplerText(simpler, lang)}</span>
          <button type="button" onClick={onSimpler} className="min-h-[44px] shrink-0 rounded-[12px] bg-brand-olive-700 px-4 font-semibold text-white hover:bg-brand-olive-800">{UI.simplerApply[lang]}</button>
        </div>
      )}
      <Title>{UI.know[lang]}</Title>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-brand-gray">
        {sunk && <li>{UI.sunkNote[lang]}</li>}
        {notes.map((n) => <li key={n}>{t(`note.${n}`)}</li>)}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-brand-gray">{UI.routeNote[lang]}</p>
      <p className="mt-1 text-xs text-brand-gray">{t("articles", { list: route.articles.join(" · ") })}</p>
    </>
  );
}
