/**
 * 5.20: schematic timber structure of one module, mirroring
 * scripts/blender/module_structure.py (dimensions only; not a structural
 * design). Module-local coordinates, y = 0 at the underside of the floor
 * cassette. Openings are cut out of the wall members and framed.
 *
 * 5.33 shared walls (sharedWalls.ts): the frame of an exterior wall sits
 * 0.10–0.20 m from the outer face (asymmetric build-up, as before); the frame
 * of a shared or open side sits on the grid axis (0.075–0.175 m from the module
 * edge), so the 10 × 10 posts of two neighbours land on the same node and the
 * shared wall is framed once, by its owner, with an interior panel on both
 * faces. Structure.tsx drops the duplicates (posts, rim beams) at a node.
 */
import { FLOOR_CASSETTE_M } from "../../annex/moduleHeight";
import { WALL_M } from "../../sharedWalls";
import { M, hasWall, sideBox, subtractRect, type Box, type ModuleInfo, type Rect, type SideInfo } from "./houseModel";
import type { Side } from "../../viewerPrefs";

export const OUT_LAYER = 0.1;
export const FRAME_D = 0.1;
export const POST = 0.1;
export const MEMBER_W = 0.05;
export const STUD_SPACING = 0.625;
export const BATTEN_W = 0.05;
export const FLOOR_JOIST_H = 0.2;
export const ROOF_JOIST_H = 0.12;
const PANEL_VERTICALS: [number, number][] = [[0.2, 0.25], [0.65, 0.75], [1.25, 1.35], [1.85, 1.95], [2.35, 2.4]];
const PANEL_STUD_D = 0.05;
const PANEL_BATTEN_T = 0.025;
const PANEL_INNER_D = 0.025;
const BATTEN_PITCH = 0.35;
const BATTEN_TOP = 0.2;
/** Frame starts here along an exterior wall; 2.60 m between the posts. */
export const FRAME_START = OUT_LAYER + POST;
export const FRAME_LEN = M - 2 * FRAME_START;
/** 5.33: frame of a shared / open side, centred on the axis. */
export const AXIS_INSET = (WALL_M - FRAME_D) / 2;

export type FrameKind = "post" | "frame" | "stud" | "batten" | "floor" | "roof" | "board";
export interface Member extends Box { kind: FrameKind }

/** Distance from the module edge to the outer face of the frame on that side. */
export function frameInset(s: SideInfo): number {
  if (s.roofEdge) return OUT_LAYER; // the roof ends here: a façade like any other
  if (s.role !== "exterior") return AXIS_INSET;
  // drawn by this module: own exterior frame; else the room next door's exterior frame line
  return s.draws ? OUT_LAYER : WALL_M - OUT_LAYER - FRAME_D;
}

export interface PortalTimber { kind: "post" | "frame"; x0: number; x1: number; z0: number; z1: number; /** Above the floor, m. */ y0: number; y1: number; /** Inside the wall of the house next to it. */ hidden: boolean }

/**
 * The frame of every open side under a roof (gazebo, covered terrace, a façade
 * without wall), as in a closed house (Costin, 15 Dec 2026): the 10 × 10 post
 * gets on each face where a frame arrives that frame's 5 × 10 side; a 10 × 10
 * beam on top. No bottom beam above the floor: one walks through.
 */
