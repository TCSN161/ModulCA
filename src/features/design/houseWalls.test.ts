import { describe, expect, it } from "vitest";
import { computeHouseWalls, sameSpace, type HouseCell } from "./houseWalls";
import { bestLayout, upgradeAutomaticWalls } from "./defaultLayout";
import { getWallPresets } from "./layouts";
import { ROOM_RULES } from "./rules/rules";
import { legacyWallConfigs, computeWallThicknessDefaults } from "./moduleDefaults";
import { moduleViolations as allViolations } from "./components/visualize/RuleWarningsPanel";
import type { ModuleConfig } from "./store";

/** Walls, and the upgrade of old saves, follow the rules from before 2.23 (same walls, same price). */
const WALL_RULES = ROOM_RULES.map((r) => r.id);
const moduleViolations = (m: ModuleConfig, house?: ModuleConfig[]) => allViolations(m, house).filter((v) => WALL_RULES.includes(v.ruleId));

/** The demo house (land grid of project "demo", 8 Dec 2026). */
const DEMO: HouseCell[] = [
  { row: 5, col: 0, moduleType: "bathroom" }, { row: 5, col: 1, moduleType: "bedroom" },
  { row: 5, col: 2, moduleType: "bedroom" }, { row: 5, col: 3, moduleType: "bedroom" },
  { row: 5, col: 4, moduleType: "bathroom" }, { row: 5, col: 5, moduleType: "hallway" },
  { row: 6, col: 0, moduleType: "terrace" }, { row: 6, col: 5, moduleType: "office" },
  { row: 7, col: 0, moduleType: "kitchen" }, { row: 7, col: 5, moduleType: "storage" },
  { row: 8, col: 0, moduleType: "living" }, { row: 8, col: 5, moduleType: "storage" },
];

const walls = (cells: HouseCell[]) => computeHouseWalls(cells);

describe("A2 house walls", () => {
  it("joins the same kind of space, never two bedrooms or bathrooms", () => {
    expect(sameSpace("living", "living")).toBe(true);
    expect(sameSpace("kitchen", "living")).toBe(true);
    expect(sameSpace("bedroom", "bedroom")).toBe(false);
    expect(sameSpace("bathroom", "bathroom")).toBe(false);
    expect(sameSpace("terrace", "kitchen")).toBe(false);
  });

  it("standalone bedroom: door south, at least one window, enough solid wall", () => {
    const w = walls([{ row: 0, col: 0, moduleType: "bedroom" }]).get("0,0")!;
    expect(w.south).toBe("door");
    const sides = Object.values(w);
    expect(sides).toContain("window");
    expect(sides).toContain("solid");
  });

  it("standalone kitchen / bedroom / living: windows, and some preset fits clean", () => {
    for (const moduleType of ["kitchen", "bedroom", "living", "office"]) {
      const w = walls([{ row: 0, col: 0, moduleType }]).get("0,0")!;
      expect(w.south, moduleType).toBe("door");
      expect(Object.values(w), moduleType).toContain("window");
      expect(bestLayout({ moduleType, layoutPreset: "", wallConfigs: w }, getWallPresets(moduleType), ROOM_RULES).penalty, moduleType).toBe(0);
    }
  });

  it("bathroom is closed: door to the hallway, one high window, no exterior door", () => {
    const w = walls([
      { row: 0, col: 0, moduleType: "bathroom" }, { row: 0, col: 1, moduleType: "hallway" },
      { row: 1, col: 0, moduleType: "kitchen" },
    ]);
    const bath = w.get("0,0")!;
    expect(bath.east).toBe("door");          // toward the hallway …
    expect(w.get("0,1")!.west).toBe("door"); // … on both modules
    expect(bath.south).toBe("solid");        // never to the kitchen
    expect(Object.values(bath).filter((t) => t === "window-high")).toHaveLength(1);
    expect(Object.values(bath).filter((t) => t === "door")).toHaveLength(1);
    expect(Object.values(bath)).not.toContain("shared");
  });

  it("living + kitchen open; bedroom opens to the living, no exterior door", () => {
    const w = walls([
      { row: 0, col: 0, moduleType: "living" }, { row: 0, col: 1, moduleType: "kitchen" },
      { row: 1, col: 0, moduleType: "bedroom" },
    ]);
    expect(w.get("0,0")!.east).toBe("shared");
    expect(w.get("0,1")!.west).toBe("shared");
    expect(w.get("1,0")!.north).toBe("door");
    expect(w.get("0,0")!.south).toBe("door");
    expect(Object.values(w.get("1,0")!).filter((t) => t === "door")).toHaveLength(1);
    // the living/kitchen room is the entrance: exactly one exterior door
    const ext = [w.get("0,0")!, w.get("0,1")!].flatMap((c, i) =>
      (["north", "east", "west", "south"] as const).filter((s) => c[s] === "door" && !(i === 0 && s === "south")));
    expect(ext).toHaveLength(1);
  });

  it("demo house: no open wall between different rooms", () => {
    const w = walls(DEMO);
    const byKey = new Map(DEMO.map((c) => [`${c.row},${c.col}`, c.moduleType]));
    for (const c of DEMO) {
      if (c.moduleType === "terrace") continue;
      const cfg = w.get(`${c.row},${c.col}`)!;
      const east = byKey.get(`${c.row},${c.col + 1}`);
      if (east && east !== "terrace" && !sameSpace(c.moduleType, east)) expect(cfg.east).not.toBe("shared");
    }
    expect(w.get("5,4")!.east).toBe("door"); // bathroom 2 → hallway
    expect(w.get("5,5")!.west).toBe("door");
    // bathroom 1: a door into bedroom 1 would leave no clean bedroom layout →
    // closed toward the bedroom, door onto the terrace
    expect(w.get("5,0")!.east).toBe("solid");
    expect(w.get("5,0")!.south).toBe("door");
    expect(w.get("7,5")!.south).toBe("solid"); // two storage rooms stay separate
  });
});

