"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { trackFunnel } from "@/features/funnel/client";
import { useDesignStats, useDesignStore } from "../../store";
import { ANNEX_TYPES, SOON_TEXT, annexKindForRoomType } from "../../annex/annexTypes";
import { heightSpec, tallestVariant, type HeightVariant } from "../../annex/moduleHeight";
import { uiLocale } from "../../rules/uiText";
import {
  checkPermitRoute,
  likelyAnnexRoute,
  type AnnexKind,
  type Levels,
  type PermitRoute,
  type RouteInputs,
  type RouteResult,
  type Setting,
} from "../../permits/route";

/**
 * PT-3 — "probable route" card at the top of the permit tracker.
 * The area defaults to the design's gross area (useDesignStats, a selector:
 * never getState()/getStats() in render — ST20 hydration rule).
 */

const ROUTE_STYLE: Record<PermitRoute, string> = {
  ac: "border-sky-200 bg-sky-50 text-sky-900",
  notification: "border-emerald-200 bg-emerald-50 text-emerald-900",
  none: "border-emerald-200 bg-emerald-50 text-emerald-900",
  unknown: "border-gray-200 bg-gray-50 text-gray-700",
};

const LEVELS: Levels[] = ["P", "D+P", "P+M", "P+1", "P+2+"];
const SETTINGS: Setting[] = ["rural-intravilan", "urban", "extravilan"];

type BoolKey = "basement" | "protectedZone" | "metropolitanZone" | "annexLightweight" | "attached" | "commercialUse" | "fixedRoof";

/**
 * 5.12: what the design already says about an annex project. A design made
 * only of annex room types → kind "annex"; one annex function → its type;
 * the tallest module sets the height (5.23: 2.50 / 3.00 / 3.30 m, moduleHeight.ts).
 */
export function designAnnexDefaults(modules: { moduleType: string; heightVariant?: HeightVariant }[]): {
  kind?: "annex"; annexType?: AnnexKind; annexHeightM?: number; variant?: HeightVariant;
} {
  if (!modules.length) return {};
  const kinds = modules.map((m) => annexKindForRoomType(m.moduleType));
  if (kinds.some((k) => !k)) return {};
  const unique = [...new Set(kinds)];
  const variant = tallestVariant(modules.map((m) => m.heightVariant));
  return {
    kind: "annex",
    ...(unique.length === 1 ? { annexType: unique[0] } : {}),
    annexHeightM: heightSpec(variant).totalM,
    variant,
  };
}

/**
 * PT-2 (5.13): the route the card shows, shared with the tracker's step list.
 * The design's values apply until the user types their own. Selectors only
 * (ST20 hydration rule).
 */
export function useRouteResult(inputs: Partial<RouteInputs>): {
  effective: Partial<RouteInputs>;
  result: RouteResult;
  /** Annex with answers still missing: the route in the usual case (likelyAnnexRoute). */
  likely: RouteResult | null;
  designVariant?: HeightVariant;
  totalArea: number;
} {
  const { totalArea } = useDesignStats();
  const modules = useDesignStore((s) => s.modules);
  const fromDesign = useMemo(() => designAnnexDefaults(modules), [modules]);
  const { variant: designVariant, ...designInputs } = fromDesign;
  const effective: Partial<RouteInputs> = {
    kind: "house",
    ...(totalArea > 0 ? { grossAreaM2: totalArea } : {}),
    ...designInputs,
    ...inputs,
  };
  const use = ANNEX_TYPES.find((a) => a.kind === effective.annexType)?.likelyRoute?.route;
  return { effective, result: checkPermitRoute(effective), likely: likelyAnnexRoute(effective, use), designVariant, totalArea };
}

