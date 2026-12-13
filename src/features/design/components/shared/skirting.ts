/**
 * Skirting boards of one wall, as boxes in the module's own metres (x west →
 * east, z north → south). The strip stops at the jambs of a door: nothing lies
 * across an opening. Pure numbers; drawn by module3d.tsx ModuleWalls.
 */
import { DOOR_WIDTH_M, doorPlan, type Door } from "../../door";
import type { Facing } from "../../layouts";
import type { WallBox } from "./highWindow3d";

const HEIGHT = 0.06;
/** How far the strip stands out of the wall face, m. */
const PROUD = 0.01;
const M = 3;

/** `door` = the door in this wall, if any; `bothFaces` = the next room sees the other face. */
export function skirtingBoxes(side: Facing, thickM: number, door: Door | null, bothFaces = false): WallBox[] {
  const plan = door && doorPlan(side, door, DOOR_WIDTH_M, M);
  const runs: [number, number][] = plan ? [[0, plan.from], [plan.to, M]] : [[0, M]];
  // depth from the outer face of the module inwards
  const d0 = bothFaces ? -PROUD : 0, d1 = thickM + PROUD;
  const mid = (d0 + d1) / 2;
  const far = side === "south" || side === "east";
  return runs.filter(([a, b]) => b - a > 1e-6).map(([a, b], i): WallBox => {
    const along = (a + b) / 2, across = far ? M - mid : mid;
    const horizontal = side === "north" || side === "south";
    return {
      kind: "wall", key: `base-${side}-${i}`,
      position: horizontal ? [along, HEIGHT / 2, across] : [across, HEIGHT / 2, along],
      size: horizontal ? [b - a, HEIGHT, d1 - d0] : [d1 - d0, HEIGHT, b - a],
    };
  });
}
