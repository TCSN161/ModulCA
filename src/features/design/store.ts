"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { FINISH_LEVELS, SHARED_WALL_DISCOUNT, DESIGN_FEE_PERCENTAGE, MODULE_INTERIOR_AREA } from "@/shared/types";
import { isOutdoor } from "./houseWalls";
import type { GridCell } from "@/features/land/store";
import { useQuizStore } from "@/features/quiz/store";
import { toPersistedRender } from "./renderStorage";
import {
  STYLE_DEFAULTS,
  defaultThicknessForWallType,
  computeWallThicknessDefaults,
  computeWallConfigs,
} from "./moduleDefaults";
import { withDoorChoice } from "./houseDoors";
import { syncDesignWithLand, buildModules, landMap, type LandBaseline } from "./landSync";
import { readScoped, writeScoped, removeScoped } from "@/shared/lib/projectScope";
import type { HeightVariant } from "./annex/moduleHeight";
import { normalizeRotation, toPresetFrame, type LayoutRotation } from "./layoutRotation";
import { addSavedView, removeSavedView, cleanViewerPrefs, type SavedView, type ViewerPrefs } from "./viewerPrefs";
import { cleanDoorSpec, type DoorSpec } from "./door";
import type { ExtraId, GardenStyle } from "@/features/site-layout/types";

/** 5.29: stored door choices, invalid values dropped (non-destructive load). */
function cleanDoors(v: unknown): ModuleConfig["doors"] {
  const out: NonNullable<ModuleConfig["doors"]> = {};
  if (!v || typeof v !== "object") return out;
  for (const s of ["north", "south", "east", "west"] as WallSide[]) {
    const spec = cleanDoorSpec((v as Record<string, unknown>)[s]);
    if (Object.keys(spec).length) out[s] = spec;
  }
  return out;
}
import { getPreset, fallbackPreset } from "./layouts";
import { withInteriorWall, joinModules as joinRooms, separateModules as separateRooms } from "./rooms";
import { upgradeAutomaticWalls } from "./defaultLayout";
import { footprint, pricedSides } from "./sharedWalls";
import { basePriceOf, pricedWithoutWalls } from "./terraceRoof";

/**
 * Bump this when the localStorage schema changes.
 * Old data with a different version will be discarded on load.
 */
const STORE_VERSION = 2;

export type FinishLevelId = "basic" | "standard" | "premium";
export type StyleDirectionId = "scandinavian" | "industrial" | "warm-contemporary" | "mediterranean" | "japanese-wabi-sabi" | "traditional-romanian" | "biophilic-organic" | "eclectic-mixed" | null;
/**
 * "shared" = open toward the neighbour module (same room, no wall);
 * "window-high" = small high window, 60 × 40 cm, sill 1.70 m (bathroom; A2, Costin 8 Dec).
 */
export type WallType = "solid" | "window" | "window-high" | "door" | "none" | "shared";
export type WallSide = "north" | "south" | "east" | "west";
export type WallThickness = 15 | 25 | 30; // cm — 15 interior, 25 standard exterior, 30 enhanced insulation

export interface FurnitureOverride {
  x?: number;
  z?: number;
  color?: string;
  rotation?: number; // Y-axis rotation in radians
}

export interface MoodboardPin {
  id: string;
  imageUrl: string; // base64 data URL or external URL
  label: string;
  source: "upload" | "curated" | "url";
}

export interface SavedRender {
  id: string;
  /**
   * JPEG data URI (≤1024 px, see renderPersistence.ts), an http(s) URL, or ""
   * when the image is in Storage and not signed yet (renderStorage.ts).
   */
  imageUrl: string;
  /** Object path in the private `project-renders` bucket (migration 015) */
  storagePath?: string;
  /** Full-size copy (original resolution) in the same bucket; storagePath is the ≤1024 px preview */
  fullPath?: string;
  /** In memory only: expiry (ms epoch) of a signed `imageUrl` */
  urlExpiresAt?: number;
  label: string;
  /** Engine that produced the image (server `X-AI-Engine`) */
  engine: string;
  moduleType: string;
  createdAt: string;
  /** Auto-generated description for presentation (Step 13) */
  description?: string;
  /** The prompt used to generate this render */
  prompt?: string;
  /** text2img = prompt only, img2img = a base image was sent (see baseSource) */
  mode?: "text2img" | "img2img";
  /** img2img base: the captured 3D view or an uploaded photo (BUG-ST03) */
  baseSource?: "scene" | "upload";
  /** Resolution used */
  resolution?: string;
  /** Engines that failed before `engine` answered (BUG-ST29) */
  fallbackFrom?: string[];
  /** 3D camera of a "Randează ce vezi" render: preset, lens (mm), single/all modules (5.03-A) */
  view?: { camera: "overview" | "exterior" | "interior" | "garden" | "garden-eye"; focalMm: number; viewMode: "single" | "all" };
}

