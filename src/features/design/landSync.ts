/**
 * Land grid → design modules. The ONE place that reconciles the two (pure).
 * ───────────────────────────────────────────────────────────────────────
 * Rules, per "row,col" cell:
 *  - unchanged on the land since the last sync → the module is left alone
 *    (including design-side edits such as swapping two rooms);
 *  - type changed or new cell → a fresh module with defaults;
 *  - removed from the land → dropped.
 * Walls of a kept module change only on sides that gained or lost a neighbour.
 */

import type { GridCell } from "@/features/land/types";
import { getPresetsForType } from "./layouts";
import {
  generateLabel,
  computeWallConfigs,
  computeWallThicknessDefaults,
  houseWallConfigs,
  defaultThicknessForWallType,
} from "./moduleDefaults";
import { clearDoorways } from "./doorFit";
import { bestLayout, fitRoomLayouts } from "./defaultLayout";
import { furnishRooms, isFurnishedHere } from "./furnish";
import type { ModuleConfig, WallConfigs, WallSide } from "./store";

export type LandBaseline = Record<string, string>;
export interface ModuleMaterials { floor: string; wall: string }

export interface SyncState {
  modules: ModuleConfig[];
  moduleFixtures: Record<string, string[]>;
  landBaseline: LandBaseline | null;
  orientation: number;
}

export interface SyncResult extends SyncState {
  /** True when a pre-fix design was turned north-south */
  flipped: boolean;
}

const SIDES: WallSide[] = ["north", "south", "east", "west"];
const OFFSET: Record<WallSide, [number, number]> = { north: [-1, 0], south: [1, 0], west: [0, -1], east: [0, 1] };

const keyOf = (c: { row: number; col: number }) => `${c.row},${c.col}`;
const hasNeighbour = (occupied: Set<string>, row: number, col: number, side: WallSide) =>
  occupied.has(`${row + OFFSET[side][0]},${col + OFFSET[side][1]}`);

export function landMap(cells: GridCell[]): LandBaseline {
  const out: LandBaseline = {};
  for (const c of cells) if (c.moduleType !== null) out[keyOf(c)] = c.moduleType;
  return out;
}

/** "row,col" → module type */
type HouseTypes = Map<string, string>;

function newModule(
  row: number,
  col: number,
  moduleType: string,
  label: string,
  house: Map<string, WallConfigs>,
  materials: ModuleMaterials,
): ModuleConfig {
  const wallConfigs = house.get(keyOf({ row, col }))!;
  // A2: the preset + quarter turn that fit these walls (door side) best
  const layout = bestLayout({ moduleType, layoutPreset: getPresetsForType(moduleType)[0]?.id || "default", wallConfigs });
  return {
    row,
    col,
    moduleType,
    label,
    layoutPreset: layout.layoutPreset,
    ...(layout.layoutRotation ? { layoutRotation: layout.layoutRotation } : {}),
    floorFinish: materials.floor,
    wallColor: materials.wall,
    furnitureOverrides: {},
    wallConfigs,
    wallThicknessConfigs: computeWallThicknessDefaults(wallConfigs),
  };
}

/** First label of this type not used yet (BEDROOM, BEDROOM02, …) */
function freeLabel(type: string, used: Set<string>): string {
  let i = 0;
  while (used.has(generateLabel(type, i))) i++;
  const label = generateLabel(type, i);
  used.add(label);
  return label;
}

/**
 * A new house (or the new modules of one): hallways, offices … per room
 * (fitRoomLayouts), then kitchen, living and bedrooms with their doors and
 * windows (furnish.ts), then the doors that still hit something.
 */
function furnish(modules: ModuleConfig[], isNew: (m: ModuleConfig) => boolean): ModuleConfig[] {
  const other = (m: ModuleConfig) => isNew(m) && !isFurnishedHere(m.moduleType);
  return clearDoorways(furnishRooms(fitRoomLayouts(modules, other), isNew), other);
}

/** Last house built, without materials: the wizard builds it for the preview, then again when applied. */
let lastBuilt: { key: string; modules: ModuleConfig[] } | null = null;

/** A whole new design from the land grid */
export function buildModules(cells: GridCell[], materials: ModuleMaterials): ModuleConfig[] {
  const placed = cells.filter((c) => c.moduleType !== null);
  const key = placed.map((c) => `${keyOf(c)}:${c.moduleType}`).join("|");
  if (lastBuilt?.key !== key) {
    const house = houseWallConfigs(new Map(placed.map((c) => [keyOf(c), c.moduleType!])));
    const used = new Set<string>();
    const modules = placed.map((c) =>
      newModule(c.row, c.col, c.moduleType!, freeLabel(c.moduleType!, used), house, materials),
    );
    lastBuilt = { key, modules: furnish(modules, () => true) };
  }
  return lastBuilt.modules.map((m) => ({
    ...m,
    floorFinish: materials.floor,
    wallColor: materials.wall,
    furnitureOverrides: {},
    wallConfigs: { ...m.wallConfigs },
    ...(m.wallThicknessConfigs ? { wallThicknessConfigs: { ...m.wallThicknessConfigs } } : {}),
  }));
}

