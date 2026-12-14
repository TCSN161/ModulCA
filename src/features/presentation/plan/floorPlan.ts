/**
 * 8.05: the ground-floor plan of the presentation. Same rules as the app and
 * the permit drawings: 2.75 m pitch, every shared wall once (deriveWalls),
 * doors from door.ts, furniture from getModuleLayout.
 */
import { getModuleLayout } from "@/features/design/layoutRotation";
import { doorPlan, INWARD, resolveDoor } from "@/features/design/door";
import { portalPlan } from "@/features/design/components/viewer/frameModel";
import { buildHouse } from "@/features/design/components/viewer/houseModel";
import { withHouseDoors } from "@/features/design/houseDoors";
import { cellKey, isOutdoor } from "@/features/design/houseWalls";
import { deriveWalls, MODULE_OUTER_M, moduleOrigin, ROOM_INTERIOR_M, WALL_M } from "@/features/design/sharedWalls";
import { coverOf } from "@/features/design/terraceRoof";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { MODULE_TYPES } from "@/shared/types";
import { dimension, INK, line, northArrow, rect, SOFT, type Drawing, type Shape } from "./shapes";

export interface PlanText {
  /** Room name in the reader's language. */
  room: (m: ModuleConfig) => string;
  metres: (m: number) => string;
  /** Room size from its side, m: "2.5 × 2.5 m". */
  size: (side: number) => string;
  north: string;
}

const M = MODULE_OUTER_M * 100;
const T = WALL_M * 100;
const WALL = "#3E4C59";
const SIDES: WallSide[] = ["north", "south", "east", "west"];
const WINDOW_W: Partial<Record<string, number>> = { window: 120, "window-high": 60 };

/** Point on a wall: s along it from the west / north end, d inwards from its outer face. */
function onWall(side: WallSide, x: number, y: number, s: number, d: number): [number, number] {
  switch (side) {
    case "north": return [x + s, y + d];
    case "south": return [x + s, y + M - d];
    case "west": return [x + d, y + s];
    default: return [x + M - d, y + s];
  }
}

function strip(side: WallSide, x: number, y: number, s0: number, s1: number, fill: string): Shape {
  const at = (s: number, d: number) => onWall(side, x, y, s, d);
  return { k: "poly", pts: [at(s0, 0), at(s1, 0), at(s1, T), at(s0, T)], fill };
}

function windowShapes(side: WallSide, x: number, y: number, type: string): Shape[] {
  const w = WINDOW_W[type]!;
  const a = (M - w) / 2;
  const at = (s: number, d: number) => onWall(side, x, y, s, d);
  const pane = (d: number) => line(at(a, d), at(a + w, d), { stroke: WALL, width: 2.5, dash: type === "window-high" ? "10 6" : undefined });
  return [strip(side, x, y, a, a + w, "#FFFFFF"), pane(1.5), pane(T / 2), pane(T - 1.5)];
}

function doorShapes(m: ModuleConfig, side: WallSide, x: number, y: number): Shape[] {
  const p = doorPlan(side, resolveDoor(m, side));
  const from = p.from * 100, to = p.to * 100, r = to - from;
  const d = p.inward ? T : 0;
  const hinge = onWall(side, x, y, p.hinge * 100, d);
  const free = onWall(side, x, y, p.free * 100, d);
  const n = INWARD[side], dir = p.inward ? 1 : -1;
  const open: [number, number] = [hinge[0] + n.x * dir * r, hinge[1] + n.z * dir * r];
  // SVG y points down: cross product of (open − hinge) and (free − hinge) gives the arc's turn
  const cross = (open[0] - hinge[0]) * (free[1] - hinge[1]) - (open[1] - hinge[1]) * (free[0] - hinge[0]);
  return [
    strip(side, x, y, from, to, "#FFFFFF"),
    line(hinge, open, { stroke: WALL, width: 4 }),
    { k: "path", d: `M ${open.join(" ")} A ${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${free.join(" ")}`, fill: "none", stroke: SOFT, width: 1.8 },
  ];
}

/** Rough text width, enough for the label's white background. */
const textWidth = (text: string, size: number) => text.length * size * 0.56;