export interface WallConfigs {
  north: WallType;
  south: WallType;
  east: WallType;
  west: WallType;
}

/** Per-side wall thickness in cm. Auto-computed from wall types if not set. */
export interface WallThicknessConfigs {
  north: WallThickness;
  south: WallThickness;
  east: WallThickness;
  west: WallThickness;
}

/** Wall layer compositions by thickness class.
 *  Each buildup sums exactly to its stated thickness.
 *  15cm = 150mm, 25cm = 250mm, 30cm = 300mm. */
export const WALL_THICKNESS_SPECS: Record<WallThickness, {
  label: string;
  labelRo: string;
  layers: { material: string; mm: number }[];
  uValue: number;  // W/(m²·K) — lower is better insulation
  costPerWall: number; // EUR per wall segment
}> = {
  15: {
    label: "Interior (15cm)",
    labelRo: "Interior (15cm)",
    layers: [
      { material: "Plasterboard", mm: 12.5 },
      { material: "Steel C-Studs + Mineral Wool", mm: 125 },
      { material: "Plasterboard", mm: 12.5 },
    ], // total 150mm
    uValue: 0.55,
    costPerWall: 0,
  },
  25: {
    label: "Standard Exterior (25cm)",
    labelRo: "Exterior Standard (25cm)",
    layers: [
      { material: "Exterior Cladding", mm: 20 },
      { material: "Ventilated Air Gap", mm: 25 },
      { material: "Wind Barrier (MgO Board)", mm: 10 },
      { material: "Mineral Wool Insulation", mm: 100 },
      { material: "Steel Frame (C-Studs)", mm: 75 },
      { material: "Vapour Barrier (PE Film)", mm: 5 },
      { material: "Interior Plasterboard", mm: 15 },
    ], // total 250mm
    uValue: 0.22,
    costPerWall: 0,
  },
  30: {
    label: "Enhanced Insulation (30cm)",
    labelRo: "Izolație Îmbunătățită (30cm)",
    layers: [
      { material: "Exterior Cladding", mm: 20 },
      { material: "Ventilated Air Gap", mm: 25 },
      { material: "Exterior Sheathing (MgO Board)", mm: 15 },
      { material: "Mineral Wool Insulation", mm: 120 },
      { material: "Steel Frame (SIP)", mm: 80 },
      { material: "Vapour Barrier", mm: 5 },
      { material: "Service Cavity (Battens)", mm: 20 },
      { material: "Interior Plasterboard", mm: 15 },
    ], // total 300mm
    uValue: 0.15,
    costPerWall: 450,
  },
};

export interface ModuleConfig {
  row: number;
  col: number;
  moduleType: string;
  label: string;
  layoutPreset: string;
  floorFinish: string;
  wallColor: string;
  /** Per-preset furniture overrides: layoutPreset → furnitureId → override */
  furnitureOverrides: Record<string, Record<string, FurnitureOverride>>;
  wallConfigs: WallConfigs;
  /** Per-side wall thickness (cm). Auto-populated from wall types if missing. */
  wallThicknessConfigs?: WallThicknessConfigs;
  /**
   * 5.12: "low" = ≤ 2.5 m total, flat roof (annex no-formalities route,
   * CATUC art. 299 (2) c)). Missing = "standard" (saved projects unchanged).
   */
  heightVariant?: HeightVariant;
  /**
   * Whole layout turned clockwise (layoutRotation.ts). Missing = 0. Overrides
   * above stay in the preset's own frame.
   */
  layoutRotation?: LayoutRotation;
  /** 2.23: the layout is mirrored west–east before it is turned. Missing = no (saved projects unchanged). */
  layoutMirrored?: boolean;
  /**
   * 5.29: the user's door choices per wall (door.ts: position / swing / hinge).
   * Missing = the layout's automatic door (default centred, swinging in).
   */
  doors?: Partial<Record<WallSide, DoorSpec>>;
  /** Terrace only: with posts and a roof (terraceRoof.ts). Missing = deck only (saved projects unchanged). */
  terraceRoof?: boolean;
}

