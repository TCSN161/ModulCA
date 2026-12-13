import { INTERIOR_MIN, INTERIOR_MAX } from "../../layouts";
import { getModuleLayout, type LayoutModule } from "../../layoutRotation";
import { moduleOrigin } from "../../sharedWalls";
import type { ModuleConfig } from "../../store";

const MODULE_SIZE = 3;
/** Clearance between the eye/body and any furniture footprint (m). */
const CLEAR = 0.3;
/** Items mounted higher than this (shelves, TVs above head) do not block standing. */
const HEAD = 1.7;

/**
 * 3.11: free standing spot in a module (local metres from its NW corner).
 * The walkthrough used to spawn/teleport/tour at the module centre, which in
 * bedroom/rest is inside the bed. Picks the free grid point closest to the centre;
 * with less clearance in a full room, at the centre if nothing is free.
 */
export function freeSpot(mod: LayoutModule): [number, number] {
  return spotWith(mod, CLEAR) ?? spotWith(mod, CLEAR / 2) ?? [MODULE_SIZE / 2, MODULE_SIZE / 2];
}

function spotWith(mod: LayoutModule, clear: number): [number, number] | null {
  const { furniture, overrides } = getModuleLayout(mod);
  const boxes = furniture
    .filter((f) => (f.mountY ?? 0) < HEAD && f.height >= 0.05) // rugs/runners do not block
    .map((f) => {
      const o = overrides[f.id] ?? {};
      const x = Number.isFinite(o.x) ? o.x! : f.x;
      const z = Number.isFinite(o.z) ? o.z! : f.z;
      return { x0: x - clear, x1: x + f.width + clear, z0: z - clear, z1: z + f.depth + clear };
    });
  const c = MODULE_SIZE / 2;
  let best: [number, number] | null = null;
  let bestD = Infinity;
  const lo = INTERIOR_MIN + clear, hi = INTERIOR_MAX - clear;
  for (let x = lo; x <= hi + 1e-6; x += 0.1) {
    for (let z = lo; z <= hi + 1e-6; z += 0.1) {
      if (boxes.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) continue;
      const d = (x - c) ** 2 + (z - c) ** 2;
      if (d < bestD) { bestD = d; best = [x, z]; }
    }
  }
  return best;
}

/** World XZ of the free spot of a module. */
export function freeSpotWorld(mod: ModuleConfig): [number, number] {
  const [x, z] = freeSpot(mod);
  const o = moduleOrigin(mod.row, mod.col);
  return [o.x + x, o.z + z];
}

/**
 * 3.11: where to look from the free spot — the area-weighted centre of the room's
 * furniture (in bedroom/rest: the bed), so you arrive facing the room, not a corner.
 * World XZ; falls back to the module centre when the room is empty.
 */
export function lookTargetWorld(mod: ModuleConfig): [number, number] {
  const { furniture, overrides } = getModuleLayout(mod);
  let ax = 0, az = 0, a = 0;
  for (const f of furniture) {
    if ((f.mountY ?? 0) >= HEAD || f.height < 0.05) continue;
    const o = overrides[f.id] ?? {};
    const x = Number.isFinite(o.x) ? o.x! : f.x;
    const z = Number.isFinite(o.z) ? o.z! : f.z;
    const area = f.width * f.depth;
    ax += (x + f.width / 2) * area; az += (z + f.depth / 2) * area; a += area;
  }
  const [lx, lz] = a > 0 ? [ax / a, az / a] : [MODULE_SIZE / 2, MODULE_SIZE / 2];
  const o = moduleOrigin(mod.row, mod.col);
  return [o.x + lx, o.z + lz];
}
