"use client";

import { useMemo, useState } from "react";
import { useDesignStore } from "../../store";
import { getPresetsForType, fallbackPreset, getPreset, presetText, FLOOR_MATERIALS, WALL_MATERIALS } from "../../layouts";
import { useLocale, useTranslations } from "next-intl";
import { presetFitsWalls } from "../../rules/adapt";
import { placePreset, type LayoutRotation } from "../../layoutRotation";
import { roomGroups } from "../../rooms";
import { bestRotation } from "../../rules/suggestRotation";
import { DIR_TEXT, RULE_UI, uiLocale } from "../../rules/uiText";
import ModuleHeightPicker from "./ModuleHeightPicker";
import TerraceRoofPicker from "./TerraceRoofPicker";
import { moduleEstimate } from "./moduleEstimate";
import { useModuleText } from "@/i18n/useModuleText";
import { useUiText } from "@/i18n/useUiText";
import { useMoney } from "@/i18n/useMoney";

/** All available fixture options */
const FIXTURE_OPTIONS = [
  { id: "led-lighting", label: "Integrated Lighting", description: "LED cove & spot lighting", category: "electrical" },
  { id: "smart-thermostat", label: "Smart Thermostat", description: "Individual climate control", category: "smart" },
  { id: "usb-c-outlets", label: "USB-C Power Outlets", description: "2× integrated USB-C ports", category: "electrical" },
  { id: "ethernet", label: "Ethernet Port", description: "Cat6 network connection", category: "electrical" },
  { id: "tv-cable", label: "TV Cable Outlet", description: "Coaxial TV connection", category: "electrical" },
  { id: "smart-blinds", label: "Smart Blinds", description: "Motorized window blinds", category: "smart" },
  { id: "underfloor-heating", label: "Underfloor Heating", description: "Electric radiant floor", category: "plumbing" },
  { id: "water-supply", label: "Water Supply Point", description: "Hot & cold water connection", category: "plumbing" },
  { id: "drain-point", label: "Drain Point", description: "Wastewater connection", category: "plumbing" },
  { id: "smart-speaker", label: "Smart Speaker Mount", description: "Built-in speaker wiring", category: "smart" },
  { id: "security-sensor", label: "Security Sensor", description: "Motion & door sensor", category: "smart" },
  { id: "ev-charger-prep", label: "EV Charger Prep", description: "240V outlet for EV charging", category: "electrical" },
];

interface ConfigPanelProps {
  moduleRow: number;
  moduleCol: number;
}

