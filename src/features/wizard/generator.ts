/**
 * Wizard Design Generator — Pure Logic
 * ─────────────────────────────────────
 * Takes WizardInput → produces GeneratedDesign.
 * No React, no stores, no side effects. Fully testable.
 *
 * Algorithm:
 *   1. Compute room allocation from household size + preferences
 *   2. Place the rooms (design/placement: principles + search, compact footprint, day / night zones)
 *   3. Build the modules (landSync.buildModules: shared walls, A2 doors, furniture)
 *   4. Cost estimate (computeDesignStats, same as the design steps)
 */

import type { WizardInput, RoomAllocation, LayoutShape, GeneratedDesign } from "./types";
import { computeDesignStats, type ModuleConfig, type FinishLevelId } from "@/features/design/store";
import { STYLE_DEFAULTS } from "@/features/design/moduleDefaults";
import { buildModules } from "@/features/design/landSync";
import { countedModules } from "@/features/auth/moduleLimit";
import { builtAreaM2 } from "@/features/design/sharedWalls";
import { planHouse } from "@/features/design/placement/planHouse";

// ─── 1. Room Allocation ──────────────────────────────────────

/** Determine how many rooms of each type based on household size + prefs */
export function computeRoomAllocation(input: WizardInput): RoomAllocation {
  const { householdSize, budgetLevel, wantsTerrace, wantsOffice } = input;

  // Base room counts by household size
  let bedrooms: number;
  let bathrooms: number;
  let hallway = 0;
  let storage = 0;

  if (householdSize <= 1) {
    bedrooms = 1;
    bathrooms = 1;
  } else if (householdSize <= 2) {
    bedrooms = budgetLevel === "tight" ? 1 : 2;
    bathrooms = 1;
  } else if (householdSize <= 4) {
    bedrooms = householdSize <= 3 ? 2 : 3;
    bathrooms = budgetLevel === "tight" ? 1 : 2;
    hallway = hallwaysNeeded(bedrooms);
  } else {
    bedrooms = Math.min(householdSize - 1, 4);
    bathrooms = 2;
    hallway = hallwaysNeeded(bedrooms);
  }

  // A bigger day zone before a storage room (R14 §6): living + dining for 5 and more
  const living = householdSize > 4 && budgetLevel !== "tight" ? 2 : 1;
  const kitchen = 1;

  // Optional rooms
  const office = wantsOffice ? 1 : 0;
  const terrace = wantsTerrace !== false ? 1 : 0; // default yes unless explicitly off

  // Budget adjustments
  if (budgetLevel === "tight") {
    // Tight budget: minimize extras
    if (bedrooms > 2 && householdSize <= 3) bedrooms = 2;
  } else if (budgetLevel === "generous") {
    // Generous: add extras
    if (householdSize >= 3 && !wantsOffice) storage = 1;
  }

  // Explicit bedroom count (Express Q: "câte dormitoare?")
  if (input.bedroomsRequested !== undefined && Number.isFinite(input.bedroomsRequested)) {
    bedrooms = clampInt(input.bedroomsRequested, 1, 6);
    bathrooms = bedrooms >= 3 ? 2 : 1;
    hallway = hallwaysNeeded(bedrooms);
  }

  const alloc = { bedrooms, bathrooms, living, kitchen, office, hallway, terrace, storage, totalModules: 0 };
  if (input.targetModuleCount !== undefined && Number.isFinite(input.targetModuleCount)) {
    fitWithTerrace(alloc, clampInt(input.targetModuleCount, 4, 20), input);
  }
  alloc.totalModules = sumRooms(alloc);
  return alloc;
}

