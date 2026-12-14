/**
 * Whole-room layout rotation (0 / 90 / 180 / 270°, clockwise seen from above).
 *
 * Non-destructive: presets and the stored furniture overrides stay in the
 * preset's own (0°) frame. `getModuleLayout()` is the ONE place that turns them
 * into what the user sees; every view and the rules check read through it.
 *
 * Only the furniture turns, around the interior centre. Walls, doors and
 * windows are not touched, so this does not depend on the wall build-up.
 *
 * 2.23: a layout can also be mirrored west–east (before it is turned), so a
 * preset fits the rooms that only its mirror image fits. Missing = not mirrored.
 */
import {
  INTERIOR_MIN, INTERIOR_MAX, getPreset, fallbackPreset,
  type Facing, type FurnitureItem, type LayoutPreset,
} from "./layouts";
import { isCoveredTerrace, isGrill } from "./terraceRoof";
import type { DoorSpec } from "./door";
import type { FurnitureOverride } from "./store";

export type LayoutRotation = 0 | 90 | 180 | 270;
export const LAYOUT_ROTATIONS: LayoutRotation[] = [0, 90, 180, 270];

/** x + x' = 2 × centre of the room (module frame, metres). */
const SPAN = INTERIOR_MIN + INTERIOR_MAX;
/** Same bounds the renderers accept for a stored position. */
const POS_MIN = -0.5;
const POS_MAX = 3.5;

/** Clockwise from above (x east, z south): north → east → south → west. */
const CLOCKWISE: Facing[] = ["north", "east", "south", "west"];

/** Anything stored that is not a quarter turn counts as 0 (old projects). */
export function normalizeRotation(value: unknown): LayoutRotation {
  return LAYOUT_ROTATIONS.includes(value as LayoutRotation) ? (value as LayoutRotation) : 0;
}

export function addRotation(a: LayoutRotation, b: LayoutRotation): LayoutRotation {
  return ((a + b) % 360) as LayoutRotation;
}

export function rotateSide(side: Facing, rotation: LayoutRotation): Facing {
  return CLOCKWISE[(CLOCKWISE.indexOf(side) + rotation / 90) % 4];
}

const tidy = (n: number) => Math.round(n * 1e6) / 1e6;

interface Box { x: number; z: number; width: number; depth: number }

function rotateBox({ x, z, width, depth }: Box, rotation: LayoutRotation): Box {
  switch (rotation) {
    case 90: return { x: tidy(SPAN - z - depth), z: x, width: depth, depth: width };
    case 180: return { x: tidy(SPAN - x - width), z: tidy(SPAN - z - depth), width, depth };
    case 270: return { x: z, z: tidy(SPAN - x - width), width: depth, depth: width };
    default: return { x, z, width, depth };
  }
}

export function rotateItem(item: FurnitureItem, rotation: LayoutRotation): FurnitureItem {
  if (!rotation) return item;
  return { ...item, ...rotateBox(item, rotation), facing: rotateSide(item.facing ?? "south", rotation) };
}

/** The preset turned around the room centre. 0° returns the preset itself. */
export function rotatePreset(preset: LayoutPreset, rotation: LayoutRotation): LayoutPreset {
  if (!rotation) return preset;
  return {
    ...preset,
    furniture: preset.furniture.map((f) => rotateItem(f, rotation)),
    ...(preset.needsSolidWall
      ? { needsSolidWall: preset.needsSolidWall.map((d) => rotateSide(d, rotation)) }
      : {}),
    doorSide: rotateSide(preset.doorSide ?? "south", rotation),
  };
}

const MIRRORED: Record<Facing, Facing> = { north: "north", south: "south", east: "west", west: "east" };
const OTHER = { left: "right", right: "left", center: "center" } as const;
const mirrorSpec = (d: DoorSpec): DoorSpec => ({
  ...d, ...(d.position ? { position: OTHER[d.position] } : {}), ...(d.hinge ? { hinge: OTHER[d.hinge] } : {}),
});

/** The item seen in a west–east mirror standing in the middle of the room. Twice = the item. */
export function mirrorItem(item: FurnitureItem): FurnitureItem {
  return { ...item, x: tidy(SPAN - item.x - item.width), facing: MIRRORED[item.facing ?? "south"] };
}

/** The preset mirrored west–east: furniture, solid walls it needs and its own door. */
export function mirrorPreset(preset: LayoutPreset): LayoutPreset {
  return {
    ...preset,
    furniture: preset.furniture.map(mirrorItem),
    ...(preset.needsSolidWall ? { needsSolidWall: preset.needsSolidWall.map((d) => MIRRORED[d]) } : {}),
    ...(preset.doorSide ? { doorSide: MIRRORED[preset.doorSide] } : {}),
    ...(preset.door ? { door: mirrorSpec(preset.door) } : {}),
  };
}

