/**
 * "Cât costă anexa mea": public 3-question calculator (no account).
 * Competitor analysis 17 Dec 2026, action 1 (approved by Costin).
 *
 * Pure. Nothing is priced here: the execution price comes from the app's one
 * design cost function (store.ts computeDesignStats → FINISH_LEVELS, shared-wall
 * reduction) WITHOUT its 8 % design fee, because the project has its own fixed
 * price (projectPrices.ts). The route comes from permits/route.ts.
 */
import { ANNEX_TYPES, type AnnexType } from "@/features/design/annex/annexTypes";
import { MODULE_HEIGHTS } from "@/features/design/annex/moduleHeight";
import { computeDesignStats, type ModuleConfig } from "@/features/design/store";
import {
  ANNEX_NO_FORMALITIES_MAX_M2,
  checkPermitRoute,
  likelyAnnexRoute,
  type RouteInputs,
  type RouteResult,
} from "@/features/design/permits/route";
import { ROUTE_STEPS, stepRouteKey, type RouteStep, type StepRouteKey } from "@/features/design/permits/routeSteps";
import { FINISH_LEVELS } from "@/shared/types";
import { projectPrice, type CalcKind, type ProjectPrice } from "./projectPrices";

/** Q2: where the plot is. Rural = inside a village / commune (intravilan). */
export type Place = "rural" | "urban";

export interface CalcInputs {
  kind: CalcKind;
  place: Place;
  modules: number;
}

export const MIN_MODULES = 1;
export const MAX_MODULES = 6;

/** Clear floor per module, m²: 15 cm walls → about 7.3, 25 cm walls → about 6.3 (2.70 / 2.50 m inside). */
export const CLEAR_M2_PER_MODULE = { min: 6.3, max: 7.3 } as const;

/** Annex uses the calculator offers: the ones that ship now ("soon" stays in the permit question only). */
export interface CalcType extends AnnexType {
  id: CalcKind;
}

/**
 * "Magazie / atelier" is two choices: art. 299 (2) c) names sheds ("magazii") among the
 * annexes without formalities, but not workshops, so a workshop is shown on notification
 * (likelyRoute N1, as for the garden office). Checkout groups: shed A, workshop B.
 */
function splitShed(a: AnnexType): CalcType[] {
  if (a.kind !== "shed-workshop") return [{ ...a, id: a.kind }];
  return [
    { ...a, id: "shed", group: "A", likelyRoute: { route: "F1", sure: true }, label: { ro: "Magazie", en: "Shed", nl: "Schuur" } },
    { ...a, id: "workshop", group: "B", likelyRoute: { route: "N1", sure: false, open: [1] }, label: { ro: "Atelier", en: "Workshop", nl: "Werkplaats" } },
  ];
}

export const CALC_TYPES: CalcType[] = ANNEX_TYPES.filter((a) => a.status === "active").flatMap(splitShed);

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
  /** modules only, without the design fee */
  modulesEur: number;
}

/** A price over the finish levels (basic → premium) and at the standard finish, the usual choice. */
export interface PriceRange {
  low: number;
  high: number;
  typical: number;
}

export interface CalcResult {
  type: CalcType;
  /** one band per finish level, cheapest first */
  bands: PriceBand[];
  /** Project price: fixed, by route and annex group. */
  project: ProjectPrice;
  /** Execution price, orientativ: the modules from the price list. Foundation, transport and assembly are added in the builder's offer. */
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
  /** small enough for "no formalities", but the law does not name this use */
  unnamedUse: boolean;
}

const round = (n: number, step: number) => Math.round(n / step) * step;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function calculate({ kind, place, modules }: CalcInputs): CalcResult {
  const type = CALC_TYPES.find((a) => a.id === kind) ?? CALC_TYPES[0];
  const n = Math.min(MAX_MODULES, Math.max(MIN_MODULES, Math.round(modules)));
  const mods = layout(priceRoomType(type), n);

  const bands: PriceBand[] = FINISH_LEVELS.map((f) => {
    const s = computeDesignStats(mods, f.id);
    return { finish: f.id, modulesEur: s.totalEstimate - s.designFee };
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
  const found = likely ?? exact;
  // the law names sheds where no formalities are needed: nothing left to confirm there
  const route: RouteResult = type.id === "shed" && found.route === "none"
    ? { ...found, notes: found.notes.filter((x) => x !== "annexUseUnclear") }
    : found;
  const stepKey = stepRouteKey(route);

  return {
    type,
    bands,
    project: projectPrice(route.route, type.id),
    execution: range((b) => b.modulesEur, 100),
    clearM2: { min: r1(n * CLEAR_M2_PER_MODULE.min), max: r1(n * CLEAR_M2_PER_MODULE.max) },
    grossM2,
    heightM,
    lowModule,
    route,
    routeAssumed: likely !== null,
    stepKey,
    steps: stepKey ? ROUTE_STEPS[stepKey] : [],
    unnamedUse: type.id === "workshop" && route.route === "notification" && grossM2 <= ANNEX_NO_FORMALITIES_MAX_M2,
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
