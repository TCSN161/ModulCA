"use client";

import { useEffect, useState } from "react";
import { formatNumber } from "@/shared/lib/format";
import Link from "next/link";
import ModuleFloorPlan from "./ModuleFloorPlan";
import CombinedFloorPlan from "./CombinedFloorPlan";
import ConfigPanel from "./ConfigPanel";
import DoorControls, { DOOR_UI } from "./DoorControls";
import { RoomSelectionBar, WallBetweenMenu, type WallMenuState } from "./RoomControls";
import { ROOM_UI, uiLocale } from "../../rules/uiText";
import { useLocale, useTranslations } from "next-intl";
import RotateLayoutControl from "../shared/RotateLayoutControl";
import { useDesignStore } from "../../store";
import type { WallSide, WallType, WallThickness, WallConfigs, ModuleConfig } from "../../store";
import { getEffectiveThickness, WALL_THICKNESS_SPECS } from "../../store";
import { useSaveDesign } from "../../hooks/useSaveDesign";
import { MODULE_TYPES, FINISH_LEVELS } from "@/shared/types";
import { getPreset, fallbackPreset, presetText, FLOOR_MATERIALS, WALL_MATERIALS } from "../../layouts";
import StepNav from "../shared/StepNav";
import MobileStepFooter from "../shared/MobileStepFooter";
import { useProjectId } from "@/shared/hooks/useProjectId";
import FeatureGate from "@/shared/components/FeatureGate";
import { useLandDesignSync } from "@/features/design/hooks/useLandDesignSync";
import { useProjectReady } from "../../hooks/useProjectReady";
import StepSkeleton from "../shared/StepSkeleton";
import { useUiText } from "@/i18n/useUiText";
import { useModuleText } from "@/i18n/useModuleText";

type ViewMode = "single" | "all";

/** Wall upgrade pricing (EUR) — mirrors store constants */
const WALL_PRICES: Record<WallType, number> = {
  solid: 0,
  window: 800,
  "window-high": 350,
  door: 600,
  none: -200,
  shared: 0,
};

const WALL_SIDES: WallSide[] = ["north", "south", "east", "west"];
const EXTERIOR_WALL_OPTIONS: WallType[] = ["solid", "window", "window-high", "door", "none"];
/** A2: between two modules: same room (open) / door / full wall (set on both modules) */
const INTERIOR_WALL_OPTIONS: WallType[] = ["shared", "door", "solid", "window"];

function wallLabel(type: WallType): string {
  switch (type) {
    case "solid": return "Solid Wall";
    case "window": return "Window";
    case "window-high": return "High Window";
    case "door": return "Door";
    case "none": return "No Wall";
    case "shared": return "Same Room (open)";
  }
}

function wallPriceLabel(type: WallType): string {
  const p = WALL_PRICES[type];
  if (p > 0) return `+\u20AC${p}`;
  if (p < 0) return `\u20AC${p}`;
  return "included";
}

/** Compute the wall-upgrade cost delta for one module */
function moduleWallCost(wc: WallConfigs): number {
  let cost = 0;
  for (const s of WALL_SIDES) cost += WALL_PRICES[wc[s]];
  return cost;
}

/** Sidebar section: Wall configuration dropdowns + module inspection */
const THICKNESS_OPTIONS: WallThickness[] = [15, 25, 30];

