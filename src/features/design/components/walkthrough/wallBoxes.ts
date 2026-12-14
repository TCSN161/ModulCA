/**
 * Walls you cannot walk through, from the same house the walkthrough draws
 * (viewer/houseModel.ts): a wall between two rooms is there once. Walls and
 * windows block, and so do the solid parts beside a door; only the door opening
 * and open sides let you pass.
 */
import type { Vector3 } from "three";
import { planCaps, type ModuleInfo } from "../viewer/houseModel";

export interface WallBox { minX: number; maxX: number; minZ: number; maxZ: number }

/** Cut below the window sills, like the walk in the viewer (walkModel.ts). */
const KNEE = 0.5;

export function buildWallBoxes(house: ModuleInfo[]): WallBox[] {
  return house.flatMap((h) => planCaps(h, KNEE).walls.map((w) => ({
    minX: h.x + w.p[0] - w.s[0] / 2, maxX: h.x + w.p[0] + w.s[0] / 2,
    minZ: h.z + w.p[2] - w.s[2] / 2, maxZ: h.z + w.p[2] + w.s[2] / 2,
  })));
}

/** Position with a body radius, pushed out of the walls: you slide along them instead of stopping. */
export function resolveCollision(pos: Vector3, boxes: WallBox[], radius: number): Vector3 {
  const out = pos.clone();
  for (const b of boxes) {
    const minX = b.minX - radius, maxX = b.maxX + radius, minZ = b.minZ - radius, maxZ = b.maxZ + radius;
    if (out.x <= minX || out.x >= maxX || out.z <= minZ || out.z >= maxZ) continue;
    // inside the wall: out along the shortest way
    const left = out.x - minX, right = maxX - out.x, top = out.z - minZ, bottom = maxZ - out.z;
    const least = Math.min(left, right, top, bottom);
    if (least === left) out.x = minX;
    else if (least === right) out.x = maxX;
    else if (least === top) out.z = minZ;
    else out.z = maxZ;
  }
  return out;
}