export function floorPlanDrawing(rawModules: ModuleConfig[], t: PlanText): Drawing {
  const modules = withHouseDoors(rawModules);
  if (modules.length === 0) return { box: [0, 0, M, M], shapes: [] };
  const minRow = Math.min(...modules.map((m) => m.row)), minCol = Math.min(...modules.map((m) => m.col));
  const placed = modules.map((m) => {
    const o = moduleOrigin(m.row - minRow, m.col - minCol);
    return { m, x: o.x * 100, y: o.z * 100, outdoor: isOutdoor(m.moduleType) };
  });
  const walls = deriveWalls(modules);
  const W = Math.max(...placed.map((p) => p.x)) + M, H = Math.max(...placed.map((p) => p.y)) + M;
  const tint = (type: string) => MODULE_TYPES.find((x) => x.id === type)?.color ?? "#CBD2D9";
  const shapes: Shape[] = [];
  const closed = placed.filter((p) => !p.outdoor);

  for (const { m, x, y, outdoor } of [...placed].sort((a, b) => Number(b.outdoor) - Number(a.outdoor))) {
    if (!outdoor) shapes.push(rect(x, y, M, M, { fill: "#FFFFFF" }));
    shapes.push(rect(x, y, M, M, outdoor
      ? { fill: tint(m.moduleType), opacity: 0.25, stroke: SOFT, width: 3, dash: "14 8" }
      : { fill: tint(m.moduleType), opacity: 0.16 }));
  }
  for (const { m, x, y } of placed) {
    const { furniture, overrides } = getModuleLayout(m);
    for (const f of furniture) {
      const o = overrides[f.id];
      shapes.push(rect(x + (o?.x ?? f.x) * 100, y + (o?.z ?? f.z) * 100, f.width * 100, f.depth * 100,
        { fill: "#FFFFFF", stroke: SOFT, width: 1.8 }));
    }
  }
  // covered terraces and gazebos: posts with their frame sides
  const house = new Map(buildHouse(rawModules).map((h) => [h.key, h]));
  for (const { m, x, y } of placed) {
    if (coverOf(m) !== "posts") continue;
    for (const t of portalPlan(house.get(cellKey(m.row, m.col))!)) shapes.push(rect(x + t.x0 * 100, y + t.z0 * 100, (t.x1 - t.x0) * 100, (t.z1 - t.z0) * 100, { fill: WALL }));
  }
  // walls first, then the openings cut into them
  for (const { m, x, y } of closed) {
    const w = walls.get(cellKey(m.row, m.col))!;
    for (const s of SIDES) if (w[s].draws && w[s].role !== "open" && w[s].type !== "none") shapes.push(strip(s, x, y, 0, M, WALL));
  }
  for (const { m, x, y } of closed) {
    const w = walls.get(cellKey(m.row, m.col))!;
    for (const s of SIDES) {
      if (!w[s].draws || w[s].role === "open") continue;
      if (w[s].type === "door") shapes.push(...doorShapes(m, s, x, y));
      else if (WINDOW_W[w[s].type]) shapes.push(...windowShapes(s, x, y, w[s].type));
    }
  }
  for (const { m, x, y, outdoor } of placed) {
    const name = t.room(m), inside = t.size(outdoor ? MODULE_OUTER_M : ROOM_INTERIOR_M);
    const size = Math.min(26, 215 / Math.max(1, name.length * 0.56));
    const cx = x + M / 2, cy = y + M / 2;
    const bw = Math.max(textWidth(name, size), textWidth(inside, 19)) + 14;
    shapes.push(
      rect(cx - bw / 2, cy - size - 4, bw, size + 32, { fill: "#FFFFFF", opacity: 0.88 }),
      { k: "text", x: cx, y: cy, text: name, size, bold: true, color: INK, anchor: "middle" },
      { k: "text", x: cx, y: cy + 22, text: inside, size: 19, color: SOFT, anchor: "middle" },
    );
  }
  // overall size of the closed house
  const x0 = Math.min(...closed.map((p) => p.x)), x1 = Math.max(...closed.map((p) => p.x)) + M;
  const y0 = Math.min(...closed.map((p) => p.y)), y1 = Math.max(...closed.map((p) => p.y)) + M;
  if (closed.length) {
    shapes.push(...dimension([x0, -45], [x1, -45], t.metres((x1 - x0) / 100), 28));
    shapes.push(...dimension([-45, y1], [-45, y0], t.metres((y1 - y0) / 100), 28));
  }
  shapes.push(...northArrow(W + 60, 60, 80, t.north));
  return { box: [-100, -100, W + 220, H + 115], shapes };
}

/** Outside size of the closed house, m (terraces not counted). */
export function houseSize(modules: ModuleConfig[]): { w: number; h: number } {
  const closed = modules.filter((m) => !isOutdoor(m.moduleType));
  const list = closed.length ? closed : modules;
  if (!list.length) return { w: 0, h: 0 };
  const span = (v: number[]) => Math.max(...v) - Math.min(...v);
  const o = list.map((m) => moduleOrigin(m.row, m.col));
  return { w: span(o.map((p) => p.x)) + MODULE_OUTER_M, h: span(o.map((p) => p.z)) + MODULE_OUTER_M };
}
