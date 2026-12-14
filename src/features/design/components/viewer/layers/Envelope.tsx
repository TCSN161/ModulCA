"use client";

/** 5.20: what is seen from outside: raised base, deck, vertical timber cladding, window frames, flat roof. */
import { useMemo } from "react";
import { FLAT_ROOF_M, FLOOR_CASSETTE_M } from "../../../annex/moduleHeight";
import { openPortals } from "../frameModel";
import { InstancedBoxes } from "../InstancedBoxes";
import { M, hasWall, sideBox, slabRect, subtractRect, type Box, type ModuleInfo, type Rect, type SideInfo } from "../houseModel";

const BOARD_PITCH = 0.15;
const BOARD_W = 0.138;
const FRAME_COLOR = "#3b3a37";

const shift = (b: Box, x: number, y: number, z: number): Box => ({ s: b.s, p: [b.p[0] + x, b.p[1] + y, b.p[2] + z] });

/** Base of every module: floor cassette on pads (or in a gravel dish when sunk) + terrace boards. */
export function Base({ house }: { house: ModuleInfo[] }) {
  const { cassettes, pads, deck, gravel } = useMemo(() => {
    const cassettes: Box[] = [], pads: Box[] = [], deck: Box[] = [], gravel: Box[] = [];
    for (const h of house) {
      const { floorTopM: floor, baseM } = h.heights;
      // 5.33: up to the axis of shared sides (slabRect), so neighbours do not overlap
      const sl = slabRect(h);
      const inset = (v: number, edge: number) => (v === edge ? v + (edge === 0 ? 0.01 : -0.01) : v);
      const [cx0, cx1, cz0, cz1] = [inset(sl.x0, 0), inset(sl.x1, M), inset(sl.z0, 0), inset(sl.z1, M)];
      cassettes.push({ p: [h.x + (cx0 + cx1) / 2, floor - FLOOR_CASSETTE_M / 2 - 0.003, h.z + (cz0 + cz1) / 2], s: [cx1 - cx0, FLOOR_CASSETTE_M, cz1 - cz0] });
      if (baseM > 0) {
        for (const dx of [0.25, M - 0.25]) for (const dz of [0.25, M - 0.25]) {
          pads.push({ p: [h.x + dx, baseM / 2, h.z + dz], s: [0.3, baseM, 0.3] });
        }
      } else {
        gravel.push({ p: [h.x + M / 2, 0.004, h.z + M / 2], s: [M + 0.7, 0.008, M + 0.7] });
      }
      if (h.deck) {
        for (let u = sl.x0; u < sl.x1 - 0.01; u += BOARD_PITCH) {
          const w = Math.min(BOARD_W, sl.x1 - u);
          deck.push({ p: [h.x + u + w / 2, floor + 0.008, h.z + (sl.z0 + sl.z1) / 2], s: [w, 0.016, sl.z1 - sl.z0 - 0.04] });
        }
      }
    }
    return { cassettes, pads, deck, gravel };
  }, [house]);

  return (
    <group>
      <InstancedBoxes boxes={cassettes} color="#7d6650" />
      <InstancedBoxes boxes={pads} color="#77756f" />
      <InstancedBoxes boxes={gravel} color="#b9b4a8" />
      <InstancedBoxes boxes={deck} color="#a97c52" vary={0.02} />
    </group>
  );
}

/** The roof as seen from above: slabRect, but out to its own edge board where the next terrace has no roof. */
function roofRect(h: ModuleInfo) {
  const edge = new Set(h.sides.filter((s) => s.roofEdge).map((s) => s.side));
  const cut = slabRect(h);
  return { x0: edge.has("west") ? 0 : cut.x0, x1: edge.has("east") ? M : cut.x1, z0: edge.has("north") ? 0 : cut.z0, z1: edge.has("south") ? M : cut.z1 };
}

