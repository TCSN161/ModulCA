/** Answers of the quiz → style, module count and the rest of the profile. No texts here (i18n.ts). */
import { computeStyleScores, STYLE_MATERIALS, STYLE_ARTICLE_MAP } from "@/knowledge/14-quiz/scoring/style-mapping";
import { quickEstimate } from "@/knowledge/14-quiz/scoring/module-estimator";
import { estimatedBuiltAreaM2 } from "@/features/design/sharedWalls";

export type Answers = Record<string, string>;

export function computeProfile(answers: Answers) {
  // --- Style scoring ---
  const styleWeights: Record<string, number> = {};
  const styleDirect = answers["style-overall"];
  if (styleDirect) {
    styleWeights[styleDirect] = (styleWeights[styleDirect] ?? 0) + 5;
  }
  // Material influence
  const matMap: Record<string, string[]> = {
    wood: ["warm-organic", "scandinavian-functional", "traditional-romanian"],
    concrete: ["modern-minimalist", "industrial-loft"],
    glass: ["modern-minimalist", "scandinavian-functional"],
    stone: ["traditional-romanian", "warm-organic"],
    mixed: ["eclectic-mixed"],
  };
  const mat = answers["material-preference"];
  if (mat && matMap[mat]) {
    for (const s of matMap[mat]) styleWeights[s] = (styleWeights[s] ?? 0) + 2;
  }
  // Nature connection → biophilic
  if (answers["nature-connection"] === "immersed" || answers["nature-connection"] === "significant") {
    styleWeights["biophilic-nature"] = (styleWeights["biophilic-nature"] ?? 0) + 3;
  }
  // Indoor-outdoor → biophilic / scandinavian
  if (answers["indoor-outdoor"] === "essential") {
    styleWeights["biophilic-nature"] = (styleWeights["biophilic-nature"] ?? 0) + 2;
    styleWeights["scandinavian-functional"] = (styleWeights["scandinavian-functional"] ?? 0) + 1;
  }
  // Minimalist scale
  if (answers["minimalist-scale"] === "minimalist") {
    styleWeights["modern-minimalist"] = (styleWeights["modern-minimalist"] ?? 0) + 2;
  }
  if (answers["minimalist-scale"] === "maximalist") {
    styleWeights["eclectic-mixed"] = (styleWeights["eclectic-mixed"] ?? 0) + 2;
  }
  // Color palette
  if (answers["color-palette"] === "warm") {
    styleWeights["warm-organic"] = (styleWeights["warm-organic"] ?? 0) + 1;
    styleWeights["traditional-romanian"] = (styleWeights["traditional-romanian"] ?? 0) + 1;
  }
  if (answers["color-palette"] === "neutral") {
    styleWeights["scandinavian-functional"] = (styleWeights["scandinavian-functional"] ?? 0) + 1;
    styleWeights["modern-minimalist"] = (styleWeights["modern-minimalist"] ?? 0) + 1;
  }
  if (answers["color-palette"] === "bold") {
    styleWeights["eclectic-mixed"] = (styleWeights["eclectic-mixed"] ?? 0) + 2;
  }

  const styleScores = computeStyleScores(styleWeights);
  const primaryStyle = styleScores[0]?.id ?? "scandinavian-functional";
  const secondaryStyles = styleScores.slice(1, 3).filter((s) => s.score > 0).map((s) => s.id);

  // --- Module estimation ---
  const householdMap: Record<string, number> = { "1": 1, "2": 2, "3-4": 3, "5+": 5 };
  const householdSize = householdMap[answers["household-size"]] ?? 2;
  const budgetLevel = answers["budget-range"] === "economy" ? "economy" as const
    : answers["budget-range"] === "premium" || answers["budget-range"] === "luxury" ? "premium" as const
    : "standard" as const;

  const est = quickEstimate(householdSize, budgetLevel);

  // Extra modules for specific needs
  let extraModules = 0;
  if (answers["work-from-home"] === "frequent" || answers["work-from-home"] === "fulltime") extraModules++;
  if (answers["hobby-space"] === "workshop" || answers["hobby-space"] === "gym") extraModules++;
  if (answers["guest-frequency"] === "frequent" || answers["guest-frequency"] === "permanent") extraModules++;
  if (answers["outdoor-time"] === "extensive") extraModules++;

  const totalModules = est.modules + extraModules;

  // --- Sustainability ---
  const sustainMap: Record<string, number> = { standard: 1, above: 2, high: 4, maximum: 5 };
  const sustainability = sustainMap[answers["energy-importance"]] ?? 2;

  // --- Biophilic ---
  const bioMap: Record<string, number> = { urban: 1, some: 2, significant: 4, immersed: 5 };
  const biophilic = bioMap[answers["nature-connection"]] ?? 2;

  return {
    primaryStyle,
    secondaryStyles,
    styleScores: styleScores.slice(0, 4),
    totalModules,
    grossArea: estimatedBuiltAreaM2(totalModules), // 5.36: shared walls (2.75 m pitch)
    usableArea: totalModules * 7,
    layout: est.layout,
    sustainability,
    biophilic,
    materials: STYLE_MATERIALS[primaryStyle] ?? [],
    articles: STYLE_ARTICLE_MAP[primaryStyle] ?? [],
    budgetLevel,
    householdSize,
  };
}

export type ComputedProfile = ReturnType<typeof computeProfile>;
