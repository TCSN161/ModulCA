import { DoorTechSvg } from "../../shared/DoorPlanSvg";
import type { WallSide, WallType } from "../../../store";
import type { Door } from "../../../door";

/**
 * Wall segment of the combined plan (Technical tab). 5.36: moved out of
 * CombinedFloorPlanDrawing; the caller passes the type to draw from
 * sharedWalls.drawnWallType, so a shared wall reaches here once (its owner).
 */
export default function CombinedWall({
  wt, x, y, len, thick, orient, S, side, door,
}: {
  wt: WallType;
  x: number; y: number;
  len: number; thick: number;
  orient: "h" | "v";
  S: number;
  side: WallSide;
  /** The door of this wall, as built in the house (houseDoors.ts). */
  door: Door;
}) {
  const isH = orient === "h";
  const winW = (wt === "window-high" ? 600 : 1200) * S; // A2: small high window 60 cm

  // None: no rendering
  if (wt === "none") return null;

  // Shared: dotted centerline
  if (wt === "shared") {
    return isH
      ? <line x1={x} y1={y + thick / 2} x2={x + len} y2={y + thick / 2} stroke="#888" strokeWidth="0.4" strokeDasharray="1.5,3" />
      : <line x1={x + thick / 2} y1={y} x2={x + thick / 2} y2={y + len} stroke="#888" strokeWidth="0.4" strokeDasharray="1.5,3" />;
  }

  // Solid wall — filled black with insulation pattern overlay
  if (wt === "solid") {
    return isH ? (
      <g>
        <rect x={x} y={y} width={len} height={thick} fill="#000" stroke="none" />
        <rect x={x + 0.5} y={y + 0.5} width={len - 1} height={thick - 1} fill="url(#cp-insulation)" />
      </g>
    ) : (
      <g>
        <rect x={x} y={y} width={thick} height={len} fill="#000" stroke="none" />
        <rect x={x + 0.5} y={y + 0.5} width={thick - 1} height={len - 1} fill="url(#cp-insulation)" />
      </g>
    );
  }

  if (wt === "door") {
    return <DoorTechSvg side={side} door={door} x={x} y={y} len={len} thick={thick} />;
  }

  // Window
  if (wt === "window" || wt === "window-high") {
    const gap = (len - winW) / 2;
    return isH ? (
      <g>
        <rect x={x} y={y} width={gap} height={thick} fill="#000" />
        <rect x={x + gap + winW} y={y} width={len - gap - winW} height={thick} fill="#000" />
        {/* Double glass line */}
        <line x1={x + gap + 1} y1={y + thick * 0.35} x2={x + gap + winW - 1} y2={y + thick * 0.35} stroke="#4DA6FF" strokeWidth="0.8" />
        <line x1={x + gap + 1} y1={y + thick * 0.65} x2={x + gap + winW - 1} y2={y + thick * 0.65} stroke="#4DA6FF" strokeWidth="0.8" />
        {/* Jamb lines */}
        <line x1={x + gap} y1={y} x2={x + gap} y2={y + thick} stroke="#000" strokeWidth="0.3" />
        <line x1={x + gap + winW} y1={y} x2={x + gap + winW} y2={y + thick} stroke="#000" strokeWidth="0.3" />
      </g>
    ) : (
      <g>
        <rect x={x} y={y} width={thick} height={gap} fill="#000" />
        <rect x={x} y={y + gap + winW} width={thick} height={len - gap - winW} fill="#000" />
        {/* Double glass line */}
        <line x1={x + thick * 0.35} y1={y + gap + 1} x2={x + thick * 0.35} y2={y + gap + winW - 1} stroke="#4DA6FF" strokeWidth="0.8" />
        <line x1={x + thick * 0.65} y1={y + gap + 1} x2={x + thick * 0.65} y2={y + gap + winW - 1} stroke="#4DA6FF" strokeWidth="0.8" />
        {/* Jamb lines */}
        <line x1={x} y1={y + gap} x2={x + thick} y2={y + gap} stroke="#000" strokeWidth="0.3" />
        <line x1={x} y1={y + gap + winW} x2={x + thick} y2={y + gap + winW} stroke="#000" strokeWidth="0.3" />
      </g>
    );
  }

  // Fallback: solid
  return isH
    ? <rect x={x} y={y} width={len} height={thick} fill="#000" />
    : <rect x={x} y={y} width={thick} height={len} fill="#000" />;
}