/** Get the furniture overrides for the module's current layout preset. */
export function getPresetOverrides(mod: ModuleConfig): Record<string, FurnitureOverride> {
  return mod.furnitureOverrides[mod.layoutPreset] ?? {};
}

interface DesignStore {
  // Imported from Step 1
  modules: ModuleConfig[];
  finishLevel: FinishLevelId;
  gridRotation: number;
  /** Land cells (type per "row,col") at the last sync; null = never synced */
  landBaseline: LandBaseline | null;
  /** 2 = row 0 is north, same as the land grid; 1 = saved before that fix */
  orientation: number;
  /** Bring modules in line with the land grid; edits on unchanged cells stay */
  syncWithLand: (cells: GridCell[], rotation: number, northPivot: number | null) => void;

  // Style (Step 4 - Design Vision)
  styleDirection: StyleDirectionId;
  styleDescription: string;
  stylePhoto: string | null; // base64 or URL
  setStyleDirection: (dir: StyleDirectionId) => void;
  setStyleDescription: (desc: string) => void;
  setStylePhoto: (photo: string | null) => void;
  applyStyleToModules: () => void;

  // Moodboard
  moodboardPins: MoodboardPin[];
  addMoodboardPin: (pin: MoodboardPin) => void;
  removeMoodboardPin: (id: string) => void;
  reorderMoodboardPins: (pins: MoodboardPin[]) => void;

  // Saved AI renders for presentation
  savedRenders: SavedRender[];
  addSavedRender: (render: SavedRender) => void;
  removeSavedRender: (id: string) => void;

  // Module fixtures (electrical, plumbing, smart home)
  moduleFixtures: Record<string, string[]>; // "row,col" → fixture ids

  /** 5.20: facade colour + views saved for the Render step (viewerPrefs.ts) */
  viewerPrefs: ViewerPrefs;
  setFacadeColor: (id: string) => void;
  /** 5.38: garden sketch; null = none */
  setGarden: (style: GardenStyle | null) => void;
  /** 5.39: recommended garden elements; [] = only the essentials */
  setGardenExtras: (extras: ExtraId[]) => void;
  saveViewForRender: (view: SavedView) => void;
  removeViewForRender: (id: string) => void;
  setModuleFixtures: (row: number, col: number, fixtures: string[]) => void;

  // Actions
  setModulesFromGrid: (cells: GridCell[], rotation: number) => void;
  setFinishLevel: (level: FinishLevelId) => void;
  updateModuleConfig: (row: number, col: number, config: Partial<ModuleConfig>) => void;
  updateWallConfig: (row: number, col: number, side: WallSide, wallType: WallType) => void;
  /** 5.29: change the door on one wall (merged into ModuleConfig.doors). */
  setDoor: (row: number, col: number, side: WallSide, patch: DoorSpec | null) => void;
  /** A2: the wall between two modules, set on BOTH (shared = same room, door, solid). */
  setInteriorWall: (row: number, col: number, side: WallSide, wallType: WallType) => void;
  /** A2: "Unește în cameră" / "Separă" for the selected modules ("row,col" keys). */
  joinModules: (keys: string[]) => void;
  separateModules: (keys: string[]) => void;
  updateWallThickness: (row: number, col: number, side: WallSide, thickness: WallThickness) => void;
  updateFurnitureOverride: (row: number, col: number, furnitureId: string, override: FurnitureOverride) => void;
  resetAllFurnitureOverrides: () => void;
  selectedModule: { row: number; col: number } | null;
  selectedFurniture: string | null;
  setSelectedModule: (m: { row: number; col: number } | null) => void;
  setSelectedFurniture: (id: string | null) => void;

  // Module operations
  swapModules: (a: { row: number; col: number }, b: { row: number; col: number }) => void;

  // Persistence
  saveToLocalStorage: () => void;
  loadFromLocalStorage: () => void;

