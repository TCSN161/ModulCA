/** One opening between two modules = one door, the same in every view, clear of the furniture of both rooms. */
import { describe, expect, it } from "vitest";
import { GOLDEN_BRIEFS } from "@/features/express/golden";
import { briefToWizardInput } from "@/features/express/briefToWizardInput";
import { normalizeBrief } from "@/features/express/normalize";
import { getTierConfig } from "@/features/auth/types";
import { electricalLayout } from "@/features/permit-package/electrical";
import { moduleOpenings } from "@/features/permit-package/drawings/planFloor";
import { floorPlanDrawing } from "@/features/presentation/plan/floorPlan";
import { countOpenings } from "@/features/presentation/hooks/openings";
import { generateDesign } from "@/features/wizard/generator";
import { buildHouse } from "./components/viewer/houseModel";
import { buildWallBoxes } from "./components/walkthrough/wallBoxes";
import { DOOR_HINGES, DOOR_POSITIONS, DOOR_SWINGS, doorPlan, mirrorDoor, resolveDoor, type Door } from "./door";
import { houseDoors, moduleWithHouseDoors, withDoorChoice, withHouseDoors } from "./houseDoors";
import { OPPOSITE, SIDES, cellKey, neighbourKey } from "./houseWalls";
import { buildModules } from "./landSync";
import { computeProjectCost } from "./projectCost";
import { checkLayout } from "./rules/check";
import { houseRoomCheckInput } from "./rules/houseRoom";
import { WALL_M, moduleOrigin } from "./sharedWalls";
import type { ModuleConfig, WallConfigs } from "./store";

const ROOM: Record<string, string> = {
  L: "living", K: "kitchen", H: "hallway", D: "bedroom", B: "bathroom", O: "office", S: "storage", T: "terrace",
};
const house = (text: string): ModuleConfig[] => buildModules(text.split("/").flatMap((line, row) =>
  [...line].flatMap((ch, col) => (ROOM[ch] ? [{ row, col, moduleType: ROOM[ch] }] : []))), { floor: "oak", wall: "alabaster" });

const golden = (g: (typeof GOLDEN_BRIEFS)[number]) => {
  const f = getTierConfig(g.tier).features;
  return generateDesign(briefToWizardInput(normalizeBrief(g.answers, { locale: "ro", maxModules: f.maxModules, rendersPerDay: f.aiRendersPerDay }, "golden"))).modules;
};

/** R14 §6 reference plans, one bigger house, and the Express golden briefs. */
const HOUSES: [string, () => ModuleConfig[]][] = [
  ...Object.entries({
    P1: "DB/KL", P2: "BHD/KL./.T.", P3: "BHD/KLD/.T.", P4: "BD./HHD/KL./.T.", P5: ".BDB/.HHD/KLD./.T..", P6: ".BDD./.HHHB/KLLD./.T...",
    P8: "BDDB/HHHD/KLLO/.TS.",
  }).map(([id, text]): [string, () => ModuleConfig[]] => [id, () => house(text)]),
  ...GOLDEN_BRIEFS.map((g): [string, () => ModuleConfig[]] => [g.id, () => golden(g)]),
];

const WALLS: WallConfigs = { north: "solid", east: "solid", south: "solid", west: "solid" };
const mod = (row: number, col: number, moduleType: string, layoutPreset: string, walls: Partial<WallConfigs> = {}, more: Partial<ModuleConfig> = {}): ModuleConfig =>
  ({ row, col, moduleType, label: `M${row}${col}`, layoutPreset, floorFinish: "oak", wallColor: "white", furnitureOverrides: {}, wallConfigs: { ...WALLS, ...walls }, ...more });

