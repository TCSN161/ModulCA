/**
 * 2.23 (R14 §11): furnish kitchens, living rooms and bedrooms of a NEW house
 * room by room, not module by module. For every room the furniture (preset,
 * quarter turn, mirrored or not), the place of its windows and its doors are
 * judged together, with one score:
 *
 *  1. every option of every module gets a quick score: the layout rules that do
 *     not depend on the doors, plus the best door each door wall could have;
 *  2. the modules of one room are combined (one hob, one sink, one sofa, a table);
 *  3. the best few combinations are checked for real: the doors are placed
 *     (houseDoors.ts) and the whole room is checked, paths included.
 *
 * Windows: a window may trade places with a solid outside wall of the same
 * module. Their number, so the price, stays the same.
 * Saved modules are never touched: only those for which `free` says yes.
 */
import { ceilingCm } from "./annex/moduleHeight";
import { DOOR_HINGES, DOOR_POSITIONS, DOOR_SWINGS } from "./door";
import { doorCostInRoom, type DoorRoom } from "./doorScore";
import { houseDoors, withHouseDoors } from "./houseDoors";
import { SIDES, cellKey, neighbourKey } from "./houseWalls";
import { LAYOUT_ROTATIONS } from "./layoutRotation";
import { getPresetsForType } from "./layouts";
import { computeWallThicknessDefaults } from "./moduleDefaults";
import { roomGroups } from "./rooms";
import { MODULE_INTERIOR, moduleCheckInput, type ModuleWalls } from "./rules/adapt";
import { checkLayout } from "./rules/check";
import { diningTables, oneSet } from "./rules/furnishingChecks";
import { maxSide, minSide } from "./rules/geometry";
import { houseRoomCheckInput } from "./rules/houseRoom";
import { LAYOUT_RULES } from "./rules/rules";
import type { RuleItem, Severity, Violation } from "./rules/types";
import type { ModuleConfig, WallConfigs } from "./store";

/** Room types furnished here; the others keep bestLayout (defaultLayout.ts). */
const FURNISHED = ["kitchen", "living", "bedroom"];
export const isFurnishedHere = (type: string) => FURNISHED.includes(type);

/** Points only rank the options [MCA]; the measures behind them are in the rules. */
const WEIGHT: Record<Severity, number> = { block: 100, warn: 10, recommend: 1 };
/** A bed under a window is worse than a small one, both worse than a tight passage. */
const RULE_WEIGHT: Record<string, number> = { "BED-01": 40, "PRG-02": 30 };
const COST = {
  blockedDoor: 100,
  /** A kitchen without a hob / a sink. */
  noKitchen: 200,
  /** No place to eat in the whole house (LIV-06 / PRG-03). */
  noTable: 60,
  /** Living room without a sofa; 2 living modules without a table for four. */
  noSofa: 25,
  noLargeTable: 15,
  /** A second table in the same room. */
  extraTable: 5,
  /** A bedroom for one only (R14 §10: two adults ≥ 140). */
  noDoubleBed: 25,
  /** Window moved to another wall; a south window of the living room moved away (R14 §8 PLC-21). */
  windowMoved: 1,
  windowOffSouth: 12,
  /** Furniture closes the open side toward the rest of the room (< 60), or leaves less than the 90 of a main way. */
  openSideClosed: 100,
  openSideTight: 8,
  presetOrder: 0.1,
  mirrored: 0.02,
} as const;

const DOOR_RULES = ["GEN-03", "GEN-04", "GEN-05"];
const ROOM_WIDE = ["PRG-01", "PRG-02"];
const QUICK_RULES = LAYOUT_RULES.filter((r) => !DOOR_RULES.includes(r.id) && !ROOM_WIDE.includes(r.id));
const ALL_DOORS = DOOR_POSITIONS.flatMap((position) => DOOR_SWINGS.flatMap((swing) => DOOR_HINGES.map((hinge) => ({ position, swing, hinge }))));

