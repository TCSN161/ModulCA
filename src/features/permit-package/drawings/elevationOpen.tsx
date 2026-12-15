/**
 * 1.08 — A-04 / A-05 façades of a project with gazebos or terraces (Costin,
 * 15 Dec 2026: a terrace is a module without walls, with or without a roof).
 * The façade is drawn module by module along it: a module with its own wall
 * on this side gives the boarded wall with its openings, as in elevations of
 * closed modules; in front of it, an open module shows its floor edge and,
 * under a roof, the frame of its open side: 10 × 10 posts, the 5 × 10 side
 * of the frame on each and the 10 × 10 top beam (as PortalView.tsx in the
 * app). A terrace without a roof is only its floor; the roof edge and the
 * gutter run only over modules that have a roof. Projects without open
 * modules keep the elevation of viewSheets.tsx unchanged.
 */
import { cellKey } from "@/features/design/houseWalls";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { buildUp, downpipeCount, entranceSteps, facadeWidth, gridBox, openingOf, paper, PITCH_M, runCount, SIDE_RO, type Opening } from "./geometry";
import { ROOF_FALL_PCT } from "./layers";
import { MODULE_EXT_M } from "../projectData";
import { northEnd, OpeningView } from "./elevationKit";
import { openCells, type SideLook } from "./openModules";
import type { SheetProps } from "./planSheets";
import { FRAME_AT_M, FRAME_BEAM_M, FRAME_SIDE_M, POST_M } from "./structure";
import { Boards, Caption, DimH, DimV, Ground, Level, LW } from "./svgKit";
import { SupportsSide } from "./supportsSide";

const TIMBER = { post: "#D9A866", side: "#E6C28C", beam: "#EBD6B5", deck: "#E3C9A1" };
/** Seen from outside: the side at the left and at the right end of a module on this façade. */
const ENDS: Record<WallSide, [WallSide, WallSide]> = { south: ["west", "east"], north: ["east", "west"], east: ["south", "north"], west: ["north", "south"] };
const blocks = (l: SideLook) => l === "wall" || l === "house";

export interface FacadeSlot {
  /** Left end of the module seen from outside, m from the façade's left end. */
  u: number;
  /** The first module with its own wall on this side, if any. */
  wall?: ModuleConfig;
  /** Open modules in front of it (outermost first). */
  front: ModuleConfig[];
  roofed: boolean;
}

/** The façade module by module, along it. */
export function facadeSlots(modules: ModuleConfig[], side: WallSide): FacadeSlot[] {
  const b = gridBox(modules), cells = openCells(modules);
  const horizontal = side === "north" || side === "south";
  const n = horizontal ? b.maxCol - b.minCol + 1 : b.maxRow - b.minRow + 1;
  const Wm = facadeWidth(modules, side);
  const inward = (m: ModuleConfig) => (side === "south" ? -m.row : side === "north" ? m.row : side === "east" ? -m.col : m.col);
  return Array.from({ length: n }, (_, i) => {
    const line = modules.filter((m) => (horizontal ? m.col - b.minCol : m.row - b.minRow) === i).sort((a, c) => inward(a) - inward(c));
    const stop = line.findIndex((m) => cells.get(cellKey(m.row, m.col))!.look[side] === "wall");
    return {
      u: side === "south" || side === "west" ? i * PITCH_M : Wm - i * PITCH_M - MODULE_EXT_M,
      wall: stop < 0 ? undefined : line[stop],
      front: stop < 0 ? line : line.slice(0, stop),
      roofed: line.some((m) => cells.get(cellKey(m.row, m.col))!.cover !== "deck"),
    };
  }).filter((s) => s.wall || s.front.length);
}

