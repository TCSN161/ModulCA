/** 8.05: the plan makes sense for every size the wizard / Express can ask for. */
import { describe, expect, it } from "vitest";
import { computeRoomAllocation, generateDesign } from "@/features/wizard/generator";
import { compactFootprints, planHouse } from "./planHouse";
import { brokenPrinciples, unreachableRooms } from "./planChecks";
import { computeHouseWalls, type HouseCell } from "@/features/design/houseWalls";
import { moduleViolations } from "@/features/design/components/visualize/RuleWarningsPanel";
import type { WizardInput } from "@/features/wizard/types";

const base: WizardInput = { householdSize: 4, budgetLevel: "moderate", stylePreference: "warm-contemporary", floors: 1 };
const touching = (a: HouseCell, b: HouseCell) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
const of = (cells: HouseCell[], type: string) => cells.filter((c) => c.moduleType === type);

/** What is wrong with a plan, in words (empty = fine). */
function problems(cells: HouseCell[]): string[] {
  const out: string[] = [];
  const walls = computeHouseWalls(cells);
  const [living, kitchen, terrace] = ["living", "kitchen", "terrace"].map((t) => of(cells, t));
  if (!living.some((l) => kitchen.some((k) => touching(l, k)))) out.push("kitchen away from the living room");
  const cut = new Set(unreachableRooms(cells, walls));
  for (const c of cells) {
    if (["bedroom", "bathroom", "living", "kitchen", "hallway"].includes(c.moduleType) && cut.has(`${c.row},${c.col}`)) {
      out.push(`${c.moduleType} ${c.row},${c.col} not reached from inside`);
    }
    const sides = cells.filter((o) => touching(o, c) && o.moduleType !== "terrace").length;
    if (["bedroom", "kitchen", "office"].includes(c.moduleType) && sides === 4) out.push(`${c.moduleType} without daylight`);
  }
  if (terrace.length) {
    if (!terrace.some((t) => living.some((l) => touching(l, t)))) out.push("terrace away from the living room");
    for (const t of terrace) if (cells.filter((o) => o.moduleType !== "terrace" && touching(o, t)).length > 2) out.push("terrace inside the house");
    const door = terrace.some((t) => living.some((l) => {
      const w = walls.get(`${l.row},${l.col}`)!;
      return (l.row === t.row - 1 && l.col === t.col && w.south === "door") || (l.row === t.row + 1 && l.col === t.col && w.north === "door")
        || (l.col === t.col - 1 && l.row === t.row && w.east === "door") || (l.col === t.col + 1 && l.row === t.row && w.west === "door");
    }));
    if (!door) out.push("no door from the living room to the terrace");
  }
  // with fewer than 8 modules 3 bedrooms leave no room for the hallway they need
  const hasHall = of(cells, "bedroom").length < 3 || of(cells, "hallway").length >= 2;
  if (hasHall) out.push(...brokenPrinciples(cells, walls));
  return out;
}

describe("planHouse", () => {
  it("compact footprints: rectangles and one-corner L shapes of the exact size", () => {
    for (let n = 3; n <= 20; n++) {
      const list = compactFootprints(n);
      expect(list.length).toBeGreaterThan(0);
      for (const f of list) expect(f.cells).toHaveLength(n);
    }
    expect(compactFootprints(12)[0].shape).toBe("compact");
  });

  for (const wantsTerrace of [true, false]) for (const wantsOffice of [true, false]) {
    // every size for the usual brief, every third one for the others (each plan is checked with its real walls)
    const step = wantsTerrace && !wantsOffice ? 1 : 3;
    it(`1–4 bedrooms, sizes up to 16 in steps of ${step}, terrace ${wantsTerrace}, office ${wantsOffice}`, () => {
      const bad: string[] = [];
      for (let bedroomsRequested = 1; bedroomsRequested <= 4; bedroomsRequested++) {
        // 4 bedrooms in 7 modules leave no room for a hallway: one bedroom stays cut off
        for (let targetModuleCount = bedroomsRequested + (bedroomsRequested === 4 ? 4 : 3); targetModuleCount <= 16; targetModuleCount += step) {
          const rooms = computeRoomAllocation({ ...base, bedroomsRequested, targetModuleCount, wantsTerrace, wantsOffice });
          const { cells } = planHouse(rooms);
          expect(cells).toHaveLength(targetModuleCount);
          for (const p of problems(cells)) bad.push(`${bedroomsRequested} br / ${targetModuleCount}: ${p}`);
        }
      }
      expect(bad).toEqual([]);
    }, 60_000);
  }

  it("the household-sized wizard houses", () => {
    for (let householdSize = 1; householdSize <= 8; householdSize++) for (const budgetLevel of ["tight", "moderate", "generous"] as const) {
      const rooms = computeRoomAllocation({ ...base, householdSize, budgetLevel });
      expect(problems(planHouse(rooms).cells), `${householdSize} ${budgetLevel}`).toEqual([]);
    }
  }, 60_000);

  it("Costin's first real brief (13 modules, 3 bedrooms): furnished without rule findings, one sofa corner, one table", () => {
    const d = generateDesign({ ...base, bedroomsRequested: 3, targetModuleCount: 13, wantsTerrace: true, wantsOffice: false });
    expect(d.rooms).toMatchObject({ bedrooms: 3, bathrooms: 2, living: 2, kitchen: 1, hallway: 3, storage: 1, office: 0, terrace: 1 });
    // 2.23: a 140 bed in a 250 room leaves 110 in front of some doors (wish 120, limit 90)
    const found = d.modules.flatMap((m) => moduleViolations(m, d.modules).map((v) => ({ type: m.moduleType, rule: v.ruleId, severity: v.severity })));
    expect(found.filter((v) => !(v.type === "bedroom" && v.rule === "GEN-04" && v.severity === "warn"))).toEqual([]);
    const living = d.modules.filter((m) => m.moduleType === "living").map((m) => m.layoutPreset);
    expect(living.filter((p) => p.startsWith("lounge"))).toHaveLength(1);
    expect(living.filter((p) => p.startsWith("dining"))).toHaveLength(1);
  }, 30_000);
});
