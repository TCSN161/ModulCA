/**
 * Layout rules as data (A0, session 5.08). Source: R1 research draft
 * `docs/research/2026-11-30-R1-layout-rules.md` — NOT reviewed by an architect.
 *
 * Units: centimetres. Coordinates are room-interior: x runs west → east,
 * z runs north → south, origin at the interior north-west corner of the room
 * polygon's bounding box (one module = 0–250 on both axes).
 *
 * The room is a polygon with openings per side, so a room of 2+ modules
 * (R1 §10) is the same input with a bigger polygon and more openings.
 */

export type Severity = "block" | "warn" | "recommend";
export type RuleStatus = "draft" | "reviewed";
export type Dir = "north" | "south" | "east" | "west";

export type RoomType =
  | "bedroom" | "kitchen" | "bathroom" | "living" | "office"
  | "storage" | "hallway" | "terrace"
  // 5.12 annex room types
  | "gazebo" | "summer-kitchen" | "sauna" | "workshop" | "garden-office"
  // 5.19 E1 annex room types
  | "artist-studio" | "garden-lounge"
  // 5.13 rule-only room types (R1b §4.2): no module type uses them yet
  | "garage" | "gym" | "shop";

/** Tags drive which items a rule looks at (labels are not a contract). */
export type ItemTag =
  | "bed" | "wardrobe" | "desk" | "seat" | "table" | "sofa" | "tv"
  | "fridge" | "sink" | "counter" | "hob" | "island" | "worktop"
  | "shower" | "basin" | "toilet" | "tub" | "washer" | "dryer" | "boiler"
  | "grill" | "fixture"
  // 5.12 annexes (B0 / 3.15 model types)
  | "sauna-heater" | "sauna-bench" | "workbench" | "shelving"
  /** free-standing room divider (sauna cabin wall): not wall-backed (GEN-13) */
  | "partition"
  // 5.13 (R1b §4.2 GAR-02)
  | "car";

export interface Vec2 { x: number; z: number }

/** A door / window / open segment on one polygon side. */
export interface Opening {
  kind: "door" | "window" | "open";
  /** Index of the polygon side: side i runs polygon[i] → polygon[i+1]. */
  side: number;
  /** Start and end along the side, cm from the side's first vertex. */
  from: number;
  to: number;
  /** Vertical extent (cm above floor). Door 0–210, window 90–210, open 0–ceiling. */
  sill: number;
  head: number;
  /** Doors only. "in" = leaf swings into this room (GEN-03 zone applies). */
  swing?: "in" | "out" | "sliding";
}

export interface RoomInput {
  type: RoomType;
  /** Axis-aligned polygon (modules are rectilinear), any winding. */
  polygon: Vec2[];
  openings: Opening[];
  /** Clear height, cm. */
  ceiling: number;
  /** Number of modules the room spans (selects severityMultiModule). */
  modules: number;
}

export interface RuleItem {
  id: string;
  label: string;
  tags: ItemTag[];
  /** World footprint, cm. */
  x0: number; x1: number; z0: number; z1: number;
  /** Bottom and top above floor, cm (base > 0 = wall-mounted). */
  base: number; top: number;
  /** Side the item's front faces. Beds: head is the opposite side (back). */
  front: Dir;
  /** Wardrobe doors; unknown → treated as "swing" (stricter, BED-05). */
  doorType?: "swing" | "sliding";
}

/** Graded minimum: value ≥ pass → ok; block ≤ value < pass → warn; < block → block. */
export interface MinGrade { pass: number; block: number }