export function OpenElevation({ modules, project, denom, side, cx, yG }: SheetProps & { side: WallSide; cx: number; yG: number }) {
  const p = (m: number) => paper(m, denom);
  const bu = buildUp(project);
  const b = gridBox(modules), cells = openCells(modules);
  const horizontal = side === "north" || side === "south";
  const Wm = facadeWidth(modules, side);
  const W = p(Wm);
  const x0 = cx - W / 2;
  const yBodyBot = yG - p(bu.groundGap);
  const yTop = yG - p(bu.total);
  const yFloorTop = yBodyBot - p(bu.floor);
  const yCeil = yFloorTop - p(bu.clear);
  const runNS = facadeWidth(modules, "east");
  const fall = p(Math.min((ROOF_FALL_PCT / 100) * runNS, 0.06));
  const ne = northEnd(side);
  const yL = side === "north" || side === "west" ? yTop + fall : yTop;
  const yR = side === "north" || side === "east" ? yTop + fall : yTop;
  const yAt = (x: number) => yL + ((yR - yL) * (x - x0)) / W;
  const fascia = p(bu.roof);
  const steps = entranceSteps(bu);
  const slots = facadeSlots(modules, side);
  const roofSlots = slots.filter((s) => s.roofed);
  const anyRoof = roofSlots.length > 0;
  const pipes = downpipeCount(modules);
  const pipeXs = !anyRoof ? [] : side === "north" ? (pipes === 2 ? [x0 + p(0.15), x0 + W - p(0.15)] : [x0 + W - p(0.15)])
    : side === "west" ? [x0 - p(0.08)] : side === "east" && pipes === 2 ? [x0 + W + p(0.08)] : [];
  const gutterY = yTop + fall;
  const xa = (s: FacadeSlot) => x0 + p(s.u), xb = (s: FacadeSlot) => x0 + p(s.u + MODULE_EXT_M);
  const idx = (m: ModuleConfig) => (horizontal ? m.col - b.minCol : m.row - b.minRow);
  const rect = (x: number, y: number, w: number, h: number, fill: string, key: string, sw = LW.thin) =>
    <rect key={key} x={x} y={y} width={w} height={h} fill={fill} stroke="#000" strokeWidth={sw} />;
  return (
    <g data-open="elevation">
      <Ground x1={x0 - 10} x2={x0 + W + 10} y={yG} />
      <SupportsSide x={x0} yG={yG} n={runCount(Wm)} bu={bu} denom={denom} f={project.foundation} />
      {/* Floor edge of the open modules, behind the wall it meets. */}
      {slots.flatMap((s) => s.front.map((m) => rect(xa(s), yFloorTop, p(MODULE_EXT_M), yBodyBot - yFloorTop, TIMBER.deck, `d${m.row},${m.col}`, LW.mid)))}
      {/* Modules with their own wall on this side: boarded wall with its openings. */}
      {slots.filter((s) => s.wall).map((s) => {
        const m = s.wall!, a = xa(s), z = xb(s);
        const top = Math.max(yAt(a), yAt(z)) + fascia;
        const o: Opening | null = openingOf(m, side, idx(m), Wm, project);
        return (
          <g key={`w${s.u}`}>
            <polygon points={`${a},${yBodyBot} ${z},${yBodyBot} ${z},${yAt(z)} ${a},${yAt(a)}`} fill="#fff" stroke="#000" strokeWidth={LW.cut} />
            <Boards x={a} y={top} w={z - a} h={yBodyBot - top} step={p(0.12)} />
            {o && <OpeningView o={o} x0={x0} yFloorTop={yFloorTop} denom={denom} />}
            {o?.kind === "door" && !s.front.length && steps.treads.map((lv, k) => (
              <rect key={k} x={x0 + p(o.x - steps.extraWidth / 2)} y={yFloorTop - p(lv)} width={p(o.width + steps.extraWidth)} height={yG - (yFloorTop - p(lv))}
                fill="#F1E3CB" stroke="#000" strokeWidth={LW.mid} />
            ))}
          </g>
        );
      })}
      {/* Open modules under a roof: the frame of the open side. */}
      {slots.flatMap((s) => s.front.map((m) => {
        const c = cells.get(cellKey(m.row, m.col))!, a = xa(s);
        const [left, right] = ENDS[side].map((e) => !blocks(c.look[e]));
        const at = (d: number) => a + p(d);
        const post0 = FRAME_AT_M, post1 = FRAME_AT_M + POST_M, side1 = post1 + FRAME_SIDE_M;
        const portal = c.cover === "posts" && c.look[side] === "portal";
        return (
          <g key={`o${m.row},${m.col}`}>
            {portal && (
              <g data-testid="open-portal">
                {rect(at(side1), yCeil, p(MODULE_EXT_M - 2 * side1), p(FRAME_BEAM_M), TIMBER.beam, "beam")}
                {left && rect(at(post0), yCeil, p(POST_M), p(bu.clear), TIMBER.post, "pl", LW.mid)}
                {left && rect(at(post1), yCeil + p(FRAME_BEAM_M), p(FRAME_SIDE_M), p(bu.clear - FRAME_BEAM_M), TIMBER.side, "sl")}
                {right && rect(at(MODULE_EXT_M - post1), yCeil, p(POST_M), p(bu.clear), TIMBER.post, "pr", LW.mid)}
                {right && rect(at(MODULE_EXT_M - side1), yCeil + p(FRAME_BEAM_M), p(FRAME_SIDE_M), p(bu.clear - FRAME_BEAM_M), TIMBER.side, "sr")}
              </g>
            )}
          </g>
        );
      }))}
      {/* Roof edge only over the modules with a roof. */}
      {roofSlots.map((s) => {
        const a = xa(s), z = xb(s);
        return <polygon key={`f${s.u}`} points={`${a - 0.3},${yAt(a)} ${z + 0.3},${yAt(z)} ${z + 0.3},${yAt(z) + fascia} ${a - 0.3},${yAt(a) + fascia}`} fill="#6B6B6B" stroke="#000" strokeWidth={LW.mid} />;
      })}
      {ne === "all" && roofSlots.map((s) => (
        <rect key={`g${s.u}`} x={xa(s) - p(0.05)} y={gutterY} width={xb(s) - xa(s) + p(0.1)} height={p(0.11)} fill="#9A9A9A" stroke="#000" strokeWidth={LW.mid} />
      ))}
      {anyRoof && (ne === "left" || ne === "right") && (
        <circle cx={ne === "left" ? x0 - p(0.08) : x0 + W + p(0.08)} cy={gutterY + p(0.06)} r={p(0.0625)} fill="#9A9A9A" stroke="#000" strokeWidth={LW.mid} />
      )}
      {pipeXs.map((x, i) => (
        <g key={`p${i}`}>
          <rect x={x - p(0.04)} y={gutterY + p(0.11)} width={p(0.08)} height={yG - p(0.15) - gutterY - p(0.11)} fill="#B5B5B5" stroke="#000" strokeWidth={LW.thin} />
          <rect x={x - p(0.06)} y={yG - p(0.15)} width={p(0.12)} height={p(0.13)} fill="#B5B5B5" stroke="#000" strokeWidth={LW.thin} />
        </g>
      ))}
      <DimV x={x0 - 7} y1={anyRoof ? Math.min(yL, yR) : yFloorTop} y2={yG} cm={(anyRoof ? bu.total : bu.groundGap + bu.floor) * 100} />
      <DimH x1={x0} x2={x0 + W} y={yG + 7} cm={Wm * 100} />
      {anyRoof && <Level x={x0 + W + 6} y={yR} value={Math.round((bu.topLevel - (yR - yTop) * denom / 1000) * 100) / 100} />}
      <Level x={x0 + W + 6} y={yFloorTop} value={0} />
      <Level x={x0 + W + 6} y={yG} value={bu.groundLevel} />
      <Caption x={cx} y={yG + 18} title={`FAȚADA ${SIDE_RO[side].toUpperCase()}`} scale={`1:${denom}`} />
    </g>
  );
}