function clampInt(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

function sumRooms(r: Omit<RoomAllocation, "totalModules">): number {
  return r.bedrooms + r.bathrooms + r.living + r.kitchen + r.office + r.hallway + r.terrace + r.storage;
}

/**
 * R14 PLC-09: n hallway modules in a row have 2n + 2 sides. One goes to the
 * front door, one to the living room, the rest to bedrooms and bathrooms.
 */
function hallwaysFor(nightRooms: number): number {
  return Math.min(4, Math.ceil(nightRooms / 2));
}

/** R14 §3: a hallway is a must from 3 bedrooms on, long enough for all of them; one is enough below that. */
function hallwaysNeeded(bedrooms: number): number {
  return bedrooms >= 3 ? Math.floor((bedrooms + 1) / 2) : 1;
}

/**
 * 8.05: a terrace the plan gives for free never costs a room. When the target
 * uses the free place, the rooms are fitted without the terrace; when a
 * terrace was left out of a small house and the limits have a free place for
 * it, it comes back.
 */
function fitWithTerrace(r: RoomAllocation, target: number, input: WizardInput): void {
  const { counted, total } = input.limits ?? { counted: Infinity, total: -Infinity };
  const wanted = r.terrace > 0;
  const free = wanted && target > counted;
  if (free) r.terrace = 0;
  fitToModuleCount(r, free ? counted : target, input);
  const rooms = sumRooms(r);
  if (wanted && r.terrace === 0 && rooms < Math.max(total, free ? target : 0) && countedRooms(rooms, 1) <= counted) r.terrace = 1;
}

const countedRooms = (rooms: number, terraces: number) =>
  countedModules([...Array(rooms).fill({ moduleType: "living" }), ...Array(terraces).fill({ moduleType: "terrace" })]);

/**
 * Grow or shrink an allocation to hit an exact module count.
 * Living + kitchen are fixed; a requested bedroom count is kept whenever possible.
 * Order from R14 §6, except that a terrace the user asked for stays longer than
 * the second bathroom (and than the hallway of a small house).
 */
function fitToModuleCount(r: RoomAllocation, target: number, input: WizardInput): void {
  const lockBedrooms = input.bedroomsRequested !== undefined;
  // Shrink: drop extras first, private rooms last
  const shrinkOrder: (() => boolean)[] = [
    () => r.storage > 0 && !!r.storage--,
    () => r.office > 0 && !!r.office--,
    () => r.bathrooms > 1 && !!r.bathrooms--,
    () => r.bedrooms <= 2 && r.hallway > 0 && !!r.hallway--,
    () => r.living > 1 && !!r.living--,
    () => r.terrace > 0 && !!r.terrace--,
    () => r.hallway > 0 && !!r.hallway--,
    () => !lockBedrooms && r.bedrooms > 1 && !!r.bedrooms--,
    () => r.bedrooms > 1 && !!r.bedrooms--,
  ];
  while (sumRooms(r) > target && shrinkOrder.some((step) => step())) { /* loop */ }
  // Too small for a hallway that reaches 3+ bedrooms: they open onto the day zone instead.
  if (target < 6 || (r.bedrooms >= 3 && r.hallway < hallwaysNeeded(r.bedrooms))) r.hallway = 0;
  const wantsHall = r.hallway > 0 || r.bedrooms <= 2;

  // Grow (8.05, R14 §6): a hallway, bathrooms, a real day zone, a comfortable
  // hallway, at most one storage room; what is left makes the day zone bigger. A room the user said no to (office, terrace) is never added.
  const growOrder: (() => boolean)[] = [
    () => target >= 6 && wantsHall && r.hallway < hallwaysNeeded(r.bedrooms) && !!++r.hallway,
    () => r.bathrooms < Math.ceil(r.bedrooms / 2) && !!++r.bathrooms,
    () => r.living < 2 && !!++r.living, // living + dining
    () => wantsHall && r.hallway < hallwaysFor(r.bedrooms + r.bathrooms) && !!++r.hallway,
    () => r.storage < 1 && !!++r.storage,
    () => r.living < 3 && !!++r.living,
    () => !lockBedrooms && r.bedrooms < Math.min(6, Math.floor(target / 4)) && !!++r.bedrooms,
    () => r.office < 1 && input.wantsOffice !== false && !!++r.office,
    () => r.terrace > 0 && r.terrace < 2 && !!++r.terrace,
    () => r.living < 4 && !!++r.living,
    () => !lockBedrooms && r.bedrooms < 6 && !!++r.bedrooms,
    () => r.bathrooms < r.bedrooms && !!++r.bathrooms,
    () => !!++r.living,
  ];
  while (sumRooms(r) < target && growOrder.some((step) => step())) { /* loop */ }
}

// ─── 2. Finish ───────────────────────────────────────────────

function budgetToFinish(budget: WizardInput["budgetLevel"]): FinishLevelId {
  switch (budget) {
    case "tight":
      return "basic";
    case "generous":
      return "premium";
    default:
      return "standard";
  }
}

// ─── MAIN GENERATOR ─────────────────────────────────────────

/**
 * Generate a complete modular home design from wizard input.
 * Pure function — no side effects.
 */
export function generateDesign(input: WizardInput): GeneratedDesign {
  // 1. Compute room allocation
  const rooms = computeRoomAllocation(input);

  // 2. Place the rooms: compact footprint, day / night zones, terrace outside
  const { cells, shape: layoutShape } = planHouse(rooms);

  // 3. Finish and style materials
  // 8.04: an explicit finish (Express) wins over the one derived from the budget band
  const finishLevel = input.finishLevel ?? budgetToFinish(input.budgetLevel);
  const styleDirection = input.stylePreference ?? "warm-contemporary";
  const materials = STYLE_DEFAULTS[styleDirection] ?? STYLE_DEFAULTS["warm-contemporary"];

  // 4. Walls, doors, furniture: the same builder applyToProject uses, so the
  //    preview (and its cost) is the house the user gets
  const modules = buildModules(cells, materials);
  const estimatedCost = Math.round(computeDesignStats(modules, finishLevel).totalEstimate);

  // 5. Generate description
  const description = buildDescription(input, rooms, layoutShape, estimatedCost, modules);

  return {
    modules,
    finishLevel,
    styleDirection,
    layoutShape,
    rooms,
    estimatedCost,
    description,
  };
}

// ─── Description Builder ─────────────────────────────────────

function buildDescription(
  input: WizardInput,
  rooms: RoomAllocation,
  shape: LayoutShape,
  cost: number,
  modules: ModuleConfig[]
): string {
  const people = input.householdSize === 1 ? "1 person" : `${input.householdSize} people`;
  const area = builtAreaM2(modules); // 5.36: real footprint, shared walls once
  const usable = rooms.totalModules * 7;

  const roomList: string[] = [];
  if (rooms.bedrooms > 0) roomList.push(`${rooms.bedrooms} bedroom${rooms.bedrooms > 1 ? "s" : ""}`);
  if (rooms.bathrooms > 0) roomList.push(`${rooms.bathrooms} bathroom${rooms.bathrooms > 1 ? "s" : ""}`);
  roomList.push("living room");
  roomList.push("kitchen");
  if (rooms.office > 0) roomList.push("home office");
  if (rooms.terrace > 0) roomList.push("terrace");
  if (rooms.storage > 0) roomList.push("storage");

  const styleLabel = (input.stylePreference ?? "warm-contemporary")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    `A ${shape.replace("-", " ")} modular home for ${people}, featuring ${roomList.join(", ")}. ` +
    `${rooms.totalModules} modules (${area}m² gross / ${usable}m² usable) in ${styleLabel} style. ` +
    `Estimated cost: €${cost.toLocaleString("en-US")}.`
  );
}

