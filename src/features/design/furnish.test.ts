/**
 * 2.23: whole houses furnished room by room (R14 §11 D,
 * docs/research/2026-12-12-R14-principii-amplasare-camere.md), and what must not
 * change with it: prices, and the furniture of saved projects.
 */
import { describe, expect, it } from "vitest";
import { GOLDEN_BRIEFS } from "@/features/express/golden";
import { briefToWizardInput } from "@/features/express/briefToWizardInput";
import { normalizeBrief } from "@/features/express/normalize";
import { getTierConfig } from "@/features/auth/types";
import { generateDesign } from "@/features/wizard/generator";
import { hasDiningTable, missingDiningPlace } from "./furnish";
import { houseDoors, withHouseDoors } from "./houseDoors";
import { getModuleLayout } from "./layoutRotation";
import { fallbackPreset, getPreset, getPresetsForType } from "./layouts";
import { buildModules, syncDesignWithLand } from "./landSync";
import { computeProjectCost } from "./projectCost";
import { roomGroups } from "./rooms";
import { RETIRED_PRESETS } from "./roomPresets";
import { moduleCheckInput, moduleRoom, presetItemToRuleItem, standaloneWalls } from "./rules/adapt";
import { checkLayout } from "./rules/check";
import { maxSide, minSide } from "./rules/geometry";
import { houseRoomCheckInput } from "./rules/houseRoom";
import { bestRotation } from "./rules/suggestRotation";
import type { RoomType, RuleItem } from "./rules/types";
import type { ModuleConfig } from "./store";

const ROOM: Record<string, string> = { L: "living", K: "kitchen", H: "hallway", D: "bedroom", B: "bathroom", O: "office", S: "storage", T: "terrace" };
const MATERIALS = { floor: "oak", wall: "alabaster" };
const cells = (plan: string) => plan.split("/").flatMap((line, row) => [...line].flatMap((ch, col) => (ROOM[ch] ? [{ row, col, moduleType: ROOM[ch] }] : [])));
const house = (plan: string) => buildModules(cells(plan), MATERIALS);
const golden = (id: string) => {
  const g = GOLDEN_BRIEFS.find((b) => b.id === id)!, f = getTierConfig(g.tier).features;
  return generateDesign(briefToWizardInput(normalizeBrief(g.answers, { locale: "ro", maxModules: f.maxModules, rendersPerDay: f.aiRendersPerDay }, "golden"))).modules;
};

/** Plan or golden brief → price on master before 2.23 (standard finish, no products). */
const HOUSES: [string, () => ModuleConfig[], number][] = [
  ["P1 DB/KL", () => house("DB/KL"), 38610],
  ["P2", () => house("BHD/KL./.T."), 52218],
  ["P3 living with three doors", () => house("BHD/KLD/.T."), 58806],
  ["P4", () => house("BD./HHD/KL./.T."), 68958],
  ["P5 bedrooms with two doors", () => house(".BDB/.HHD/KLD./.T.."), 85860],
  ["P6", () => house(".BDD./.HHHB/KLLD./.T..."), 101952],
  ["P8", () => house("BDDB/HHHD/KLLO/.TS."), 116856],
  ["living of 2", () => house("HK/LL"), 37584],
  ["kitchen of 2", () => house("HL/KK"), 37584],
  ["kitchen of 2 + living", () => house("KKL/DHB"), 55350],
  ["living of 3 + kitchen", () => house("LLL/KHD/.B."), 64638],
  ["G1", () => golden("G1"), 107784],
  ["G2", () => golden("G2"), 70470],
  ["G3", () => golden("G3"), 47898],
];

const itemsOf = (modules: ModuleConfig[]): RuleItem[] => modules.flatMap((m) => moduleCheckInput(m).items);
const tagged = (items: RuleItem[], tag: RuleItem["tags"][number]) => items.filter((i) => i.tags.includes(tag));

describe("R14 §11 D: generated houses", () => {
  it.each(HOUSES)("%s", (_, build, price) => {
    const modules = build();
    const placed = withHouseDoors(modules);

    // no blocking finding in a room furnished here, no door that hits something
    const furnished = roomGroups(modules).filter((r) => r.some((m) => ["kitchen", "living", "bedroom"].includes(m.moduleType)));
    for (const room of furnished) {
      const input = houseRoomCheckInput(placed, room[0].row, room[0].col)!;
      const found = checkLayout(input.room, input.items);
      expect(found.filter((v) => v.severity === "block").map((v) => `${v.ruleId} ${v.detail}`), room[0].label).toEqual([]);
      // D2: no bed under a window or on the door wall; D5: hob with worktop on both sides
      expect(found.filter((v) => ["BED-01", "KIT-06", "KIT-08", "PRG-01", "PRG-02"].includes(v.ruleId)).map((v) => v.ruleId), room[0].label).toEqual([]);

      // D3: one set of furniture in a room of several modules
      const items = itemsOf(room);
      if (room.some((m) => m.moduleType === "kitchen")) {
        expect([tagged(items, "sink").length, tagged(items, "hob").length]).toEqual([1, 1]);
      }
      expect(tagged(items, "tv").filter((i) => i.base > 0).length).toBeLessThanOrEqual(1);
      expect(tagged(items, "sofa").length).toBeLessThanOrEqual(1);
    }
    expect(houseDoors(modules).flatMap((d) => d.blockedBy)).toEqual([]);

    // D4: a place to eat, and beds for two
    expect(hasDiningTable(modules)).toBe(true);
    const beds = tagged(itemsOf(modules.filter((m) => m.moduleType === "bedroom")), "bed");
    if (modules.some((m) => m.moduleType === "bedroom")) expect(beds.some((b) => minSide(b) >= 139.9 && maxSide(b) >= 199.9)).toBe(true);

    expect(computeProjectCost({ modules, finishLevel: "standard", selectedProducts: [] }).grandTotal).toBe(price);
  }, 30_000);

  it("the same plan gives the same house", () => {
    const one = house("BHD/KLD/.T.");
    house("DB/KL");
    expect(house("BHD/KLD/.T.")).toEqual(one);
  });

  it("a window only moves to another outside wall of its own module", () => {
    const modules = house("BHD/KLD/.T.");
    const taken = new Set(modules.map((m) => `${m.row},${m.col}`));
    for (const m of modules) {
      const inside = { north: [m.row - 1, m.col], south: [m.row + 1, m.col], east: [m.row, m.col + 1], west: [m.row, m.col - 1] };
      for (const [side, [r, c]] of Object.entries(inside)) {
        if (taken.has(`${r},${c}`)) expect(m.wallConfigs[side as keyof typeof m.wallConfigs]).not.toBe("window");
      }
    }
  });
});

