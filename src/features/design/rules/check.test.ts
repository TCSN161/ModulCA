/**
 * A0 layout rules (5.08): unit cases for the checker + all 24 presets.
 * GEN-01..03 must stay clean (same contract as layouts.overlap.test.ts).
 * Every other violation is recorded in the snapshot — the list Costin decides on.
 * Do not "fix" a snapshot diff by loosening a rule or moving furniture silently.
 */
import { describe, it, expect } from "vitest";
import { ROOM_LAYOUTS } from "../layouts";
import { checkLayout, gradeMin } from "./check";
import { applyOverride, defaultModuleRoom, moduleCheckInput, moduleRoom, presetItemToRuleItem, presetToCheckInput, tagsForLabel } from "./adapt";
import { LAYOUT_RULES } from "./rules";
import type { RoomType, RuleItem } from "./types";

const item = (p: Partial<RuleItem> & Pick<RuleItem, "id">): RuleItem => ({
  label: p.id, tags: [], x0: 0, x1: 50, z0: 0, z1: 50, base: 0, top: 80, front: "south", ...p,
});
const ids = (rule: string, items: RuleItem[], type: RoomType = "bedroom") =>
  checkLayout(defaultModuleRoom(type), items).filter((v) => v.ruleId === rule);

describe("rules data", () => {
  it("every rule is draft, has RO/EN/NL text and a source", () => {
    for (const r of LAYOUT_RULES) {
      expect(r.status).toBe("draft");
      expect(r.text.ro && r.text.en && r.text.nl && r.source).toBeTruthy();
    }
  });
  it("batch order follows the hand-over", () => {
    expect(LAYOUT_RULES.map((r) => r.id)).toEqual([
      "GEN-01", "GEN-02", "GEN-03", "GEN-04", "GEN-05", "BED-02", "BED-05",
      "KIT-01", "BTH-01", "BTH-04", "OFF-02", "GEN-07", "GEN-13", "ANX-01", "ANX-02",
      // 5.13, R1b §4.2
      "SAU-02", "SAU-03", "SAU-05", "SUM-01", "SUM-02", "WSH-01", "OFF-05", "BTH-10", "BTH-11",
      "GAR-01", "GAR-02", "SHP-01", "SHP-02", "SHP-03",
      // 2.23, R14 §11 B
      "BED-01", "KIT-08", "KIT-06", "KIT-07", "PRG-01", "PRG-02",
    ]);
  });
  it("gradeMin", () => {
    expect(gradeMin(60, { pass: 60, block: 55 })).toBeNull();
    expect(gradeMin(57, { pass: 60, block: 55 })).toBe("warn");
    expect(gradeMin(54, { pass: 60, block: 55 })).toBe("block");
  });
  it("tags from labels", () => {
    expect(tagsForLabel("Daybed")).toEqual(["bed"]);
    expect(tagsForLabel("Kitchen Sink")).toEqual(["sink", "worktop", "fixture"]);
    expect(tagsForLabel("Office Chair")).toEqual(["seat"]);
  });
});

describe("checker unit cases (one module, south door 80–170)", () => {
  it("GEN-01: outside the walls and above the ceiling", () => {
    expect(ids("GEN-01", [item({ id: "a", x0: -5, x1: 40 }), item({ id: "b", top: 280 })]).map((v) => v.items[0])).toEqual(["a", "b"]);
  });
  it("GEN-02: overlap beyond 2 cm, flat items exempt", () => {
    const v = ids("GEN-02", [item({ id: "a" }), item({ id: "b", x0: 45, x1: 90 }), item({ id: "rug", top: 2 })]);
    expect(v.map((x) => x.items)).toEqual([["a", "b"]]);
  });
  it("GEN-03: door swing zone", () => {
    expect(ids("GEN-03", [item({ id: "a", x0: 100, x1: 150, z0: 200, z1: 250 })])).toHaveLength(1);
    expect(ids("GEN-03", [item({ id: "high", x0: 100, x1: 150, z0: 240, z1: 250, base: 215, top: 240 })])).toHaveLength(0);
  });
  it("GEN-04: bed in the door corridor (block ≤ 90, warn 90–120)", () => {
    const bed = (z1: number) => item({ id: "bed", tags: ["bed"], x0: 0, x1: 140, z0: z1 - 200, z1 });
    expect(ids("GEN-04", [bed(200)])[0]?.severity).toBe("block");
    expect(ids("GEN-04", [bed(150)])[0]?.severity).toBe("warn");
    expect(ids("GEN-04", [bed(120)])).toHaveLength(0);
  });
  it("GEN-05: a wall of furniture cuts the path to the wardrobe", () => {
    const wardrobe = item({ id: "w", tags: ["wardrobe"], x0: 0, x1: 100, z0: 0, z1: 60, top: 200 });
    const wall = item({ id: "x", x0: 0, x1: 250, z0: 120, z1: 160 });
    expect(ids("GEN-05", [wardrobe])).toHaveLength(0);
    expect(ids("GEN-05", [wardrobe, wall])[0]).toMatchObject({ severity: "block", items: ["w"] });
  });
  it("BED-05: swing wardrobe needs 80, sliding 60", () => {
    const w = (doorType?: "swing" | "sliding") => item({ id: "w", tags: ["wardrobe"], x0: 0, x1: 100, z0: 0, z1: 60, top: 200, doorType });
    const block = item({ id: "b", x0: 0, x1: 100, z0: 130, z1: 180 });
    expect(ids("BED-05", [w(), block])[0]?.severity).toBe("warn");
    expect(ids("BED-05", [w("sliding"), block])).toHaveLength(0);
  });
  it("GEN-07 + GEN-13: tall unit against a window wall", () => {
    const tall = item({ id: "t", x0: 0, x1: 100, z0: 0, z1: 40, top: 200 });
    expect(ids("GEN-07", [tall])[0]?.severity).toBe("block");
    expect(ids("GEN-13", [tall])).toHaveLength(1);
    expect(ids("GEN-13", [tall], "storage")).toHaveLength(0);
  });
});

