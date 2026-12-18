/**
 * Public project prices of the annex calculator, EUR (Costin, 18 Dec 2026).
 * Client-safe: never import `permit-package/sales/config.ts` here (server only).
 *
 * These are NOT the checkout prices. The notification price here includes the
 * architect's and structural engineer's signatures; the P3 package in
 * sales/config.ts excludes them, so the two differ on purpose.
 */
import type { AnnexGroup, AnnexKind } from "@/features/design/annex/annexTypes";
import type { PermitRoute } from "@/features/design/permits/route";

export type PricedRoute = Exclude<PermitRoute, "unknown">;

export const PROJECT_PRICES_EUR: Record<PricedRoute, Record<AnnexGroup, number>> = {
  none: { A: 149, B: 199, C: 249 },
  notification: { A: 690, B: 790, C: 890 },
  ac: { A: 990, B: 990, C: 990 },
};

/**
 * Same groups as sales/pricing.ts `moduleGroup` (a test keeps them equal), not
 * `AnnexType.group`, which puts the summer kitchen and the sauna in C.
 * Anything not listed is B, as there.
 */
const GROUP: Partial<Record<AnnexKind, AnnexGroup>> = {
  gazebo: "A",
  "terrace-pergola": "A",
  bathroom: "C",
  technical: "C",
};

export const projectGroup = (kind: AnnexKind): AnnexGroup => GROUP[kind] ?? "B";

export interface ProjectPrice {
  eur: number;
  route: PricedRoute;
  group: AnnexGroup;
  /** "from": the final price comes after the urbanism certificate */
  from: boolean;
}

/** A route that is still unknown is priced as a permit: never the cheaper promise by accident. */
export function projectPrice(route: PermitRoute, kind: AnnexKind): ProjectPrice {
  const r: PricedRoute = route === "unknown" ? "ac" : route;
  const group = projectGroup(kind);
  return { eur: PROJECT_PRICES_EUR[r][group], route: r, group, from: r === "ac" };
}
