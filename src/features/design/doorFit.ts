/**
 * New houses only: the furniture of each room was chosen with its doors in the
 * middle of the wall, and a terrace did not know it had a door at all. Where a
 * door still hits something after it was placed (houseDoors.ts), turn that
 * module's layout, or take another one, if that frees the door.
 */
import { roomPenalty } from "./defaultLayout";
import { houseDoors, withHouseDoors } from "./houseDoors";
import { LAYOUT_ROTATIONS } from "./layoutRotation";
import { getPresetsForType } from "./layouts";
import type { ModuleConfig } from "./store";

const BLOCKED = 100;

/** Doors that hit furniture, over the whole house, then the findings in the module's own room (skipped when already past `limit`). */
function cost(modules: ModuleConfig[], m: ModuleConfig, limit = Infinity): number {
  const blocked = BLOCKED * houseDoors(modules).reduce((n, d) => n + d.blockedBy.length, 0);
  return blocked >= limit ? blocked : blocked + roomPenalty(withHouseDoors(modules), m.row, m.col);
}

const BLOCKED_ROUNDS = 3;

/** Free the blocked doors by changing the layout of the modules that may change. */
export function clearDoorways(modules: ModuleConfig[], free: (m: ModuleConfig) => boolean): ModuleConfig[] {
  let next = modules;
  // freeing one room can push the door into the next one: look again
  for (let round = 0; round < BLOCKED_ROUNDS; round++) {
    const before = next;
    for (const key of new Set(houseDoors(next).flatMap((d) => d.blockedBy.map((b) => `${b.row},${b.col}`)))) {
      next = refit(next, next.findIndex((m) => `${m.row},${m.col}` === key), free);
    }
    if (next === before) break;
  }
  return next;
}

/** The layout and quarter turn of one module that leave the house with the fewest findings. */
function refit(modules: ModuleConfig[], at: number, free: (m: ModuleConfig) => boolean): ModuleConfig[] {
  const original = modules[at];
  if (!free(original)) return modules;
  let best = { modules, cost: cost(modules, original) };
  const ids = [original.layoutPreset, ...getPresetsForType(original.moduleType).map((p) => p.id).filter((id) => id !== original.layoutPreset)];
  for (const layoutPreset of ids) for (const layoutRotation of LAYOUT_ROTATIONS) {
    const trial = modules.map((m, i) => (i === at ? { ...m, layoutPreset, layoutRotation } : m));
    const c = cost(trial, original, best.cost);
    if (c < best.cost) best = { modules: trial, cost: c };
  }
  return best.modules;
}
