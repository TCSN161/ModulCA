/**
 * Openings of a façade (A-04 / A-05), shared by the closed and the open
 * elevations: casing, frame, opening lines (apex at the hinges), sill.
 */
import type { WallSide } from "@/features/design/store";
import { paper, type Opening } from "./geometry";
import { LW } from "./svgKit";

const CASING_M = 0.06;

/** Dashed opening triangle: from the two corners of the free side to the middle of the hinge side. */
function OpeningLines({ x, y, w, h, hinge }: { x: number; y: number; w: number; h: number; hinge: Opening["hinge"] }) {
  const hx = hinge === "left" ? x : x + w;
  const fx = hinge === "left" ? x + w : x;
  return (
    <polyline points={`${fx},${y} ${hx},${y + h / 2} ${fx},${y + h}`} fill="none" stroke="#000" strokeWidth={LW.thin} strokeDasharray="1 0.7" />
  );
}

export function OpeningView({ o, x0, yFloorTop, denom }: { o: Opening; x0: number; yFloorTop: number; denom: number }) {
  const p = (m: number) => paper(m, denom);
  const ox = x0 + p(o.x), oy = yFloorTop - p(o.head), ow = p(o.width), oh = p(o.head - o.sill);
  const c = p(CASING_M);
  return (
    <g>
      {/* Exterior casing (ancadrament) on the sides and the head; doors run it down to the threshold. */}
      <rect x={ox - c} y={oy - c} width={ow + 2 * c} height={oh + c} fill="#E3C9A1" stroke="#000" strokeWidth={LW.mid} />
      <rect x={ox} y={oy} width={ow} height={oh} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
      {o.kind === "window" ? (
        <g>
          <line x1={ox + ow / 2} y1={oy} x2={ox + ow / 2} y2={oy + oh} stroke="#000" strokeWidth={LW.mid} />
          <rect x={ox + p(0.05)} y={oy + p(0.05)} width={ow / 2 - p(0.075)} height={oh - p(0.1)} fill="none" stroke="#000" strokeWidth={LW.thin} />
          <rect x={ox + ow / 2 + p(0.025)} y={oy + p(0.05)} width={ow / 2 - p(0.075)} height={oh - p(0.1)} fill="none" stroke="#000" strokeWidth={LW.thin} />
          <OpeningLines x={ox} y={oy} w={ow / 2} h={oh} hinge="left" />
          <OpeningLines x={ox + ow / 2} y={oy} w={ow / 2} h={oh} hinge="right" />
          <rect x={ox - c - p(0.03)} y={oy + oh} width={ow + 2 * c + p(0.06)} height={p(0.04)} fill="#888" stroke="#000" strokeWidth={LW.thin} />
        </g>
      ) : (
        <g>
          <rect x={ox + p(0.06)} y={oy + p(0.06)} width={ow - p(0.12)} height={oh - p(0.06)} fill="none" stroke="#000" strokeWidth={LW.thin} />
          <OpeningLines x={ox} y={oy} w={ow} h={oh} hinge={o.hinge} />
          <circle cx={o.hinge === "left" ? ox + ow - p(0.12) : ox + p(0.12)} cy={yFloorTop - p(1.0)} r={0.45} fill="#000" />
        </g>
      )}
    </g>
  );
}

/** Which corner of a façade (seen from outside) is north, for the gutter / downpipes. */
export function northEnd(side: WallSide): "left" | "right" | "all" | "none" {
  return side === "north" ? "all" : side === "east" ? "right" : side === "west" ? "left" : "none";
}