function WallSidebar({ mod }: { mod: ModuleConfig }) {
  const tx = useUiText();
  const { typeName, roomLabel } = useModuleText();
  const td = useTranslations("design");
  const lang = useLocale();
  const updateWallConfig = useDesignStore((s) => s.updateWallConfig);
  const setInteriorWall = useDesignStore((s) => s.setInteriorWall);
  const updateWallThickness = useDesignStore((s) => s.updateWallThickness);
  const modules = useDesignStore((s) => s.modules);
  const finishLevel = useDesignStore((s) => s.finishLevel);
  const thickness = getEffectiveThickness(mod);

  const mt = MODULE_TYPES.find((t) => t.id === mod.moduleType);
  const preset = getPreset(mod.moduleType, mod.layoutPreset)
    || fallbackPreset(mod.moduleType);
  const floorMat = FLOOR_MATERIALS.find((f) => f.id === mod.floorFinish);
  const wallMat = WALL_MATERIALS.find((w) => w.id === mod.wallColor);
  const furnitureCount = preset?.furniture.length ?? 0;
  const finish = FINISH_LEVELS.find((f) => f.id === finishLevel);
  const basePrice = finish?.pricePerModule ?? 0;
  const wallCost = moduleWallCost(mod.wallConfigs);
  const thicknessCost = WALL_SIDES.reduce((sum, s) => sum + WALL_THICKNESS_SPECS[thickness[s]].costPerWall, 0);
  const estimatedCost = basePrice + wallCost + thicknessCost;

  // Detect interior walls
  const occupied = new Set(modules.map((m) => `${m.row},${m.col}`));
  const isInterior: Record<WallSide, boolean> = {
    north: occupied.has(`${mod.row - 1},${mod.col}`),
    south: occupied.has(`${mod.row + 1},${mod.col}`),
    west: occupied.has(`${mod.row},${mod.col - 1}`),
    east: occupied.has(`${mod.row},${mod.col + 1}`),
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Module Inspection */}
      <div>
        <h3 className="mb-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          {tx("Module Info")}
        </h3>
        <div
          className="mb-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold text-white"
          style={{ backgroundColor: mt?.color ?? "#888" }}
        >
          {mt?.icon} {roomLabel(mod.moduleType, mod.label)}
        </div>
        <div className="space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span className="text-gray-500">{tx("Type")}</span>
            <span className="font-medium text-brand-teal-800">{typeName(mod.moduleType)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">{tx("Layout")}</span>
            <span className="font-medium text-brand-teal-800">{preset ? presetText(preset, lang, mod.moduleType).name : tx("Default")}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">{tx("Floor")}</span>
            <span className="font-medium text-brand-teal-800">{tx(floorMat?.label ?? mod.floorFinish)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">{tx("Wall Color")}</span>
            <span className="font-medium text-brand-teal-800">{tx(wallMat?.label ?? mod.wallColor)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">{tx("Furniture")}</span>
            <span className="font-medium text-brand-teal-800">{furnitureCount} {tx("items")}</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-gray-100">
            <span className="text-gray-500 font-semibold">{tx("Est. Cost")}</span>
            <span className="font-bold text-brand-amber-600">&euro;{formatNumber(estimatedCost)}</span>
          </div>
        </div>
      </div>

      {/* Wall Configuration */}
      <div>
        <h3 className="mb-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          {tx("Wall Config")}
        </h3>
        <div className="space-y-2">
          {WALL_SIDES.map((side) => {
            const current = mod.wallConfigs[side];
            const interior = isInterior[side];
            const options = interior ? INTERIOR_WALL_OPTIONS : EXTERIOR_WALL_OPTIONS;
            return (
              <div key={side} className="rounded-md border border-gray-100 bg-white p-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-gray-500 uppercase">
                    {td(`side_${side}`)}
                    {interior && (
                      <span className="ml-1 text-amber-500 font-normal normal-case">{tx("(interior)")}</span>
                    )}
                  </span>
                  <span className={`text-[10px] font-semibold ${WALL_PRICES[current] > 0 ? "text-red-500" : WALL_PRICES[current] < 0 ? "text-green-600" : "text-gray-400"}`}>
                    {tx(wallPriceLabel(current))}
                  </span>
                </div>
                <select
                  value={current}
                  onChange={(e) => (interior ? setInteriorWall : updateWallConfig)(mod.row, mod.col, side, e.target.value as WallType)}
                  className="w-full rounded border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-brand-teal-800 focus:outline-none focus:ring-1 focus:ring-brand-teal-400"
                >
                  {options.map((opt) => (
                    <option key={opt} value={opt}>
                      {tx(wallLabel(opt))} ({tx(wallPriceLabel(opt))})
                    </option>
                  ))}
                </select>
                {/* 5.29: door position / swing / hinge; a door to the next room is the same one there */}
                {current === "door" && <DoorControls mod={mod} side={side} />}
                {/* Wall thickness selector — only for physical walls */}
                {current !== "none" && (
                  <div className="mt-1 flex items-center gap-1">
                    <span className="text-[9px] text-gray-400 min-w-[50px]">{tx("Thickness")}:</span>
                    <div className="flex gap-0.5 flex-1">
                      {THICKNESS_OPTIONS.map((t) => {
                        const active = thickness[side] === t;
                        const spec = WALL_THICKNESS_SPECS[t];
                        return (
                          <button
                            key={t}
                            onClick={() => updateWallThickness(mod.row, mod.col, side, t)}
                            className={`flex-1 rounded px-1 py-0.5 text-[9px] font-medium transition-colors ${
                              active
                                ? "bg-brand-teal-600 text-white"
                                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                            }`}
                            title={`${spec.label} — U=${spec.uValue} W/(m²·K)${spec.costPerWall > 0 ? ` +€${spec.costPerWall}` : ""}`}
                          >
                            {t}cm
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* Wall pricing impact total */}
        <div className="mt-2 flex items-center justify-between rounded-md bg-gray-50 px-2 py-1.5 text-[10px]">
          <span className="font-semibold text-gray-500 uppercase">{tx("Wall Impact")}</span>
          <span className={`font-bold ${wallCost > 0 ? "text-red-500" : wallCost < 0 ? "text-green-600" : "text-gray-400"}`}>
            {wallCost > 0 ? "+" : ""}&euro;{formatNumber(wallCost)}
          </span>
        </div>
        {thicknessCost > 0 && (
          <div className="mt-1 flex items-center justify-between rounded-md bg-amber-50 px-2 py-1.5 text-[10px]">
            <span className="font-semibold text-amber-700 uppercase">{tx("Insulation Upgrade")}</span>
            <span className="font-bold text-amber-600">+&euro;{formatNumber(thicknessCost)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ConfigurePage() {
  const tx = useUiText();
  const { roomLabel } = useModuleText();
  const projectId = useProjectId();
  const { modules, selectedModule, setSelectedModule } = useDesignStore();
  const [viewMode, setViewMode] = useState<ViewMode>("single");
  const [mobileSidebar, setMobileSidebar] = useState<"left" | "right" | null>(null);
  // A2: rooms of 2+ modules (All Modules view)
  const [roomKeys, setRoomKeys] = useState<string[]>([]);
  const [wallMenu, setWallMenu] = useState<WallMenuState | null>(null);
  const lang = uiLocale(useLocale());
  const { saved, handleSave } = useSaveDesign();

  useLandDesignSync();
  const projectReady = useProjectReady(); // 1.10: no "No modules" flash

  // Default to first module if none selected
  useEffect(() => {
    if (modules.length > 0 && !selectedModule) {
      setSelectedModule({ row: modules[0].row, col: modules[0].col });
    }
  }, [modules, selectedModule, setSelectedModule]);

  const currentMod = selectedModule
    ? modules.find(
        (m) => m.row === selectedModule.row && m.col === selectedModule.col
      )
    : null;

  if (!projectReady) return <StepSkeleton />;

  if (modules.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500">{tx("No modules configured yet.")}</p>
          <Link href={`/project/${projectId}/land`} className="mt-4 btn-accent inline-block">
            {tx("Go to Step 1")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Top Nav */}
      <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-3 md:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl font-bold text-brand-teal-800">
            Modul<span className="text-brand-amber-500">CA</span>
          </span>
        </Link>
        <StepNav activeStep={5} />
        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors ${saved ? "bg-green-600" : "bg-brand-teal-800 hover:bg-brand-teal-700"}`}
          >
            {saved ? tx("Saved!") : tx("Save")}
          </button>
        </div>
      </header>

      {/* Module selector bar */}
      <div className="flex items-center gap-2 border-b border-gray-200 bg-white px-3 md:px-6 py-2 md:py-3 overflow-x-auto">
        {modules.map((mod) => {
          const mt = MODULE_TYPES.find((m) => m.id === mod.moduleType);
          const isActive =
            selectedModule?.row === mod.row && selectedModule?.col === mod.col;
          return (
            <button
              key={`${mod.row}-${mod.col}`}
              onClick={() => setSelectedModule({ row: mod.row, col: mod.col })}
              className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-sm whitespace-nowrap transition-all ${
                isActive
                  ? "border-brand-amber-500 bg-brand-amber-50"
                  : "border-gray-100 bg-white hover:border-gray-200"
              }`}
            >
              <div
                className="h-4 w-4 rounded"
                style={{ backgroundColor: mt?.color || "#888" }}
              />
              <span className={isActive ? "font-semibold text-brand-teal-800" : "text-gray-600"}>
                {roomLabel(mod.moduleType, mod.label)}
              </span>
            </button>
          );
        })}

        {/* View mode toggle */}
        <div className="ml-4 hidden sm:flex items-center rounded-lg border border-gray-200 bg-gray-50 p-0.5">
          <button
            onClick={() => setViewMode("single")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
              viewMode === "single"
                ? "bg-white text-brand-teal-800 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tx("Single Module")}
          </button>
          <button
            onClick={() => setViewMode("all")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
              viewMode === "all"
                ? "bg-white text-brand-teal-800 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tx("All Modules")}
          </button>
        </div>

        <div className="ml-auto hidden md:flex items-center gap-2">
          <Link
            href={`/project/${projectId}/style`}
            className="text-sm text-gray-500 hover:text-brand-teal-800"
          >
            ← {tx("Back to Style")}
          </Link>
          <Link
            href={`/project/${projectId}/visualize`}
            className="rounded-lg bg-brand-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-amber-600"
          >
            {tx("3D Preview")} →
          </Link>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Left sidebar — wall configuration */}
        <aside className="hidden md:block w-64 flex-shrink-0 border-r border-gray-200 bg-white overflow-y-auto">
          {currentMod ? (
            <WallSidebar mod={currentMod} />
          ) : (
            <div className="p-4 text-sm text-gray-400">{tx("Select a module")}</div>
          )}
        </aside>

        {/* Center — floor plan */}
        <main className="relative flex-1 flex overflow-auto bg-gray-100 p-4 md:p-8">
          <div className="m-auto flex flex-col items-center gap-4">
            {currentMod && <RotateLayoutControl module={currentMod} />}
            {viewMode === "single" ? (
              currentMod && <ModuleFloorPlan module={currentMod} />
            ) : (
              <>
                <RoomSelectionBar keys={roomKeys} onClear={() => setRoomKeys([])} />
                <CombinedFloorPlan
                  modules={modules}
                  selectedModule={selectedModule}
                  onSelectModule={(m) => { setSelectedModule(m); setRoomKeys([]); }}
                  selectedKeys={roomKeys}
                  onToggleModule={({ row, col }) => {
                    const k = `${row},${col}`;
                    setRoomKeys((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
                  }}
                  onWallClick={(row, col, side, at) => setWallMenu({ row, col, side, ...at })}
                  roomLabel={ROOM_UI.room[lang]}
                  blockedLabel={DOOR_UI.blocked[lang]}
                />
                {wallMenu && <WallBetweenMenu menu={wallMenu} onClose={() => setWallMenu(null)} />}
              </>
            )}
          </div>
        </main>

        {/* Right — config panel (furniture overrides gated) */}
        <aside className="hidden md:block w-80 flex-shrink-0 border-l border-gray-200 bg-gray-50">
          {selectedModule && (
            <FeatureGate requires="furnitureOverrides">
              <ConfigPanel
                moduleRow={selectedModule.row}
                moduleCol={selectedModule.col}
              />
            </FeatureGate>
          )}
        </aside>

        {/* Mobile FAB to toggle sidebars */}
        <div className="md:hidden fixed bottom-4 right-4 flex flex-col gap-2 z-50">
          <button
            onClick={() => setMobileSidebar(mobileSidebar === "left" ? null : "left")}
            className="h-12 w-12 rounded-full bg-brand-teal-800 text-white shadow-lg flex items-center justify-center"
            aria-label={tx("Toggle wall config")}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" /></svg>
          </button>
          <button
            onClick={() => setMobileSidebar(mobileSidebar === "right" ? null : "right")}
            className="h-12 w-12 rounded-full bg-brand-amber-500 text-white shadow-lg flex items-center justify-center"
            aria-label={tx("Toggle settings panel")}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          </button>
        </div>

        {/* Mobile slide-over panel */}
        {mobileSidebar !== null && (
          <div className="md:hidden fixed inset-0 z-40">
            <div className="absolute inset-0 bg-black/30" onClick={() => setMobileSidebar(null)} />
            <aside
              className={`absolute top-0 bottom-0 w-80 max-w-[85vw] bg-white shadow-xl overflow-y-auto ${
                mobileSidebar === "left" ? "left-0" : "right-0"
              }`}
            >
              <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
                <span className="text-sm font-bold text-brand-teal-800">
                  {mobileSidebar === "left" ? tx("Wall Config") : tx("Module Settings")}
                </span>
                <button onClick={() => setMobileSidebar(null)} className="text-gray-400 hover:text-gray-600">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              {mobileSidebar === "left" ? (
                currentMod ? <WallSidebar mod={currentMod} /> : <div className="p-4 text-sm text-gray-400">{tx("Select a module")}</div>
              ) : (
                selectedModule && <ConfigPanel moduleRow={selectedModule.row} moduleCol={selectedModule.col} />
              )}
            </aside>
          </div>
        )}
      </div>
      <MobileStepFooter activeStep={5} />
    </div>
  );
}
