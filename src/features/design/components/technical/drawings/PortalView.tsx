import { FRAME_D, MEMBER_W, OUT_LAYER, POST } from "../../viewer/frameModel";

/**
 * An open side of a module seen from the front: the 10 × 10 posts, the 5 × 10
 * side of the frame on the inner face of each and the frame's 10 × 10 top beam.
 */
export default function PortalView({ x, y, width, height, mm, mmV }: {
  x: number; y: number; width: number; height: number;
  /** Drawing units per mm, along the module and upwards. */
  mm: number; mmV: number;
}) {
  const u = (m: number) => m * 1000 * mm;
  const [edge, post, side, beam] = [u(OUT_LAYER), u(POST), u(MEMBER_W), FRAME_D * 1000 * mmV];
  const inner = edge + post + side;
  const timber = { stroke: "#000", strokeWidth: 0.8 };
  return (
    <g data-testid="open-portal">
      <rect data-testid="top-beam" x={x + inner} y={y} width={width - 2 * inner} height={beam} fill="#EBD6B5" {...timber} />
      {[[edge, edge + post], [width - edge - post, width - inner]].map(([p, s]) => (
        <g key={p}>
          <rect data-testid="terrace-post" x={x + p} y={y} width={post} height={height} fill="#D9A866" {...timber} />
          <rect data-testid="frame-side" x={x + s} y={y} width={side} height={height} fill="#E6C28C" {...timber} />
        </g>
      ))}
    </g>
  );
}