/** Boards on one side: full height where there is a wall, only the floor and roof bands where open. */
function boardRects(h: ModuleInfo, s: SideInfo): Rect[] {
  const clear = h.heights.clearM;
  const floorBand: Rect = { u0: 0, u1: M, y0: -FLOOR_CASSETTE_M, y1: 0 };
  const top = clear + FLAT_ROOF_M + 0.01;
  const areas: Rect[] = !s.exterior
    ? [{ u0: 0, u1: M, y0: s.showsAbove ?? top, y1: top }]
    : hasWall(s.type)
    ? [{ u0: 0, u1: M, y0: -FLOOR_CASSETTE_M, y1: top }]
    : [floorBand, { u0: 0, u1: M, y0: clear, y1: top }];
  // 5.33: along a façade, stop on the axis of a shared joint (the neighbour clads the rest)
  const out: Rect[] = [];
  for (const area of areas) {
    const sl = area.y0 >= clear ? roofRect(h) : slabRect(h);
    const [ua, ub] = s.side === "north" || s.side === "south" ? [sl.x0, sl.x1] : [sl.z0, sl.z1];
    for (let u = ua; u < ub - 0.01; u += BOARD_PITCH) {
      const board = { ...area, u0: u, u1: Math.min(ub, u + BOARD_W) };
      out.push(...(s.opening ? subtractRect(board, s.opening) : [board]));
    }
  }
  return out;
}

/** 5.34: `roof` false = cutaway (Render overview): cladding without the roof slab. */
export function Envelope({ house, facade, roof = true }: { house: ModuleInfo[]; facade: string; roof?: boolean }) {
  const { boards, frames, roofs, posts } = useMemo(() => {
    const boards: Box[] = [], frames: Box[] = [], roofs: Box[] = [], posts: Box[] = [];
    for (const h of house) {
      if (h.open) continue;
      const { floorTopM: floor, clearM: clear } = h.heights;
      for (const s of h.sides) {
        if (!s.exterior && s.showsAbove === undefined) continue;
        for (const r of boardRects(h, s)) boards.push(shift(sideBox(s.side, r, -0.022, 0.004), h.x, floor, h.z));
        const o = s.opening;
        if (!o || !s.exterior) continue;
        const bar = (r: Rect) => frames.push(shift(sideBox(s.side, r, -0.035, 0.06), h.x, floor, h.z));
        bar({ u0: o.u0 - 0.04, u1: o.u0 + 0.03, y0: o.y0, y1: o.y1 });
        bar({ u0: o.u1 - 0.03, u1: o.u1 + 0.04, y0: o.y0, y1: o.y1 });
        bar({ u0: o.u0 - 0.04, u1: o.u1 + 0.04, y0: o.y1 - 0.02, y1: o.y1 + 0.05 });
        if (o.kind === "window") {
          bar({ u0: o.u0 - 0.04, u1: o.u1 + 0.04, y0: o.y0 - 0.05, y1: o.y0 + 0.02 });
          if (o.u1 - o.u0 > 1) bar({ u0: (o.u0 + o.u1) / 2 - 0.02, u1: (o.u0 + o.u1) / 2 + 0.02, y0: o.y0, y1: o.y1 });
        }
      }
      // 1.08: corner battens: without them a white slit showed between the boards of two façades
      const clad = new Set(h.sides.filter((s) => s.exterior && hasWall(s.type)).map((s) => s.side));
      for (const [a, b, x, z] of [["north", "west", 0, 0], ["north", "east", M, 0], ["south", "west", 0, M], ["south", "east", M, M]] as const) {
        if (!clad.has(a) || !clad.has(b)) continue;
        const mid = (v: number) => (v === 0 ? -0.006 : M + 0.006);
        const tall = FLOOR_CASSETTE_M + clear + FLAT_ROOF_M + 0.01;
        boards.push({ p: [h.x + mid(x), floor - FLOOR_CASSETTE_M + tall / 2, h.z + mid(z)], s: [0.038, tall, 0.038] });
      }
      const sl = roofRect(h);
      roofs.push({ p: [h.x + (sl.x0 + sl.x1) / 2, floor + clear + FLAT_ROOF_M / 2, h.z + (sl.z0 + sl.z1) / 2], s: [sl.x1 - sl.x0, FLAT_ROOF_M, sl.z1 - sl.z0] });
      // open sides (gazebo, covered terrace): posts, frame sides and top beam
      for (const t of openPortals(h)) {
        if (t.hidden) continue;
        posts.push({ p: [h.x + (t.x0 + t.x1) / 2, floor + (t.y0 + t.y1) / 2, h.z + (t.z0 + t.z1) / 2], s: [t.x1 - t.x0, t.y1 - t.y0, t.z1 - t.z0] });
      }
    }
    return { boards, frames, roofs, posts };
  }, [house]);

  return (
    <group>
      <InstancedBoxes boxes={boards} color={facade} vary={0.018} />
      <InstancedBoxes boxes={frames} color={FRAME_COLOR} />
      {roof && <InstancedBoxes boxes={roofs} color="#4a4c50" />}
      <InstancedBoxes boxes={posts} color={facade} />
    </group>
  );
}
