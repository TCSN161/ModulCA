/**
 * Adapter: today's single-module presets (meters, module coords, labels)
 * → checker input (cm, room-interior coords, tags).
 *
 * A1 (5.10): the room is built from the module's REAL walls (`wallConfigs` in
 * the design store, same as the 3D): door = 90 cm centred, swinging in;
 * window = the 3D glass (70 % of the 3 m wall → interior 20–230, sill 90,
 * head 210); shared / none = open (module3d draws no wall there); solid = wall.
 * `standaloneWalls()` is the fallback when there is no house context: one
 * module as A0 assumed it (south door; windows N/E/W for bedroom / living /
 * office / kitchen; small high window north for the bathroom, A2; terrace open).
 *
 * Costin, 30 Nov: wardrobes default to sliding doors (BED-05 60 cm); movable
 * seats stay obstacles.
 */
import { INTERIOR_MIN, type Facing, type FurnitureItem, type LayoutPreset } from "../layouts";
import { getModuleLayout, type LayoutRotation } from "../layoutRotation";
import { doorCentreM, resolveDoor, type Door, type DoorSpec } from "../door";
import type { Dir, ItemTag, Opening, RoomInput, RoomType, RuleItem, Vec2 } from "./types";
import { ANNEX_DEFAULT_WALLS } from "../annex/annexTypes";
import { ceilingCm, type HeightVariant } from "../annex/moduleHeight";

export const MODULE_INTERIOR = 250;
export const CEILING = 270;
export const DOOR = { width: 90, head: 210 };
export const WINDOW = { from: 20, to: 230, sill: 90, head: 210 };
/** A2: small high window (bathroom), 60 × 40 cm centred, sill 170. */
export const HIGH_WINDOW = { from: 95, to: 155, sill: 170, head: 210 };

/** Same values as the store's WallType (kept here so rules/ stays store-free). */
export type WallKind = "solid" | "window" | "window-high" | "door" | "none" | "shared";
export type ModuleWalls = Record<Dir, WallKind>;

/** Label → tags. Order matters only for readability; all matches are merged. */
const TAG_RULES: [RegExp, ItemTag[]][] = [
  [/\b(bed|daybed)\b/i, ["bed"]],
  [/wardrobe/i, ["wardrobe"]],
  [/desk/i, ["desk"]],
  [/\b(chair|stool)\b/i, ["seat"]],
  [/\btable\b/i, ["table"]],
  [/sofa/i, ["sofa"]],
  [/\b(tv|screen)\b/i, ["tv"]],
  [/fridge/i, ["fridge", "fixture"]],
  [/kitchen sink|sink cabinet/i, ["sink", "worktop", "fixture"]],
  [/(?<!under-)counter/i, ["counter", "worktop"]],
  // 2.23: a low fridge has worktop on top
  [/under-counter fridge/i, ["counter"]],
  [/stove|\bhob\b/i, ["hob", "worktop", "fixture"]],
  [/island/i, ["island"]],
  [/shower/i, ["shower", "fixture"]],
  [/vanity|utility sink|basin/i, ["basin", "fixture"]],
  [/toilet/i, ["toilet", "fixture"]],
  [/\btub\b/i, ["tub", "fixture"]],
  [/washer/i, ["washer", "fixture"]],
  [/dryer/i, ["dryer", "fixture"]],
  [/water heater|boiler/i, ["boiler"]],
  [/grill|bbq/i, ["grill"]],
  // 5.12 annexes
  [/sauna heater/i, ["sauna-heater"]],
  [/sauna bench/i, ["sauna-bench"]],
  [/partition/i, ["partition"]],
  [/workbench/i, ["workbench"]],
  [/shelving/i, ["shelving"]],
  // 5.13 (GAR-02)
  [/\bcar\b/i, ["car"]],
];

export function tagsForLabel(label: string): ItemTag[] {
  const out = new Set<ItemTag>();
  for (const [re, tags] of TAG_RULES) if (re.test(label)) tags.forEach((t) => out.add(t));
  return [...out];
}

const cm = (m: number) => Math.round(m * 1000) / 10;
const toRoom = (m: number) => cm(m - INTERIOR_MIN);