export default function ConfigPanel({ moduleRow, moduleCol }: ConfigPanelProps) {
  const { eur } = useMoney();
  const tx = useUiText();
  const td = useTranslations("design");
  const { typeName, roomLabel } = useModuleText();
  const { modules, updateModuleConfig, finishLevel, moduleFixtures, setModuleFixtures } = useDesignStore();
  const mod = modules.find((m) => m.row === moduleRow && m.col === moduleCol);
  const [activeTab, setActiveTab] = useState<"layouts" | "materials" | "fixtures" | "review">("layouts");
  const lang = uiLocale(useLocale());
  // A2 (b): each preset at the quarter turn that suits this module's door / walls best
  const wallsKey = JSON.stringify(mod?.wallConfigs ?? null);
  const fits = useMemo(() => {
    const out = new Map<string, { rotation: LayoutRotation; mirrored: boolean; penalty: number }>();
    if (!mod) return out;
    for (const p of getPresetsForType(mod.moduleType)) out.set(p.id, bestRotation(mod, p.id));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod?.moduleType, mod?.heightVariant, wallsKey]);

  if (!mod) return null;

  // A1 (5.10): rules warn, they never block. Every preset stays listed; one that
  // needs a solid wall where this module has a window / opening is marked.
  // 2.23: half of a 2-module room only where the room has 2 modules of this type;
  // a retired preset only while this module still uses it.
  const sameRoom = (roomGroups(modules).find((r) => r.includes(mod)) ?? []).filter((m) => m.moduleType === mod.moduleType).length > 1;
  const offered = getPresetsForType(mod.moduleType).filter((p) => sameRoom || !p.companion || p.id === mod.layoutPreset);
  const active = getPreset(mod.moduleType, mod.layoutPreset);
  const presets = active && !offered.includes(active) ? [active, ...offered] : offered;
  const missingSides = (preset: (typeof presets)[number]) => {
    const p = placePreset(preset, fits.get(preset.id)?.rotation ?? 0, fits.get(preset.id)?.mirrored ?? false);
    return (p.needsSolidWall ?? []).filter((d) => !presetFitsWalls({ ...p, needsSolidWall: [d] }, mod.wallConfigs));
  };
  const modulePrice = moduleEstimate(mod, finishLevel).total;

  const TABS = [
    { id: "layouts" as const, label: "Layouts", icon: "⊞" },
    { id: "materials" as const, label: "Materials", icon: "◈" },
    { id: "fixtures" as const, label: "Fixtures", icon: "◉" },
    { id: "review" as const, label: "Review", icon: "☑" },
  ];

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Header */}
      <div className="border-b border-gray-200 p-5">
        <div className="text-[10px] font-bold text-brand-amber-600 uppercase tracking-wider">
          {tx("Module Configuration")}
        </div>
        <h2 className="mt-1 text-xl font-bold text-brand-teal-800">
          {roomLabel(mod.moduleType, mod.label)}
        </h2>
        <div className="mt-1 text-xs text-gray-400">
          {tx("3×3m Studio Module")}
        </div>
      </div>

      {/* Tab navigation */}
      <div className="border-b border-gray-200 px-5 pt-3">
        <div className="space-y-0.5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-left transition-colors ${
                activeTab === tab.id
                  ? "bg-brand-teal-50 font-semibold text-brand-teal-800"
                  : "text-gray-500 hover:bg-gray-50"
              }`}
            >
              <span className="text-base">{tab.icon}</span>
              {tx(tab.label)}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeTab === "layouts" && (
          <div>
            <ModuleHeightPicker mod={mod} />
            <TerraceRoofPicker mod={mod} />
            <h4 className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
              {tx("Preset Layouts")}
            </h4>
            <div className="space-y-2">
              {presets.map((preset) => {
                const fit = fits.get(preset.id);
                // the coarse solid-wall note only when the checker finds something at the best turn
                const missing = fit && fit.penalty === 0 ? [] : missingSides(preset);
                // fits the solid walls but still clashes with a door / path at every turn
                const doorMisfit = !missing.length && !!fit && fit.penalty >= 100;
                const text = presetText(preset, lang);
                return (
                  <button
                    key={preset.id}
                    onClick={() =>
                      updateModuleConfig(moduleRow, moduleCol, {
                        layoutPreset: preset.id,
                        // A2 (b): turned to the module's door / walls when picked
                        ...(mod.layoutPreset !== preset.id ? { layoutRotation: fit?.rotation ?? 0, layoutMirrored: fit?.mirrored ?? false } : {}),
                      })
                    }
                    className={`flex w-full items-center justify-between rounded-lg border-2 p-3 text-left transition-all ${
                      mod.layoutPreset === preset.id
                        ? "border-brand-amber-500 bg-brand-amber-50"
                        : `bg-white hover:border-gray-200 ${missing.length || doorMisfit ? "border-dashed border-gray-200" : "border-gray-100"}`
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-brand-teal-800">
                          {text.name}
                        </span>
                        {preset.tier === "premium" && (
                          <span className="rounded bg-brand-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-brand-amber-700 uppercase">
                            {tx("Premium")}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500">
                        {text.about}
                      </div>
                      {text.note && (
                        <div className="mt-1 text-[11px] leading-snug text-brand-amber-700" data-testid="preset-note">
                          ⓘ {text.note}
                        </div>
                      )}
                      {doorMisfit && (
                        <div className="mt-1 text-[11px] leading-snug text-brand-amber-700" data-testid="preset-door-note">
                          ⚠ {RULE_UI.doorMisfit[lang]}
                        </div>
                      )}
                      {missing.length > 0 && (
                        <div className="mt-1 text-[11px] leading-snug text-brand-amber-700" data-testid="preset-fit-note">
                          ⚠ {RULE_UI.needsSolidWall[lang]} {missing.map((d) => DIR_TEXT[d][lang]).join(", ")}.
                        </div>
                      )}
                    </div>
                    {mod.layoutPreset === preset.id && (
                      <span className="text-brand-amber-500 text-lg">✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "materials" && (
          <div className="space-y-6">
            {/* Floor Finish */}
            <div>
              <h4 className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                {tx("Flooring Material")}
              </h4>
              <div className="flex flex-wrap gap-3">
                {FLOOR_MATERIALS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() =>
                      updateModuleConfig(moduleRow, moduleCol, {
                        floorFinish: f.id,
                      })
                    }
                    className={`flex flex-col items-center gap-1.5 rounded-lg border-2 p-3 transition-all ${
                      mod.floorFinish === f.id
                        ? "border-brand-teal-800"
                        : "border-gray-100 hover:border-gray-200"
                    }`}
                  >
                    <div
                      className="h-12 w-12 rounded-lg"
                      style={{ backgroundColor: f.color }}
                    />
                    <span className="text-[10px] font-bold text-gray-600 uppercase">
                      {tx(f.label)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Wall Color */}
            <div>
              <h4 className="mb-3 text-xs font-bold text-gray-500 uppercase tracking-wider">
                {tx("Wall Color")}
              </h4>
              <div className="flex flex-wrap gap-3">
                {WALL_MATERIALS.map((w) => (
                  <button
                    key={w.id}
                    onClick={() =>
                      updateModuleConfig(moduleRow, moduleCol, {
                        wallColor: w.id,
                      })
                    }
                    className={`flex flex-col items-center gap-1.5 rounded-lg border-2 p-3 transition-all ${
                      mod.wallColor === w.id
                        ? "border-brand-teal-800"
                        : "border-gray-100 hover:border-gray-200"
                    }`}
                  >
                    <div
                      className="h-12 w-12 rounded-lg border border-gray-200"
                      style={{ backgroundColor: w.color }}
                    />
                    <span className="text-[10px] font-bold text-gray-600 uppercase">
                      {tx(w.label)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "fixtures" && (
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              {tx("Fixtures & Installations")}
            </h4>
            <p className="text-[10px] text-gray-400">
              {tx("Toggle fixtures for this module. These affect cost and technical drawings.")}
            </p>
            {(["electrical", "plumbing", "smart"] as const).map((cat) => {
              const items = FIXTURE_OPTIONS.filter((f) => f.category === cat);
              return (
                <div key={cat}>
                  <h5 className="mb-2 text-[10px] font-bold text-brand-amber-600 uppercase tracking-wider">
                    {cat === "electrical" ? tx("Electrical") : cat === "plumbing" ? tx("Plumbing") : tx("Smart Home")}
                  </h5>
                  <div className="space-y-1.5">
                    {items.map((fixture) => {
                      const key = `${moduleRow},${moduleCol}`;
                      const current = moduleFixtures[key] || [];
                      const isOn = current.includes(fixture.id);
                      return (
                        <div key={fixture.id} className="flex items-center justify-between rounded-lg border border-gray-100 bg-white p-3">
                          <div>
                            <div className="text-sm font-semibold text-brand-teal-800">{tx(fixture.label)}</div>
                            <div className="text-[10px] text-gray-500">{tx(fixture.description)}</div>
                          </div>
                          <button
                            onClick={() => {
                              const next = isOn ? current.filter((id) => id !== fixture.id) : [...current, fixture.id];
                              setModuleFixtures(moduleRow, moduleCol, next);
                            }}
                            className={`h-6 w-11 rounded-full p-0.5 transition-colors ${isOn ? "bg-brand-teal-800" : "bg-gray-200"}`}
                          >
                            <div className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${isOn ? "translate-x-5" : "translate-x-0"}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "review" && (
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              {tx("Configuration Summary")}
            </h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">{tx("Module Type")}</span>
                <span className="font-medium text-brand-teal-800">
                  {typeName(mod.moduleType)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{tx("Layout")}</span>
                <span className="font-medium text-brand-teal-800">
                  {(() => { const p = getPreset(mod.moduleType, mod.layoutPreset) || fallbackPreset(mod.moduleType); return p ? presetText(p, lang).name : tx("Default"); })()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{tx("Floor")}</span>
                <span className="font-medium text-brand-teal-800">
                  {tx(FLOOR_MATERIALS.find((f) => f.id === mod.floorFinish)?.label || "Oak")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{tx("Walls")}</span>
                <span className="font-medium text-brand-teal-800">
                  {tx(WALL_MATERIALS.find((w) => w.id === mod.wallColor)?.label || "Alabaster")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">{tx("Finish Level")}</span>
                <span className="font-medium text-brand-teal-800 capitalize">
                  {td(`finish_${finishLevel}`)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom bar: price + apply (room on the right for the floating AI button) */}
      <div className="border-t border-gray-200 bg-white p-4 md:pr-24">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold text-gray-400 uppercase">
              {tx("Current Configuration")}
            </div>
            <div className="text-sm font-medium text-brand-teal-800">
              {td(`finish_${finishLevel}`)} ·{" "}
              {typeName(mod.moduleType)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-semibold text-gray-400 uppercase">
              {tx("Module Estimate")}
            </div>
            <div className="text-xl font-bold text-brand-amber-600">
              {eur(modulePrice)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
