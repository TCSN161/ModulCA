/**
 * A2 (Costin, 8 Dec 2026): a new or re-defaulted module gets the preset and
 * quarter turn that fit its real walls best (door side, solid walls, paths),
 * scored by the layout checker. The type's default preset wins a tie.
 * Also: saved designs whose walls were still the pre-A2 automatic ones are
 * moved to the A2 defaults (closed bathrooms, partitions, door side).
 */
import { getPresetsForType } from "./layouts";
import { LAYOUT_ROTATIONS, normalizeRotation } from "./layoutRotation";
import { bestLayout, layoutPenalty } from "./rules/suggestRotation";
import { checkLayout } from "./rules/check";
import { houseRoomCheckInput } from "./rules/houseRoom";
import { roomGroups } from "./rooms";
import type { Severity } from "./rules/types";
import { houseWallConfigs, legacyWallConfigs, computeWallThicknessDefaults } from "./moduleDefaults";
import { SIDES, cellKey } from "./houseWalls";
import type { ModuleConfig, WallConfigs } from "./store";

export { bestLayout };

const sameWalls = (a: WallConfigs | undefined, b: WallConfigs) => !!a && SIDES.every((s) => a[s] === b[s]);

/** The module still has the walls the app gave it (pre-A2 or never touched). */
function wallsAreAutomatic(m: ModuleConfig, occupied: Set<string>): boolean {
  if (!m.wallConfigs) return true;
  if (sameWalls(m.wallConfigs, legacyWallConfigs(m.row, m.col, occupied, m.moduleType))) return true;
  // all solid / shared = never configured (old projects)
  return SIDES.every((s) => m.wallConfigs[s] === "solid" || m.wallConfigs[s] === "shared");
}

/** Untouched furniture: the type's first preset, no turn, no moves. */
function layoutIsAutomatic(m: ModuleConfig): boolean {
  const first = getPresetsForType(m.moduleType)[0]?.id;
  const moves = m.furnitureOverrides?.[m.layoutPreset];
  return (!first || m.layoutPreset === first) && normalizeRotation(m.layoutRotation) === 0 &&
    (!moves || Object.keys(moves).length === 0);
}

/**
 * Saved design → A2 defaults where nothing was chosen by the user: automatic
 * walls are recomputed for the whole house; an automatic layout then gets
 * the best preset + turn for its new walls. Returns the same array when
 * nothing changes.
 */
export function upgradeAutomaticWalls(modules: ModuleConfig[]): ModuleConfig[] {
  if (modules.length === 0) return modules;
  const occupied = new Set(modules.map((m) => cellKey(m.row, m.col)));
  const house = houseWallConfigs(new Map(modules.map((m) => [cellKey(m.row, m.col), m.moduleType])));
  let changed = false;
  const freeKeys = new Set<string>();
  const next = modules.map((m) => {
    if (!wallsAreAutomatic(m, occupied)) return m;
    if (layoutIsAutomatic(m)) freeKeys.add(cellKey(m.row, m.col));
    const wallConfigs = house.get(cellKey(m.row, m.col))!;
    let out = m;
    if (!sameWalls(m.wallConfigs, wallConfigs)) {
      out = { ...m, wallConfigs, wallThicknessConfigs: computeWallThicknessDefaults(wallConfigs) };
    }
    if (layoutIsAutomatic(m)) {
      const first = getPresetsForType(m.moduleType)[0]?.id ?? m.layoutPreset;
      const { layoutPreset, layoutRotation } = bestLayout({ ...out, layoutPreset: first });
      if (layoutPreset !== m.layoutPreset || layoutRotation !== normalizeRotation(m.layoutRotation)) {
        out = { ...out, layoutPreset, layoutRotation };
      }
    }
    if (out !== m) changed = true;
    return out;
  });
  return changed ? fitRoomLayouts(next, (m) => freeKeys.has(cellKey(m.row, m.col))) : modules;
}

const WEIGHT: Record<Severity, number> = { block: 100, warn: 10, recommend: 1 };

/** Weighted findings of the room the module is in (2+ modules = one room). */
export function roomPenalty(modules: ModuleConfig[], row: number, col: number): number {
  const input = houseRoomCheckInput(modules, row, col);
  if (!input) return 0;
  const worst = new Map<string, number>();
  for (const v of checkLayout(input.room, input.items)) {
    const k = `${v.ruleId}|${v.items.join(",")}`;
    worst.set(k, Math.max(worst.get(k) ?? 0, WEIGHT[v.severity]));
  }
  return [...worst.values()].reduce((a, b) => a + b, 0);
}

