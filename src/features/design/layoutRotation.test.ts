import { describe, it, expect, beforeEach } from "vitest";
import { ROOM_LAYOUTS, INTERIOR_MIN, INTERIOR_MAX, getPreset, type FurnitureItem } from "./layouts";
import {
  LAYOUT_ROTATIONS, getModuleLayout, mirrorPreset, normalizeRotation, placePreset, rotateItem, rotatePreset, rotateSide,
} from "./layoutRotation";
import { presetFitsWalls, moduleCheckInput } from "./rules/adapt";
import { layoutPenalty, suggestRotation } from "./rules/suggestRotation";
import { useDesignStore, type ModuleConfig } from "./store";
import { writeScoped } from "@/shared/lib/projectScope";

const bed: FurnitureItem = {
  id: "bed", label: "Bed", x: 0.25, z: 0.25, width: 2.0, depth: 1.4, height: 0.5, color: "#000", facing: "east",
};

const mod = (over: Partial<ModuleConfig> = {}): ModuleConfig => ({
  row: 0, col: 0, moduleType: "bedroom", label: "BEDROOM", layoutPreset: "rest",
  floorFinish: "oak", wallColor: "alabaster", furnitureOverrides: {},
  wallConfigs: { north: "solid", south: "door", east: "solid", west: "window" },
  ...over,
});

describe("rotateItem / rotatePreset", () => {
  it("turns clockwise seen from above", () => {
    expect(rotateSide("north", 90)).toBe("east");
    expect(rotateSide("west", 90)).toBe("north");
    // NW-corner bed with its head on the west wall → NE corner, head on the north wall
    expect(rotateItem(bed, 90)).toMatchObject({ x: 1.35, z: 0.25, width: 1.4, depth: 2.0, facing: "south" });
    expect(rotateItem(bed, 180)).toMatchObject({ x: 0.75, z: 1.35, width: 2.0, depth: 1.4, facing: "west" });
    expect(rotateItem(bed, 270)).toMatchObject({ x: 0.25, z: 0.75, width: 1.4, depth: 2.0, facing: "north" });
  });

  it("keeps every preset inside the interior and returns after four turns", () => {
    for (const room of ROOM_LAYOUTS) {
      for (const preset of room.presets) {
        let turned = preset;
        for (let i = 0; i < 4; i++) {
          turned = rotatePreset(turned, 90);
          for (const f of turned.furniture.filter((x) => !x.outside)) {
            expect(f.x).toBeGreaterThanOrEqual(INTERIOR_MIN - 1e-6);
            expect(f.z).toBeGreaterThanOrEqual(INTERIOR_MIN - 1e-6);
            expect(f.x + f.width).toBeLessThanOrEqual(INTERIOR_MAX + 1e-6);
            expect(f.z + f.depth).toBeLessThanOrEqual(INTERIOR_MAX + 1e-6);
          }
        }
        turned.furniture.forEach((f, i) => {
          const o = preset.furniture[i];
          expect([f.x, f.z, f.width, f.depth, f.facing]).toEqual([
            expect.closeTo(o.x, 5), expect.closeTo(o.z, 5), o.width, o.depth, o.facing ?? "south",
          ]);
        });
      }
    }
  });

  it("does not mutate the preset and returns it as is at 0°", () => {
    const preset = getPreset("bedroom", "rest")!;
    const copy = JSON.stringify(preset);
    expect(rotatePreset(preset, 0)).toBe(preset);
    rotatePreset(preset, 90);
    expect(JSON.stringify(preset)).toBe(copy);
  });

  it("turns needsSolidWall and the door side with the furniture", () => {
    const turned = rotatePreset(getPreset("bedroom", "rest")!, 90); // east + south
    expect(turned.needsSolidWall).toEqual(["south", "west"]);
    expect(turned.doorSide).toBe("west");
    const walls = { north: "window", east: "window", south: "solid", west: "door" } as const;
    expect(presetFitsWalls(turned, walls)).toBe(true);
    expect(presetFitsWalls(getPreset("bedroom", "rest")!, walls)).toBe(false);
  });

  it("treats a missing or broken value as 0", () => {
    expect([undefined, 45, "90", -90].map(normalizeRotation)).toEqual([0, 0, 0, 0]);
    expect(getModuleLayout(mod()).preset).toBe(getPreset("bedroom", "rest"));
  });
});