function weigh(violations: Violation[]): number {
  const worst = new Map<string, number>();
  for (const v of violations) {
    const k = `${v.ruleId}|${v.items.join(",")}`;
    worst.set(k, Math.max(worst.get(k) ?? 0, RULE_WEIGHT[v.ruleId] ?? WEIGHT[v.severity]));
  }
  return [...worst.values()].reduce((a, b) => a + b, 0);
}

/** Widest free stretch along an open side, 60 deep (Neufert p. 29, 147: 60 for one person, 90 for a main way). */
function openSideCost(items: RuleItem[], walls: WallConfigs): number {
  let cost = 0;
  for (const side of SIDES.filter((s) => walls[s] === "shared")) {
    const alongX = side === "north" || side === "south";
    const near = items.filter((i) => i.base < 100 && i.top > 5 && (side === "north" ? i.z0 < 60 : side === "south" ? i.z1 > MODULE_INTERIOR - 60 : side === "west" ? i.x0 < 60 : i.x1 > MODULE_INTERIOR - 60))
      .map((i) => (alongX ? [i.x0, i.x1] : [i.z0, i.z1])).sort((a, b) => a[0] - b[0]);
    let edge = 0, widest = 0;
    for (const [lo, hi] of [...near, [MODULE_INTERIOR, MODULE_INTERIOR]]) { widest = Math.max(widest, lo - edge); edge = Math.max(edge, hi); }
    if (widest < 60) cost += COST.openSideClosed;
    else if (widest < 90) cost += COST.openSideTight;
  }
  return cost;
}

interface Option { module: ModuleConfig; items: RuleItem[]; quick: number }

/** Quick scores are pure in (type, walls, height, layout): the wizard asks for the same ones again and again. */
const QUICK = new Map<string, number>();

function quickCost(m: ModuleConfig, room: ReturnType<typeof moduleCheckInput>): number {
  const w = m.wallConfigs;
  const key = [m.moduleType, w.north, w.east, w.south, w.west, m.heightVariant, m.layoutPreset, m.layoutRotation, m.layoutMirrored].join("|");
  const hit = QUICK.get(key);
  if (hit !== undefined) return hit;
  const seen: DoorRoom = { type: m.moduleType, walls: w as ModuleWalls, items: room.items, ceiling: ceilingCm(m.heightVariant) };
  let cost = weigh(checkLayout(room.room, room.items, QUICK_RULES)) + openSideCost(room.items, w);
  for (const side of SIDES.filter((s) => w[s] === "door")) {
    cost += Math.min(...ALL_DOORS.map((door) => doorCostInRoom(seen, { side, door }, [], false)));
  }
  if (QUICK.size > 20000) QUICK.clear();
  QUICK.set(key, cost);
  return cost;
}

/** The module's walls, and the same with one window traded for a solid outside wall. */
function windowPlaces(m: ModuleConfig, outside: (side: (typeof SIDES)[number]) => boolean): { walls: WallConfigs; cost: number }[] {
  const out = [{ walls: m.wallConfigs, cost: 0 }];
  const free = SIDES.filter(outside);
  for (const from of free.filter((s) => m.wallConfigs[s] === "window")) {
    for (const to of free.filter((s) => m.wallConfigs[s] === "solid")) {
      const cost = COST.windowMoved + (m.moduleType !== "bedroom" && from === "south" ? COST.windowOffSouth : 0);
      out.push({ walls: { ...m.wallConfigs, [from]: "solid", [to]: "window" }, cost });
    }
  }
  return out;
}

/** Every way to furnish one module, best quick score first. `pair`: the room has another module of this type. */
function moduleOptions(m: ModuleConfig, pair: boolean, outside: (side: (typeof SIDES)[number]) => boolean): Option[] {
  const presets = getPresetsForType(m.moduleType).filter((p) => pair || !p.companion);
  const out: Option[] = [];
  for (const { walls, cost } of windowPlaces(m, outside)) {
    const base: ModuleConfig = walls === m.wallConfigs ? m
      : { ...m, wallConfigs: walls, wallThicknessConfigs: m.wallThicknessConfigs && computeWallThicknessDefaults(walls) };
    presets.forEach((p, order) => {
      for (const layoutMirrored of [false, true]) for (const layoutRotation of LAYOUT_ROTATIONS) {
        const { layoutMirrored: _m, layoutRotation: _r, ...rest } = base;
        void _m; void _r;
        const module: ModuleConfig = { ...rest, layoutPreset: p.id, ...(layoutRotation ? { layoutRotation } : {}), ...(layoutMirrored ? { layoutMirrored } : {}) };
        const input = moduleCheckInput(module);
        const quick = quickCost(module, input) + cost + order * COST.presetOrder + (layoutMirrored ? COST.mirrored : 0);
        out.push({ module, items: input.items, quick });
      }
    });
  }
  return out.sort((a, b) => a.quick - b.quick);
}

