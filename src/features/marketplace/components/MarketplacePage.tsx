"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useDataText } from "@/i18n/useDataText";
import StepNav from "@/features/design/components/shared/StepNav";
import { useMarketplaceStore, filterTerrains } from "../store";
import FeatureGate from "@/shared/components/FeatureGate";
import MobileStepFooter from "@/features/design/components/shared/MobileStepFooter";
import { useProjectId } from "@/shared/hooks/useProjectId";
import type { Terrain } from "../store";
import AnnexEntryFlow from "@/features/design/components/annexEntry/AnnexEntryFlow";
import AnnexEntryCard from "@/features/design/components/annexEntry/AnnexEntryCard";
import { useMoney } from "@/i18n/useMoney";

type LandMode = "choose" | "have-land" | "want-land" | "play" | "annex";

/* ------------------------------------------------------------------ */
/*  Zoning color map                                                   */
/* ------------------------------------------------------------------ */

const ZONING_COLORS: Record<string, { from: string; to: string }> = {
  residential: { from: "#34d399", to: "#059669" },
  mixed: { from: "#60a5fa", to: "#2563eb" },
  commercial: { from: "#fbbf24", to: "#d97706" },
};

const STATUS_STYLES: Record<string, string> = {
  available: "bg-emerald-100 text-emerald-700",
  reserved: "bg-amber-100 text-amber-700",
  sold: "bg-red-100 text-red-700",
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function MarketplacePage() {
  const projectId = useProjectId();
  const { terrains, filters, favorites, setFilter, clearFilters, toggleFavorite } =
    useMarketplaceStore();

  const router = useRouter();
  const tx = useTranslations("choose");
  const d = useDataText();
  const [mode, setMode] = useState<LandMode>("choose");
  const [detailId, setDetailId] = useState<string | null>(null);

  // "Let me play" mode — redirect to Land page with no params
  useEffect(() => {
    if (mode === "play") {
      router.push(`/project/${projectId}/land?mode=play`);
    }
  }, [mode, router]);

  // 5.17: /project/[id]/choose?start=annex opens the annex entry directly (from /project/new)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("start") === "annex") setMode("annex");
  }, []);

  const filtered = useMemo(() => filterTerrains(terrains, filters), [terrains, filters]);
  const cities = useMemo(() => [...new Set(terrains.map((t) => t.location.city))].sort(), [terrains]);
  const detailTerrain = detailId ? terrains.find((t) => t.id === detailId) : null;

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Header */}
      <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-6 shrink-0">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl font-bold text-brand-teal-800">
            Modul<span className="text-brand-amber-500">CA</span>
          </span>
        </Link>
        <StepNav activeStep={0} />
        {/* 1.08: the annex entry needs no land; this button took people off the route */}
        {mode !== "annex" && (
          <Link href={`/project/${projectId}/land`} className="shrink-0 rounded-lg bg-brand-olive-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-olive-800 transition-colors">
            {tx("nextDrawLand")}
          </Link>
        )}
      </header>

      {/* Mode Chooser — shown initially */}
      {mode === "choose" ? (
        <LandModeChooser onSelect={setMode} />
      ) : mode === "annex" ? (
        <AnnexEntryFlow projectId={projectId} onBack={() => setMode("choose")} />
      ) : mode === "have-land" ? (
        <HaveLandFlow onBack={() => setMode("choose")} />
      ) : mode === "want-land" ? (
        /* want-land = existing marketplace browse */
        <>
          <div className="flex flex-1 overflow-hidden">
            {/* Filters Sidebar */}
            <aside className="w-72 flex-shrink-0 border-r border-gray-200 bg-white overflow-y-auto p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">{tx("filters")}</h3>
                <div className="flex items-center gap-3">
                  <button onClick={() => setMode("choose")} className="text-[10px] text-brand-teal-800 hover:underline">
                    {tx("back")}
                  </button>
                  <button onClick={clearFilters} className="text-[10px] text-brand-amber-500 hover:underline">
                    {tx("clearAll")}
                  </button>
                </div>
              </div>

              {/* Area range */}
              <FilterSection label={tx("areaM2")}>
                <div className="flex gap-2">
                  <NumberInput
                    placeholder={tx("min")}
                    value={filters.minArea}
                    onChange={(v) => setFilter("minArea", v)}
                  />
                  <NumberInput
                    placeholder={tx("max")}
                    value={filters.maxArea}
                    onChange={(v) => setFilter("maxArea", v)}
                  />
                </div>
              </FilterSection>

              {/* Price range */}
              <FilterSection label={tx("priceEur")}>
                <div className="flex gap-2">
                  <NumberInput
                    placeholder={tx("min")}
                    value={filters.minPrice}
                    onChange={(v) => setFilter("minPrice", v)}
                  />
                  <NumberInput
                    placeholder={tx("max")}
                    value={filters.maxPrice}
                    onChange={(v) => setFilter("maxPrice", v)}
                  />
                </div>
              </FilterSection>

              {/* Zoning */}
              <FilterSection label={tx("zoning")}>
                <select
                  value={filters.zoning || ""}
                  onChange={(e) => setFilter("zoning", e.target.value || null)}
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
                >
                  <option value="">{tx("allTypes")}</option>
                  <option value="residential">{tx("zone_residential")}</option>
                  <option value="mixed">{tx("zone_mixed")}</option>
                  <option value="commercial">{tx("zone_commercial")}</option>
                </select>
              </FilterSection>

              {/* City */}
              <FilterSection label={tx("city")}>
                <select
                  value={filters.city || ""}
                  onChange={(e) => setFilter("city", e.target.value || null)}
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
                >
                  <option value="">{tx("allCities")}</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>{d(c)}</option>
                  ))}
                </select>
              </FilterSection>

              {/* Suitability score */}
              <FilterSection label={tx("minScore")}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={filters.minScore ?? 0}
                  onChange={(e) => {
                    const v = parseInt(e.target.value);
                    setFilter("minScore", v > 0 ? v : null);
                  }}
                  className="w-full accent-brand-amber-500"
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                  <span>0</span>
                  <span className="font-bold text-brand-teal-800">{filters.minScore ?? 0}+</span>
                  <span>100</span>
                </div>
              </FilterSection>

              {/* Results count */}
              <div className="mt-6 rounded-lg bg-brand-teal-800 p-3 text-center">
                <span className="text-2xl font-bold text-white">{filtered.length}</span>
                <span className="block text-[10px] text-brand-teal-200 uppercase tracking-wider">
                  {tx("terrainsFound", { count: filtered.length })}
                </span>
              </div>
            </aside>

            {/* Main Grid */}
            <main className="flex-1 overflow-y-auto p-6">
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-brand-teal-800">{tx("marketTitle")}</h1>
                <p className="text-sm text-gray-500 mt-1">{tx("marketSubtitle")}</p>
              </div>

              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="text-4xl mb-4">🏗️</div>
                  <p className="text-gray-500">{tx("noMatch")}</p>
                  <button onClick={clearFilters} className="mt-3 text-sm text-brand-amber-500 hover:underline">
                    {tx("clearFilters")}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {filtered.map((t) => (
                    <TerrainCard
                      key={t.id}
                      terrain={t}
                      isFavorite={favorites.includes(t.id)}
                      onToggleFavorite={() => toggleFavorite(t.id)}
                      onViewDetails={() => setDetailId(t.id)}
                    />
                  ))}
                </div>
              )}
            </main>
          </div>

          {/* Detail Modal */}
          {detailTerrain && (
            <TerrainDetailModal
              terrain={detailTerrain}
              isFavorite={favorites.includes(detailTerrain.id)}
              onToggleFavorite={() => toggleFavorite(detailTerrain.id)}
              onClose={() => setDetailId(null)}
            />
          )}
        </>
      ) : null}
      {mode === "annex" ? <div className="h-16 shrink-0 md:hidden" /> : <MobileStepFooter activeStep={0} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Land Mode Chooser — "I have land" vs "I want land"                 */
/* ------------------------------------------------------------------ */

function LandModeChooser({ onSelect }: { onSelect: (mode: LandMode) => void }) {
  const tx = useTranslations("choose");
  return (
    <div className="flex-1 flex items-center justify-center p-8 bg-brand-bone-100">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-10">
          <p className="label-caps mb-3">{tx("stepOne")}</p>
          <h1 className="text-3xl font-bold tracking-heading text-brand-charcoal mb-2">
            {tx("whereTitle")}
          </h1>
          <p className="text-brand-gray">
            {tx("whereSubtitle")}
          </p>
        </div>

        <AnnexEntryCard onSelect={() => onSelect("annex")} />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* I Have Land */}
          <button
            onClick={() => onSelect("have-land")}
            className="group rounded-[12px] border border-brand-bone-300 bg-white p-6 text-left shadow-card transition-all hover:shadow-subtle hover:border-brand-olive-400"
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[12px] bg-brand-bone-200 text-2xl group-hover:bg-brand-olive-100 transition-colors">
              🏡
            </div>
            <h2 className="text-base font-bold text-brand-charcoal mb-2">
              {tx("haveTitle")}
            </h2>
            <p className="text-xs text-brand-gray leading-relaxed mb-4">
              {tx("haveText")}
            </p>
            <div className="flex items-center gap-1 text-sm font-semibold text-brand-olive-700 group-hover:text-brand-olive-500 transition-colors">
              {tx("haveCta")}
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </button>

          {/* Browse Marketplace */}
          <button
            onClick={() => onSelect("want-land")}
            className="group rounded-[12px] border border-brand-bone-300 bg-white p-6 text-left shadow-card transition-all hover:shadow-subtle hover:border-brand-olive-400"
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[12px] bg-brand-bone-200 text-2xl group-hover:bg-brand-olive-100 transition-colors">
              🔍
            </div>
            <h2 className="text-base font-bold text-brand-charcoal mb-2">
              {tx("browseTitle")}
            </h2>
            <p className="text-xs text-brand-gray leading-relaxed mb-4">
              {tx("browseText")}
            </p>
            <div className="flex items-center gap-1 text-sm font-semibold text-brand-olive-700 group-hover:text-brand-olive-500 transition-colors">
              {tx("browseCta")}
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </button>

          {/* Let Me Play */}
          <button
            onClick={() => onSelect("play")}
            className="group rounded-[12px] border border-brand-bone-300 bg-white p-6 text-left shadow-card transition-all hover:shadow-subtle hover:border-brand-olive-400"
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[12px] bg-brand-bone-200 text-2xl group-hover:bg-brand-olive-100 transition-colors">
              🎮
            </div>
            <h2 className="text-base font-bold text-brand-charcoal mb-2">
              {tx("playTitle")}
            </h2>
            <p className="text-xs text-brand-gray leading-relaxed mb-4">
              {tx("playText")}
            </p>
            <div className="flex items-center gap-1 text-sm font-semibold text-brand-olive-700 group-hover:text-brand-olive-500 transition-colors">
              {tx("playCta")}
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </button>
        </div>

        {/* Sell your land CTA */}
        <div className="mt-8 rounded-[12px] border border-dashed border-brand-bone-400 bg-brand-bone-200 p-6 text-center">
          <p className="text-sm text-brand-gray">
            <span className="font-semibold text-brand-charcoal">{tx("sellQuestion")}</span>{" "}
            {tx("sellText")}
          </p>
          <FeatureGate requires="marketplaceList">
            <button
              onClick={() => onSelect("have-land")}
              className="mt-3 rounded-[12px] border border-brand-olive-700 px-4 py-2 text-sm font-semibold text-brand-olive-700 hover:bg-brand-olive-100 transition-colors"
            >
              {tx("listLand")}
            </button>
          </FeatureGate>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  "I Have Land" Flow                                                  */
/* ------------------------------------------------------------------ */

function HaveLandFlow({ onBack }: { onBack: () => void }) {
  const { num } = useMoney();
  const projectId = useProjectId();
  const tx = useTranslations("choose");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [county, setCounty] = useState("");
  const [area, setArea] = useState("");
  const [zoning, setZoning] = useState("residential");
  const [hasWater, setHasWater] = useState(true);
  const [hasElectricity, setHasElectricity] = useState(true);
  const [hasGas, setHasGas] = useState(false);
  const [hasSewer, setHasSewer] = useState(false);
  const [hasCU, setHasCU] = useState(false);
  const [notes, setNotes] = useState("");

  const canProceed = address.trim() && city.trim() && area.trim();

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (address) params.set("address", address);
    if (city) params.set("city", city);
    if (county) params.set("county", county);
    if (area) params.set("area", area);
    if (zoning) params.set("zoning", zoning);
    return params.toString();
  }, [address, city, county, area, zoning]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-2xl p-8">
        <button
          onClick={onBack}
          className="mb-6 flex items-center gap-1 text-sm text-brand-teal-800 hover:underline"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          {tx("back")}
        </button>

        <h1 className="text-2xl font-bold text-brand-teal-800 mb-1">{tx("detailsTitle")}</h1>
        <p className="text-sm text-gray-500 mb-8">
          {tx("detailsSubtitle")}
        </p>

        <div className="space-y-6">
          {/* Location */}
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">{tx("location")}</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{tx("street")}</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={tx("streetPh")}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{tx("cityTown")}</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={tx("cityPh")}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{tx("county")}</label>
                  <input
                    type="text"
                    value={county}
                    onChange={(e) => setCounty(e.target.value)}
                    placeholder={tx("countyPh")}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Terrain Details */}
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">{tx("terrainDetails")}</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{tx("areaRequired")}</label>
                  <input
                    type="number"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder={tx("areaPh")}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{tx("zoning")}</label>
                  <select
                    value={zoning}
                    onChange={(e) => setZoning(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:border-brand-amber-500 focus:outline-none"
                  >
                    <option value="residential">{tx("zone_residential")}</option>
                    <option value="mixed">{tx("mixedUse")}</option>
                    <option value="commercial">{tx("zone_commercial")}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">{tx("utilitiesAvailable")}</label>
                <div className="flex flex-wrap gap-3">
                  <ToggleChip label={tx("water")} active={hasWater} onToggle={() => setHasWater(!hasWater)} />
                  <ToggleChip label={tx("electricity")} active={hasElectricity} onToggle={() => setHasElectricity(!hasElectricity)} />
                  <ToggleChip label={tx("gas")} active={hasGas} onToggle={() => setHasGas(!hasGas)} />
                  <ToggleChip label={tx("sewer")} active={hasSewer} onToggle={() => setHasSewer(!hasSewer)} />
                </div>
              </div>
            </div>
          </div>

          {/* Permits */}
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">{tx("documentation")}</h3>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={hasCU}
                onChange={(e) => setHasCU(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-brand-amber-500 accent-brand-amber-500"
              />
              <div>
                <span className="text-sm font-medium text-gray-700">{tx("haveCu")}</span>
                <p className="text-[11px] text-gray-400 mt-0.5">{tx("cuHint")}</p>
              </div>
            </label>
            <div className="mt-4">
              <label className="block text-xs font-medium text-gray-600 mb-1">{tx("notes")}</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder={tx("notesPh")}
                className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500 resize-none"
              />
            </div>
          </div>

          {/* Summary + CTA */}
          {canProceed && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
              <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-3">{tx("quickEstimate")}</h3>
              <div className="space-y-1 text-sm text-gray-600">
                <div className="flex justify-between">
                  <span>{tx("terrainArea")}</span>
                  <span className="font-medium">{num(Number(area))} m²</span>
                </div>
                <div className="flex justify-between">
                  <span>{tx("maxModules")}</span>
                  <span className="font-medium">{Math.max(2, Math.floor(Number(area) / 40))}</span>
                </div>
                <div className="flex justify-between">
                  <span>{tx("recommendedLayout")}</span>
                  <span className="font-medium">
                    {Number(area) >= 600 ? tx("layoutVilla") : Number(area) >= 300 ? tx("layoutFamily") : tx("layoutCompact")}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Link
              href={`/project/${projectId}/land?${buildQueryString()}`}
              className={`flex-1 rounded-lg py-3 text-center text-sm font-bold text-white transition-colors ${
                canProceed
                  ? "bg-brand-amber-500 hover:bg-brand-amber-600"
                  : "bg-gray-300 pointer-events-none"
              }`}
            >
              {tx("startDesigning")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Terrain Card                                                       */
/* ------------------------------------------------------------------ */

function TerrainCard({
  terrain: t,
  isFavorite,
  onToggleFavorite,
  onViewDetails,
}: {
  terrain: Terrain;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onViewDetails: () => void;
}) {
  const { eur, num } = useMoney();
  const projectId = useProjectId();
  const tx = useTranslations("choose");
  const d = useDataText();
  const zc = ZONING_COLORS[t.zoning] || ZONING_COLORS.residential;
  const scoreColor = t.suitabilityScore > 70 ? "bg-emerald-500" : t.suitabilityScore > 40 ? "bg-amber-500" : "bg-red-500";

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      {/* Photo or gradient header */}
      <div
        className="h-36 relative bg-cover bg-center"
        style={t.photos.length > 0
          ? { backgroundImage: `url(${t.photos[0]})` }
          : { background: `linear-gradient(135deg, ${zc.from}, ${zc.to})` }
        }
      >
        {/* Status badge */}
        <span className={`absolute top-3 left-3 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${STATUS_STYLES[t.status]}`}>
          {tx(`status_${t.status}`)}
        </span>

        {/* Score badge */}
        <div className={`absolute top-3 right-12 ${scoreColor} rounded-full px-2 py-0.5`}>
          <span className="text-[10px] font-bold text-white">{t.suitabilityScore}/100</span>
        </div>

        {/* Favorite */}
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(); }}
          className="absolute top-2.5 right-3 text-xl transition-transform hover:scale-110"
        >
          {isFavorite ? "❤️" : "🤍"}
        </button>

        {/* Area overlay */}
        <div className="absolute bottom-3 left-3 bg-black/40 rounded-lg px-2 py-1">
          <span className="text-white text-xs font-bold">{num(t.area)} m²</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="font-semibold text-sm text-brand-teal-800 mb-1 line-clamp-1">{d(t.title)}</h3>
        <p className="text-[10px] text-gray-400 mb-2">{t.location.address}, {d(t.location.city)}</p>

        <div className="flex items-baseline gap-1 mb-3">
          <span className="text-lg font-bold text-brand-amber-600">{eur(t.price)}</span>
          <span className="text-[10px] text-gray-400">({eur(t.pricePerM2)}/m²)</span>
        </div>

        {/* Utilities */}
        <div className="flex gap-3 mb-3 text-[10px]">
          <UtilityBadge label={tx("water")} on={t.utilities.water} />
          <UtilityBadge label={tx("electric")} on={t.utilities.electricity} />
          <UtilityBadge label={tx("gas")} on={t.utilities.gas} />
          <UtilityBadge label={tx("sewer")} on={t.utilities.sewer} />
        </div>

        {/* Zoning tag */}
        <div className="flex items-center gap-2 mb-4">
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 capitalize">{tx(`zone_${t.zoning}`)}</span>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">{d(t.location.county)}</span>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={onViewDetails}
            className="flex-1 rounded-lg border border-gray-200 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            {tx("viewDetails")}
          </button>
          {t.status === "available" && (
            <Link
              href={`/project/${projectId}/land?lat=${t.location.lat}&lng=${t.location.lng}&address=${encodeURIComponent(t.location.address + ", " + t.location.city)}`}
              className="flex-1 rounded-lg bg-brand-amber-500 py-2 text-xs font-semibold text-white text-center hover:bg-brand-amber-600 transition-colors"
            >
              {tx("useTerrain")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Detail Modal                                                       */
/* ------------------------------------------------------------------ */

function TerrainDetailModal({
  terrain: t,
  isFavorite,
  onToggleFavorite,
  onClose,
}: {
  terrain: Terrain;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onClose: () => void;
}) {
  const { eur, num } = useMoney();
  const projectId = useProjectId();
  const tx = useTranslations("choose");
  const d = useDataText();
  const zc = ZONING_COLORS[t.zoning] || ZONING_COLORS.residential;
  const scoreColor = t.suitabilityScore > 70 ? "text-emerald-600" : t.suitabilityScore > 40 ? "text-amber-600" : "text-red-600";

  // Rough cost estimate: assume 6 modules at standard finish
  const estModules = Math.max(2, Math.floor(t.area / 80));
  const estModuleCost = estModules * 9300;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header gradient */}
        <div
          className="h-40 rounded-t-2xl relative"
          style={{ background: `linear-gradient(135deg, ${zc.from}, ${zc.to})` }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 bg-white/20 hover:bg-white/40 rounded-full w-8 h-8 flex items-center justify-center text-white text-lg transition-colors"
          >
            ×
          </button>
          <div className="absolute bottom-4 left-6">
            <h2 className="text-xl font-bold text-white">{d(t.title)}</h2>
            <p className="text-sm text-white/80">{t.location.address}, {d(t.location.city)}, {d(t.location.county)}</p>
          </div>
        </div>

        <div className="p-6">
          {/* Key metrics */}
          <div className="grid grid-cols-4 gap-3 mb-6">
            <MetricCard label={tx("area")} value={`${num(t.area)} m²`} />
            <MetricCard label={tx("price")} value={eur(t.price)} />
            <MetricCard label={tx("perM2")} value={eur(t.pricePerM2)} />
            <MetricCard label={tx("score")} value={`${t.suitabilityScore}/100`} valueClass={scoreColor} />
          </div>

          {/* Description */}
          <p className="text-sm text-gray-600 mb-6 leading-relaxed">{d(t.description)}</p>

          {/* Details grid */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="rounded-lg bg-gray-50 p-4">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase mb-2">{tx("zoningStatus")}</h4>
              <p className="text-sm font-medium text-brand-teal-800 capitalize">{tx(`zone_${t.zoning}`)}</p>
              <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${STATUS_STYLES[t.status]}`}>
                {tx(`status_${t.status}`)}
              </span>
            </div>
            <div className="rounded-lg bg-gray-50 p-4">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase mb-2">{tx("utilities")}</h4>
              <div className="grid grid-cols-2 gap-1 text-xs">
                <UtilityLine label={tx("water")} on={t.utilities.water} />
                <UtilityLine label={tx("electricity")} on={t.utilities.electricity} />
                <UtilityLine label={tx("gas")} on={t.utilities.gas} />
                <UtilityLine label={tx("sewer")} on={t.utilities.sewer} />
              </div>
            </div>
          </div>

          {/* Cost calculator preview */}
          <div className="rounded-lg border border-brand-amber-200 bg-brand-amber-50 p-4 mb-6">
            <h4 className="text-xs font-bold text-brand-amber-700 uppercase mb-3">{tx("projectCost")}</h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">{tx("terrain")}</span>
                <span className="font-medium">{eur(t.price)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">{tx("estModules", { count: estModules })}</span>
                <span className="font-medium">{eur(estModuleCost)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-brand-amber-200">
                <span className="font-bold text-brand-teal-800">{tx("estTotal")}</span>
                <span className="font-bold text-brand-amber-600">{eur(t.price + estModuleCost)}</span>
              </div>
            </div>
          </div>

          {/* Seller info */}
          <div className="rounded-lg bg-gray-50 p-4 mb-6">
            <h4 className="text-[10px] font-bold text-gray-400 uppercase mb-2">{tx("seller")}</h4>
            <p className="text-sm font-medium text-brand-teal-800">{t.seller.name}</p>
            <p className="text-xs text-gray-500">{t.seller.phone}</p>
            <p className="text-xs text-gray-500">{t.seller.email}</p>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            {t.status === "available" && (
              <Link
                href={`/project/${projectId}/land?lat=${t.location.lat}&lng=${t.location.lng}&address=${encodeURIComponent(t.location.address + ", " + t.location.city)}`}
                className="flex-1 rounded-lg bg-brand-amber-500 py-3 text-sm font-semibold text-white text-center hover:bg-brand-amber-600 transition-colors"
              >
                {tx("useThisTerrain")}
              </Link>
            )}
            <button
              onClick={onToggleFavorite}
              className="rounded-lg border border-gray-200 px-4 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
            >
              {isFavorite ? tx("savedFav") : tx("saveFav")}
            </button>
            <a
              href={`mailto:${t.seller.email}?subject=${tx("mailSubject", { title: d(t.title) })}`}
              className="rounded-lg border border-brand-teal-800 px-4 py-3 text-sm font-medium text-brand-teal-800 hover:bg-brand-teal-50 transition-colors"
            >
              {tx("contactSeller")}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Small helper components                                            */
/* ------------------------------------------------------------------ */

function FilterSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <label className="mb-1.5 block text-[10px] font-bold text-gray-400 uppercase tracking-wider">{label}</label>
      {children}
    </div>
  );
}

function NumberInput({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <input
      type="number"
      placeholder={placeholder}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm focus:border-brand-amber-500 focus:outline-none"
    />
  );
}

function UtilityBadge({ label, on }: { label: string; on: boolean }) {
  return (
    <span className={`flex items-center gap-0.5 ${on ? "text-emerald-600" : "text-gray-300"}`}>
      {on ? "✓" : "✗"} {label}
    </span>
  );
}

function UtilityLine({ label, on }: { label: string; on: boolean }) {
  return (
    <div className={`flex items-center gap-1 ${on ? "text-emerald-600" : "text-gray-400"}`}>
      <span>{on ? "✓" : "✗"}</span>
      <span>{label}</span>
    </div>
  );
}

function MetricCard({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="rounded-lg bg-gray-50 p-3 text-center">
      <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">{label}</div>
      <div className={`text-sm font-bold ${valueClass || "text-brand-teal-800"}`}>{value}</div>
    </div>
  );
}

function ToggleChip({ label, active, onToggle }: { label: string; active: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-emerald-100 text-emerald-700 border border-emerald-300"
          : "bg-gray-100 text-gray-400 border border-gray-200"
      }`}
    >
      {active ? "✓" : "✗"} {label}
    </button>
  );
}
