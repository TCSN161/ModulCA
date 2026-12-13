/**
 * ModulCA Project Architecture Map
 * ─────────────────────────────────
 * READ THIS FIRST when working on the project.
 * Eliminates exploratory file reads — everything Claude needs to orient.
 *
 * Last updated: 2026-04-04
 * Total files: 98 | Total lines: ~21,600
 */

/* ── Step Flow ─────────────────────────────────────────────── */

export const STEPS = [
  { n: 1,  id: "land",         route: "/project/[id]/land",         component: "features/land/components/LandDesigner.tsx",                  store: "useLandStore",        lines: 580 },
  { n: 2,  id: "marketplace",  route: "/project/[id]/marketplace",  component: "features/marketplace/components/MarketplacePage.tsx",         store: "useMarketplaceStore", lines: 1055 },
  { n: 3,  id: "design",       route: "/project/[id]/design",       component: "features/design/components/LayoutDesigner.tsx",               store: "useDesignStore",      lines: 350 },
  { n: 4,  id: "output",       route: "/project/[id]/output",       component: "features/preview/components/PreviewPage.tsx",                 store: "useDesignStore",      lines: 280 },
  { n: 5,  id: "style",        route: "/project/[id]/style",        component: "features/design/components/style/StylePage.tsx",              store: "useDesignStore",      lines: 437 },
  { n: 6,  id: "configure",    route: "/project/[id]/configure",    component: "features/design/components/configure/ConfigurePage.tsx",      store: "useDesignStore",      lines: 385 },
  { n: 7,  id: "visualize",    route: "/project/[id]/visualize",    component: "features/design/components/visualize/VisualizePage.tsx",      store: "useDesignStore",      lines: 390 },
  { n: 8,  id: "render",       route: "/project/[id]/render",       component: "features/design/components/render/RenderPage.tsx",            store: "useDesignStore",      lines: 1113 },
  { n: 9,  id: "technical",    route: "/project/[id]/technical",    component: "features/design/components/technical/TechnicalPage.tsx",      store: "useDesignStore",      lines: 710 },
  { n: 10, id: "walkthrough",  route: "/project/[id]/walkthrough",  component: "features/design/components/walkthrough/WalkthroughPage.tsx",  store: "useDesignStore",      lines: 751 },
  { n: 11, id: "products",     route: "/project/[id]/products",     component: "features/design/components/products/ProductsPage.tsx",        store: "useDesignStore",      lines: 879 },
  { n: 12, id: "finalize",     route: "/project/[id]/finalize",     component: "features/design/components/FinalizePage.tsx",                 store: "useDesignStore",      lines: 200 },
  { n: 13, id: "presentation", route: "/project/[id]/presentation", component: "features/presentation/components/PresentationPage.tsx",       store: "useDesignStore",      lines: 900 },
] as const;

/* ── Stores ────────────────────────────────────────────────── */

export const STORES = {
  useLandStore:        { file: "features/land/store.ts",        lines: 250, keys: "gridCells, gridRotation, mapCenter, polygon, phase" },
  useDesignStore:      { file: "features/design/store.ts",      lines: 399, keys: "modules, finishLevel, selectedModule, styleDirection, moodboardPins, savedRenders, moduleFixtures, wallConfigs, furnitureOverrides" },
  useMarketplaceStore: { file: "features/marketplace/store.ts", lines: 180, keys: "terrains, filters, favorites, selectedTerrain, landMode" },
  useAuthStore:        { file: "features/auth/store.ts",        lines: 210, keys: "isAuthenticated, userId, userName, userEmail, userTier, signUp(), signIn(), signInWithGoogle(), signOut(), canAccess()" },
} as const;

/* ── Split Files (completed refactors) ─────────────────────── */

export const SPLIT_FILES = {
  "TechnicalDrawing": { shell: "technical/TechnicalDrawing.tsx (173 lines)", parts: "technical/drawings/{FloorPlan,Section,Elevation,WallDetail,Mep,Foundation}Drawing.tsx + drawingConstants.ts" },
  "ModuleScene3D":    { shell: "visualize/ModuleScene3D.tsx (310 lines)",    parts: "visualize/scene/{WallBuilder,FurnitureRenderer,SceneHelpers}.tsx + constants.ts" },
  "RenderPage":       { shell: "render/RenderPage.tsx (860 lines)",          parts: "render/{renderConstants.ts, useRenderEngine.ts, RenderGallery.tsx}" },
} as const;

/* ── Remaining Large Files (>500 lines) ───────────────────── */

export const LARGE_FILES = {
  "ProductsPage.tsx":      { lines: 879,  path: "features/design/components/products/ProductsPage.tsx" },
  "WalkthroughPage.tsx":   { lines: 751,  path: "features/design/components/walkthrough/WalkthroughPage.tsx" },
  "TechnicalPage.tsx":     { lines: 710,  path: "features/design/components/technical/TechnicalPage.tsx" },
} as const;

/* ── Shared Dependencies ──────────────────────────────────── */

