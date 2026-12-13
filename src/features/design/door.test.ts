/**
 * 5.29: the door as wall data (door.ts) — defaults, automatic placement per
 * preset, rotation, the user's choice, and every reader (rules, 3D, plan).
 */
import { describe, expect, it } from "vitest";
import {
  autoDoor, cleanDoorSpec, defaultDoor, doorCentreM, doorPlan, resolveDoor, type DoorModule,
} from "./door";
import { getPreset, getPresetsForType, ROOM_LAYOUTS, type LayoutPreset } from "./layouts";
import { doorOpening, moduleCheckInput } from "./rules/adapt";
import { checkLayout } from "./rules/check";
import { doorWall3D } from "./components/shared/door3d";
import { doorPlanSvgGeometry } from "./components/shared/DoorPlanSvg";

const office = (extra: Partial<DoorModule> = {}): DoorModule & { wallConfigs: Record<string, string> } => ({
  moduleType: "garden-office", layoutPreset: "desk-wide",
  wallConfigs: { north: "solid", south: "door", east: "window", west: "solid" }, ...extra,
});

describe("defaults (non-destructive)", () => {
  it("a module with no door data and a preset without a door is centred, swinging in", () => {
    const old: DoorModule = { moduleType: "bedroom", layoutPreset: "rest" };
    for (const side of ["north", "south", "east", "west"] as const) {
      expect(resolveDoor(old, side)).toEqual(defaultDoor(side));
      expect(resolveDoor(old, side)).toMatchObject({ position: "center", swing: "in" });
    }
  });

  it("only garden-office desk-wide, cabin-only saunas and the 2.23 kitchen / bedroom move their door (every older preset stays centred, inward)", () => {
    const moved = ROOM_LAYOUTS.flatMap((r) => r.presets.map((p) => ({ type: r.moduleType, p })))
      .filter(({ type, p }) => {
        const d = resolveDoor({ moduleType: type, layoutPreset: p.id }, p.doorSide ?? "south");
        return d.position !== "center" || d.swing !== "in";
      })
      .map(({ type, p }) => `${type}/${p.id}`);
    expect(moved.sort()).toEqual(["bedroom/couple", "garden-office/desk-wide", "kitchen/one-wall"]);
  });

  it("drops invalid stored values", () => {
    expect(cleanDoorSpec({ position: "middle", swing: "out", hinge: 3 })).toEqual({ swing: "out" });
    expect(cleanDoorSpec(null)).toEqual({});
  });
});

describe("automatic placement per preset", () => {
  it("garden office desk-wide → left corner (west, seen from outside), hinged at the corner", () => {
    expect(resolveDoor(office(), "south")).toEqual({ position: "left", swing: "in", hinge: "left" });
    expect(doorCentreM("south", "left")).toBeCloseTo(0.8);
  });

  it("sauna: a cabin-only preset swings out (SAU-05); with a changing-room partition it swings in", () => {
    const cabinOnly: LayoutPreset = { id: "x", label: "x", description: "", tier: "free", furniture: [
      { id: "b", label: "Sauna Bench", x: 0.25, z: 0.25, width: 1.8, depth: 0.6, height: 1, color: "#000" },
    ] };
    expect(autoDoor(cabinOnly, "sauna", "south")).toEqual({ swing: "out" });
    for (const p of getPresetsForType("sauna")) {
      expect(resolveDoor({ moduleType: "sauna", layoutPreset: p.id }, "south").swing).toBe("in");
    }
  });

  it("the moved door keeps the furniture rules passing (no door finding)", () => {
    const { room, items } = moduleCheckInput(office());
    expect(checkLayout(room, items).filter((v) => /door/.test(v.detail))).toEqual([]);
  });
});

describe("rotation", () => {
  it("the preset door turns with the layout: 90° → the west wall, still left", () => {
    const turned = office({ layoutRotation: 90 });
    expect(resolveDoor(turned, "south").position).toBe("center");
    expect(resolveDoor(turned, "west")).toMatchObject({ position: "left", hinge: "left" });
    // left seen from outside the west wall = north end
    expect(doorCentreM("west", "left")).toBeCloseTo(0.8);
  });

  it("the room corner stays the same corner after a turn (south-west → north-west)", () => {
    const before = doorPlan("south", resolveDoor(office(), "south"));
    const after = doorPlan("west", resolveDoor(office({ layoutRotation: 90 }), "west"));
    expect(before.from).toBeCloseTo(0.35);
    expect(after.from).toBeCloseTo(0.35);
  });
});

describe("the user's choice", () => {
  it("wins over the preset, field by field", () => {
    const m = office({ doors: { south: { position: "right" } } });
    expect(resolveDoor(m, "south")).toEqual({ position: "right", swing: "in", hinge: "left" });
    expect(resolveDoor(office({ doors: { south: { swing: "out" } } }), "south")).toMatchObject({ position: "left", swing: "out" });
  });

  it("the rules re-check: door to the right lands on the sideboard (GEN-03 swing zone)", () => {
    const { room, items } = moduleCheckInput(office({ doors: { south: { position: "right" } } }));
    const found = checkLayout(room, items).filter((v) => /swing zone/.test(v.detail));
    expect(found.map((v) => v.items).flat()).toContain("sideboard");
  });

  it("an outward door has no swing zone in the room", () => {
    const { room, items } = moduleCheckInput(office({ doors: { south: { position: "right", swing: "out" } } }));
    expect(checkLayout(room, items).filter((v) => /swing zone/.test(v.detail))).toEqual([]);
  });
});

describe("readers use the same data", () => {
  it("rules opening: south side runs east → west", () => {
    const o = doorOpening("south", { position: "left", swing: "in", hinge: "left" });
    // door x 0.35–1.25 m → interior 10–100 cm → along the south side (from the east) 150–240
    expect([o.from, o.to]).toEqual([150, 240]);
    expect(doorOpening("north").from).toBe(80);
  });

  it("3D: wall pieces leave the opening where the plan has it; the leaf opens to the swing side", () => {
    const door = resolveDoor(office(), "south");
    const { boxes, leaf } = doorWall3D("south", [1.5, 1.35, 2.875], [3, 2.7, 0.25], true, "south", door, 2.7, 2.1);
    const left = boxes.find((b) => b.key === "south-l")!;
    expect(left.size[0]).toBeCloseTo(0.35); // wall from x 0 to the opening at 0.35
    expect(leaf.position[2]).toBeLessThan(2.75); // inside the room (south wall inner face at z 2.75)
    expect(leaf.arc.thetaLength).toBeCloseTo(Math.PI / 2);
    const out = doorWall3D("south", [1.5, 1.35, 2.875], [3, 2.7, 0.25], true, "south", { ...door, swing: "out" }, 2.7, 2.1);
    expect(out.leaf.position[2]).toBeGreaterThan(3);
  });

  it("2D plan: hinge at the corner, leaf drawn into the room (y up for the south wall)", () => {
    const g = doorPlanSvgGeometry({ side: "south", door: resolveDoor(office(), "south"), x1: 0, y1: 300, x2: 300, y2: 300, wallColor: "#000", wallWidth: 1 });
    expect(g.hinge.x).toBeCloseTo(35);
    expect(g.open.y).toBeCloseTo(210);
    expect(g.closed.x).toBeCloseTo(125);
  });

  it("desk-wide is a real preset", () => {
    expect(getPreset("garden-office", "desk-wide")?.door).toEqual({ position: "left", hinge: "left" });
  });
});
