/**
 * 5.29: a door wall in a 2D plan (SVG, y down = south), from the door data
 * (door.ts). The wall line runs from its low end (west / north) at (x1, y1)
 * to its high end (east / south) at (x2, y2) and spans the module (3 m).
 * Draws the two wall pieces, the leaf open 90° and the dashed swing arc.
 */
import type { Facing } from "../../layouts";
import { DOOR_WIDTH_M, INWARD, doorPlan, type Door } from "../../door";

export interface DoorPlanSvgProps {
  side: Facing;
  door: Door;
  x1: number; y1: number; x2: number; y2: number;
  wallColor: string;
  wallWidth: number;
  moduleM?: number;
  /** Why this door does not work (it hits furniture): red leaf, the text on hover. */
  blocked?: string;
  /** Visible opening for clicks / labels; default the real 0.9 m door. */
  widthM?: number;
}

/** Pure geometry (px), exported for tests and other plan drawers. */
export function doorPlanSvgGeometry({ side, door, x1, y1, x2, y2, moduleM = 3, widthM = DOOR_WIDTH_M }: DoorPlanSvgProps) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ppm = len / moduleM;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const at = (m: number) => ({ x: x1 + ux * m * ppm, y: y1 + uy * m * ppm });
  const plan = doorPlan(side, door, widthM, moduleM);
  const n = INWARD[side];
  const s = plan.inward ? { x: n.x, y: n.z } : { x: -n.x, y: -n.z };
  const r = widthM * ppm;
  const hinge = at(plan.hinge);
  const open = { x: hinge.x + s.x * r, y: hinge.y + s.y * r };
  const closed = at(plan.free);
  // From the open leaf to the closed position: clockwise on screen when the cross product > 0
  const v1 = { x: open.x - hinge.x, y: open.y - hinge.y }, v2 = { x: closed.x - hinge.x, y: closed.y - hinge.y };
  const sweep = v1.x * v2.y - v1.y * v2.x > 0 ? 1 : 0;
  return { start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, from: at(plan.from), to: at(plan.to), hinge, open, closed, r, sweep };
}

/**
 * Technical-drawing style (filled wall rect x, y, len × thick, top-left
 * corner): wall pieces beside the opening, leaf + arc on the face it opens to.
 */
export function DoorTechSvg({ side, door, x, y, len, thick, fill = "#000", moduleM = 3 }: {
  side: Facing; door: Door; x: number; y: number; len: number; thick: number; fill?: string; moduleM?: number;
}) {
  const isH = side === "north" || side === "south";
  const ppm = len / moduleM;
  const plan = doorPlan(side, door, DOOR_WIDTH_M, moduleM);
  const piece = (a: number, b: number, k: string) => (b - a > 1e-6
    ? <rect key={k} x={isH ? x + a * ppm : x} y={isH ? y : y + a * ppm} width={isH ? (b - a) * ppm : thick} height={isH ? thick : (b - a) * ppm} fill={fill} />
    : null);
  // Inner face: north / west walls → far side of the rect; south / east → near side
  const innerFar = side === "north" || side === "west";
  const far = innerFar === plan.inward;
  const face = isH ? (far ? y + thick : y) : (far ? x + thick : x);
  const g = doorPlanSvgGeometry({
    side, door, wallColor: fill, wallWidth: 0, moduleM,
    ...(isH ? { x1: x, y1: face, x2: x + len, y2: face } : { x1: face, y1: y, x2: face, y2: y + len }),
  });
  return (
    <g>
      {piece(0, plan.from, "a")}
      {piece(plan.to, moduleM, "b")}
      <line x1={g.hinge.x} y1={g.hinge.y} x2={g.open.x} y2={g.open.y} stroke={fill} strokeWidth={0.5} />
      <path d={`M ${g.open.x} ${g.open.y} A ${g.r} ${g.r} 0 0 ${g.sweep} ${g.closed.x} ${g.closed.y}`} fill="none" stroke={fill} strokeWidth={0.3} />
    </g>
  );
}

export function DoorPlanSvg(props: DoorPlanSvgProps) {
  const g = doorPlanSvgGeometry(props);
  const { wallColor, wallWidth, blocked } = props;
  return (
    <g data-door-blocked={blocked ? "" : undefined}>
      {blocked && <title>{blocked}</title>}
      <line x1={g.start.x} y1={g.start.y} x2={g.from.x} y2={g.from.y} stroke={wallColor} strokeWidth={wallWidth} />
      <line x1={g.to.x} y1={g.to.y} x2={g.end.x} y2={g.end.y} stroke={wallColor} strokeWidth={wallWidth} />
      <line x1={g.hinge.x} y1={g.hinge.y} x2={g.open.x} y2={g.open.y} stroke={blocked ? "#b91c1c" : "#6b7280"} strokeWidth={blocked ? 3 : 1.5} />
      <path d={`M ${g.open.x} ${g.open.y} A ${g.r} ${g.r} 0 0 ${g.sweep} ${g.closed.x} ${g.closed.y}`}
        fill="none" stroke={blocked ? "#b91c1c" : "#9ca3af"} strokeWidth={1} strokeDasharray="3 2" />
    </g>
  );
}