export function openPortals(info: ModuleInfo): PortalTimber[] {
  if (info.open) return [];
  const clear = info.heights.clearM;
  const of = (s: Side) => info.sides.find((x) => x.side === s)!;
  const free = (s: SideInfo) => !!s.roofEdge || (s.exterior && !hasWall(s.type));
  const out = new Map<string, PortalTimber>();
  for (const s of info.sides) {
    if (!free(s)) continue;
    const along = s.side === "north" || s.side === "south";
    const [a, b] = along ? [of("west"), of("east")] : [of("north"), of("south")];
    const inset = frameInset(s);
    const [d0, d1] = s.side === "north" || s.side === "west" ? [inset, inset + FRAME_D] : [M - inset - FRAME_D, M - inset];
    const add = (kind: PortalTimber["kind"], u0: number, u1: number, y0: number, hidden: boolean) => {
      const t = along ? { kind, x0: u0, x1: u1, z0: d0, z1: d1, y0, y1: clear, hidden } : { kind, x0: d0, x1: d1, z0: u0, z1: u1, y0, y1: clear, hidden };
      out.set([kind, t.x0, t.x1, t.z0, t.z1].map((v) => (typeof v === "number" ? v.toFixed(3) : v)).join(), t);
    };
    const start = frameInset(a) + POST, end = M - frameInset(b) - POST;
    // at the house the post stands inside its wall
    const [ha, hb] = [a, b].map((n) => !free(n) && n.role !== "open");
    add("post", start - POST, start, 0, ha);
    add("post", end, end + POST, 0, hb);
    add("frame", start, start + MEMBER_W, 0, ha);
    add("frame", end - MEMBER_W, end, 0, hb);
    add("frame", start + MEMBER_W, end - MEMBER_W, clear - FRAME_D, false);
  }
  return [...out.values()];
}

/** What of them shows in plan: posts and frame sides standing free, not the beam above. */
export const portalPlan = (info: ModuleInfo) => openPortals(info).filter((t) => !t.hidden && t.y0 === 0);