/** Keep the best few of every preset: the best preset alone may not fit next to the other modules. */
function shortlist(options: Option[], perPreset: number): Option[] {
  const count = new Map<string, number>();
  return options.filter((o) => {
    const n = count.get(o.module.layoutPreset) ?? 0;
    count.set(o.module.layoutPreset, n + 1);
    return n < perPreset;
  });
}

const isDouble = (i: RuleItem) => i.tags.includes("bed") && minSide(i) >= 139.9 && maxSide(i) >= 199.9;

/** What the room has to have, once: counted over all its modules. */
function setCost(picks: { module: ModuleConfig; items: RuleItem[] }[], needsTable: boolean): number {
  const type = (t: string) => picks.filter((p) => p.module.moduleType === t).length;
  // modules far apart, so a chair only belongs to the table of its own module
  const items = picks.flatMap((p, i) => p.items.map((it) => ({ ...it, id: `${i}:${it.id}`, x0: it.x0 + i * 1000, x1: it.x1 + i * 1000 })));
  const has = (tag: RuleItem["tags"][number]) => items.some((i) => i.tags.includes(tag));
  let cost = oneSet(items).reduce((sum, f) => sum + WEIGHT[f.grade], 0);
  if (type("bedroom") > 0) {
    if (!items.some((i) => i.tags.includes("bed") && minSide(i) >= 89.9)) cost += RULE_WEIGHT["PRG-02"];
    if (!has("wardrobe")) cost += RULE_WEIGHT["PRG-02"];
    if (!items.some(isDouble)) cost += COST.noDoubleBed;
  }
  if (type("kitchen") > 0) cost += (has("hob") ? 0 : COST.noKitchen) + (has("sink") ? 0 : COST.noKitchen);
  const tables = diningTables(items);
  if (needsTable && tables.length === 0) cost += COST.noTable;
  cost += Math.max(0, tables.length - 1) * COST.extraTable;
  if (type("living") > 0 && !has("sofa")) cost += COST.noSofa;
  if (type("living") > 1 && !tables.some((t) => maxSide(t) >= 119.9)) cost += COST.noLargeTable;
  return cost;
}

/** Combinations kept while the modules of a room are added one by one, and checked for real at the end. */
const BEAM = 40;
const REAL_CHECKS = 12;

interface Plan { picks: Option[]; quick: number; set: number }

function combine(options: Option[][], needsTable: boolean): Plan[] {
  let plans: Plan[] = [{ picks: [], quick: 0, set: 0 }];
  options.forEach((list, i) => {
    const last = i === options.length - 1;
    plans = plans.flatMap((p) => list.map((o) => {
      const picks = [...p.picks, o];
      // on the way only what is there twice counts; what is missing can still come
      const set = last ? setCost(picks, needsTable) : oneSet(picks.flatMap((x, j) => x.items.map((it) => ({ ...it, id: `${j}:${it.id}`, x0: it.x0 + j * 1000, x1: it.x1 + j * 1000 }))))
        .reduce((sum, f) => sum + WEIGHT[f.grade], 0);
      return { picks, quick: p.quick + o.quick, set };
    })).sort((a, b) => a.quick + a.set - b.quick - b.set).slice(0, last ? REAL_CHECKS : BEAM);
  });
  return plans;
}

