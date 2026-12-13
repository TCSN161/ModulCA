import { describe, expect, it } from "vitest";
import { houseRoomCheckInput, roomModules, unionOutline, type HouseModuleLike } from "./houseRoom";
import { checkLayout } from "./check";
import { getSides } from "./geometry";
import { joinModules, separateModules, roomGroups, withInteriorWall } from "../rooms";
import type { ModuleConfig } from "../store";

const mod = (row: number, col: number, moduleType: string, layoutPreset: string, wallConfigs: HouseModuleLike["wallConfigs"]): HouseModuleLike =>
  ({ row, col, moduleType, layoutPreset, wallConfigs, label: `${moduleType}${row}${col}` });

describe("A2 rooms of 2+ modules in the checker", () => {
  // living 2 modules side by side, open between them
  const pair = [
    mod(0, 0, "living", "lounge", { north: "window", east: "shared", south: "door", west: "solid" }),
    mod(0, 1, "living", "dining", { north: "window", east: "window", south: "solid", west: "shared" }),
  ];

  it("outline of two joined modules is one 525 × 250 rectangle (one shared wall of 25, 5.33)", () => {
    const input = houseRoomCheckInput(pair, 0, 0)!;
    expect(input.room.modules).toBe(2);
    const xs = input.room.polygon.map((p) => p.x), zs = input.room.polygon.map((p) => p.z);
    expect(input.room.polygon).toHaveLength(4);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]).toEqual([0, 525, 0, 250]);
  });

  it("openings land on the right outline side; items of both modules, ids of the other prefixed", () => {
    const input = houseRoomCheckInput(pair, 0, 0)!;
    const sides = getSides(input.room.polygon);
    const door = input.room.openings.find((o) => o.kind === "door")!;
    expect(sides[door.side].inward).toBe("north"); // the south wall, room is north of it
    expect(sides[door.side].at).toBe(250);
    const windows = input.room.openings.filter((o) => o.kind === "window");
    expect(windows).toHaveLength(3); // north × 2 + east
    expect(input.room.openings.some((o) => o.kind === "open")).toBe(false); // nothing open inside
    expect(input.items.some((it) => it.id.startsWith("0,1:"))).toBe(true);
    const other = input.items.find((it) => it.id.startsWith("0,1:"))!;
    expect(other.x0).toBeGreaterThanOrEqual(275);
    expect(input.labels[other.id]).toContain("living01");
    // the checker runs on it
    expect(() => checkLayout(input.room, input.items)).not.toThrow();
  });

  it("a wall between them = two rooms", () => {
    const walled = [{ ...pair[0], wallConfigs: { ...pair[0].wallConfigs, east: "door" as const } }, { ...pair[1], wallConfigs: { ...pair[1].wallConfigs, west: "door" as const } }];
    expect(roomModules(walled, 0, 0)).toHaveLength(1);
    expect(houseRoomCheckInput(walled, 0, 0)!.room.modules).toBe(1);
  });

  it("L of three modules: 6-corner outline, area of three interiors + two gaps", () => {
    const L = [
      mod(0, 0, "living", "lounge", { north: "window", east: "shared", south: "shared", west: "solid" }),
      mod(0, 1, "living", "dining", { north: "window", east: "solid", south: "solid", west: "shared" }),
      mod(1, 0, "living", "media", { north: "shared", east: "window", south: "door", west: "solid" }),
    ];
    const input = houseRoomCheckInput(L, 1, 0)!;
    expect(input.room.modules).toBe(3);
    expect(input.room.polygon).toHaveLength(6);
    const p = input.room.polygon;
    let area = 0;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a.x * b.z - b.x * a.z; }
    expect(Math.abs(area) / 2).toBe(3 * 250 * 250 + 2 * 25 * 250);
    expect(input.items[0].id).not.toContain(":"); // own items first, plain ids
  });

  it("unionOutline: a joined 2 × 2 block has no hole", () => {
    const poly = unionOutline([
      { x0: 0, x1: 300, z0: 0, z1: 300 }, { x0: 300, x1: 550, z0: 0, z1: 300 },
      { x0: 0, x1: 300, z0: 300, z1: 550 }, { x0: 300, x1: 550, z0: 300, z1: 550 },
    ]);
    expect(poly).toHaveLength(4);
  });
});

describe("A2 join / separate (configurator)", () => {
  const base = (w: Partial<ModuleConfig["wallConfigs"]>, col: number): ModuleConfig => ({
    row: 0, col, moduleType: "living", label: `L${col}`, layoutPreset: "lounge", floorFinish: "oak", wallColor: "x",
    furnitureOverrides: {}, wallConfigs: { north: "solid", south: "solid", east: "solid", west: "solid", ...w },
  } as ModuleConfig);

  it("the wall between two modules is set on both", () => {
    const mods = [base({ east: "solid" }, 0), base({ west: "solid" }, 1)];
    const next = withInteriorWall(mods, 0, 0, "east", "shared");
    expect(next[0].wallConfigs.east).toBe("shared");
    expect(next[1].wallConfigs.west).toBe("shared");
    expect(roomGroups(next)).toHaveLength(1);
  });

  it("join opens, separate closes with one door", () => {
    const mods = [base({}, 0), base({}, 1), base({}, 2)];
    const joined = joinModules(mods, ["0,0", "0,1", "0,2"]);
    expect(roomGroups(joined)).toHaveLength(1);
    const apart = separateModules(joined, ["0,0", "0,1", "0,2"]);
    expect(roomGroups(apart)).toHaveLength(3);
    expect(apart[0].wallConfigs.east).toBe("door");
    expect(apart[1].wallConfigs.west).toBe("door");
    expect(apart[1].wallConfigs.east).toBe("solid");
    expect(apart[2].wallConfigs.west).toBe("solid");
  });
});
