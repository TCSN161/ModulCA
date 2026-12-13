/**
 * Which quarter turn suits this module's walls best, according to the layout
 * rules (tall pieces on solid walls, door zone free, clear paths). A
 * suggestion only: nothing here writes to the store.
 */
import { checkLayout } from "./check";
import { moduleCheckInput, type ModuleLike } from "./adapt";
import { LAYOUT_ROTATIONS, addRotation, normalizeRotation, type LayoutRotation } from "../layoutRotation";
import { getPresetsForType, type LayoutPreset } from "../layouts";
import { LAYOUT_RULES } from "./rules";
import type { LayoutRule, Severity } from "./types";

const WEIGHT: Record<Severity, number> = { block: 100, warn: 10, recommend: 1 };

/** Weighted rule findings; one per rule + items (two windows count once). 0 = clean. */
export function layoutPenalty(mod: ModuleLike, rules: LayoutRule[] = LAYOUT_RULES): number {
  const { room, items } = moduleCheckInput(mod);
  const worst = new Map<string, number>();
  for (const v of checkLayout(room, items, rules)) {
    const key = `${v.ruleId}|${v.items.join(",")}`;
    worst.set(key, Math.max(worst.get(key) ?? 0, WEIGHT[v.severity]));
  }
  return [...worst.values()].reduce((sum, w) => sum + w, 0);
}

/**
 * The rotation that scores strictly better than the current one, or null.
 * Ties go to the first one reached by turning clockwise.
 */
export function suggestRotation(mod: ModuleLike): LayoutRotation | null {
  const current = normalizeRotation(mod.layoutRotation);
  let best: LayoutRotation | null = null;
  let bestPenalty = layoutPenalty(mod);
  for (const step of LAYOUT_ROTATIONS.slice(1)) {
    const rotation = addRotation(current, step);
    const penalty = layoutPenalty({ ...mod, layoutRotation: rotation });
    if (penalty < bestPenalty) {
      best = rotation;
      bestPenalty = penalty;
    }
  }
  return best;
}

/**
 * A2: the preset + quarter turn that fit the module's walls best (door side,
 * solid walls, paths), user moves ignored. The given preset is tried first and
 * wins a tie; stops at the first clean one. Without mirrored layouts and
 * without the halves of a 2-module room (furnish.ts knows those).
 */
export function bestLayout(
  mod: ModuleLike,
  presets: LayoutPreset[] = getPresetsForType(mod.moduleType).filter((p) => !p.companion),
  rules: LayoutRule[] = LAYOUT_RULES,
): { layoutPreset: string; layoutRotation: LayoutRotation; penalty: number } {
  const ids = [mod.layoutPreset, ...presets.map((p) => p.id).filter((id) => id !== mod.layoutPreset)];
  let best = { layoutPreset: mod.layoutPreset, layoutRotation: 0 as LayoutRotation, penalty: Infinity };
  for (const layoutPreset of ids) {
    if (!presets.some((p) => p.id === layoutPreset)) continue;
    for (const layoutRotation of LAYOUT_ROTATIONS) {
      const penalty = layoutPenalty({ ...mod, layoutPreset, layoutRotation, layoutMirrored: false, furnitureOverrides: {} }, rules);
      if (penalty < best.penalty) best = { layoutPreset, layoutRotation, penalty };
      if (penalty === 0) return best;
    }
  }
  return best.penalty === Infinity ? { ...best, penalty: 0 } : best;
}

/**
 * A2: the quarter turn of one preset that fits the module's walls best (no user
 * moves). 2.23: mirrored too, when no plain turn is clean.
 */
export function bestRotation(mod: ModuleLike, layoutPreset: string): { rotation: LayoutRotation; mirrored: boolean; penalty: number } {
  let best = { rotation: 0 as LayoutRotation, mirrored: false, penalty: Infinity };
  for (const mirrored of [false, true]) for (const rotation of LAYOUT_ROTATIONS) {
    const penalty = layoutPenalty({ ...mod, layoutPreset, layoutRotation: rotation, layoutMirrored: mirrored, furnitureOverrides: {} });
    if (penalty < best.penalty) best = { rotation, mirrored, penalty };
    if (penalty === 0) return best;
  }
  return best;
}
