/**
 * The likely package of a public example and its price (Costin, 18 Dec 2026).
 *
 * Computed, never typed: the route from permits/route.ts for the usual case (a
 * detached annex on a village plot, next to a house), the price from the public
 * list of the annex calculator. Server side only: the calculator's price list
 * is client-safe, but the cards do not need it in the browser.
 */
import { projectGroup, projectPrice, type CalcKind, type ProjectPrice } from "@/features/annex-calculator/projectPrices";
import { MODULE_HEIGHTS } from "@/features/design/annex/moduleHeight";
import { checkPermitRoute, likelyAnnexRoute, type PermitRoute, type RouteInputs } from "@/features/design/permits/route";
import { sizeOf, type ShowModule, type UseCase } from "./uses";

/** Room type of the example → use in the price list. Anything else (living room, bedroom) counts as closed and equipped. */
const PRICE_KIND: Record<string, CalcKind> = {
  gazebo: "gazebo",
  terrace: "terrace-pergola",
  "summer-kitchen": "summer-kitchen",
  sauna: "sauna",
  "garden-office": "garden-office",
  bathroom: "bathroom",
};

function priceKind(m: ShowModule): CalcKind {
  if (m.type === "workshop") return m.preset === "garden-shed" ? "shed" : "workshop";
  return PRICE_KIND[m.type] ?? "other";
}

/** The module with the highest price group sets the price, as at checkout (sales/pricing.ts annexGroup). */
function dearest(u: UseCase): CalcKind {
  return u.modules.map(priceKind).sort((a, b) => projectGroup(b).localeCompare(projectGroup(a)))[0];
}

/**
 * "No formalities" only for a use the law names (class "possible"). Offices,
 * workshops, studios, gyms, music rooms, libraries, games rooms, saunas and the
 * lounge go to notification, the same rule as the calculator's workshop.
 */
export function likelyRoute(u: UseCase): PermitRoute {
  if (u.route === "permit") return "ac";
  const inputs: Partial<RouteInputs> = {
    kind: "annex",
    annexType: u.annex ?? "other",
    grossAreaM2: sizeOf(u).areaM2,
    annexHeightM: MODULE_HEIGHTS[u.height ?? "medium"].totalM,
    setting: "rural-intravilan",
    attached: false,
    commercialUse: false,
  };
  return (likelyAnnexRoute(inputs, u.route === "possible" ? "F1" : "N1") ?? checkPermitRoute(inputs)).route;
}

export const likelyPackage = (u: UseCase): ProjectPrice => projectPrice(likelyRoute(u), dearest(u));