describe("user overrides", () => {
  beforeEach(() => useDesignStore.setState({ modules: [mod()] }));
  const stored = () => useDesignStore.getState().modules[0].furnitureOverrides.rest?.bed;
  const shown = () => getModuleLayout(useDesignStore.getState().modules[0]);
  const turn = (layoutRotation: 0 | 90 | 180 | 270) =>
    useDesignStore.getState().updateModuleConfig(0, 0, { layoutRotation });

  it("moves an existing override with the room and leaves the stored one alone", () => {
    useDesignStore.getState().updateFurnitureOverride(0, 0, "bed", { x: 0.35, z: 0.45, color: "#111" });
    turn(90);
    expect(stored()).toEqual({ x: 0.35, z: 0.45, color: "#111" });
    const item = shown().furniture.find((f) => f.id === "bed")!;
    // 2.0 × 1.4 bed moved 10 cm east and 20 cm south → after the turn 20 cm west, 10 cm south
    expect(shown().overrides.bed.x).toBeCloseTo(item.x - 0.2);
    expect(shown().overrides.bed.z).toBeCloseTo(item.z + 0.1);
    expect(shown().overrides.bed.color).toBe("#111");
    turn(0);
    expect(shown().overrides.bed).toEqual(stored());
  });

  it("stores a move made in a rotated room so it shows where it was dropped", () => {
    for (const rotation of LAYOUT_ROTATIONS) {
      useDesignStore.setState({ modules: [mod({ layoutRotation: rotation })] });
      useDesignStore.getState().updateFurnitureOverride(0, 0, "bed", { x: 0.5, z: 0.6 });
      expect(shown().overrides.bed.x).toBeCloseTo(0.5);
      expect(shown().overrides.bed.z).toBeCloseTo(0.6);
      // A one-axis move keeps the other axis
      useDesignStore.getState().updateFurnitureOverride(0, 0, "bed", { x: 0.7 });
      expect(shown().overrides.bed.x).toBeCloseTo(0.7);
      expect(shown().overrides.bed.z).toBeCloseTo(0.6);
    }
  });

  it("keeps a colour-only change colour-only", () => {
    useDesignStore.setState({ modules: [mod({ layoutRotation: 90 })] });
    useDesignStore.getState().updateFurnitureOverride(0, 0, "bed", { color: "#222" });
    expect(stored()).toEqual({ color: "#222" });
  });
});

describe("mirrored layouts (2.23)", () => {
  it("mirroring twice gives every preset back; nothing leaves the room", () => {
    for (const room of ROOM_LAYOUTS) for (const p of room.presets) {
      const twice = mirrorPreset(mirrorPreset(p));
      twice.furniture.forEach((f, i) => {
        expect(f.x, `${room.moduleType}/${p.id}/${f.id}`).toBeCloseTo(p.furniture[i].x);
        expect([f.z, f.width, f.depth, f.facing ?? "south"]).toEqual([p.furniture[i].z, p.furniture[i].width, p.furniture[i].depth, p.furniture[i].facing ?? "south"]);
      });
      expect(twice.door).toEqual(p.door);
      for (const f of mirrorPreset(p).furniture.filter((i) => !i.outside)) {
        expect(f.x).toBeGreaterThanOrEqual(INTERIOR_MIN - 1e-9);
        expect(f.x + f.width).toBeLessThanOrEqual(INTERIOR_MAX + 1e-9);
      }
    }
  });

  it("the door goes to the other corner, solid walls to the other side", () => {
    const couple = mirrorPreset(getPreset("bedroom", "couple")!);
    expect(couple.door?.position).toBe("left");
    expect([...(couple.needsSolidWall ?? [])].sort()).toEqual(["north", "west"]);
    expect(placePreset(getPreset("bedroom", "couple")!, 0, false).furniture).toEqual(getPreset("bedroom", "couple")!.furniture);
  });

  it("a piece moved in a mirrored, turned room shows where it was dropped", () => {
    for (const layoutRotation of LAYOUT_ROTATIONS) {
      useDesignStore.setState({ modules: [mod({ layoutRotation, layoutMirrored: true })] });
      useDesignStore.getState().updateFurnitureOverride(0, 0, "bed", { x: 0.5, z: 0.6 });
      const { overrides } = getModuleLayout(useDesignStore.getState().modules[0]);
      expect(overrides.bed.x).toBeCloseTo(0.5);
      expect(overrides.bed.z).toBeCloseTo(0.6);
    }
  });

  it("a project without the field is not mirrored, and the field is saved and loaded", () => {
    writeScoped("modulca-design", JSON.stringify({ _v: 2, modules: [mod(), mod({ col: 1, layoutMirrored: true })] }));
    useDesignStore.setState({ modules: [] });
    useDesignStore.getState().loadFromLocalStorage();
    const [a, b] = useDesignStore.getState().modules;
    expect(a.layoutMirrored ?? false).toBe(false);
    expect(b.layoutMirrored).toBe(true);
  });
});

describe("persistence and rules", () => {
  it("loads an old project with rotation 0", () => {
    writeScoped("modulca-design", JSON.stringify({ _v: 2, modules: [mod()] }));
    useDesignStore.setState({ modules: [] });
    useDesignStore.getState().loadFromLocalStorage();
    expect(useDesignStore.getState().modules[0]?.layoutRotation).toBe(0);
  });

  it("checks the rotated layout", () => {
    const at0 = moduleCheckInput(mod()).items.find((i) => i.id === "bed")!;
    const at90 = moduleCheckInput(mod({ layoutRotation: 90 })).items.find((i) => i.id === "bed")!;
    expect(at90.front).not.toBe(at0.front);
  });

  it("suggests only a strictly better turn and never applies it", () => {
    // Door and window where the default layout wants solid walls
    const bad = mod({ wallConfigs: { north: "solid", east: "window", south: "window", west: "door" } });
    const suggestion = suggestRotation(bad);
    expect(suggestion).not.toBeNull();
    expect(layoutPenalty({ ...bad, layoutRotation: suggestion! })).toBeLessThan(layoutPenalty(bad));
    expect(bad.layoutRotation).toBeUndefined();
    // From the suggested turn there is nothing better left
    expect(suggestRotation({ ...bad, layoutRotation: suggestion! })).toBeNull();
  });
});
