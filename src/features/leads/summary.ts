/** 6.05 — short project summary sent with a quote request. Pure: the component passes the store values. */
import { annexKindForRoomType, annexType } from "@/features/design/annex/annexTypes";
import { heightSpec, tallestVariant } from "@/features/design/annex/moduleHeight";
import { checkPermitRoute, type RouteInputs } from "@/features/design/permits/route";
import { computeProjectCost } from "@/features/design/projectCost";
import type { SelectedProduct } from "@/features/design/productSelection";
import type { useDesignStore } from "@/features/design/store";
import type { Locale } from "@/i18n/config";
import type { ProjectSummary } from "./schema";

type DesignState = ReturnType<typeof useDesignStore.getState>;

export function buildProjectSummary(opts: {
  modules: DesignState["modules"];
  finishLevel: DesignState["finishLevel"];
  selectedProducts: SelectedProduct[];
  /** Answers of the permit tracker for this project (permits/storage.ts). */
  routeInputs?: Partial<RouteInputs>;
  typeName: (moduleType: string) => string;
  lang: Locale;
}): ProjectSummary | null {
  const { modules, finishLevel, selectedProducts, routeInputs = {}, typeName, lang } = opts;
  if (!modules.length) return null;
  const cost = computeProjectCost({ modules, finishLevel, selectedProducts });
  const types = [...new Set(modules.map((m) => m.moduleType))];
  const kinds = [...new Set(types.map((t) => annexKindForRoomType(t)))];
  const isAnnex = kinds.every((k) => k !== undefined);
  const heightM = heightSpec(tallestVariant(modules.map((m) => m.heightVariant))).totalM;
  const annex = isAnnex && kinds.length === 1 && kinds[0] ? annexType(kinds[0]) : undefined;
  const { route } = checkPermitRoute({
    kind: isAnnex ? "annex" : "house",
    grossAreaM2: cost.totalArea,
    ...(isAnnex ? { annexHeightM: heightM } : {}),
    ...(annex ? { annexType: annex.kind } : {}),
    ...routeInputs,
  });
  // The annex catalogue has the full label ("Foișor / terasă acoperită"); otherwise up to 3 rooms by name.
  const type = annex ? annex.label[lang] : types.slice(0, 3).map(typeName).concat(types.length > 3 ? ["…"] : []).join(" + ");
  const likelyRoute = route === "unknown" ? annex?.likelyRoute?.route : undefined;
  return {
    type: type.slice(0, 120),
    modules: modules.length,
    areaM2: cost.totalArea,
    heightM,
    finish: finishLevel,
    estimateEur: Math.round(cost.grandTotal),
    route,
    ...(likelyRoute ? { likelyRoute } : {}),
  };
}