export type CheckSpec =
  | { type: "inside"; maxTop: number }
  | { type: "overlap"; tolerance: number; flatHeight: number }
  /** GEN-03: door width × door width on the swing side; items with base < clearHeight. */
  | { type: "doorSwing"; clearHeight: number; tolerance: number }
  /** GEN-04: corridor door width × depth straight in from a door. */
  | { type: "doorCorridor"; blockDepth: number; warnDepth: number; tolerance: number }
  /** GEN-05: grid flood fill with a square body of the given width. */
  | { type: "path"; width: MinGrade; grid: number }
  /** Free depth in front of an item side, over the item's span. */
  | { type: "clearFront"; depth: MinGrade; ignoreTags?: ItemTag[]; swingDepth?: MinGrade }
  /** BED-02: ≥ depth free along ≥ minRun of a long side; minimum bed size. */
  | { type: "clearLongSide"; depth: number; minRun: number; minWidth: number; minLength: number }
  /** BTH-04: shortest footprint side. */
  | { type: "minSize"; side: MinGrade }
  /** GEN-07: items within `zone` of a window wall, over the window width. */
  | { type: "windowHeight"; zone: number; okTop: number; blockAbove: number }
  /** GEN-13: wall-backed items must have their back on a solid wall segment. */
  | { type: "wallType"; touch: number; tallHeight: number }
  /** 5.12 ANX-01: the tagged item must not stand inside (= under the roof of) the module. */
  | { type: "notIndoors" }
  /** 5.12 ANX-02: the room's clear height must be at least `height` where the tagged item is. */
  | { type: "minCeiling"; height: number }
  // ── 5.13, R1b §4.2 (Neufert 4th ed.) ──
  /** Room bounding box: shorter side ≥ short, longer side ≥ long. */
  | { type: "roomMinSize"; short: MinGrade; long: MinGrade }
  /** Graded room clear height (no tagged item needed). */
  | { type: "ceilingGrade"; height: MinGrade }
  /** Doors must not swing into the room; skipped when an item with `unlessTag` splits the room (sauna cabin partition). */
  | { type: "doorSwingOut"; unlessTag?: ItemTag }
  /** Tagged item (hob) needs a run of `runTags` items ≥ min long touching one of its sides along the front. */
  | { type: "adjacentRun"; runTags: ItemTag[]; min: number; touch: number }
  /** Edge-to-edge gap from the tagged item to every `otherTags` item ≥ min. */
  | { type: "itemGap"; otherTags: ItemTag[]; min: number }
  /** Free floor in front of the item (front width × free depth), cm². */
  | { type: "freeArea"; min: number; ignoreTags?: ItemTag[] }
  // ── 2.23, R14 §11 B (furnishingRules.ts) ──
  /** Wall behind the bed head: within `reach`, no window over it, no door nearer than `doorNear`. */
  | { type: "headWall"; reach: number; doorNear: number }
  /** Worktop between hob and sink, round a corner both legs count. */
  | { type: "hobSink"; gap: MinGrade }
  /** Touching worktop on each side of the hob. */
  | { type: "hobSides"; min: number; touch: number }
  /** The item does not stand within `zone` of a window, over its width. */
  | { type: "notUnderWindow"; zone: number }
  /** One hob, sink, TV, sofa and large table per room. */
  | { type: "oneSet" }
  /** A bed of at least width × length and a wardrobe. */
  | { type: "bedroomSet"; width: number; length: number }
  /** Every door at least `min` wide. */
  | { type: "doorWidth"; min: number };

export interface LocalText { ro: string; en: string; nl: string }

export interface LayoutRule {
  /** R1 id, e.g. "GEN-01". */
  id: string;
  /** Room types the rule runs in; "any" = wherever the tagged item appears. */
  rooms: RoomType[] | "any";
  severity: Severity;
  /** Severity once the room spans 2+ modules (R1 §10). */
  severityMultiModule?: Severity;
  check: CheckSpec;
  appliesTo?: { itemTags: ItemTag[] };
  text: LocalText;
  /** R1 source key(s), e.g. "CODE; KB:doors-windows". */
  source: string;
  status: RuleStatus;
}

export interface Violation {
  ruleId: string;
  severity: Severity;
  /** Item ids involved (empty for room-level findings). */
  items: string[];
  /** What was measured and what the rule needs, cm (when it is a distance). */
  measured?: number;
  required?: number;
  /** Short machine-readable detail, English, for logs and tests. */
  detail: string;
}