/** The preset as it stands in the room: mirrored first, then turned. */
export function placePreset(preset: LayoutPreset, rotation: LayoutRotation, mirrored = false): LayoutPreset {
  return rotatePreset(mirrored ? mirrorPreset(preset) : preset, rotation);
}

/** A user move, mirrored with its item (the extra spin turns the other way). */
function mirrorOverride(override: FurnitureOverride, item: FurnitureItem): FurnitureOverride {
  return {
    ...override,
    ...(validPos(override.x) ? { x: tidy(SPAN - override.x - item.width) } : {}),
    ...(typeof override.rotation === "number" ? { rotation: -override.rotation } : {}),
  };
}

const validPos = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= POS_MIN && v <= POS_MAX;

/**
 * Turn a user move made on `item` (footprint before the move) by `rotation`.
 * Position is the footprint's NW corner, so it depends on the footprint size.
 * Colour and the extra spin (relative to `facing`) do not change.
 */
export function rotateOverride(
  override: FurnitureOverride,
  item: FurnitureItem,
  rotation: LayoutRotation,
): FurnitureOverride {
  if (!rotation) return override;
  const { x, z, ...rest } = override;
  if (!validPos(x) && !validPos(z)) return rest;
  const box = rotateBox(
    { x: validPos(x) ? x : item.x, z: validPos(z) ? z : item.z, width: item.width, depth: item.depth },
    rotation,
  );
  return { ...rest, x: box.x, z: box.z };
}

/** A move made in the rotated room → the preset frame it is stored in. */
export function toPresetFrame(
  override: FurnitureOverride,
  presetItem: FurnitureItem,
  rotation: LayoutRotation,
  stored?: FurnitureOverride,
  mirrored = false,
): FurnitureOverride {
  if (mirrored) {
    const item = mirrorItem(presetItem);
    return mirrorOverride(toPresetFrame(override, item, rotation, stored && mirrorOverride(stored, presetItem)), item);
  }
  if (!rotation) return override;
  const shown = rotateItem(presetItem, rotation);
  const moved = override.x !== undefined || override.z !== undefined;
  // A partial move (x only) keeps the other axis where the user sees it now
  const current = moved && stored ? rotateOverride(stored, presetItem, rotation) : {};
  const full = moved ? { x: current.x ?? shown.x, z: current.z ?? shown.z, ...override } : override;
  return rotateOverride(full, shown, ((360 - rotation) % 360) as LayoutRotation);
}

/** What getModuleLayout needs from a store ModuleConfig. */
export interface LayoutModule {
  moduleType: string;
  layoutPreset: string;
  layoutRotation?: LayoutRotation;
  /** 2.23: the layout is mirrored west–east before it is turned. Missing = no. */
  layoutMirrored?: boolean;
  furnitureOverrides?: Record<string, Record<string, FurnitureOverride>>;
  /** Terrace with a roof (terraceRoof.ts): its grill is left out. */
  terraceRoof?: boolean;
}

export interface ModuleLayout {
  /** Active preset, rotated. Undefined only for a type without presets. */
  preset: LayoutPreset | undefined;
  furniture: FurnitureItem[];
  /** User moves / colours, rotated with the room. */
  overrides: Record<string, FurnitureOverride>;
  rotation: LayoutRotation;
}

/** The module's furniture as it stands in the room. */
export function getModuleLayout(mod: LayoutModule): ModuleLayout {
  const base = getPreset(mod.moduleType, mod.layoutPreset) ?? fallbackPreset(mod.moduleType);
  const rotation = normalizeRotation(mod.layoutRotation);
  const stored = mod.furnitureOverrides?.[mod.layoutPreset] ?? {};
  const mirrored = mod.layoutMirrored === true;
  const placed = base && placePreset(base, rotation, mirrored);
  const preset = placed && isCoveredTerrace(mod) ? { ...placed, furniture: placed.furniture.filter((f) => !isGrill(f.label)) } : placed;
  let overrides = stored;
  if ((rotation || mirrored) && base) {
    overrides = Object.fromEntries(
      Object.entries(stored).map(([id, ov]) => {
        const item = base.furniture.find((f) => f.id === id);
        if (!item) return [id, ov];
        return [id, mirrored ? rotateOverride(mirrorOverride(ov, item), mirrorItem(item), rotation) : rotateOverride(ov, item, rotation)];
      }),
    );
  }
  return { preset, furniture: preset?.furniture ?? [], overrides, rotation };
}
