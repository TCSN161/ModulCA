/**
 * Walls you cannot walk through, from the same house the walkthrough draws
 * (viewer/houseModel.ts): a wall between two rooms is there once. Solid walls
 * and windows block; walls with a door and open sides let you pass.
 */
import type { Vector3 } from "three";
import { M, hasWall, type ModuleInfo } from "../viewer/houseModel";

export interface WallBox { minX: number; maxX: number; minZ: number; maxZ: number }

export function buildWallBoxes(house: ModuleInfo[]): WallBox[] {
  const boxes: WallBox[] = [];
  for (const h of house) for (const s of h.sides) {
    if (!s.draws || !hasWall(s.type) || s.type === "door") continue;
    const t = s.thickness, full = { minX: h.x, maxX: h.x + M, minZ: h.z, maxZ: h.z + M };
    if (s.side === "north") boxes.push({ ...full, maxZ: h.z + t });
    if (s.side === "south") boxes.push({ ...full, minZ: h.z + M - t });
    if (s.side === "west") boxes.push({ ...full, maxX: h.x + t });
    if (s.side === "east") boxes.push({ ...full, minX: h.x + M - t });
  }
  return boxes;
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