export function presetItemToRuleItem(f: FurnitureItem): RuleItem {
  const base = cm(f.mountY ?? 0);
  const tags = tagsForLabel(f.label);
  return {
    id: f.id, label: f.label, tags,
    x0: toRoom(f.x), x1: toRoom(f.x + f.width), z0: toRoom(f.z), z1: toRoom(f.z + f.depth),
    base, top: Math.round((base + cm(f.height)) * 10) / 10,
    front: (f.facing ?? "south") as Facing,
    ...(tags.includes("wardrobe") ? { doorType: f.doorType ?? "sliding" } : {}),
  };
}

// ── User moves (furniture overrides) ─────────────────────────────────

/** Same shape as the store's FurnitureOverride (position in m, rotation in rad). */
export interface ItemOverride { x?: number; z?: number; rotation?: number }

/** +π/2 about Y turns south → east → north → west (three.js, see layouts ROT). */
const TURN: Facing[] = ["south", "east", "north", "west"];
const MODULE_M = 3;
const validPos = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= -0.5 && v <= MODULE_M + 0.5;

/**
 * The item as the 3D shows it after a user move: same validation as
 * FurniturePiece (FurnitureRenderer.tsx), rotation about the footprint centre.
 * A non-quarter turn uses the rotated box's bounds and the nearest facing.
 */
export function applyOverride(f: FurnitureItem, ov?: ItemOverride): FurnitureItem {
  if (!ov) return f;
  const x = validPos(ov.x) ? ov.x : f.x;
  const z = validPos(ov.z) ? ov.z : f.z;
  const rot = typeof ov.rotation === "number" && Number.isFinite(ov.rotation) ? ov.rotation : 0;
  if (!rot) return { ...f, x, z };
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const width = f.width * c + f.depth * s, depth = f.width * s + f.depth * c;
  const quarters = ((Math.round(rot / (Math.PI / 2)) % 4) + 4) % 4;
  const facing = TURN[(TURN.indexOf(f.facing ?? "south") + quarters) % 4];
  const cx = x + f.width / 2, cz = z + f.depth / 2;
  return { ...f, x: cx - width / 2, z: cz - depth / 2, width, depth, facing };
}

// ── Rooms ────────────────────────────────────────────────────────────

/** Square module polygon: side 0 north, 1 east, 2 south, 3 west. */
export function modulePolygon(): Vec2[] {
  const s = MODULE_INTERIOR;
  return [{ x: 0, z: 0 }, { x: s, z: 0 }, { x: s, z: s }, { x: 0, z: s }];
}

export const SIDE_INDEX: Record<Dir, number> = { north: 0, east: 1, south: 2, west: 3 };
export const DIRS: Dir[] = ["north", "east", "south", "west"];

/** One standalone module (no house context), as A0 assumed. */
export function standaloneWalls(type: RoomType): ModuleWalls {
  if (type === "terrace") return { north: "none", east: "none", south: "none", west: "none" };
  const annex = ANNEX_DEFAULT_WALLS[type];
  if (annex === "open") return { north: "none", east: "none", south: "none", west: "none" };
  if (annex) return { north: "solid", east: "solid", south: "solid", west: "solid", ...annex };
  const win: WallKind = ["bedroom", "living", "office", "kitchen"].includes(type) ? "window" : "solid";
  // A2 (Costin, 8 Dec): the bathroom gets the small high window
  return { north: type === "bathroom" ? "window-high" : win, east: win, south: "door", west: win };
}

/**
 * 5.29: door opening on polygon side `dir` from the door data (door.ts).
 * Sides run N: west→east, E: north→south, S: east→west, W: south→north.
 */
export function doorOpening(dir: Dir, door: Door = DEFAULT_DOOR): Opening {
  const c = cm(doorCentreM(dir, door.position)) - cm(INTERIOR_MIN);
  const along = dir === "north" || dir === "east" ? c : MODULE_INTERIOR - c;
  const from = Math.round((along - DOOR.width / 2) * 10) / 10;
  return { kind: "door", side: SIDE_INDEX[dir], from, to: from + DOOR.width, sill: 0, head: DOOR.head, swing: door.swing };
}
const DEFAULT_DOOR: Door = { position: "center", swing: "in", hinge: "left" };

