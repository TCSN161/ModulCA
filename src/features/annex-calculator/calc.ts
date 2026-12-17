/**
 * 10.xx — "Cât costă anexa mea": public 3-question calculator (no account).
 * Competitor analysis 17 Dec 2026, action 1 (approved by Costin).
 *
 * Pure. Nothing is priced here: the amounts come from the app's one design
 * cost function (store.ts computeDesignStats → FINISH_LEVELS, shared-wall
 * reduction, design fee) and the route from permits/route.ts. Indicative only.
 */
import { ANNEX_TYPES, type AnnexKind, type AnnexType } from "@/features/design/annex/annexTypes";
import { MODULE_HEIGHTS } from "@/features/design/annex/moduleHeight";
import { computeDesignStats, type ModuleConfig } from "@/features/design/store";
import {
  checkPermitRoute,
  likelyAnnexRoute,
  type RouteInputs,
  type RouteResult,
} from "@/features/design/permits/route";
import { ROUTE_STEPS, stepRouteKey, type RouteStep, type StepRouteKey } from "@/features/design/permits/routeSteps";
import { FINISH_LEVELS } from "@/shared/types";

/** Q2: where the plot is. Rural = inside a village / commune (intravilan). */
export type Place = "rural" | "urban";

export interface CalcInputs {
  kind: AnnexKind;
  place: Place;
  modules: number;
}

export const MIN_MODULES = 1;
export const MAX_MODULES = 6;

/** Clear floor per module, m²: 15 cm walls → about 7.3, 25 cm walls → about 6.3 (2.70 / 2.50 m inside). */
export const CLEAR_M2_PER_MODULE = { min: 6.3, max: 7.3 } as const;

/** Annex uses the calculator offers: the ones that ship now ("soon" stays in the permit question only). */
export const CALC_TYPES: AnnexType[] = ANNEX_TYPES.filter((a) => a.status === "active");

/** Room type the price list knows for a use: a pergola / terrace is an open deck. */
function priceRoomType(a: AnnexType): string {
  if (a.kind === "terrace-pergola") return "terrace";
  return a.roomType ?? "garden-office";
}

/** n modules, laid out compactly: one row up to 3, then two rows (shared walls as a builder would set them). */
function layout(roomType: string, n: number): ModuleConfig[] {
  const cols = n <= 3 ? n : Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => ({
    row: Math.floor(i / cols),
    col: i % cols,
    moduleType: roomType,
    label: roomType,
    layoutPreset: "",
    floorFinish: "",
    wallColor: "",
    furnitureOverrides: {},
    wallConfigs: { north: "solid", south: "solid", east: "solid", west: "solid" },
  }) as ModuleConfig);
}

export interface PriceBand {
  finish: string;
  modulesEur: number;
  /** "Proiectare și coordonare" (DESIGN_FEE_PERCENTAGE) */
  designEur: number;
  totalEur: number;
}

/** A price over the finish levels (basic → premium) and at the standard finish, the usual choice. */
export interface PriceRange {
  low: number;
  high: number;
  typical: number;
}

export interface CalcResult {
  type: AnnexType;
  /** one band per finish level, cheapest first */
  bands: PriceBand[];
  /**
   * Project price: design + dossier = DESIGN_FEE_PERCENTAGE of the works, the same
   * for every route (no per-route project fee reaches client code).
   */
  project: PriceRange;
  /** Execution price, orientativ: the modules from the price list. Foundation and assembly are in the builder's offer. */
  execution: PriceRange;
  clearM2: { min: number; max: number };
  /** built (gross) area on the 2.75 m pitch, m² — what the law's 20 / 50 m² limits look at */
  grossM2: number;
  heightM: number;
  lowModule: boolean;
  route: RouteResult;
  /** true = the route assumes the usual case (likelyAnnexRoute), not answers */
  routeAssumed: boolean;
  stepKey: StepRouteKey | null;
  steps: RouteStep[];
}

const round = (n: number, step: number) => Math.round(n / step) * step;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function calculate({ kind, place, modules }: CalcInputs): CalcResult {
  const type = CALC_TYPES.find((a) => a.kind === kind) ?? CALC_TYPES[0];
  const n = Math.min(MAX_MODULES, Math.max(MIN_MODULES, Math.round(modules)));
  const mods = layout(priceRoomType(type), n);

  const bands: PriceBand[] = FINISH_LEVELS.map((f) => {
    const s = computeDesignStats(mods, f.id);
    return {
      finish: f.id,
      modulesEur: s.totalEstimate - s.designFee,
      designEur: s.designFee,
      totalEur: s.totalEstimate,
    };
  });
  const standard = bands.find((b) => b.finish === "standard") ?? bands[0];
  const range = (pick: (b: PriceBand) => number, step: number): PriceRange => {
    const v = bands.map(pick);
    return { low: round(Math.min(...v), step), high: round(Math.max(...v), step), typical: round(pick(standard), step) };
  };
  const grossM2 = computeDesignStats(mods, "standard").totalArea;

  const lowModule = type.lowModuleOk;
  const heightM = MODULE_HEIGHTS[lowModule ? "low" : "standard"].totalM;
  const inputs: Partial<RouteInputs> = {
    kind: "annex",
    annexType: type.kind,
    grossAreaM2: grossM2,
    annexHeightM: heightM,
    setting: place === "rural" ? "rural-intravilan" : "urban",
    attached: false,
    commercialUse: false,
    ...(type.kind === "terrace-pergola" ? { fixedRoof: false } : {}),
  };
  const exact = checkPermitRoute(inputs);
  const likely = exact.route === "unknown" ? likelyAnnexRoute(inputs, type.likelyRoute?.route) : null;
  const route = likely ?? exact;
  const stepKey = stepRouteKey(route);

  return {
    type,
    bands,
    project: range((b) => b.designEur, 10),
    execution: range((b) => b.modulesEur, 100),
    clearM2: { min: r1(n * CLEAR_M2_PER_MODULE.min), max: r1(n * CLEAR_M2_PER_MODULE.max) },
    grossM2,
    heightM,
    lowModule,
    route,
    routeAssumed: likely !== null,
    stepKey,
    steps: stepKey ? ROUTE_STEPS[stepKey] : [],
  };
}

/** Documents named across the steps, once each, in order. */
export function routeDocuments(steps: RouteStep[], lang: "ro" | "en" | "nl"): string[] {
  const seen = new Set<string>();
  for (const s of steps) for (const d of s.documents) seen.add(d[lang]);
  return [...seen];
}

/** "12.300 €" in RO / NL, "€12,300" in EN. */
export function eur(v: number, lang: "ro" | "en" | "nl"): string {
  const n = Math.round(v);
  if (lang === "en") return `€${n.toLocaleString("en-GB")}`;
  return `${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} €`;
}