/** Where the hinge and the free jamb stand on the ground plan of the house, m, on the axis of the wall. */
function jambs(m: ModuleConfig, side: (typeof SIDES)[number], door: Door) {
  const { x, z } = moduleOrigin(m.row, m.col), p = doorPlan(side, door), axis = side === "north" || side === "west" ? WALL_M / 2 : 3 - WALL_M / 2;
  const at = (s: number) => (side === "north" || side === "south" ? [x + s, z + axis] : [x + axis, z + s]).map((v) => Math.round(v * 1000) / 1000);
  return { hinge: at(p.hinge), free: at(p.free) };
}

describe.each(HOUSES)("doors of %s", (_id, make) => {
  const modules = make();
  const before = JSON.stringify(modules);
  const doors = houseDoors(modules);
  const built = withHouseDoors(modules);
  const at = (row: number, col: number) => built.find((m) => m.row === row && m.col === col)!;

  it("has one door per opening, as many as are drawn and priced", () => {
    const walls = doors.flatMap((d) => [`${cellKey(d.row, d.col)}:${d.side}`, ...(d.next ? [`${neighbourKey(d.row, d.col, d.side)}:${OPPOSITE[d.side]}`] : [])]);
    expect(doors.length).toBeGreaterThan(0);
    expect(new Set(walls).size).toBe(walls.length);
    expect(countOpenings(modules).doors).toBe(doors.length);
    const in3d = buildHouse(modules).flatMap((h) => h.sides.filter((s) => s.draws && s.opening?.kind === "door"));
    expect(in3d).toHaveLength(doors.length);
    const arcs = floorPlanDrawing(modules, { room: () => "", metres: String, size: String, north: "N" }).shapes.filter((s) => s.k === "path" && / A /.test(s.d));
    expect(arcs).toHaveLength(doors.length);
  });

  it("is the same door from both rooms: place, hinge and swing", () => {
    for (const d of doors.filter((x) => x.next)) {
      const here = at(d.row, d.col), there = at(d.next!.row, d.next!.col);
      const a = resolveDoor(here, d.side), b = resolveDoor(there, OPPOSITE[d.side]);
      expect(b).toEqual(mirrorDoor(a));
      expect(b.swing).not.toBe(a.swing);
      expect(jambs(there, OPPOSITE[d.side], b)).toEqual(jambs(here, d.side, a));
    }
  });

  it("3D, permit plan and single-module views take that door", () => {
    for (const h of buildHouse(modules)) for (const s of h.sides) {
      if (!s.opening || s.opening.kind !== "door") continue;
      const d = doors.find((x) => cellKey(x.row, x.col) === h.key && x.side === s.side)!;
      const plan = doorPlan(s.side, d.door);
      expect([s.opening.u0, s.opening.u1]).toEqual([plan.from, plan.to]);
      const raw = modules.find((m) => cellKey(m.row, m.col) === h.key)!;
      expect(resolveDoor(moduleWithHouseDoors(modules, raw), s.side)).toEqual(d.door);
      const permit = moduleOpenings(at(d.row, d.col)).find((o) => o.side === s.side)!;
      expect(permit.a).toBeCloseTo(plan.from, 2);
      expect([permit.hingeAtStart, permit.inward]).toEqual([plan.hinge === plan.from, plan.inward]);
    }
  });

  it("no leaf or doorway hits furniture", () => {
    expect(doors.flatMap((d) => d.blockedBy.map((b) => `${cellKey(d.row, d.col)} ${d.side}: ${b.label}`))).toEqual([]);
    // and the room checker agrees
    for (const m of built) {
      const input = houseRoomCheckInput(built, m.row, m.col);
      expect(input ? checkLayout(input.room, input.items).filter((v) => v.ruleId === "GEN-03") : []).toEqual([]);
    }
  });

  it("writes nothing into the project", () => expect(JSON.stringify(modules)).toBe(before));

  it("walls you bump into are there once", () => {
    const boxes = buildWallBoxes(buildHouse(modules)).map((b) => JSON.stringify(b));
    expect(new Set(boxes).size).toBe(boxes.length);
  });
});