/** Checker room for one module with the given walls (doors: 5.29 door data per side, default centred, inward). */
export function moduleRoom(type: RoomType, walls: ModuleWalls, ceiling: number = CEILING, doors: Partial<Record<Dir, Door>> = {}): RoomInput {
  const openings: Opening[] = [];
  for (const dir of DIRS) {
    const side = SIDE_INDEX[dir];
    const kind = walls[dir] ?? "solid";
    if (kind === "door") openings.push(doorOpening(dir, doors[dir]));
    else if (kind === "window") openings.push({ kind: "window", side, ...WINDOW });
    else if (kind === "window-high") {
      // low module: keep the 40 cm pane under the ceiling
      const head = Math.min(HIGH_WINDOW.head, ceiling - 10);
      openings.push({ kind: "window", side, ...HIGH_WINDOW, head, sill: head - 40 });
    }
    else if (kind === "none" || kind === "shared") openings.push({ kind: "open", side, from: 0, to: MODULE_INTERIOR, sill: 0, head: CEILING });
  }
  return { type, polygon: modulePolygon(), openings, ceiling, modules: 1 };
}

/** 5.12: items drawn outside the module (summer-kitchen grill) are not in the room. */
const indoor = (f: FurnitureItem) => !f.outside;

export function defaultModuleRoom(type: RoomType): RoomInput {
  return moduleRoom(type, standaloneWalls(type));
}

export function presetToCheckInput(moduleType: string, furniture: FurnitureItem[]): { room: RoomInput; items: RuleItem[] } {
  return { room: defaultModuleRoom(moduleType as RoomType), items: furniture.filter(indoor).map(presetItemToRuleItem) };
}

/** What the checker needs from a store ModuleConfig (structural, no store import). */
export interface ModuleLike {
  moduleType: string;
  layoutPreset: string;
  wallConfigs?: Partial<ModuleWalls>;
  furnitureOverrides?: Record<string, Record<string, ItemOverride>>;
  /** Quarter turns of the whole layout; missing = 0. */
  layoutRotation?: LayoutRotation;
  /** 2.23: mirrored west–east before turning; missing = no. */
  layoutMirrored?: boolean;
  /** 5.12: missing = standard module (2.70 m clear). */
  heightVariant?: HeightVariant;
  /** 5.29: the user's door choices per side (door.ts). */
  doors?: Partial<Record<Dir, DoorSpec>>;
  /** Terrace with a roof (terraceRoof.ts). */
  terraceRoof?: boolean;
}

/** 5.29: resolved doors of every side (door.ts: defaults → preset → user). */
export function moduleDoors(mod: ModuleLike): Record<Dir, Door> {
  return Object.fromEntries(DIRS.map((d) => [d, resolveDoor(mod, d)])) as Record<Dir, Door>;
}

/** Real module → checker input: real walls, active preset, user moves applied. */
export function moduleCheckInput(mod: ModuleLike): { room: RoomInput; items: RuleItem[] } {
  const type = mod.moduleType as RoomType;
  const { furniture, overrides } = getModuleLayout(mod);
  const walls = mod.wallConfigs ? { ...standaloneWalls(type), ...mod.wallConfigs } : standaloneWalls(type);
  return {
    room: moduleRoom(type, walls, ceilingCm(mod.heightVariant), moduleDoors(mod)),
    items: furniture.filter(indoor).map((f) => presetItemToRuleItem(applyOverride(f, overrides[f.id]))),
  };
}

// ── Preset picker ────────────────────────────────────────────────────

/**
 * A preset fits when every side it backs tall / wall-mounted items onto is a
 * solid wall. Its door side (south until the layout is rotated) may also be the
 * door: presets keep that centred door zone free (layouts DOOR_ZONE), so items
 * beside it stay on solid wall.
 */
export function presetFitsWalls(preset: LayoutPreset, walls: Partial<ModuleWalls> | undefined): boolean {
  if (!walls) return true;
  return (preset.needsSolidWall ?? []).every((dir) =>
    walls[dir] === undefined || walls[dir] === "solid" || (dir === (preset.doorSide ?? "south") && walls[dir] === "door"));
}
