"use client";

import { useDesignStore, useDesignStats, type FinishLevelId } from "../store";
import { FINISH_LEVELS } from "@/shared/types";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useModuleText } from "@/i18n/useModuleText";
import { useProjectId } from "@/shared/hooks/useProjectId";
import { DEFAULT_TIER, tierBuildUp } from "../specs/tierBuildUps";
import { useMoney } from "@/i18n/useMoney";
import { priceGroups } from "../terraceRoof";

export default function ProjectStats() {
  const { eur, num } = useMoney();
  const projectId = useProjectId();
  const { finishLevel, setFinishLevel, selectedModule, modules } =
    useDesignStore();
  const stats = useDesignStats();
  const t = useTranslations("design");
  const { typeName, roomLabel } = useModuleText();

  const finish = FINISH_LEVELS.find((f) => f.id === finishLevel) ?? FINISH_LEVELS[1];
  const groups = priceGroups(modules);
  const priceLines = [
    ["modulesTimes", groups.rooms, finish.pricePerModule],
    ["coveredTerracesTimes", groups.covered, finish.terraceCovered],
    ["openTerracesTimes", groups.open, finish.terraceOpen],
  ] as const;

  const selectedMod = selectedModule
    ? modules.find(
        (m) => m.row === selectedModule.row && m.col === selectedModule.col
      )
    : null;

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* BIM Metadata */}
      <div className="border-b border-gray-200 p-5">
        <h3 className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
          {t("bim")}
        </h3>
        <div className="space-y-2">
          <div className="rounded-lg border border-gray-100 bg-white p-3">
            <div className="text-[10px] font-semibold text-gray-400 uppercase">
              {t("structureType")}
            </div>
            <div className="text-sm font-bold text-brand-teal-800">
              {t("timberFrame")}
            </div>
          </div>
          <div className="rounded-lg border border-gray-100 bg-white p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-semibold text-gray-400 uppercase">
                {t("thermal")}
              </div>
              <div className="text-sm font-bold text-brand-teal-800">
                {t("uValue", { u: tierBuildUp(DEFAULT_TIER).u.wall })}
              </div>
            </div>
            {/* 5.23: U is only an estimate (R10 §8), never a pass / guaranteed value. */}
            <span className="rounded-full bg-brand-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-brand-amber-700">
              {t("uEstimate")}
            </span>
          </div>
        </div>
      </div>

      {/* Project Statistics */}
      <div className="border-b border-gray-200 p-5">
        <h3 className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
          {t("statistics")}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-gray-100 bg-white p-3 text-center">
            <div className="text-[10px] font-semibold text-gray-400 uppercase">
              {t("totalArea")}
            </div>
            <div className="text-xl font-bold text-brand-teal-800" suppressHydrationWarning>
              {num(stats.totalArea)} m²
            </div>
          </div>
          <div className="rounded-lg border border-gray-100 bg-white p-3 text-center">
            <div className="text-[10px] font-semibold text-gray-400 uppercase">
              {t("netModules")}
            </div>
            <div className="text-xl font-bold text-brand-teal-800" suppressHydrationWarning>
              {t("units", { count: stats.totalModules })}
            </div>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-gray-100 bg-white p-3 text-center">
            <div className="text-[10px] font-semibold text-gray-400 uppercase">
              {t("usableArea")}
            </div>
            <div className="text-lg font-bold text-brand-teal-700" suppressHydrationWarning>
              {num(stats.floorArea)} m²
            </div>
          </div>
          <div className="rounded-lg border border-gray-100 bg-white p-3 text-center">
            <div className="text-[10px] font-semibold text-gray-400 uppercase">
              {t("sharedWalls")}
            </div>
            <div className="text-lg font-bold text-brand-teal-700" suppressHydrationWarning>
              {stats.sharedWalls}
            </div>
          </div>
        </div>
      </div>

      {/* Finish Level Selection */}
      <div className="border-b border-gray-200 p-5">
        <h3 className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
          {t("finishLevel")}
        </h3>
        <div className="space-y-2">
          {FINISH_LEVELS.map((fl) => (
            <button
              key={fl.id}
              onClick={() => setFinishLevel(fl.id as FinishLevelId)}
              className={`flex w-full items-center justify-between rounded-lg border-2 p-3 text-left transition-all ${
                finishLevel === fl.id
                  ? "border-brand-amber-500 bg-brand-amber-50"
                  : "border-gray-100 bg-white hover:border-gray-200"
              }`}
            >
              <div>
                <div className="text-sm font-semibold text-brand-teal-800">
                  {t(`finish_${fl.id}`)}
                </div>
                <div className="text-xs text-gray-500">
                  {t("perModule", { price: eur(fl.pricePerModule) })}
                </div>
              </div>
              {finishLevel === fl.id && (
                <div className="h-4 w-4 rounded-full bg-brand-amber-500 flex items-center justify-center">
                  <div className="h-1.5 w-1.5 rounded-full bg-white" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Cost Breakdown */}
      <div className="border-b border-gray-200 p-5">
        <h3 className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
          {t("costBreakdown")}
        </h3>
        <div className="space-y-1.5 text-sm">
          {priceLines.map(([key, count, price]) => (count > 0 || (key === "modulesTimes" && modules.length === 0)) && (
            <div key={key} className="flex justify-between text-gray-600" suppressHydrationWarning>
              <span>{t(key, { count, price: eur(price) })}</span>
              <span>{eur(count * price)}</span>
            </div>
          ))}
          {stats.sharedWalls > 0 && (
            <div className="flex justify-between text-green-600">
              <span>{t("sharedDiscount", { count: stats.sharedWalls })}</span>
              <span>-{eur(stats.sharedWallDiscount)}</span>
            </div>
          )}
          {stats.wallUpgradeCost !== 0 && (
            <div className={`flex justify-between ${stats.wallUpgradeCost > 0 ? "text-amber-600" : "text-green-600"}`}>
              <span>{t("wallUpgrades")}</span>
              <span>{stats.wallUpgradeCost > 0 ? "+" : ""}{eur(stats.wallUpgradeCost)}</span>
            </div>
          )}
          <div className="flex justify-between text-gray-600">
            <span>{t("designFee")}</span>
            <span>{eur(stats.designFee)}</span>
          </div>
          <div className="border-t border-gray-200 pt-2 mt-2" />
        </div>

        {/* Total Estimate */}
        <div className="mt-2 text-right">
          <div className="text-[10px] font-semibold text-gray-400 uppercase">
            {t("totalEstimate")}
          </div>
          <div className="text-3xl font-bold text-brand-teal-800" suppressHydrationWarning>
            {eur(stats.totalEstimate)}
          </div>
          <p className="mt-1 text-[10px] text-gray-400">
            {t("estimateNote")}
          </p>
        </div>
      </div>

      {/* Selected Module Info */}
      {selectedMod && (
        <div className="border-b border-gray-200 p-5">
          <h3 className="mb-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
            {t("selectedModule")}
          </h3>
          <div className="text-sm font-bold text-brand-teal-800">{roomLabel(selectedMod.moduleType, selectedMod.label)}</div>
          <div className="text-xs text-gray-500">
            {t("typeLine", { type: typeName(selectedMod.moduleType) })}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
            {(["north", "south", "east", "west"] as const).map((side) => (
              <div key={side} className="flex items-center gap-1.5 rounded bg-gray-100 px-2 py-1">
                <span className="font-semibold text-gray-500 uppercase">{t(`sideShort_${side}`)}</span>
                <span className="font-bold text-brand-teal-800 capitalize">
                  {t(`wall_${selectedMod.wallConfigs[side]}`)}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-gray-400">
            {t("wallHint")}
          </p>
        </div>
      )}

      {/* CTA */}
      <div className="p-5 mt-auto">
        <Link
          href={`/project/${projectId}/output`}
          className="flex w-full items-center justify-center rounded-lg bg-brand-teal-800
                     px-6 py-3.5 text-sm font-bold text-white uppercase tracking-wider
                     transition-colors hover:bg-brand-teal-700"
        >
          {t("confirm")}
        </Link>
      </div>
    </div>
  );
}