describe("the user's choice", () => {
  const pair = (a?: ModuleConfig["doors"], b?: ModuleConfig["doors"]) => [
    mod(0, 0, "bedroom", "rest", { south: "door" }, a ? { doors: a } : {}),
    mod(1, 0, "hallway", "entry", { north: "door", south: "door" }, b ? { doors: b } : {}),
  ];
  const shared = (ms: ModuleConfig[]) => houseDoors(ms).find((d) => d.interior)!;

  it("wins from either room", () => {
    for (const position of DOOR_POSITIONS) for (const hinge of DOOR_HINGES) for (const swing of DOOR_SWINGS) {
      const door: Door = { position, hinge, swing };
      expect(shared(pair({ south: door })).door).toEqual(door);
      expect(shared(pair(undefined, { north: mirrorDoor(door) })).door).toEqual(door);
    }
  });

  it("two different old choices: the module that builds the wall decides", () => {
    const left: Door = { position: "left", hinge: "left", swing: "in" }, right: Door = { position: "right", hinge: "right", swing: "in" };
    expect(shared(pair({ south: left }, { north: mirrorDoor(right) })).door).toEqual(left);
  });

  it("half a choice is kept, the rest stays automatic", () => {
    expect(shared(pair({ south: { position: "right" } })).door.position).toBe("right");
    expect(shared(pair(undefined, { north: { swing: "in" } })).door.swing).toBe("out");
  });

  it("is written on both modules, and cleared on both", () => {
    const door: Door = { position: "left", hinge: "left", swing: "out" };
    const picked = withDoorChoice(pair(), 1, 0, "north", door);
    expect(picked[1].doors?.north).toEqual(door);
    expect(picked[0].doors?.south).toEqual(mirrorDoor(door));
    const cleared = withDoorChoice(picked, 0, 0, "south", null);
    expect(cleared.map((m) => m.doors)).toEqual([{}, {}]);
    expect(houseDoors(cleared)).toEqual(houseDoors(pair()));
  });

  it("changes no price", () => {
    const total = (modules: ModuleConfig[]) => computeProjectCost({ modules, finishLevel: "standard", selectedProducts: [] });
    expect(total(withHouseDoors(pair()))).toEqual(total(pair()));
    expect(electricalLayout(pair()).exteriorDoors).toBe(1);
  });
});

describe("accessible bathroom (Costin, 12 Dec): the leaf stood in the roll-in shower", () => {
  // shower in the north-west corner; the door is in the west wall, next to it
  const rooms = (doors?: ModuleConfig["doors"]) => [
    mod(0, 0, "hallway", "entry", { east: "door", south: "door" }),
    mod(0, 1, "bathroom", "accessible", { west: "door" }, doors ? { doors } : {}),
  ];
  it("the automatic door stays clear of it", () => {
    const d = houseDoors(rooms()).find((x) => x.interior)!;
    expect(d.blockedBy).toEqual([]);
  });
  it("a door the user puts there is kept, with a warning", () => {
    const modules = rooms({ west: { position: "center", swing: "in", hinge: "left" } });
    const d = houseDoors(modules).find((x) => x.interior)!;
    expect(d.blockedBy.map((b) => b.id)).toContain("shower");
    const input = houseRoomCheckInput(withHouseDoors(modules), 0, 1)!;
    expect(checkLayout(input.room, input.items).some((v) => v.ruleId === "GEN-03" && v.items.includes("shower"))).toBe(true);
  });
});

describe("an old project", () => {
  it("keeps its front door where it was when nothing is in the way", () => {
    const lone = [mod(0, 0, "hallway", "entry", { south: "door" })];
    expect(houseDoors(lone)[0].door).toEqual(resolveDoor(lone[0], "south"));
  });
  it("a door to the terrace is one door, built by the room", () => {
    const ms = [mod(0, 0, "living", "lounge", { south: "door" }), mod(1, 0, "terrace", "lounge", { north: "door" })];
    expect(houseDoors(ms)).toHaveLength(1);
    expect(houseDoors(ms)[0]).toMatchObject({ row: 0, col: 0, side: "south", interior: false });
  });
});