/** Adjust a kept module's walls for neighbours that appeared or disappeared */
function reshapeWalls(mod: ModuleConfig, before: Set<string>, after: Set<string>, house: Map<string, WallConfigs>): ModuleConfig {
  const changed = SIDES.filter(
    (s) => hasNeighbour(before, mod.row, mod.col, s) !== hasNeighbour(after, mod.row, mod.col, s),
  );
  if (changed.length === 0 || !mod.wallConfigs) return mod;
  const defaults = house.get(keyOf(mod)) ?? computeWallConfigs(mod.row, mod.col, after, mod.moduleType);
  const walls: WallConfigs = { ...mod.wallConfigs };
  const thickness = mod.wallThicknessConfigs ? { ...mod.wallThicknessConfigs } : undefined;
  for (const side of changed) {
    const was = walls[side];
    if (hasNeighbour(after, mod.row, mod.col, side)) {
      // now an interior wall: a door the user chose still makes sense; otherwise
      // the A2 default (same room = open, different rooms = partition / door)
      walls[side] = was === "door" ? was : defaults[side];
    } else {
      // now exterior: keep a door, otherwise the default for this room type
      walls[side] = was === "door" ? was : defaults[side];
    }
    if (thickness && walls[side] !== was) thickness[side] = defaultThicknessForWallType(walls[side]);
  }
  return { ...mod, wallConfigs: walls, wallThicknessConfigs: thickness };
}

/**
 * Turn a design saved before the orientation fix north-south, with the same
 * pivot the land grid was renumbered with (row → pivot - row). Walls that were
 * still automatic are recomputed; walls the user chose move with the mirror.
 */
export function flipNorthSouth(
  modules: ModuleConfig[],
  moduleFixtures: Record<string, string[]>,
  pivot: number,
): Pick<SyncState, "modules" | "moduleFixtures"> {
  const before = new Set(modules.map(keyOf));
  const after = new Set(modules.map((m) => `${pivot - m.row},${m.col}`));
  const flipped = modules.map((m) => {
    const row = pivot - m.row;
    const auto = computeWallConfigs(m.row, m.col, before, m.moduleType);
    if (!m.wallConfigs || SIDES.every((s) => m.wallConfigs[s] === auto[s])) {
      const wallConfigs = computeWallConfigs(row, m.col, after, m.moduleType);
      return { ...m, row, wallConfigs, wallThicknessConfigs: computeWallThicknessDefaults(wallConfigs) };
    }
    const w = m.wallConfigs;
    const t = m.wallThicknessConfigs;
    return {
      ...m,
      row,
      wallConfigs: { ...w, north: w.south, south: w.north },
      wallThicknessConfigs: t ? { ...t, north: t.south, south: t.north } : t,
    };
  });
  const fixtures: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(moduleFixtures)) {
    const [row, col] = key.split(",").map(Number);
    fixtures[`${pivot - row},${col}`] = value;
  }
  return { modules: flipped, moduleFixtures: fixtures };
}

/**
 * Returns the new state, or null when nothing has to change.
 * An empty land grid never touches the design (cleared or regenerated grid,
 * land not loaded yet).
 */
export function syncDesignWithLand(
  state: SyncState,
  cells: GridCell[],
  northPivot: number | null,
  materials: ModuleMaterials,
): SyncResult | null {
  const land = landMap(cells);
  if (Object.keys(land).length === 0) return null;

  const flipped = state.orientation < 2 && northPivot !== null && state.modules.length > 0;
  const { modules, moduleFixtures } = flipped
    ? flipNorthSouth(state.modules, state.moduleFixtures, northPivot)
    : state;
  const baseline = state.landBaseline;
  const existing = new Map(modules.map((m) => [keyOf(m), m]));

  const kept = new Map<string, ModuleConfig>();
  const added: [string, string][] = [];
  for (const key of new Set([...existing.keys(), ...Object.keys(land)])) {
    const mod = existing.get(key);
    const type = land[key];
    if (mod && baseline && baseline[key] === type) kept.set(key, mod);
    else if (!type) continue;
    else if (mod && mod.moduleType === type) kept.set(key, mod);
    else added.push([key, type]);
  }

  const sameBaseline =
    !!baseline &&
    Object.keys(baseline).length === Object.keys(land).length &&
    Object.entries(land).every(([k, v]) => baseline[k] === v);
  const sameModules = added.length === 0 && kept.size === modules.length;
  if (!flipped && sameModules && sameBaseline && state.orientation >= 2) return null;

  const before = new Set(existing.keys());
  const after = new Set([...kept.keys(), ...added.map(([k]) => k)]);
  const used = new Set([...kept.values()].map((m) => m.label));
  const byKey = new Map<string, ModuleConfig>();
  const types: HouseTypes = new Map([...[...kept].map(([k, m]) => [k, m.moduleType] as [string, string]), ...added]);
  const house = houseWallConfigs(types);
  for (const [key, mod] of kept) byKey.set(key, reshapeWalls(mod, before, after, house));
  for (const [key, type] of added) {
    const [row, col] = key.split(",").map(Number);
    byKey.set(key, newModule(row, col, type, freeLabel(type, used), house, materials));
  }

  const addedKeys = new Set(added.map(([k]) => k));
  const isNew = (m: ModuleConfig) => addedKeys.has(keyOf(m));
  const next = furnish([...byKey.values()].sort((a, b) => a.row - b.row || a.col - b.col), isNew);
  const unchanged = next.length === state.modules.length && next.every((m) => state.modules.includes(m));
  const fixtures = Object.fromEntries(Object.entries(moduleFixtures).filter(([k]) => kept.has(k)));

  return {
    modules: unchanged ? state.modules : next,
    moduleFixtures: fixtures,
    landBaseline: land,
    orientation: 2,
    flipped,
  };
}