/**
 * Quick generate from a QuizProfile (convenience wrapper).
 * Maps quiz fields to WizardInput.
 */
export function generateFromQuizProfile(profile: {
  householdSize: number;
  budgetLevel: string;
  primaryStyle: string;
}): GeneratedDesign {
  const STYLE_MAP: Record<string, string> = {
    "modern-minimalist": "scandinavian",
    "warm-organic": "warm-contemporary",
    "scandinavian-functional": "scandinavian",
    "industrial-loft": "industrial",
    "traditional-romanian": "traditional-romanian",
    "biophilic-nature": "biophilic-organic",
    "eclectic-mixed": "eclectic-mixed",
  };

  const budgetMap: Record<string, WizardInput["budgetLevel"]> = {
    economy: "tight",
    balanced: "moderate",
    premium: "generous",
    luxury: "generous",
  };

  return generateDesign({
    householdSize: profile.householdSize,
    budgetLevel: budgetMap[profile.budgetLevel] ?? "moderate",
    stylePreference: (STYLE_MAP[profile.primaryStyle] ?? "warm-contemporary") as NonNullable<
      import("@/features/design/store").StyleDirectionId
    >,
    floors: 1,
    wantsTerrace: true,
    wantsOffice: profile.householdSize <= 2,
  });
}