/**
 * A2: rooms of 2+ modules are furnished as one room. For every such room with
 * a finding, the modules whose layout may change (`free`) try each preset and
 * quarter turn, keeping the one that lowers the room's findings (one pass,
 * module by module). One-module rooms are left as they are.
 */
export function fitRoomLayouts(modules: ModuleConfig[], free: (m: ModuleConfig) => boolean): ModuleConfig[] {
  let next = modules;
  for (const room of roomGroups(modules)) {
    if (room.length < 2) continue;
    const { row, col } = room[0];
    let score = roomPenalty(next, row, col);
    for (const member of room) {
      if (score === 0) break;
      const original = next.find((m) => m.row === member.row && m.col === member.col)!;
      if (!free(original)) continue;
      for (const p of getPresetsForType(original.moduleType)) {
        for (const layoutRotation of LAYOUT_ROTATIONS) {
          const trial = next.map((m) => (m === original || (m.row === original.row && m.col === original.col)
            ? { ...m, layoutPreset: p.id, layoutRotation } : m));
          const s2 = roomPenalty(trial, row, col);
          if (s2 < score) { score = s2; next = trial; }
          if (score === 0) break;
        }
        if (score === 0) break;
      }
    }
  }
  return next;
}

/**
 * 8.05: an open day zone has one sofa corner, then a dining table, then a
 * reading corner, never the same furniture twice (two sofas + two TVs before).
 * The "-open" presets keep a passage free: tried first in a module with a door.
 */
const LIVING_ROLES: { free: string[]; withDoor: string[] }[] = [
  { free: ["lounge", "lounge-open"], withDoor: ["lounge-open", "lounge"] },
  { free: ["dining-six", "dining", "dining-open"], withDoor: ["dining-open", "dining-six", "dining-nook"] },
  { free: ["window-seat", "lounge-open"], withDoor: ["lounge-open", "window-seat"] },
];
/** Room checks per day zone, so a big open space stays fast (about 30 ms each). */
const MAX_TRIALS = 14;

/** Presets + turns of one living module for a role, cleanest first on its own walls. */
function roleOptions(m: ModuleConfig, role: number): ModuleConfig[] {
  const hasDoor = SIDES.some((s) => m.wallConfigs[s] === "door");
  const presets = LIVING_ROLES[role % LIVING_ROLES.length][hasDoor ? "withDoor" : "free"];
  return presets
    .filter((id) => getPresetsForType(m.moduleType).some((p) => p.id === id))
    .flatMap((layoutPreset, order) => LAYOUT_ROTATIONS.map((layoutRotation) => {
      const option = { ...m, layoutPreset, layoutRotation };
      return { option, rank: layoutPenalty(option) + order * 0.1 };
    }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 4)
    .map((o) => o.option);
}

/**
 * Furnish the living modules of every joined day zone as one room: which module
 * gets the sofa, which the table, and how they are turned. Stops at the first
 * arrangement without findings, else keeps the best of MAX_TRIALS.
 */
export function furnishDayZones(modules: ModuleConfig[]): ModuleConfig[] {
  let next = modules;
  for (const room of roomGroups(modules)) {
    const living = room.filter((m) => m.moduleType === "living");
    if (living.length === 0 || room.length < 2) continue;
    const trials: { cost: number; picks: ModuleConfig[] }[] = [];
    for (let turn = 0; turn < living.length; turn++) {
      const options = living.map((m, i) => roleOptions(m, (i + turn) % living.length));
      // every module at its best option, then one module at a time at its next ones
      const first = options.map((o) => o[0]);
      trials.push({ cost: turn * 0.1, picks: first });
      options.forEach((o, i) => o.slice(1).forEach((alt, k) =>
        trials.push({ cost: k + 1 + turn * 0.1, picks: first.map((f, j) => (j === i ? alt : f)) })));
    }
    trials.sort((a, b) => a.cost - b.cost);
    let best: { modules: ModuleConfig[]; penalty: number } | null = null;
    for (const { picks } of trials.slice(0, MAX_TRIALS)) {
      const byKey = new Map(picks.map((m) => [cellKey(m.row, m.col), m]));
      const trial = next.map((m) => byKey.get(cellKey(m.row, m.col)) ?? m);
      const penalty = roomPenalty(trial, living[0].row, living[0].col);
      if (!best || penalty < best.penalty) best = { modules: trial, penalty };
      if (penalty === 0) break;
    }
    if (best) next = best.modules;
  }
  return next;
}