describe("R14 §11 D1: presets", () => {
  const offered = ["kitchen", "living", "bedroom"].flatMap((type) => getPresetsForType(type).filter((p) => !p.companion).map((p) => [`${type}/${p.id}`, type, p] as const));
  it.each(offered)("%s: nothing blocks with the walls and the door it asks for", (_, type, preset) => {
    const walls = { ...standaloneWalls(type as RoomType) };
    for (const d of preset.needsSolidWall ?? []) if (walls[d] !== "door") walls[d] = "solid";
    const mod = { moduleType: type, layoutPreset: preset.id, wallConfigs: walls };
    expect(bestRotation(mod, preset.id).penalty).toBeLessThan(100);
  });

  it("two modules of a bedroom: bed of 160 in one, wardrobe in the other", () => {
    const items = ["master-bed", "master-wardrobe"].flatMap((id, i) => getPreset("bedroom", id)!.furniture.map(presetItemToRuleItem)
      .map((f) => ({ ...f, x0: f.x0 + i * 275, x1: f.x1 + i * 275 })));
    const one = moduleRoom("bedroom", { north: "solid", east: "solid", south: "solid", west: "solid" });
    const room = { ...one, polygon: one.polygon.map((p) => ({ ...p, x: p.x > 0 ? 525 : 0 })) };
    expect(checkLayout(room, items).filter((v) => v.severity !== "recommend")).toEqual([]);
  });
});

describe("saved projects", () => {
  const saved = (over: Partial<ModuleConfig>): ModuleConfig => ({
    row: 0, col: 0, moduleType: "kitchen", label: "K", layoutPreset: "l-shape", floorFinish: "oak", wallColor: "alabaster", furnitureOverrides: {},
    wallConfigs: { north: "window", east: "solid", south: "door", west: "solid" }, ...over,
  });

  it("a retired kitchen is still drawn, only not offered any more", () => {
    for (const key of RETIRED_PRESETS) {
      const [type, id] = key.split("/");
      expect(getPreset(type, id)?.furniture.length, key).toBeGreaterThan(0);
      expect(getPresetsForType(type).some((p) => p.id === id), key).toBe(false);
      expect(getModuleLayout(saved({ moduleType: type, layoutPreset: id })).furniture).toEqual(getPreset(type, id)!.furniture);
    }
  });

  it("a missing or unknown preset id shows the same furniture as before", () => {
    expect(fallbackPreset("kitchen")?.id).toBe("l-shape");
    expect(fallbackPreset("bedroom")?.id).toBe("rest");
    expect(getModuleLayout(saved({ layoutPreset: "default" })).furniture).toEqual(getPreset("kitchen", "l-shape")!.furniture);
  });

  it("a module added on the land leaves the furniture and walls of the others alone", () => {
    const old = [saved({}), saved({ col: 1, moduleType: "bedroom", layoutPreset: "rest", layoutRotation: 90, label: "B", wallConfigs: { north: "solid", east: "window", south: "door", west: "solid" } })];
    const landBaseline = { "0,0": "kitchen", "0,1": "bedroom" };
    const next = syncDesignWithLand({ modules: old, moduleFixtures: {}, landBaseline, orientation: 2 },
      [...cells("KD"), { row: 2, col: 0, moduleType: "living" }], null, MATERIALS)!;
    expect(next.modules).toHaveLength(3);
    for (const m of old) expect(next.modules).toContain(m);
  });
});

describe("PRG-03: a place to eat", () => {
  it("is missing only where there is a kitchen or a living room, and no table in either", () => {
    const m = (moduleType: string, layoutPreset: string) => ({ ...house("K")[0], moduleType, layoutPreset });
    expect(missingDiningPlace([m("kitchen", "two-walls"), m("living", "lounge")])).toBe(true);
    expect(missingDiningPlace([m("kitchen", "one-wall"), m("living", "lounge")])).toBe(false);
    expect(missingDiningPlace([m("bedroom", "couple")])).toBe(false);
  });
});
