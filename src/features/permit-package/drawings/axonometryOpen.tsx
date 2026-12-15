/**
 * 1.08 — gazebos and terraces in the axonometry (Costin, 15 Dec 2026): the
 * floor of every open module; under a roof the 10 × 10 posts at the corners
 * that stand free, the 10 × 10 top beam of each open side and the roof slab.
 * A terrace without a roof is only its floor. Boxes in world metres, drawn
 * far → near so the nearer timber covers the farther.
 */
import type { ReactNode } from "react";
import type { WallSide } from "@/features/design/store";
import type { OpenCell, SideLook } from "./openModules";
import { FRAME_AT_M, FRAME_BEAM_M, POST_M } from "./structure";

type V3 = [number, number, number];
const M = 3;
const blocks = (l: SideLook) => l === "wall" || l === "house";
const C = { deck: "#C9A77A", deckSide: "#9E7B4F", post: "#B9854C", postSide: "#8E6234", roof: "#575C63", fascia: "#3F4349" };

export function OpenModuleAxo({ cell, origin, view, top, roofT, gap, fl, poly, depth }: {
  cell: OpenCell; origin: { x: number; y: number }; view: "se" | "nw"; top: number; roofT: number; gap: number; fl: number;
  poly: (vs: V3[], fill: string, stroke?: string, sw?: number) => ReactNode;
  /** Distance from the viewer's far corner, to sort: larger = nearer. */
  depth: (v: V3) => number;
}) {
  const { look, cover } = cell;
  const { x: ox, y: oy } = origin;
  const items: { d: number; node: ReactNode }[] = [];
  /** A box: its top and the two faces turned to the viewer. */
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, fill: string, side: string, key: string) => {
    const [X0, X1, Y0, Y1] = [ox + x0, ox + x1, oy + y0, oy + y1];
    const fx = view === "se" ? X1 : X0, fy = view === "se" ? Y1 : Y0;
    items.push({
      d: depth([(X0 + X1) / 2, (Y0 + Y1) / 2, 0]) + z0 * 1e-3,
      node: (
        <g key={key}>
          {poly([[fx, Y0, z0], [fx, Y1, z0], [fx, Y1, z1], [fx, Y0, z1]], side)}
          {poly([[X0, fy, z0], [X1, fy, z0], [X1, fy, z1], [X0, fy, z1]], fill)}
          {poly([[X0, Y0, z1], [X1, Y0, z1], [X1, Y1, z1], [X0, Y1, z1]], fill)}
        </g>
      ),
    });
  };
  box(0, M, 0, M, gap, fl, C.deck, C.deckSide, "floor");
  if (cover === "posts") {
    const a = FRAME_AT_M, b = M - FRAME_AT_M - POST_M, zBeam = top - roofT - FRAME_BEAM_M;
    const corners: [number, number, WallSide, WallSide][] = [[a, a, "north", "west"], [b, a, "north", "east"], [a, b, "south", "west"], [b, b, "south", "east"]];
    for (const [x, y, s1, s2] of corners) {
      if (blocks(look[s1]) || blocks(look[s2]) || (look[s1] !== "portal" && look[s2] !== "portal")) continue;
      box(x, x + POST_M, y, y + POST_M, fl, top - roofT, C.post, C.postSide, `p${x},${y}`);
    }
    const beam: Record<WallSide, [number, number, number, number]> = {
      north: [a + POST_M, b, a, a + POST_M], south: [a + POST_M, b, b, b + POST_M],
      west: [a, a + POST_M, a + POST_M, b], east: [b, b + POST_M, a + POST_M, b],
    };
    for (const s of Object.keys(beam) as WallSide[]) {
      if (look[s] === "portal") box(...beam[s], zBeam, top - roofT, C.post, C.postSide, `b${s}`);
    }
  }
  const sorted = items.sort((p, q) => p.d - q.d).map((i) => i.node);
  return (
    <g data-open="axo">
      {sorted}
      {cover === "posts" && (
        <g>
          {poly(view === "se"
            ? [[ox + M, oy, top - roofT], [ox + M, oy + M, top - roofT], [ox + M, oy + M, top], [ox + M, oy, top]]
            : [[ox, oy, top - roofT], [ox, oy + M, top - roofT], [ox, oy + M, top], [ox, oy, top]], C.fascia, "#222")}
          {poly(view === "se"
            ? [[ox, oy + M, top - roofT], [ox + M, oy + M, top - roofT], [ox + M, oy + M, top], [ox, oy + M, top]]
            : [[ox, oy, top - roofT], [ox + M, oy, top - roofT], [ox + M, oy, top], [ox, oy, top]], C.fascia, "#222")}
          {poly([[ox, oy, top], [ox + M, oy, top], [ox + M, oy + M, top], [ox, oy + M, top]], C.roof, "#222", 0.2)}
        </g>
      )}
    </g>
  );
}
