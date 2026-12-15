/**
 * 1.08 — section A-A through gazebos and covered terraces (Costin, 15 Dec
 * 2026): an open north / south side is cut through its 10 × 10 top beam; the
 * posts at the west corners (behind the cut, looking west), the 5 × 10 side
 * of the west frame and its top beam are seen. A terrace without a roof shows
 * nothing above its floor. Same timbers as the plan (structure.tsx) and the app
 * (viewer/frameModel.ts openPortals).
 */
import type { ModuleConfig } from "@/features/design/store";
import type { OpenCell, SideLook } from "./openModules";
import { FRAME_AT_M, FRAME_BEAM_M, FRAME_SIDE_M, POST_M, TimberMark } from "./structure";
import { LW } from "./svgKit";

const SEEN = { post: "#D9A866", side: "#E6C28C", beam: "#EBD6B5" };
const blocks = (l: SideLook) => l === "wall" || l === "house";

export function OpenSides({ cells, edgeS, edgeN, p, yFloorTop, clear }: {
  cells: OpenCell[]; edgeS: (m: ModuleConfig) => number; edgeN: (m: ModuleConfig) => number;
  p: (m: number) => number; yFloorTop: number; clear: number;
}) {
  const y = (z: number) => yFloorTop - p(z);
  const rect = (xa: number, xb: number, z0: number, z1: number, fill: string, key: string) => (
    <rect key={key} x={Math.min(xa, xb)} y={y(z1)} width={Math.abs(xb - xa)} height={p(z1 - z0)} fill={fill} stroke="#000" strokeWidth={LW.thin} />
  );
  return (
    <g data-open="section">
      {cells.filter((c) => c.cover === "posts").map(({ m, look }) => {
        const k = `${m.row},${m.col}`;
        // x at d metres in from the south / north edge of the module
        const xs = (d: number) => edgeS(m) + p(d), xn = (d: number) => edgeN(m) - p(d);
        const f0 = FRAME_AT_M, f1 = FRAME_AT_M + POST_M, s1 = f1 + FRAME_SIDE_M;
        const westOpen = look.west === "portal";
        return (
          <g key={k}>
            {westOpen && rect(xs(s1), xn(s1), clear - FRAME_BEAM_M, clear, SEEN.beam, `wb${k}`)}
            {([["south", xs], ["north", xn]] as const).map(([side, x]) => {
              const seenPost = !blocks(look[side]) && !blocks(look.west) && (look[side] === "portal" || westOpen);
              return (
                <g key={side}>
                  {seenPost && rect(x(f0), x(f1), 0, clear, SEEN.post, `p${side}`)}
                  {seenPost && westOpen && rect(x(f1), x(s1), 0, clear - FRAME_BEAM_M, SEEN.side, `s${side}`)}
                  {look[side] === "portal" && (
                    <TimberMark at={(s, d) => [x(d), y(s)]} t={{ s0: clear - FRAME_BEAM_M, s1: clear, d0: f0, d1: f1, kind: "frame" }} />
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