/** The finished room: doors placed, then every rule on the whole room. */
function realCost(near: ModuleConfig[], room: Set<string>): number {
  const doors = houseDoors(near).filter((d) => room.has(cellKey(d.row, d.col)) || (d.next && room.has(cellKey(d.next.row, d.next.col))));
  const blocked = doors.reduce((n, d) => n + d.blockedBy.length, 0) * COST.blockedDoor;
  const at = near.find((m) => room.has(cellKey(m.row, m.col)))!;
  const input = houseRoomCheckInput(withHouseDoors(near), at.row, at.col);
  return blocked + (input ? weigh(checkLayout(input.room, input.items).filter((v) => !ROOM_WIDE.includes(v.ruleId))) : 0);
}

/** Is there a place to eat in one of these modules? Kitchen and living only (R14 §10). */
export function hasDiningTable(modules: ModuleConfig[]): boolean {
  return modules.some((m) => ["kitchen", "living"].includes(m.moduleType) && diningTables(moduleCheckInput(m).items).length > 0);
}

/** PRG-03: the house has a kitchen or a living room, and nowhere to eat in either. */
export function missingDiningPlace(modules: ModuleConfig[]): boolean {
  return modules.some((m) => m.moduleType === "kitchen" || m.moduleType === "living") && !hasDiningTable(modules);
}

function furnishRoom(modules: ModuleConfig[], members: ModuleConfig[], free: (m: ModuleConfig) => boolean): ModuleConfig[] {
  const room = new Set(members.map((m) => cellKey(m.row, m.col)));
  const byKey = new Map(modules.map((m) => [cellKey(m.row, m.col), m]));
  const outside = (m: ModuleConfig) => (s: (typeof SIDES)[number]) => !byKey.has(neighbourKey(m.row, m.col, s));
  const many = members.length > 1;
  const options = members.map((m) => {
    if (!free(m) || !isFurnishedHere(m.moduleType)) return [{ module: m, items: moduleCheckInput(m).items, quick: 0 }];
    const pair = members.filter((o) => o.moduleType === m.moduleType).length > 1;
    return shortlist(moduleOptions(m, pair, outside(m)), many ? 3 : 6);
  });
  const needsTable = members.some((m) => m.moduleType !== "bedroom") && !hasDiningTable(modules.filter((m) => !room.has(cellKey(m.row, m.col))));
  // only this room and what touches it: the other doors of the house do not change
  const around = new Set([...room, ...members.flatMap((m) => SIDES.map((s) => neighbourKey(m.row, m.col, s)))]);
  const near = modules.filter((m) => around.has(cellKey(m.row, m.col)));
  const place = (list: ModuleConfig[], picks: Option[]) => {
    const now = new Map(picks.map((p) => [cellKey(p.module.row, p.module.col), p.module]));
    return list.map((m) => now.get(cellKey(m.row, m.col)) ?? m);
  };
  let best: { picks: Option[]; cost: number } | null = null;
  for (const plan of combine(options, needsTable)) {
    // the real check finds everything the quick one did, so a worse quick score cannot win
    if (best && plan.quick + plan.set >= best.cost) break;
    const order = plan.picks.reduce((sum, p) => sum + (p.quick % 10), 0);
    const cost = realCost(place(near, plan.picks), room) + plan.set + order;
    if (!best || cost < best.cost) best = { picks: plan.picks, cost };
  }
  return best ? place(modules, best.picks) : modules;
}

/** Furnish every kitchen, living room and bedroom whose modules are `free`; the rest of the house stays as it is. */
export function furnishRooms(modules: ModuleConfig[], free: (m: ModuleConfig) => boolean): ModuleConfig[] {
  const rooms = roomGroups(modules).filter((r) => r.some((m) => free(m) && isFurnishedHere(m.moduleType)));
  // the room with the kitchen first: the place to eat belongs there
  const rank = (r: ModuleConfig[]) => (r.some((m) => m.moduleType === "kitchen") ? 0 : 1);
  return rooms.sort((a, b) => rank(a) - rank(b)).reduce((house, r) => furnishRoom(house, house.filter((m) => r.some((o) => o.row === m.row && o.col === m.col)), free), modules);
}
