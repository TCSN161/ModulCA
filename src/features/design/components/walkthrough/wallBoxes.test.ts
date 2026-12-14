import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { ModuleConfig } from "../../store";
import { buildHouse } from "../viewer/houseModel";
import { buildWallBoxes, resolveCollision } from "./wallBoxes";

const room = {
  row: 0, col: 0, moduleType: "empty", label: "R", layoutPreset: "none", floorFinish: "oak", wallColor: "alabaster",
  furnitureOverrides: {}, wallConfigs: { north: "solid", south: "door", east: "window", west: "none" },
} as ModuleConfig;
const house = buildHouse([room]);
const boxes = buildWallBoxes(house);
const opening = house[0].sides.find((s) => s.side === "south")!.opening!;

/** Walk straight from (x, z) in small steps, like the frame loop. */
function walk(x: number, z: number, dx: number, dz: number): Vector3 {
  let p = new Vector3(x, 1.6, z);
  for (let i = 0; i < 60; i++) p = resolveCollision(p.clone().add(new Vector3(dx * 0.05, 0, dz * 0.05)), boxes, 0.25);
  return p;
}

describe("walkthrough walls", () => {
  it("lets you out through the door opening", () => {
    expect(walk((opening.u0 + opening.u1) / 2, 1.5, 0, 1).z).toBeGreaterThan(3.5);
  });

  it("stops you at the solid part beside the door", () => {
    const beside = opening.u0 > 3 - opening.u1 ? opening.u0 / 2 : (opening.u1 + 3) / 2;
    expect(walk(beside, 1.5, 0, 1).z).toBeLessThan(2.75);
  });

  it("stops at walls and windows, not at an open side", () => {
    expect(walk(1.5, 1.5, 0, -1).z).toBeGreaterThan(0.25);
    expect(walk(1.5, 1.5, 1, 0).x).toBeLessThan(2.75);
    expect(walk(1.5, 1.5, -1, 0).x).toBeLessThan(-0.5);
  });
});
