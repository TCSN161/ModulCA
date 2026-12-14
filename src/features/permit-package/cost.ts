/**
 * 5.27 (architect feedback A11): "people want to know early what it costs".
 * Estimated-cost lines for the package, from the app's ONE cost function
 * (design/projectCost.ts computeProjectCost). Indicative only: the price
 * list of the app, not a builder's offer. Pure, Romanian text.
 */
import { computeProjectCost } from "@/features/design/projectCost";
import type { ModuleConfig } from "@/features/design/store";
import { priceGroups } from "@/features/design/terraceRoof";
import { FINISH_LEVELS, DESIGN_FEE_PERCENTAGE } from "@/shared/types";
import type { PackageInputs } from "./types";

export interface CostLine { label: string; eur: number; total?: boolean }

const FINISH_RO: Record<string, string> = { basic: "de bază", standard: "standard", premium: "premium" };

/** "12.345 €" (Romanian thousands separator, no decimals). */
export function eurRo(v: number): string {
  const n = Math.round(v);
  const s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${n < 0 ? "−" : ""}${s} €`;
}

export function costLines(inp: PackageInputs, modules: ModuleConfig[]): { lines: CostLine[]; finishRo: string; perM2: number } {
  const finishLevel = inp.finishLevel ?? "standard";
  const c = computeProjectCost({ modules, finishLevel });
  const finish = FINISH_LEVELS.find((f) => f.id === finishLevel) ?? FINISH_LEVELS[1];
  const { rooms: n, covered, open } = priceGroups(modules);
  const lines: CostLine[] = !n ? [] : [
    { label: `${n === 1 ? "Modul" : `${n} module`} prefabricat${n === 1 ? "" : "e"}, finisaj ${FINISH_RO[finish.id] ?? finish.id} (${eurRo(finish.pricePerModule)} / modul)`, eur: n * finish.pricePerModule },
  ];
  const terraces = (k: number, what: string, each: number) => {
    if (k) lines.push({ label: `${k === 1 ? "Terasă" : `${k} terase`} ${what} (${eurRo(each)} / buc.)`, eur: k * each });
  };
  terraces(covered, "cu acoperiș / foișor", finish.terraceCovered);
  terraces(open, "fără acoperiș", finish.terraceOpen);
  if (c.sharedWallDiscount) lines.push({ label: "Reducere pentru pereții comuni între module", eur: -c.sharedWallDiscount });
  if (c.wallUpgradeCost + c.thicknessUpgradeCost) lines.push({ label: "Pereți cu ferestre / uși și grosimi alese", eur: c.wallUpgradeCost + c.thicknessUpgradeCost });
  lines.push({ label: `Proiectare și coordonare (${Math.round(DESIGN_FEE_PERCENTAGE * 100)} %)`, eur: c.designFee });
  if (c.productCost) lines.push({ label: "Produse alese din catalog", eur: c.productCost });
  lines.push({ label: "Total estimativ", eur: c.grandTotal, total: true });
  return { lines, finishRo: FINISH_RO[finish.id] ?? finish.id, perM2: c.totalArea ? c.grandTotal / c.totalArea : 0 };
}

/** What the estimate leaves out — stated on the page so nobody reads it as an offer. */
export const COST_NOTES_RO = [
  "Estimarea este orientativă, calculată automat din lista de prețuri a aplicației ModulCA pentru proiectul desenat. Nu este o ofertă și nu obligă MCA SRL sau constructorul.",
  "Nu sunt incluse, dacă nu se precizează altfel în oferta constructorului: transportul și macaraua, pregătirea terenului și reazemele, racordul electric de la locuință, treapta de intrare, mobilierul și taxele (TVA după caz).",
  "Prețul final se stabilește prin oferta scrisă a constructorului, după vizita la amplasament.",
];