export default function PermitRouteCard({
  inputs,
  onChange,
}: {
  inputs: Partial<RouteInputs>;
  onChange: (next: Partial<RouteInputs>) => void;
}) {
  const t = useTranslations("permitRoute");
  const lang = uiLocale(useLocale());
  const [editing, setEditing] = useState(false);
  const { effective, result, likely, designVariant, totalArea } = useRouteResult(inputs);
  const answered = useRef(false);
  const set = (patch: Partial<RouteInputs>) => {
    answered.current = true;
    onChange({ ...inputs, ...patch });
  };

  // 6.05 funnel: the visitor answered something here and got a route (a mere page view does not count)
  useEffect(() => {
    if (answered.current && result.route !== "unknown") trackFunnel("permit_checked");
  }, [inputs, result.route]);

  const selectCls =
    "w-full rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] focus:border-brand-amber-500 focus:outline-none";
  const label = (k: keyof RouteInputs) => (
    <span className="mb-0.5 block text-[10px] font-semibold text-gray-500">{t(`fields.${k}`)}</span>
  );
  const boolSelect = (k: BoolKey) => (
    <label className="block">
      {label(k)}
      <select
        aria-label={t(`fields.${k}`)}
        className={selectCls}
        value={effective[k] === undefined ? "" : effective[k] ? "yes" : "no"}
        onChange={(e) => set({ [k]: e.target.value === "" ? undefined : e.target.value === "yes" })}
      >
        <option value="">{t("options.unset")}</option>
        <option value="yes">{t("options.yes")}</option>
        <option value="no">{t("options.no")}</option>
      </select>
    </label>
  );
  const numberInput = (k: "grossAreaM2" | "annexHeightM", step: number) => (
    <label className="block">
      {label(k)}
      <input
        aria-label={t(`fields.${k}`)}
        type="number"
        min={0}
        step={step}
        className={selectCls}
        value={effective[k] ?? ""}
        onChange={(e) => set({ [k]: e.target.value === "" ? undefined : Number(e.target.value) })}
      />
    </label>
  );

  return (
    <div className={`mt-3 rounded-lg border p-3 ${ROUTE_STYLE[(likely ?? result).route]}`} data-testid="permit-route-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold uppercase opacity-70">{t("title")}</div>
          <div className="text-sm font-bold" data-testid="permit-route">{likely ? t("likely", { route: t(`route.${likely.route}`) }) : t(`route.${result.route}`)}</div>
          {likely && <p className="mt-1 text-[11px]" data-testid="permit-route-assumed">{t("likelyWhen")}</p>}
        </div>
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          className="shrink-0 rounded-md border border-black/10 bg-white/70 px-2 py-1 text-[10px] font-semibold hover:bg-white"
        >
          {editing ? t("hide") : t("edit")}
        </button>
      </div>

      {result.reasons.length > 0 && (
        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
          {result.reasons.map((r) => <li key={r}>{t(`reason.${r}`)}</li>)}
        </ul>
      )}
      {result.missing.length > 0 && (
        <p className="mt-1.5 text-[11px]">
          {t(likely ? "confirm" : "missing", { fields: result.missing.map((k) => t(`fields.${k}`)).join(" · ") })}
        </p>
      )}
      <p className="mt-1.5 text-[10px] opacity-80">{t("articles", { list: result.articles.join(" · ") })}</p>
      <ul className="mt-1 space-y-0.5 text-[10px] opacity-80">
        {result.notes.map((n) => <li key={n}>• {t(`note.${n}`)}</li>)}
      </ul>

      {editing && (
        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-black/10 pt-2 text-gray-800">
          <label className="col-span-2 block">
            {label("kind")}
            <select
              aria-label={t("fields.kind")}
              className={selectCls}
              value={effective.kind}
              onChange={(e) => set({ kind: e.target.value as RouteInputs["kind"] })}
            >
              <option value="house">{t("options.house")}</option>
              <option value="annex">{t("options.annex")}</option>
            </select>
          </label>
          {effective.kind === "annex" && (
            <label className="col-span-2 block">
              {label("annexType")}
              <select
                aria-label={t("fields.annexType")}
                className={selectCls}
                value={effective.annexType ?? ""}
                onChange={(e) => set({ annexType: (e.target.value || undefined) as AnnexKind | undefined })}
              >
                <option value="">{t("options.unset")}</option>
                {ANNEX_TYPES.map((a) => (
                  <option key={a.kind} value={a.kind}>
                    {a.label[lang]}{a.status === "soon" ? ` (${SOON_TEXT[lang]})` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="col-span-2 block">
            {label("setting")}
            <select
              aria-label={t("fields.setting")}
              className={selectCls}
              value={effective.setting ?? ""}
              onChange={(e) => set({ setting: (e.target.value || undefined) as Setting | undefined })}
            >
              <option value="">{t("options.unset")}</option>
              {SETTINGS.map((s) => <option key={s} value={s}>{t(`options.${s}`)}</option>)}
            </select>
          </label>
          {effective.kind === "house" && (
            <>
              <label className="block">
                {label("levels")}
                <select
                  aria-label={t("fields.levels")}
                  className={selectCls}
                  value={effective.levels ?? ""}
                  onChange={(e) => set({ levels: (e.target.value || undefined) as Levels | undefined })}
                >
                  <option value="">{t("options.unset")}</option>
                  {LEVELS.map((l) => <option key={l} value={l}>{t(`options.${l}`)}</option>)}
                </select>
              </label>
              {boolSelect("basement")}
            </>
          )}
          <div className="block">
            {numberInput("grossAreaM2", 1)}
            {totalArea > 0 && (
              <span className="mt-0.5 block text-[9px] text-gray-500">{t("areaFromDesign", { area: totalArea })}</span>
            )}
          </div>
          {effective.kind === "annex" && (
            <div className="block">
              {numberInput("annexHeightM", 0.1)}
              {designVariant && inputs.annexHeightM === undefined && (
                <span className="mt-0.5 block text-[9px] text-gray-500" data-testid="height-from-design">
                  {t("heightFromDesign", { variant: t(`variant.${designVariant}`), height: heightSpec(designVariant).totalM })}
                </span>
              )}
            </div>
          )}
          {boolSelect("protectedZone")}
          {boolSelect("metropolitanZone")}
          {effective.kind === "annex" && <div className="col-span-2">{boolSelect("annexLightweight")}</div>}
          {/* 5.13: a covered terrace is not F2 (R3 §6d #7) */}
          {effective.kind === "annex" && effective.annexType === "terrace-pergola" && (
            <div className="col-span-2">{boolSelect("fixedRoof")}</div>
          )}
          {effective.kind === "annex" && (
            <>
              {boolSelect("attached")}
              {boolSelect("commercialUse")}
            </>
          )}
        </div>
      )}
    </div>
  );
}