  // Computed helpers
  getStats: () => {
    totalModules: number;
    totalArea: number;
    usableArea: number;
    floorArea: number;
    sharedWalls: number;
    moduleCost: number;
    sharedWallDiscount: number;
    wallUpgradeCost: number;
    thicknessUpgradeCost: number;
    designFee: number;
    totalEstimate: number;
  };
}

export interface DesignStats {
  totalModules: number;
  totalArea: number;
  usableArea: number;
  /** Clear floor between the walls, m²: the usable area to show on screen. */
  floorArea: number;
  sharedWalls: number;
  moduleCost: number;
  sharedWallDiscount: number;
  wallUpgradeCost: number;
  thicknessUpgradeCost: number;
  designFee: number;
  totalEstimate: number;
}

/**
 * Pure design cost (modules + finish + walls + fee). getStats() and
 * projectCost.ts (dashboard card, Finalize, Products) all use this (BUG-ST12).
 */
export function computeDesignStats(modules: ModuleConfig[], finishLevel: string): DesignStats {
  const totalModules = modules.length;
  // 5.33: built area = real footprint on the 2.75 m pitch (sharedWalls.ts; one module 9 m², two 17.25 m²).
  // usableArea stays the coverage estimate for per-m² products (7 m² per module), unchanged:
  // it prices them. The number shown to people is floorArea (6.25 m² for one module).
  const fp = footprint(modules);
  const totalArea = fp.builtArea;
  // footprint() counts closed rooms only; open ones (terrace, gazebo) add their own clear floor
  const floorArea = Math.round((fp.usableArea + modules.filter((m) => isOutdoor(m.moduleType)).length * MODULE_INTERIOR_AREA) * 100) / 100;
  const usableArea = totalModules * 7;
  // a terrace's or gazebo's price already has no walls: no joint or missing-wall reduction on top
  const sharedWalls = countSharedWalls(modules.filter((m) => !pricedWithoutWalls(m.moduleType)));
  const finish = FINISH_LEVELS.find((f) => f.id === finishLevel) || FINISH_LEVELS[1];
  const moduleCost = modules.reduce((sum, m) => sum + basePriceOf(m, finish), 0);
  const sharedWallDiscount = sharedWalls * SHARED_WALL_DISCOUNT;
  const wallUpgradeCost = computeWallUpgradeCost(modules);
  const thicknessUpgradeCost = computeThicknessUpgradeCost(modules);
  const subtotal = moduleCost - sharedWallDiscount + wallUpgradeCost + thicknessUpgradeCost;
  const designFee = subtotal * DESIGN_FEE_PERCENTAGE;
  const totalEstimate = subtotal + designFee;

  return {
    totalModules,
    totalArea,
    usableArea,
    floorArea,
    sharedWalls,
    moduleCost,
    sharedWallDiscount,
    wallUpgradeCost,
    thicknessUpgradeCost,
    designFee,
    totalEstimate,
  };
}

function countSharedWalls(modules: ModuleConfig[]): number {
  let count = 0;
  for (let i = 0; i < modules.length; i++) {
    for (let j = i + 1; j < modules.length; j++) {
      const dr = Math.abs(modules[i].row - modules[j].row);
      const dc = Math.abs(modules[i].col - modules[j].col);
      if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) {
        count++;
      }
    }
  }
  return count;
}

export { defaultThicknessForWallType, computeWallThicknessDefaults };

/** Get the effective thickness configs (user-set or auto-default) */
export function getEffectiveThickness(mod: ModuleConfig): WallThicknessConfigs {
  if (mod.wallThicknessConfigs) return mod.wallThicknessConfigs;
  return computeWallThicknessDefaults(mod.wallConfigs ?? ({} as WallConfigs));
}

/** Compute thickness upgrade cost for all modules */
function computeThicknessUpgradeCost(modules: ModuleConfig[]): number {
  // 5.33: one price per wall (a shared wall on its owner only)
  let cost = 0;
  for (const { module, side } of pricedSides(modules)) {
    cost += WALL_THICKNESS_SPECS[getEffectiveThickness(module)[side]]?.costPerWall ?? 0;
  }
  return cost;
}

/** Wall upgrade pricing (in EUR) */
const WALL_UPGRADE_PRICES: Record<WallType, number> = {
  solid: 0,    // included in base cost
  window: 800,
  "window-high": 350,
  door: 600,
  none: -200,  // savings for removed wall
  shared: 0,   // handled by shared wall discount
};