describe("A1: real walls, user moves, defaults (5.10)", () => {
  it("walls → openings: door / window / shared + none = open / solid = nothing", () => {
    const r = moduleRoom("bedroom", { north: "solid", east: "shared", south: "door", west: "window" });
    expect(r.openings.map((o) => `${o.side}:${o.kind}`)).toEqual(["1:open", "2:door", "3:window"]);
    expect(defaultModuleRoom("bedroom").openings.map((o) => o.kind)).toEqual(["window", "window", "door", "window"]);
  });
  it("wardrobes default to sliding doors; a preset can still say swing", () => {
    const w = { id: "w", label: "Wardrobe", x: 0.25, z: 0.25, width: 0.8, depth: 0.5, height: 2.2, color: "#000" };
    expect(presetItemToRuleItem(w).doorType).toBe("sliding");
    expect(presetItemToRuleItem({ ...w, doorType: "swing" }).doorType).toBe("swing");
    expect(presetItemToRuleItem({ ...w, label: "Desk" }).doorType).toBeUndefined();
  });
  it("seats stay floor obstacles (KIT-01 sees a stool in front of a counter)", () => {
    const counter = item({ id: "c", tags: ["counter", "worktop"], x0: 0, x1: 60, z0: 0, z1: 60, top: 90 });
    const stool = item({ id: "s", tags: ["seat"], x0: 0, x1: 35, z0: 120, z1: 155, top: 70 });
    expect(ids("KIT-01", [counter, stool], "kitchen")[0]).toMatchObject({ severity: "block", measured: 60 });
  });
  it("user move: x/z override and a quarter turn about the centre", () => {
    const f = { id: "d", label: "Desk", x: 0.25, z: 0.25, width: 1.2, depth: 0.6, height: 0.75, color: "#000" };
    expect(applyOverride(f, { x: 1, z: 1 })).toMatchObject({ x: 1, z: 1, width: 1.2 });
    const t = applyOverride(f, { rotation: Math.PI / 2 });
    expect(t.facing).toBe("east");
    expect(t.width).toBeCloseTo(0.6); expect(t.depth).toBeCloseTo(1.2);
    expect(t.x + t.width / 2).toBeCloseTo(0.85); expect(t.z + t.depth / 2).toBeCloseTo(0.55);
    expect(applyOverride(f, { x: Number.NaN }).x).toBe(0.25);
  });
  it("moduleCheckInput: real walls + overrides of the active preset", () => {
    const mod = {
      moduleType: "bedroom", layoutPreset: "rest",
      wallConfigs: { north: "solid", east: "solid", south: "door", west: "shared" } as const,
      furnitureOverrides: { rest: { wardrobe: { x: 1.2, z: 2.25 } } },
    };
    const { room, items } = moduleCheckInput(mod);
    expect(room.openings.map((o) => o.kind)).toEqual(["door", "open"]);
    // wardrobe dragged in front of the door
    expect(checkLayout(room, items).some((v) => v.ruleId === "GEN-03" && v.items.includes("wardrobe"))).toBe(true);
  });
  it("GEN-05 without a door: entered from the open sides", () => {
    const room = moduleRoom("bathroom", { north: "solid", east: "solid", south: "shared", west: "solid" });
    const wc = item({ id: "wc", tags: ["toilet", "fixture"], x0: 0, x1: 60, z0: 0, z1: 40, top: 40 });
    const wall = item({ id: "x", x0: 0, x1: 250, z0: 120, z1: 160 });
    expect(checkLayout(room, [wc]).filter((v) => v.ruleId === "GEN-05")).toHaveLength(0);
    expect(checkLayout(room, [wc, wall]).find((v) => v.ruleId === "GEN-05")?.detail).toMatch(/open side\(s\) 2/);
  });
});

const cases = ROOM_LAYOUTS.flatMap((r) => r.presets.map((p) => ({ name: `${r.moduleType}/${p.id}`, type: r.moduleType, furniture: p.furniture, door: p.door, companion: p.companion })));

describe("67 presets (26 rooms incl. rest-120 5.10b + passage A2 + 12 annex 5.12/5.27 + 8 small-space 5.16 + 5 module renders + 5 E1 5.19 + 2 open day 8.05) against the rules", () => {
  it("has 67 presets (2.23: + 5 kitchens, 3 bedrooms, 1 living)", () => expect(cases.length).toBe(67));

  it.each(cases)("$name: GEN-01/02/03 clean", ({ type, furniture, door, companion }) => {
    const { room, items } = presetToCheckInput(type, furniture);
    // a preset with its own door position is checked in layouts.overlap.test.ts; half of a 2-module room has its door in the other half
    const rules = door?.position || companion ? ["GEN-01", "GEN-02"] : ["GEN-01", "GEN-02", "GEN-03"];
    expect(checkLayout(room, items).filter((v) => rules.includes(v.ruleId))).toEqual([]);
  });

  it("violation list (snapshot = open questions for Costin)", () => {
    const report = Object.fromEntries(cases.map(({ name, type, furniture }) => {
      const { room, items } = presetToCheckInput(type, furniture);
      return [name, checkLayout(room, items).map((v) => `${v.ruleId} ${v.severity} [${v.items.join(",")}] ${v.detail}`)];
    }));
    expect(report).toMatchSnapshot();
  });
});
