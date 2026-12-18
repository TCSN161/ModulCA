/**
 * 5.37: the choices on the screen → the same ModuleConfig[] the rest of the
 * app works with (walls from houseWalls.ts, furniture from the presets,
 * checked by the rules engine) and the same price (projectCost.ts). Pure:
 * nothing here reads or writes the user's project.
 */
import { generateLabel, computeWallThicknessDefaults, houseWallConfigs } from "@/features/design/moduleDefaults";
import { LAYOUT_ROTATIONS, type LayoutRotation } from "@/features/design/layoutRotation";
import { getPresetsForType, type LayoutPreset } from "@/features/design/layouts";
import type { HeightVariant } from "@/features/design/annex/moduleHeight";
import { computeProjectCost, type ProjectCost } from "@/features/design/projectCost";
import { checkLayout } from "@/features/design/rules/check";
import { houseRoomCheckInput } from "@/features/design/rules/houseRoom";
import { roomGroups } from "@/features/design/rooms";
import { cellKey } from "@/features/design/houseWalls";
import type { Severity } from "@/features/design/rules/types";
import type { ModuleConfig } from "@/features/design/store";
import { TERRACE, findSetup } from "./setups";

export interface Choice {
  use: string;
  /** Closed (or main) modules in a row, west → east. */
  size: 1 | 2;
  /** One more open module with a roof, at the east end. */
  terrace: boolean;
  height: HeightVariant;
  /** Furniture of the first module; missing = the use's own preset. */
  preset?: string;
}

/** Same default as the normal flow (store.ts). */
export const FINISH_LEVEL = "standard";
const MATERIALS = { floor: "oak", wall: "alabaster" };

export function startChoice(slug?: string | null): Choice {
  const s = findSetup(slug);
  return { use: s.slug, size: 1, terrace: false, height: s.height };
}

/** Keep what still makes sense when another use is picked: size and terrace, not the furniture. */
export function changeUse(c: Choice, slug: string): Choice {
  const s = findSetup(slug);
  return { use: s.slug, size: c.size, terrace: c.terrace && s.terrace, height: s.height };
}

interface Cell { roomType: string; preset: string; walls?: Partial<ModuleConfig["wallConfigs"]> }

function cellsOf(c: Choice): Cell[] {
  const s = findSetup(c.use);
  return [
    { roomType: s.roomType, preset: c.preset ?? s.preset, walls: c.size === 2 ? s.second.mainWalls : undefined },
    ...(c.size === 2 ? [s.second] : []),
    ...(c.terrace && s.terrace ? [TERRACE] : []),
  ];
}

/** Modules with walls, before the furniture is turned to fit. Enough for price, area and route. */
export function shellModules(c: Choice): ModuleConfig[] {
  const cells = cellsOf(c);
  const walls = houseWallConfigs(new Map(cells.map((m, col) => [cellKey(0, col), m.roomType])));
  return cells.map((m, col) => {
    const wallConfigs = { ...walls.get(cellKey(0, col))!, ...m.walls };
    return {
      row: 0, col,
      moduleType: m.roomType,
      label: generateLabel(m.roomType, cells.slice(0, col).filter((o) => o.roomType === m.roomType).length),
      layoutPreset: m.preset,
      floorFinish: MATERIALS.floor,
      wallColor: MATERIALS.wall,
      furnitureOverrides: {},
      wallConfigs,
      wallThicknessConfigs: computeWallThicknessDefaults(wallConfigs),
      ...(c.height === "standard" ? {} : { heightVariant: c.height }),
    };
  });
}

const WEIGHT: Record<Severity, number> = { block: 100, warn: 10, recommend: 1 };

/** Findings of every room, weighted as in defaultLayout.ts (0 = clean, ≥ 100 = something is blocked). */
export function layoutScore(modules: ModuleConfig[]): number {
  let sum = 0;
  for (const room of roomGroups(modules)) {
    const input = houseRoomCheckInput(modules, room[0].row, room[0].col);
    if (!input) continue;
    const worst = new Map<string, number>();
    for (const v of checkLayout(input.room, input.items)) {
      const k = `${v.ruleId}|${v.items.join(",")}`;
      worst.set(k, Math.max(worst.get(k) ?? 0, WEIGHT[v.severity]));
    }
    for (const w of worst.values()) sum += w;
  }
  return sum;
}

/** Turn the furniture of the closed modules, all together, to the quarter turns with the fewest findings (as drawn first). */
function fitted(modules: ModuleConfig[], size: 1 | 2): { modules: ModuleConfig[]; score: number } {
  let best = { modules, score: Infinity };
  for (const second of size === 2 ? LAYOUT_ROTATIONS : [0 as LayoutRotation]) {
    for (const first of LAYOUT_ROTATIONS) {
      const turns = [first, second];
      const trial = modules.map((m, i) => (i < size && turns[i] ? { ...m, layoutRotation: turns[i] } : m));
      const score = layoutScore(trial);
      if (score < best.score) best = { modules: trial, score };
      if (score === 0) return best;
    }
  }
  return best;
}

const CACHE = new Map<string, { modules: ModuleConfig[]; score: number }>();
const keyOf = (c: Choice) => [c.use, c.size, c.terrace, c.height, c.preset ?? ""].join("|");

function fitChoice(c: Choice) {
  const key = keyOf(c);
  let hit = CACHE.get(key);
  if (!hit) {
    hit = fitted(shellModules(c), c.size);
    CACHE.set(key, hit);
  }
  return hit;
}

/** Furniture choices of the first module that fit this size and height (nothing blocked). */
export function layoutOptions(c: Choice): LayoutPreset[] {
  return getPresetsForType(findSetup(c.use).roomType).filter((p) => fitChoice({ ...c, preset: p.id }).score < WEIGHT.block);
}

/** The furnished design. A preset that no longer fits (e.g. tall shelves in the low module) gives way to one that does. */
export function buildChoice(c: Choice): ModuleConfig[] {
  const own = fitChoice(c);
  if (own.score < WEIGHT.block) return own.modules;
  const next = layoutOptions(c)[0];
  return next ? fitChoice({ ...c, preset: next.id }).modules : own.modules;
}

/** Same numbers as Design / Finalize / dashboard for this design, without products. */
export function priceOf(c: Choice): ProjectCost {
  return computeProjectCost({ modules: shellModules(c), finishLevel: FINISH_LEVEL });
}