function computeWallUpgradeCost(modules: ModuleConfig[]): number {
  // 5.33: one price per wall: an interior door written on both modules is one door
  let cost = 0;
  for (const { module, type } of pricedSides(modules)) {
    if (type !== "none" || !pricedWithoutWalls(module.moduleType)) cost += WALL_UPGRADE_PRICES[type] ?? 0;
  }
  return cost;
}

const STORAGE_KEY = "modulca-design";
const BACKUP_KEY = "modulca-design-backup";

/** Floor / wall materials and quiz picks used for new modules */
function quizDefaults() {
  const quiz = useQuizStore.getState();
  const quizStyle = quiz.getDesignStyleDirection();
  const quizFinish = quiz.getDesignFinishLevel();
  const picked = quizStyle ? STYLE_DEFAULTS[quizStyle] : null;
  return { quizStyle, quizFinish, styleDefaults: picked ?? { floor: "oak", wall: "alabaster" } };
}

export const useDesignStore = create<DesignStore>((set, get) => ({
  modules: [],
  finishLevel: "standard",
  gridRotation: 0,
  landBaseline: null,
  orientation: 2,
  selectedModule: null,
  selectedFurniture: null,
  styleDirection: null,
  styleDescription: "",
  stylePhoto: null,
  moodboardPins: [],
  savedRenders: [],
  moduleFixtures: {},
  viewerPrefs: {},

  setFacadeColor: (id) => {
    set((s) => ({ viewerPrefs: { ...s.viewerPrefs, facade: id } }));
    get().saveToLocalStorage();
  },
  setGarden: (style) => {
    set((s) => {
      const { garden: _old, ...rest } = s.viewerPrefs;
      void _old;
      return { viewerPrefs: style ? { ...rest, garden: style } : rest };
    });
    get().saveToLocalStorage();
  },
  setGardenExtras: (extras) => {
    set((s) => {
      const { gardenExtras: _old, ...rest } = s.viewerPrefs;
      void _old;
      return { viewerPrefs: extras.length ? { ...rest, gardenExtras: extras } : rest };
    });
    get().saveToLocalStorage();
  },
  saveViewForRender: (view) => {
    set((s) => ({ viewerPrefs: addSavedView(s.viewerPrefs, view) }));
    get().saveToLocalStorage();
  },
  removeViewForRender: (id) => {
    set((s) => ({ viewerPrefs: removeSavedView(s.viewerPrefs, id) }));
    get().saveToLocalStorage();
  },

  addMoodboardPin: (pin) => set((s) => ({ moodboardPins: [...s.moodboardPins, pin] })),
  removeMoodboardPin: (id) => set((s) => ({ moodboardPins: s.moodboardPins.filter((p) => p.id !== id) })),
  reorderMoodboardPins: (pins) => set({ moodboardPins: pins }),

  addSavedRender: (render) => set((s) => ({ savedRenders: [...s.savedRenders, render] })),
  removeSavedRender: (id) => set((s) => ({ savedRenders: s.savedRenders.filter((r) => r.id !== id) })),

  setModuleFixtures: (row, col, fixtures) =>
    set((s) => ({ moduleFixtures: { ...s.moduleFixtures, [`${row},${col}`]: fixtures } })),

  setStyleDirection: (dir) => set({ styleDirection: dir }),
  setStyleDescription: (desc) => set({ styleDescription: desc }),
  setStylePhoto: (photo) => set({ stylePhoto: photo }),

  applyStyleToModules: () => {
    const { styleDirection, modules } = get();
    if (!styleDirection) return;
    const defaults = STYLE_DEFAULTS[styleDirection];
    if (!defaults) return;
    set({
      modules: modules.map((m) => ({
        ...m,
        floorFinish: defaults.floor,
        wallColor: defaults.wall,
      })),
    });
  },

  setModulesFromGrid: (cells, rotation) => {
    const { styleDefaults, quizStyle, quizFinish } = quizDefaults();
    set({
      modules: buildModules(cells, styleDefaults),
      gridRotation: rotation,
      landBaseline: landMap(cells),
      orientation: 2,
      ...(quizStyle ? { styleDirection: quizStyle as StyleDirectionId } : {}),
      ...(quizFinish ? { finishLevel: quizFinish } : {}),
    });
  },

  syncWithLand: (cells, rotation, northPivot) => {
    const s = get();
    // Nothing designed yet: same path as a first visit (quiz style / finish apply)
    if (s.modules.length === 0) {
      if (cells.some((c) => c.moduleType !== null)) s.setModulesFromGrid(cells, rotation);
      return;
    }
    const result = syncDesignWithLand(s, cells, northPivot, quizDefaults().styleDefaults);
    if (!result) return;
    // Keep one copy of the pre-orientation-fix design before rewriting it
    if (result.flipped) writeScoped(BACKUP_KEY, readScoped(STORAGE_KEY));
    const sel = s.selectedModule;
    const keepSel = !!sel && !result.flipped && result.modules.some((m) => m.row === sel.row && m.col === sel.col);
    set({
      modules: result.modules,
      moduleFixtures: result.moduleFixtures,
      landBaseline: result.landBaseline,
      orientation: result.orientation,
      gridRotation: rotation,
      ...(keepSel ? {} : { selectedModule: null, selectedFurniture: null }),
    });
  },

  setFinishLevel: (level) => set({ finishLevel: level }),

  updateModuleConfig: (row, col, config) =>
    set((state) => ({
      modules: state.modules.map((m) =>
        m.row === row && m.col === col ? { ...m, ...config } : m
      ),
    })),

  updateWallConfig: (row, col, side, wallType) =>
    set((state) => ({
      modules: state.modules.map((m) => {
        if (m.row !== row || m.col !== col) return m;
        // Allow changing any wall type — user can set interior doors/windows between modules
        const newWallConfigs = { ...m.wallConfigs, [side]: wallType };
        // Auto-update thickness when wall type changes (unless user already customized)
        const currentThickness = m.wallThicknessConfigs;
        const newThickness = currentThickness
          ? { ...currentThickness, [side]: defaultThicknessForWallType(wallType) }
          : undefined; // let it auto-compute from defaults
        return { ...m, wallConfigs: newWallConfigs, wallThicknessConfigs: newThickness };
      }),
    })),

  setDoor: (row, col, side, patch) =>
    set((state) => ({ modules: withDoorChoice(state.modules, row, col, side, patch) })),

  setInteriorWall: (row, col, side, wallType) =>
    set((state) => ({ modules: withInteriorWall(state.modules, row, col, side, wallType) })),

  joinModules: (keys) => set((state) => ({ modules: joinRooms(state.modules, keys) })),

  separateModules: (keys) => set((state) => ({ modules: separateRooms(state.modules, keys) })),

  updateWallThickness: (row, col, side, thickness) =>
    set((state) => ({
      modules: state.modules.map((m) => {
        if (m.row !== row || m.col !== col) return m;
        // Initialize thickness configs from defaults if not yet set
        const current = m.wallThicknessConfigs ?? computeWallThicknessDefaults(m.wallConfigs);
        return { ...m, wallThicknessConfigs: { ...current, [side]: thickness } };
      }),
    })),

  updateFurnitureOverride: (row, col, furnitureId, override) =>
    set((state) => ({
      modules: state.modules.map((m) => {
        if (m.row !== row || m.col !== col) return m;
        const presetKey = m.layoutPreset;
        const existingPreset = m.furnitureOverrides[presetKey] ?? {};
        // Callers pass what the user sees; store it in the preset's own frame
        const presetItem = (getPreset(m.moduleType, presetKey) ?? fallbackPreset(m.moduleType))
          ?.furniture.find((f) => f.id === furnitureId);
        const move = presetItem
          ? toPresetFrame(override, presetItem, normalizeRotation(m.layoutRotation), existingPreset[furnitureId], m.layoutMirrored === true)
          : override;
        return {
          ...m,
          furnitureOverrides: {
            ...m.furnitureOverrides,
            [presetKey]: {
              ...existingPreset,
              [furnitureId]: { ...existingPreset[furnitureId], ...move },
            },
          },
        };
      }),
    })),

  resetAllFurnitureOverrides: () =>
    set((state) => ({
      modules: state.modules.map((m) => ({
        ...m,
        furnitureOverrides: {},
      })),
    })),

  setSelectedModule: (m) => set({ selectedModule: m, selectedFurniture: null }),
  setSelectedFurniture: (id) => set({ selectedFurniture: id }),

  swapModules: (a, b) =>
    set((state) => {
      const modA = state.modules.find((m) => m.row === a.row && m.col === a.col);
      const modB = state.modules.find((m) => m.row === b.row && m.col === b.col);
      if (!modA || !modB) return state;
      return {
        modules: state.modules.map((m) => {
          if (m.row === a.row && m.col === a.col) {
            // Swap content (type, layout, materials, overrides) but keep position
            return { ...m, moduleType: modB.moduleType, label: modB.label, layoutPreset: modB.layoutPreset, floorFinish: modB.floorFinish, wallColor: modB.wallColor, furnitureOverrides: modB.furnitureOverrides, layoutRotation: modB.layoutRotation, layoutMirrored: modB.layoutMirrored, terraceRoof: modB.terraceRoof };
          }
          if (m.row === b.row && m.col === b.col) {
            return { ...m, moduleType: modA.moduleType, label: modA.label, layoutPreset: modA.layoutPreset, floorFinish: modA.floorFinish, wallColor: modA.wallColor, furnitureOverrides: modA.furnitureOverrides, layoutRotation: modA.layoutRotation, layoutMirrored: modA.layoutMirrored, terraceRoof: modA.terraceRoof };
          }
          return m;
        }),
      };
    }),

  saveToLocalStorage: () => {
    const { modules, finishLevel, gridRotation, styleDirection, styleDescription, stylePhoto, moodboardPins, savedRenders, moduleFixtures, landBaseline, orientation, viewerPrefs } = get();
    // Renders kept in Storage are written as paths only (session 5.11)
    const data = { _v: STORE_VERSION, modules, finishLevel, gridRotation, styleDirection, styleDescription, stylePhoto, moodboardPins, savedRenders: savedRenders.map(toPersistedRender), moduleFixtures, landBaseline, orientation, viewerPrefs };
    try {
      if (!writeScoped(STORAGE_KEY, JSON.stringify(data))) throw new Error("storage full");
    } catch {
      // Storage full (BUG-ST27): renders are the big part. Keep the design
      // saved without them; the cloud project still holds the renders.
      try {
        const { savedRenders: _omit, ...rest } = data;
        void _omit;
        writeScoped(STORAGE_KEY, JSON.stringify(rest));
      } catch {
        // storage unavailable
      }
    }
  },

  loadFromLocalStorage: () => {
    try {
      const raw = readScoped(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      // Version check — discard stale data from incompatible versions
      if (data._v !== STORE_VERSION) {
        removeScoped(STORAGE_KEY);
        return;
      }
      // Migrate modules missing wallConfigs (backward compatibility)
      const loadedModules: ModuleConfig[] = data.modules ?? [];
      const occupiedSet = new Set(loadedModules.map((m: ModuleConfig) => `${m.row},${m.col}`));
      const MODULE_SZ = 3;
      const migratedModules = loadedModules.map((m: ModuleConfig) => {
        // Sanitize furniture overrides: remove any corrupted position values
        const cleanedOverrides: Record<string, Record<string, FurnitureOverride>> = {};
        if (m.furnitureOverrides) {
          for (const [presetKey, items] of Object.entries(m.furnitureOverrides)) {
            cleanedOverrides[presetKey] = {};
            for (const [itemId, ov] of Object.entries(items as Record<string, FurnitureOverride>)) {
              const clean: FurnitureOverride = {};
              if (typeof ov.x === "number" && Number.isFinite(ov.x) && ov.x >= -0.5 && ov.x <= MODULE_SZ + 0.5) clean.x = ov.x;
              if (typeof ov.z === "number" && Number.isFinite(ov.z) && ov.z >= -0.5 && ov.z <= MODULE_SZ + 0.5) clean.z = ov.z;
              if (typeof ov.rotation === "number" && Number.isFinite(ov.rotation)) clean.rotation = ov.rotation;
              if (typeof ov.color === "string") clean.color = ov.color;
              if (Object.keys(clean).length > 0) cleanedOverrides[presetKey][itemId] = clean;
            }
          }
        }
        // Compute smart wall configs if none exist, or upgrade old all-solid configs
        let enforcedConfigs: WallConfigs;
        if (!m.wallConfigs) {
          // No configs at all — compute fresh with smart defaults
          enforcedConfigs = computeWallConfigs(m.row, m.col, occupiedSet, m.moduleType);
        } else {
          enforcedConfigs = { ...m.wallConfigs };
          // Check if user has ever customized any wall (has door/window/none set)
          const hasCustom = (["north", "south", "east", "west"] as WallSide[]).some(
            (s) => enforcedConfigs[s] === "door" || enforcedConfigs[s] === "window" || enforcedConfigs[s] === "none"
          );
          if (!hasCustom) {
            // All walls are solid/shared — user never configured, apply smart defaults
            enforcedConfigs = computeWallConfigs(m.row, m.col, occupiedSet, m.moduleType);
          }
        }

        // Migrate old 20cm thickness → 25cm
        let migratedThickness = m.wallThicknessConfigs;
        if (migratedThickness) {
          const sides: WallSide[] = ["north", "south", "east", "west"];
          const needsMigration = sides.some((s) => (migratedThickness as any)[s] === 20);
          if (needsMigration) {
            migratedThickness = { ...migratedThickness };
            for (const s of sides) {
              if ((migratedThickness as any)[s] === 20) (migratedThickness as any)[s] = 25;
            }
          }
        }

        return {
          ...m,
          wallConfigs: enforcedConfigs,
          furnitureOverrides: cleanedOverrides,
          wallThicknessConfigs: migratedThickness,
          layoutRotation: normalizeRotation(m.layoutRotation),
          ...(m.doors ? { doors: cleanDoors(m.doors) } : {}),
        };
      });
      set({
        // A2: walls still automatic → house-aware defaults (closed bathrooms, partitions, door side)
        modules: upgradeAutomaticWalls(migratedModules),
        finishLevel: data.finishLevel ?? "standard",
        gridRotation: data.gridRotation ?? 0,
        styleDirection: data.styleDirection ?? null,
        styleDescription: data.styleDescription ?? "",
        stylePhoto: data.stylePhoto ?? null,
        moodboardPins: data.moodboardPins ?? [],
        // Missing key = written without renders (quota): keep what we have
        savedRenders: Array.isArray(data.savedRenders) ? data.savedRenders : get().savedRenders,
        moduleFixtures: data.moduleFixtures ?? {},
        viewerPrefs: cleanViewerPrefs(data.viewerPrefs),
        landBaseline: data.landBaseline ?? null,
        orientation: data.orientation ?? 1,
      });
    } catch {
      // corrupted or unavailable
    }
  },

  getStats: () => {
    const { modules, finishLevel } = get();
    return computeDesignStats(modules, finishLevel);
  },
}));

/* ------------------------------------------------------------------ */
/*  Auto-persistence: save on every module change, hydrate on startup  */
/* ------------------------------------------------------------------ */

if (typeof window !== "undefined") {
  // Auto-save whenever modules change
  useDesignStore.subscribe(
    (state, prev) => {
      if ((state.modules !== prev.modules || state.landBaseline !== prev.landBaseline) && state.modules.length > 0) {
        state.saveToLocalStorage();
      }
    },
  );

  // Auto-hydrate from localStorage on first load (client-only)
  const stored = readScoped(STORAGE_KEY);
  if (stored) {
    // Defer to avoid hydration mismatch with SSR
    queueMicrotask(() => {
      const { modules } = useDesignStore.getState();
      if (modules.length === 0) {
        useDesignStore.getState().loadFromLocalStorage();
      }
    });
  }
}

/**
 * BUG-ST20: hydration-safe design stats for render code.
 *
 * `getStats()` reads the *live* store via `get()`. The store is filled from
 * localStorage in a microtask at module load, i.e. before React hydrates, so a
 * component that calls `getStats()` while rendering prints the saved project's
 * totals during hydration while the server HTML had an empty project, which
 * throws "Hydration failed" / #418. Selectors go through useSyncExternalStore,
 * which uses the server snapshot during hydration, so stats derived from them match.
 */
export function useDesignStats(): DesignStats {
  const modules = useDesignStore((s) => s.modules);
  const finishLevel = useDesignStore((s) => s.finishLevel);
  return useMemo(() => computeDesignStats(modules, finishLevel), [modules, finishLevel]);
}
