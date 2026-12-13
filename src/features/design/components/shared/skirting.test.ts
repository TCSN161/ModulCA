/** No skirting across a door, whatever its wall, position or owner. */
import { describe, expect, it } from "vitest";
import { DOOR_POSITIONS, defaultDoor, doorPlan } from "../../door";
import { SIDES } from "../../houseWalls";
import { skirtingBoxes } from "./skirting";

describe("skirting", () => {
  for (const side of SIDES) for (const position of DOOR_POSITIONS) {
    it(`leaves the door free: ${side}, ${position}`, () => {
      const door = { ...defaultDoor(side), position }, plan = doorPlan(side, door);
      const i = side === "north" || side === "south" ? 0 : 2;
      const runs = skirtingBoxes(side, 0.25, door, true).map((b) => [b.position[i] - b.size[i] / 2, b.position[i] + b.size[i] / 2]);
      for (const [a, b] of runs) expect(b <= plan.from + 1e-9 || a >= plan.to - 1e-9).toBe(true);
      expect(runs.reduce((n, [a, b]) => n + b - a, 0)).toBeCloseTo(3 - (plan.to - plan.from));
    });
  }
  it("runs along the whole wall when there is no door", () => {
    expect(skirtingBoxes("north", 0.25, null)).toHaveLength(1);
    expect(skirtingBoxes("north", 0.25, null)[0].size[0]).toBe(3);
  });
});