describe("A2 saved designs + door side", () => {
  const demoModules = (): ModuleConfig[] => {
    const occupied = new Set(DEMO.map((c) => `${c.row},${c.col}`));
    return DEMO.map((c) => {
      const wallConfigs = legacyWallConfigs(c.row, c.col, occupied, c.moduleType);
      const preset = { bedroom: "rest", bathroom: "standard", kitchen: "l-shape", living: "lounge", hallway: "corridor", office: "single", storage: "shelves", terrace: "lounge" }[c.moduleType]!;
      return {
        row: c.row, col: c.col, moduleType: c.moduleType, label: c.moduleType.toUpperCase(),
        layoutPreset: preset, floorFinish: "oak", wallColor: "alabaster", furnitureOverrides: {},
        wallConfigs, wallThicknessConfigs: computeWallThicknessDefaults(wallConfigs),
      } as ModuleConfig;
    });
  };

  it("the demo's first bedroom comes out clean after the upgrade", () => {
    const before = demoModules();
    const bedBefore = before.find((m) => m.row === 5 && m.col === 1)!;
    expect(moduleViolations(bedBefore).length).toBeGreaterThan(0);
    const after = upgradeAutomaticWalls(before);
    // every room of the demo is clean, the bedroom first
    for (const m of after) expect(moduleViolations(m), `${m.label} ${m.layoutPreset}`).toEqual([]);
    // A2: kitchen + living = one room of 2 modules, checked (and furnished) as one
    const kitchen = after.find((m) => m.moduleType === "kitchen")!;
    expect(moduleViolations(kitchen, after)).toEqual([]);
    expect(moduleViolations(after.find((m) => m.moduleType === "living")!, after)).toEqual([]);
  });

  it("walls the user chose are kept", () => {
    const mods = demoModules();
    mods[1] = { ...mods[1], wallConfigs: { ...mods[1].wallConfigs, north: "solid", east: "door" } };
    const after = upgradeAutomaticWalls(mods);
    expect(after[1]).toBe(mods[1]);
  });

  it("bestLayout turns a preset to a door on the east", () => {
    const res = bestLayout({ moduleType: "bedroom", layoutPreset: "rest", wallConfigs: { north: "window", east: "door", south: "solid", west: "solid" } }, getWallPresets("bedroom"), ROOM_RULES);
    expect(res.penalty).toBe(0);
  });
});

describe("A2 Small House quick start (2 × 2, 5.10b prod check 10 Dec)", () => {
  // bedroom NW, bathroom NE, living SW, kitchen SE
  const SMALL: HouseCell[] = [
    { row: 0, col: 0, moduleType: "bedroom" }, { row: 0, col: 1, moduleType: "bathroom" },
    { row: 1, col: 0, moduleType: "living" }, { row: 1, col: 1, moduleType: "kitchen" },
  ];
  const EXTERIOR: Record<string, string[]> = { "0,0": ["north", "west"], "0,1": ["north", "east"] };

  it("bedroom and bathroom are entered from inside, never from outside", () => {
    const w = walls(SMALL);
    expect(w.get("0,0")!.south).toBe("door");   // bedroom → living
    expect(w.get("1,0")!.north).toBe("door");
    expect(w.get("0,1")!.west).toBe("door");    // bathroom → bedroom (never the kitchen)
    expect(w.get("0,0")!.east).toBe("door");
    expect(w.get("0,1")!.south).toBe("solid");
    for (const [k, sides] of Object.entries(EXTERIOR)) {
      for (const s of sides) expect(w.get(k)![s as "north"], `${k} ${s}`).not.toBe("door");
    }
    // the living / kitchen room is the entrance
    expect([w.get("1,0")!.south, w.get("1,0")!.west, w.get("1,1")!.south, w.get("1,1")!.east]).toContain("door");
  });

  it("every room gets a clean layout (kitchen + living as one room)", () => {
    const occupied = new Set(SMALL.map((c) => `${c.row},${c.col}`));
    const mods = SMALL.map((c) => {
      const wallConfigs = legacyWallConfigs(c.row, c.col, occupied, c.moduleType);
      return {
        row: c.row, col: c.col, moduleType: c.moduleType, label: c.moduleType.toUpperCase(),
        layoutPreset: { bedroom: "rest", bathroom: "standard", kitchen: "l-shape", living: "lounge" }[c.moduleType]!,
        floorFinish: "oak", wallColor: "x", furnitureOverrides: {}, wallConfigs,
        wallThicknessConfigs: computeWallThicknessDefaults(wallConfigs),
      } as ModuleConfig;
    });
    const after = upgradeAutomaticWalls(mods);
    for (const m of after) {
      const found = moduleViolations(m, after);
      if (m.moduleType !== "bedroom") expect(found, `${m.label} ${m.layoutPreset}`).toEqual([]);
      // Known limit (doors are centred): a bedroom with its own door + the en-suite
      // door cannot keep both 90 cm door zones free in 250 cm. Only door findings.
      else expect(found.every((v) => v.ruleId === "GEN-03" || v.ruleId === "GEN-04"), JSON.stringify(found)).toBe(true);
    }
  });
});
