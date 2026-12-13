/**
 * A2 (Costin, 8 Dec 2026): a new or re-defaulted module gets the preset and
 * quarter turn that fit its real walls best (door side, solid walls, paths),
 * scored by the layout checker. The type's default preset wins a tie.
 * Also: saved designs whose walls were still the pre-A2 automatic ones are
 * moved to the A2 defaults (closed bathrooms, partitions, door side).
 */
import { fallbackPreset, getPresetsForType, getWallPresets } from "./layouts";
import { LAYOUT_ROTATIONS, normalizeRotation } from "./layoutRotation";
import { bestLayout } from "./rules/suggestRotation";
import { checkLayout } from "./rules/check";
import { houseRoomCheckInput } from "./rules/houseRoom";
import { LAYOUT_RULES, ROOM_RULES } from "./rules/rules";
import { roomGroups } from "./rooms";
import type { LayoutRule, Severity } from "./rules/types";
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
  const first = fallbackPreset(m.moduleType)?.id;
  const moves = m.furnitureOverrides?.[m.layoutPreset];
  return (!first || m.layoutPreset === first) && normalizeRotation(m.layoutRotation) === 0 &&
    (!moves || Object.keys(moves).length === 0);
}

/**
 * Saved design → A2 defaults where nothing was chosen by the user: automatic
 * walls are recomputed for the whole house; an automatic layout then gets
 * the best preset + turn for its new walls. Only presets and rules from before
 * 2.23: a saved design gets the furniture it always got. Returns the same array
 * when nothing changes.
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
      const first = fallbackPreset(m.moduleType)?.id ?? m.layoutPreset;
      const { layoutPreset, layoutRotation } = bestLayout({ ...out, layoutPreset: first }, getWallPresets(m.moduleType), ROOM_RULES);
      if (layoutPreset !== m.layoutPreset || layoutRotation !== normalizeRotation(m.layoutRotation)) {
        out = { ...out, layoutPreset, layoutRotation };
      }
    }
    if (out !== m) changed = true;
    return out;
  });
  return changed ? fitRoomLayouts(next, (m) => freeKeys.has(cellKey(m.row, m.col)), getWallPresets, ROOM_RULES) : modules;
}

const WEIGHT: Record<Severity, number> = { block: 100, warn: 10, recommend: 1 };

/** Weighted findings of the room the module is in (2+ modules = one room). */
export function roomPenalty(modules: ModuleConfig[], row: number, col: number, rules: LayoutRule[] = LAYOUT_RULES): number {
  const input = houseRoomCheckInput(modules, row, col);
  if (!input) return 0;
  const worst = new Map<string, number>();
  for (const v of checkLayout(input.room, input.items, rules)) {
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
export function fitRoomLayouts(
  modules: ModuleConfig[], free: (m: ModuleConfig) => boolean, presetsOf = getPresetsForType, rules: LayoutRule[] = LAYOUT_RULES,
): ModuleConfig[] {
  let next = modules;
  for (const room of roomGroups(modules)) {
    if (room.length < 2) continue;
    const { row, col } = room[0];
    let score = roomPenalty(next, row, col, rules);
    for (const member of room) {
      if (score === 0) break;
      const original = next.find((m) => m.row === member.row && m.col === member.col)!;
      if (!free(original)) continue;
      for (const p of presetsOf(original.moduleType)) {
        for (const layoutRotation of LAYOUT_ROTATIONS) {
          const trial = next.map((m) => (m === original || (m.row === original.row && m.col === original.col)
            ? { ...m, layoutPreset: p.id, layoutRotation } : m));
          const s2 = roomPenalty(trial, row, col, rules);
          if (s2 < score) { score = s2; next = trial; }
          if (score === 0) break;
        }
        if (score === 0) break;
      }
    }
  }
  return next;
}