export function buildFrame(info: ModuleInfo): Member[] {
  const out: Member[] = [];
  const clear = info.heights.clearM;
  const topFloor = FLOOR_CASSETTE_M, topWall = topFloor + clear;
  const box = (kind: FrameKind, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    out.push({ kind, p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0] });
  const side = (s: Side) => info.sides.find((x) => x.side === s)!;
  const iN = frameInset(side("north")), iS = frameInset(side("south"));
  const iW = frameInset(side("west")), iE = frameInset(side("east"));

  // posts at the four nodes, from the floor underside up into the roof (a deck without a roof: only the floor)
  const [x0, x1, z0, z1] = [iW, M - iE - POST, iN, M - iS - POST];
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
    box("post", x, 0, z, x + POST, info.open ? FLOOR_JOIST_H : topWall + ROOF_JOIST_H, z + POST);
  }

  // floor cassette and flat roof: rim beams between posts + joists + deck
  const ax = iW + POST, bx = M - iE - POST, az = iN + POST, bz = M - iS - POST;
  const bays = Math.ceil((bx - ax) / STUD_SPACING);
  const deck = (kind: "floor" | "roof", y0: number, y1: number) => {
    box(kind, ax, y0, iN, bx, y1, az);
    box(kind, ax, y0, bz, bx, y1, M - iS);
    box(kind, iW, y0, az, ax, y1, bz);
    box(kind, bx, y0, az, M - iE, y1, bz);
    for (let i = 1; i < bays; i++) {
      const x = ax + (i * (bx - ax)) / bays;
      box(kind, x - 0.025, y0, az, x + 0.025, y1, bz);
    }
  };
  deck("floor", 0, FLOOR_JOIST_H);
  // decks: to the outside of the frame on exterior sides, to the axis on shared ones
  const edge = (s: Side, ext: number) => (side(s).role === "exterior" ? ext : WALL_M / 2);
  box("board", edge("west", OUT_LAYER), topFloor - 0.022, edge("north", OUT_LAYER), M - edge("east", OUT_LAYER), topFloor, M - edge("south", OUT_LAYER));
  if (!info.open) {
    deck("roof", topWall, topWall + ROOF_JOIST_H);
    box("board", edge("west", 0), topWall + ROOF_JOIST_H, edge("north", 0), M - edge("east", 0), topWall + ROOF_JOIST_H + 0.018, M - edge("south", 0));
  }

  for (const t of openPortals(info)) if (t.kind === "frame") box("frame", t.x0, topFloor + t.y0, t.z0, t.x1, topFloor + t.y1, t.z1);

  for (const s of info.sides) {
    if (!s.draws || !hasWall(s.type)) continue; // open joint / neighbour's shared wall: posts and ring beams only
    const along = s.side === "north" || s.side === "south";
    const start = (along ? iW : iN) + POST;
    const L = M - (along ? iE : iS) - POST - start;
    const inset = frameInset(s);
    const shared = s.role === "shared";
    // opening in wall coordinates (y from the bottom of the frame)
    const o = s.opening;
    const hole: Rect | null = o ? { u0: o.u0, u1: o.u1, y0: o.y0, y1: Math.min(o.y1, clear) } : null;
    /** u from the start of the frame; d measured inward from the outer face of the frame. */
    const add = (kind: FrameKind, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, cut = true) => {
      const r: Rect = { u0: start + u0, u1: start + u1, y0, y1 };
      for (const piece of cut && hole ? subtractRect(r, hole) : [r]) {
        const b3 = sideBox(s.side, piece, inset + d0, inset + d1);
        out.push({ kind, s: b3.s, p: [b3.p[0], b3.p[1] + topFloor, b3.p[2]] });
      }
    };
    add("frame", 0, MEMBER_W, 0, clear, 0, FRAME_D);
    add("frame", L - MEMBER_W, L, 0, clear, 0, FRAME_D);
    add("frame", MEMBER_W, L - MEMBER_W, clear - 0.1, clear, 0, FRAME_D);
    add("frame", MEMBER_W, L - MEMBER_W, 0, 0.1, 0, FRAME_D);

    // face panels: exterior wall = outer panel (studs + battens) + thin inner panel; shared = thin panel on both faces
    const outerFace: [number, number] = shared ? [-PANEL_INNER_D, 0] : [-PANEL_STUD_D, 0];
    for (const [u0, u1] of PANEL_VERTICALS) {
      add("stud", u0, u1, 0, clear, outerFace[0], outerFace[1]);
      add("stud", u0, u1, 0, clear, FRAME_D, FRAME_D + PANEL_INNER_D);
    }
    const count = Math.floor((clear - BATTEN_TOP - 0.1) / BATTEN_PITCH) + 1;
    for (let i = 0; i < count; i++) {
      const top = clear - BATTEN_TOP - i * BATTEN_PITCH;
      if (!shared) add("batten", PANEL_VERTICALS[0][0], PANEL_VERTICALS[4][1], top - BATTEN_W, top, -PANEL_STUD_D - PANEL_BATTEN_T, -PANEL_STUD_D);
      for (let j = 0; j < PANEL_VERTICALS.length - 1; j++) {
        add("batten", PANEL_VERTICALS[j][1], PANEL_VERTICALS[j + 1][0], top - BATTEN_W, top, FRAME_D, FRAME_D + PANEL_INNER_D);
        if (shared) add("batten", PANEL_VERTICALS[j][1], PANEL_VERTICALS[j + 1][0], top - BATTEN_W, top, -PANEL_INNER_D, 0);
      }
    }

    if (hole) {
      // jambs, lintel and (windows) sill in the frame plane
      const u0 = hole.u0 - start, u1 = hole.u1 - start;
      add("frame", u0 - MEMBER_W, u0, 0, clear, 0, FRAME_D, false);
      add("frame", u1, u1 + MEMBER_W, 0, clear, 0, FRAME_D, false);
      if (hole.y1 + MEMBER_W < clear) add("frame", u0, u1, hole.y1, hole.y1 + MEMBER_W, 0, FRAME_D, false);
      if (hole.y0 > 0) add("frame", u0, u1, hole.y0 - MEMBER_W, hole.y0, 0, FRAME_D, false);
    }
  }
  return out;
}

/** 5.33: every member of the house in scene coordinates, one post / rim beam per node or joint. */
export function buildHouseFrame(house: ModuleInfo[]): Member[] {
  const seen = new Set<string>();
  const out: Member[] = [];
  const mm = (v: number) => Math.round(v * 1000);
  for (const h of house) {
    for (const m of buildFrame(h)) {
      const p: [number, number, number] = [m.p[0] + h.x, m.p[1] + h.heights.baseM, m.p[2] + h.z];
      const key = `${m.kind}|${p.map(mm).join(",")}|${m.s.map(mm).join(",")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ kind: m.kind, s: m.s, p });
    }
  }
  return out;
}
