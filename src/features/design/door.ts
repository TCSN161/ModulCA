/**
 * 5.29: the door as wall data (docs/MCA-DOC-IDEI-USA-VEDERI-RANDARE-2026-12-10.md §1).
 *
 * ONE source for the 2D plans, the 3D walls, the layout rules and the P2
 * drawings / memoriu: they all call `resolveDoor(module, side)`.
 *
 * - position: left / center / right, SEEN FROM OUTSIDE, facing the wall (same
 *   convention as the P2 elevations). Left / right put the door 0.70 m off the
 *   middle: 10 cm of jamb to the inner corner (interior 0.25–2.75 m), as the
 *   architect accepted in 5.27 (A8). TODO(grid): snap to the sandwich-panel
 *   verticals (MCA-DOC-SISTEM-MODUL §4) once Costin gives the grid pitch.
 * - swing: in / out (the leaf opens into the room or outwards).
 * - hinge: left / right, seen from outside.
 *
 * A door between two modules is ONE door, chosen from the furniture of both
 * rooms: views and drawings take their modules from houseDoors.ts
 * `withHouseDoors(modules)`, which fills `doors` in for both sides.
 *
 * Resolution, last wins: defaults (center, in, hinge as drawn until now) →
 * the layout preset's automatic door (garden office desk-wide → corner;
 * sauna without a changing-room partition → outward, SAU-05) → the user's
 * choice stored on the module (`ModuleConfig.doors`). Old projects have no
 * `doors` and keep exactly what they showed.
 *
 * Module frame: metres, x west → east, z north → south, 0–3 m.
 */
import type { Facing, LayoutPreset } from "./layouts";
import { getModuleLayout, type LayoutModule } from "./layoutRotation";

export type DoorPosition = "left" | "center" | "right";
export type DoorSwing = "in" | "out";
export type DoorHinge = "left" | "right";

/** What is stored (module / preset): every field optional. */
export interface DoorSpec { position?: DoorPosition; swing?: DoorSwing; hinge?: DoorHinge }
/** What every view draws. */
export type Door = Required<DoorSpec>;

export const DOOR_POSITIONS: DoorPosition[] = ["left", "center", "right"];
export const DOOR_SWINGS: DoorSwing[] = ["in", "out"];
export const DOOR_HINGES: DoorHinge[] = ["left", "right"];

export const DOOR_WIDTH_M = 0.9;
/** Door centre off the wall middle for left / right, m. */
export const DOOR_SIDE_OFFSET_M = 0.7;
const MODULE_M = 3;

/** Seen from outside, "left" is the low end (west / north) on the south and west walls. */
const leftIsLow = (side: Facing) => side === "south" || side === "west";

/**
 * Default hinge = what the plans drew before 5.29: a centred door hinged on
 * the west / north end; a corner door hinged at its corner (leaf folds back
 * against the side wall).
 */
export function defaultHinge(side: Facing, position: DoorPosition): DoorHinge {
  if (position !== "center") return position;
  return leftIsLow(side) ? "left" : "right";
}

/** The door as drawn before 5.29 (no module / preset data): centred, swinging in. */
export function defaultDoor(side: Facing): Door {
  return { position: "center", swing: "in", hinge: defaultHinge(side, "center") };
}

const pick = <T extends string>(v: unknown, ok: readonly T[]): T | undefined =>
  ok.includes(v as T) ? (v as T) : undefined;

/** Keep only valid values (stored projects, hand-edited JSON). */
export function cleanDoorSpec(v: unknown): DoorSpec {
  if (!v || typeof v !== "object") return {};
  const o = v as Record<string, unknown>;
  const out: DoorSpec = {};
  const position = pick(o.position, DOOR_POSITIONS);
  const swing = pick(o.swing, DOOR_SWINGS);
  const hinge = pick(o.hinge, DOOR_HINGES);
  if (position) out.position = position;
  if (swing) out.swing = swing;
  if (hinge) out.hinge = hinge;
  return out;
}

/** The preset's own door choice, for any door on `side` (preset already rotated). */
export function autoDoor(preset: LayoutPreset | undefined, moduleType: string, side: Facing): DoorSpec {
  if (!preset) return {};
  const out: DoorSpec = {};
  // SAU-05: a cabin-only sauna (no partition for a changing area) opens outwards
  if (moduleType === "sauna" && !preset.furniture.some((f) => /partition/i.test(f.label))) out.swing = "out";
  if ((preset.doorSide ?? "south") === side) Object.assign(out, cleanDoorSpec(preset.door));
  return out;
}

/** What a module needs for its doors (structural: store ModuleConfig fits). */
export interface DoorModule extends LayoutModule {
  doors?: Partial<Record<Facing, DoorSpec>>;
}

/** The door on `side` of the module, as every view draws it. */
export function resolveDoor(mod: DoorModule, side: Facing): Door {
  const { preset } = getModuleLayout(mod);
  const spec: DoorSpec = { ...autoDoor(preset, mod.moduleType, side), ...cleanDoorSpec(mod.doors?.[side]) };
  const position = spec.position ?? "center";
  return { position, swing: spec.swing ?? "in", hinge: spec.hinge ?? defaultHinge(side, position) };
}

const OTHER_HAND = { left: "right", right: "left", center: "center" } as const;

/**
 * The same door read from the room on the other side of the wall: that room
 * faces the wall the other way, so left / right swap and the leaf that opened
 * "in" now opens "out". Twice = the door itself.
 */
export function mirrorDoor<D extends DoorSpec>(door: D): D {
  return {
    ...door,
    ...(door.position ? { position: OTHER_HAND[door.position] } : {}),
    ...(door.hinge ? { hinge: OTHER_HAND[door.hinge] } : {}),
    ...(door.swing ? { swing: door.swing === "in" ? "out" : "in" } : {}),
  };
}

/** Door centre along its wall, m from the module's west (N / S walls) or north (E / W walls) edge. */
export function doorCentreM(side: Facing, position: DoorPosition, moduleM = MODULE_M): number {
  if (position === "center") return moduleM / 2;
  const toLow = (position === "left") === leftIsLow(side);
  return moduleM / 2 + (toLow ? -DOOR_SIDE_OFFSET_M : DOOR_SIDE_OFFSET_M);
}

/** Is the hinge at the opening's low end (west / north)? */
export function hingeAtLowEnd(side: Facing, hinge: DoorHinge): boolean {
  return (hinge === "left") === leftIsLow(side);
}

/**
 * Plan layout of the door along its wall, m from the low end (west / north)
 * of the module: opening `from`–`to`, `hinge` = the jamb the leaf turns on,
 * `free` = the other jamb, `inward` = leaf opens into the room.
 */
export interface DoorPlan { from: number; to: number; hinge: number; free: number; inward: boolean }

export function doorPlan(side: Facing, door: Door, width = DOOR_WIDTH_M, moduleM = MODULE_M): DoorPlan {
  const c = doorCentreM(side, door.position, moduleM);
  const from = c - width / 2, to = c + width / 2;
  const low = hingeAtLowEnd(side, door.hinge);
  return { from, to, hinge: low ? from : to, free: low ? to : from, inward: door.swing === "in" };
}

/** Unit normal pointing into the room from the wall on `side` (x, z). */
export const INWARD: Record<Facing, { x: number; z: number }> = {
  north: { x: 0, z: 1 }, south: { x: 0, z: -1 }, west: { x: 1, z: 0 }, east: { x: -1, z: 0 },
};
