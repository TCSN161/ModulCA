/**
 * What the pricing page may say about the subscriptions (checked 18 Dec 2026).
 * A flag in auth/types.ts is not a feature: every row left out below had a flag
 * or a text, but no code behind it. Put a row back only when the feature runs.
 */
import { FEATURE_COMPARISON_ROWS, type AccountTier, type FeatureAccess } from "@/features/auth/types";

export type VisibleTierId = Exclude<AccountTier, "guest_free">;

/** Not built: the flag is read nowhere in the app. */
const NOT_BUILT: (keyof FeatureAccess)[] = [
  "exportDwg", "clientDashboard", "whiteLabel", "analytics", "importCadastralData",
  "customModuleDimensions", "maxTerrainSize",
  // /architect is one person's workspace in localStorage: no members, no invites
  "projectCollaboration",
  // "Share link" copies the address of a private project: the receiver gets the sign-in page
  "sharableLink",
  // images stop at 1536 × 864 (renderConstants.ts) on every paid plan: no 4K
  "renderResolution",
];

/** Built, but the same on every plan, so the table would show a difference that is not there. */
const SAME_FOR_ALL: (keyof FeatureAccess)[] = ["allModuleTypes", "allDrawingTypes", "permitTracker", "presentationTemplates"];

/** Internal level name, not a text for visitors. */
const INTERNAL: (keyof FeatureAccess)[] = ["aiConsultantTier"];

export const HIDDEN_ROWS = new Set<keyof FeatureAccess>([...NOT_BUILT, ...SAME_FOR_ALL, ...INTERNAL]);

export const PLAN_ROWS = FEATURE_COMPARISON_ROWS
  .map((group) => ({ ...group, features: group.features.filter((f) => !HIDDEN_ROWS.has(f.key)) }))
  .filter((group) => group.features.length > 0);

/** Number of texts in pricing.features.<tier> (checked against the messages in pricing.test.tsx). */
export const FEATURE_COUNT: Record<VisibleTierId, number> = { free: 8, premium: 10, architect: 8, constructor: 4 };

/** Numbers in the plan texts come from the tier config (BUG-ST17). */
export const featureParams = (f: FeatureAccess) => ({
  modules: f.maxModules,
  renders: f.aiRendersPerMonth,
  perDay: f.aiRendersPerDay,
  messages: f.aiConsultantMessagesPerDay,
  regions: f.knowledgeRegions,
  projects: f.maxProjects,
});
