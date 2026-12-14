"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useModuleText } from "@/i18n/useModuleText";
import { useLandStore } from "../store";
import type { GridCell } from "../store";
import { MODULE_TYPES, BUILDING_PRESETS, MODULE_INTERIOR_AREA } from "@/shared/types";
import type { BuildingPreset } from "@/shared/types";
import { useAuthStore } from "@/features/auth/store";
import { getTierConfig } from "@/features/auth/types";
import { canAddModule, countedModules, fitsModuleLimit, moduleUsage } from "@/features/auth/moduleLimit";
import { builtAreaM2 } from "@/features/design/sharedWalls";

type Tab = "modules" | "presets";

export default function ModulePalette() {
  const { selectedModuleType, setSelectedModuleType, gridCells, placePreset, clearAllModules } = useLandStore();
  const [tab, setTab] = useState<Tab>("modules");
  const t = useTranslations("land");
  const tPreset = useTranslations("buildingPresets");
  const { typeName } = useModuleText();
  const [presetCategory, setPresetCategory] = useState<string>("house");

  const userTier = useAuthStore((s) => s.getEffectiveTier());
  const maxModules = getTierConfig(userTier).features.maxModules;
  const placedModules = gridCells.filter((c) => c.moduleType !== null);
  const usage = moduleUsage(placedModules); // 8.05: one terrace free per 3 rooms
  const atLimit = !canAddModule(placedModules, "living", maxModules);
  const roomForTerrace = canAddModule(placedModules, "terrace", maxModules);
  const moduleCounts = MODULE_TYPES.map((mt) => ({
    ...mt,
    count: placedModules.filter((c) => c.moduleType === mt.id).length,
  }));

  const filteredPresets = BUILDING_PRESETS.filter((p) => p.category === presetCategory);

  const { setGridCells: setGridCellsDirect } = useLandStore();

  const handlePlacePreset = (preset: BuildingPreset) => {
    // Check module limit
    const cells = preset.cells.map(([, , moduleType]) => ({ moduleType }));
    if (!fitsModuleLimit(cells, maxModules)) {
      alert(t("presetTooBig", { needed: countedModules(cells), max: maxModules }));
      return;
    }

    // Try to fit preset in existing grid first
    const available = new Set(gridCells.map((c) => `${c.row},${c.col}`));
    const fits = preset.cells.every(([r, c]) => available.has(`${r},${c}`));

    if (fits) {
      clearAllModules();
      placePreset(preset.cells);
      return;
    }

    // Try offset to align with existing grid origin
    const minRow = gridCells.length > 0 ? Math.min(...gridCells.map((c) => c.row)) : 0;
    const minCol = gridCells.length > 0 ? Math.min(...gridCells.map((c) => c.col)) : 0;
    const offsetCells: [number, number, string][] = preset.cells.map(([r, c, t]) => [r + minRow, c + minCol, t]);
    const offsetFits = offsetCells.every(([r, c]) => available.has(`${r},${c}`));

    if (offsetFits) {
      clearAllModules();
      placePreset(offsetCells);
      return;
    }

    // Auto-expand grid to fit the preset — create missing cells
    const cellsToUse = offsetCells;
    const merged = new Map<string, GridCell>();
    // Keep existing grid cells
    for (const c of gridCells) {
      merged.set(`${c.row},${c.col}`, { ...c, moduleType: null });
    }
    // Add any missing cells the preset needs
    for (const [r, c, t] of cellsToUse) {
      const key = `${r},${c}`;
      merged.set(key, { row: r, col: c, moduleType: t });
    }
    // For cells that already existed, apply module type from preset
    for (const [r, c, t] of cellsToUse) {
      const key = `${r},${c}`;
      const existing = merged.get(key)!;
      merged.set(key, { ...existing, moduleType: t });
    }
    setGridCellsDirect(Array.from(merged.values()));
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Tab toggle */}
      <div className="flex rounded-lg border border-gray-200 overflow-hidden">
        <button
          onClick={() => setTab("modules")}
          className={`flex-1 py-2 text-xs font-semibold transition-colors ${
            tab === "modules" ? "bg-brand-teal-800 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          {t("tabModules")}
        </button>
        <button
          onClick={() => setTab("presets")}
          className={`flex-1 py-2 text-xs font-semibold transition-colors ${
            tab === "presets" ? "bg-brand-teal-800 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
          }`}
        >
          {t("tabPresets")}
        </button>
      </div>

      {tab === "modules" ? (
        <>
          <h3 className="text-sm font-semibold text-brand-teal-800 uppercase tracking-wider">
            {t("tabModules")}
          </h3>
          <p className="text-xs text-gray-500">
            {t("modulesHelp")}
          </p>
          {maxModules !== -1 && (
            <div className={`text-xs font-medium rounded-lg px-3 py-1.5 ${
              atLimit ? "bg-red-50 text-red-600 border border-red-200" : "bg-gray-50 text-gray-500"
            }`}>
              {t("usage", { placed: usage.counted, max: maxModules })}
              {usage.freeTerraces > 0 && ` ${t("freeTerraces", { count: usage.freeTerraces })}`}
              {atLimit && ` ${t("limitReached")}`}
              {atLimit && (
                <a href="/pricing" className="ml-1 underline text-brand-amber-600 hover:text-brand-amber-700">
                  {t("upgradeLink")}
                </a>
              )}
              <span className="mt-0.5 block font-normal">
                {atLimit && roomForTerrace ? t("terraceStillFits") : t("terraceRule")}
              </span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {MODULE_TYPES.map((mod) => {
              const isSelected = selectedModuleType === mod.id;
              const count = moduleCounts.find((m) => m.id === mod.id)?.count || 0;
              return (
                <button
                  key={mod.id}
                  onClick={() =>
                    setSelectedModuleType(isSelected ? null : mod.id)
                  }
                  className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-left text-sm transition-all ${
                    isSelected
                      ? "border-brand-amber-500 bg-brand-amber-50 shadow-sm"
                      : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div
                    className="h-6 w-6 rounded flex-shrink-0"
                    style={{ backgroundColor: mod.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-800 truncate">{typeName(mod.id)}</div>
                    {count > 0 && (
                      <div className="text-xs text-gray-500">{t("placed", { count })}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <h3 className="text-sm font-semibold text-brand-teal-800 uppercase tracking-wider">
            {t("tabPresets")}
          </h3>
          <p className="text-xs text-gray-500">
            {t("presetsHelp")}
          </p>

          {/* Category filter */}
          <div className="flex gap-1">
            {(["house", "studio", "cabin"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setPresetCategory(cat)}
                className={`flex-1 rounded-lg py-1.5 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                  presetCategory === cat
                    ? "bg-brand-amber-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {t(`cat_${cat}`)}
              </button>
            ))}
          </div>

          {/* Preset cards */}
          <div className="space-y-2">
            {filteredPresets.map((preset) => (
              <button
                key={preset.id}
                onClick={() => handlePlacePreset(preset)}
                className="w-full rounded-lg border-2 border-gray-200 bg-white p-3 text-left hover:border-brand-amber-400 hover:bg-brand-amber-50 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-brand-teal-800">{tPreset(`${preset.id}.label`)}</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">{tPreset(`${preset.id}.description`)}</div>
                  </div>
                  <div className="text-[10px] text-gray-400 whitespace-nowrap">
                    {t("presetModules", { count: preset.cells.length })}
                  </div>
                </div>
                {/* Mini grid preview */}
                <div className="mt-2 flex gap-0.5 flex-wrap">
                  {preset.cells.map(([r, c, type], i) => {
                    const mt = MODULE_TYPES.find((m) => m.id === type);
                    return (
                      <div
                        key={i}
                        className="w-4 h-4 rounded-sm"
                        style={{ backgroundColor: mt?.color || "#888" }}
                        title={`${typeName(type)} (${r},${c})`}
                      />
                    );
                  })}
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Summary */}
      {placedModules.length > 0 && (
        <div className="mt-2 rounded-lg bg-brand-teal-50 p-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-brand-teal-800">
              {t("modulesPlaced", { count: placedModules.length })}
            </div>
            <button
              onClick={clearAllModules}
              className="text-[10px] text-red-500 hover:underline"
            >
              {t("clearAll")}
            </button>
          </div>
          <div className="text-xs text-brand-teal-600 mt-1">
            {t("totalArea", { total: String(builtAreaM2(placedModules)), usable: String(placedModules.length * MODULE_INTERIOR_AREA) })}
          </div>
        </div>
      )}
    </div>
  );
}