export const SHARED = {
  types:      "shared/types/index.ts — MODULE_TYPES, FINISH_LEVELS, BUILDING_PRESETS, SHARED_WALL_DISCOUNT, DESIGN_FEE_PERCENTAGE",
  layouts:    "features/design/layouts.ts — getPresetsForType(), FLOOR_MATERIALS, WALL_MATERIALS, getPreset()",
  placement:  "features/design/placement/ — where rooms go in a house: principles.ts (data + weights, R14 PLC-xx), planHouse() (search, used by wizard + Express), brokenPrinciples() (checks, also on the templates)",
  furnish:    "features/design/furnish.ts — 2.23: furniture + doors + windows of kitchen / living / bedrooms chosen per room (new houses only); presets in roomPresets.ts, rules in rules/furnishingRules.ts (R14 §11)",
  presentationPlans: "features/presentation/plan/ — floor plan + site sketch as plain shapes (floorPlan.ts, sitePlan.ts), drawn by PlanSvg (slides) and pdf/PlanPdf (PDF)",
  siteLayout: "features/site-layout/ — 5.38 garden sketch on the plot: generate.ts (pure, metres, house frame; sizes + sources in dims.ts) → plan (planShapes.ts) and 3D (Garden3D); choice in viewerPrefs.garden, null = none",
  styles:     "features/design/styles.ts — getStyleDirection(), FURNITURE_COLORS",
  module3d:   "features/design/components/shared/module3d.tsx — StaticFurniturePiece, ModuleBox, getPresetOverrides()",
  stepNav:    "features/design/components/shared/StepNav.tsx — step navigation bar",
  authTypes:  "features/auth/types.ts — ACCOUNT_TIERS, FeatureAccess, getTierConfig(), hasFeature()",
  authForm:   "features/auth/components/AuthForm.tsx — shared login/register form",
  projectSvc: "features/auth/projectService.ts — CRUD projects (Supabase or localStorage)",
  supabase:   "shared/lib/supabase.ts — Supabase client singleton, isDemoMode, getSupabase()",
  featureGate:"shared/components/FeatureGate.tsx — tier-based feature wrapper",
  authGuard:  "shared/components/AuthGuard.tsx — route protection (soft/hard)",
  slidePanel: "shared/components/SlideOverPanel.tsx — reusable slide-over panel",
  config:     "shared/config/index.ts — SUPABASE_URL (maps use Leaflet, no Mapbox)",
} as const;

/* ── Hydration Pattern (all step pages that show the design) ── */
// useLandDesignSync();   // features/design/hooks — restore + land → design sync (landSync.ts)
// Walls between modules: features/design/sharedWalls.ts. Doors: a view takes its modules through
// withHouseDoors(modules) (houseDoors.ts: one door per opening, from the furniture), then door.ts resolveDoor. Never save that result.
// Grid rows grow SOUTH (row 0 = north); only features/land/utils/grid.ts maps rows to geography.
// Local data is per project: modulca-design:<id>, modulca-land:<id> (shared/lib/projectScope.ts).

/* ── Account Tiers ─────────────────────────────────────────── */
// free:        Explorer    — 6 modules, 5 renders/mo, 2 projects, basic features (3-month beta → Premium)
// premium:     Premium     — €19.99/mo, 12 modules, 50 renders/mo, 10 projects, full features
// architect:   Architect   — €49.99/mo, 50 modules, 200 renders/mo, unlimited projects, DWG, collaboration
// constructor: Constructor — €149.90/mo, 200 modules, unlimited renders, white-label, API, dedicated support

/* ── Tech Stack ────────────────────────────────────────────── */
// Next.js 16.2.1 (App Router, output: "export" for GitHub Pages)
// React 19 | Zustand 5 | Three.js 0.183 | @react-three/fiber+drei
// Tailwind 3.4 | Leaflet 1.9 + react-leaflet 5 | Konva 10.2 | @react-pdf/renderer 4.3
// TypeScript 5 strict | Prisma 5.22 (not yet active) | NextAuth 5 beta (disabled)

/* ── FeatureGate wiring (Phase 2E) — DONE ────────────────── */
// All priority gates are implemented:
// ✅ RenderPage: aiRendersPerMonth quota + renderResolution tier lock
// ✅ TechnicalPage: permitTracker, drawingPresentation, exportPdf
// ✅ WalkthroughPage: autoTour (gaussian disabled pending GS3D integration)
// ✅ PresentationPage: pdfPresentation, sharableLink
// ✅ MarketplacePage: marketplaceList
// ✅ ConfigurePage: furnitureOverrides
// ✅ ProductsPage: partnerPricing, directPurchase
// ✅ FinalizePage: pdfPresentation
// ✅ ArchitectPage: projectCollaboration
// Pattern: <FeatureGate requires="featureKey">...</FeatureGate>

/* ── Naming Conventions ───────────────────────────────────── */
// Components: PascalCase.tsx | Stores: camelCase store.ts | Types: camelCase types.ts
// Routes: kebab-case | CSS: Tailwind utility classes | Colors: brand-teal-800, brand-amber-500
// Module IDs: bedroom, kitchen, bathroom, living, office, storage, hallway, terrace
