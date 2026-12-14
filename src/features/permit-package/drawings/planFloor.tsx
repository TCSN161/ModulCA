/**
 * 5.27 — A-01 PLAN PARTER drawn for the package (architect feedback A3, A6,
 * A7, A8, A9): walls by layers (sandwich, layers.ts) that turn at the corners,
 * the timber posts and frames inside them (structure.tsx), openings with frames,
 * door swing and exterior casing, entrance step, dimension chains (overall,
 * openings, interior + wall), axes, section line A-A, north arrow. Furniture
 * comes from the app layout preset (getModuleLayout), not from the app plan
 * drawing, so the app itself is unchanged. DOM SVG in A3 paper mm.
 */
import { getModuleLayout } from "@/features/design/layoutRotation";
import { ANNEX_TYPES } from "@/features/design/annex/annexTypes";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { roNum } from "../conformity";
import { lowHeightWarningRo } from "../lowHeight";
import { SUNK_PLAN } from "../sunkBase";
import { MODULE_EXT_M, MODULE_INT_M } from "../projectData";
import type { PackageLevel, ProjectData } from "../types";
import { buildUp, doorOffset, entranceSteps, gridBox, moduleXY, paper, PITCH_M, sectionCut, spanM, WALL_M } from "./geometry";
import { axisPositions, planSides, sharedSpan, wallBreaks, type PlanSides } from "./sharedPlan";
import { hingeAtLowEnd, resolveDoor } from "@/features/design/door";
import { bandLinesRo, SHARED_FACE_M, SHARED_WALL_BANDS, wallBandsFit } from "./layers";
import { framePosts, frameSpan, TimberMark, wallEnd, WallLayers, wallTimbers } from "./structure";
import { FURNITURE_RO } from "./roLabels";
import { AREA, Caption, DimH, DimV, FS, levelRo, LW } from "./svgKit";

const SIDES: WallSide[] = ["north", "south", "east", "west"];
const FRAME = 0.06; // door / window frame (toc), m
const CASING = 0.06; // exterior casing (ancadrament) width, m

/** 5.29: hinge end and swing from the module's door data (door.ts), same as the app. */
export interface PlanOpening { side: WallSide; kind: "door" | "window"; a: number; w: number; hingeAtStart: boolean; inward: boolean }

/** Openings of one module in its own frame: `a` from the west / north end of the wall, m. */
export function moduleOpenings(m: ModuleConfig): PlanOpening[] {
  const out: PlanOpening[] = [];
  for (const side of SIDES) {
    const wt = m.wallConfigs?.[side];
    if (wt !== "door" && wt !== "window") continue;
    const w = wt === "door" ? 0.9 : 1.2;
    const door = wt === "door" ? resolveDoor(m, side) : null;
    const c = MODULE_EXT_M / 2 + (door ? doorOffset(m, side) : 0);
    out.push({
      side, kind: wt, a: Math.round((c - w / 2) * 100) / 100, w,
      hingeAtStart: door ? hingeAtLowEnd(side, door.hinge) : true,
      inward: door?.swing !== "out",
    });
  }
  return out;
}

type Pt = [number, number];

/** Paper point on a wall: s along it (from the west / north end), d inwards from the outer face, m. */
function wallFrame(side: WallSide, mx: number, my: number, P: number, denom: number) {
  const p = (m: number) => paper(m, denom);
  return (s: number, d: number): Pt =>
    side === "north" ? [mx + p(s), my + p(d)]
      : side === "south" ? [mx + p(s), my + P - p(d)]
        : side === "west" ? [mx + p(d), my + p(s)]
          : [mx + P - p(d), my + p(s)];
}

const poly = (pts: Pt[]) => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
const quad = (at: (s: number, d: number) => Pt, s0: number, s1: number, d0: number, d1: number) =>
  poly([at(s0, d0), at(s1, d0), at(s1, d1), at(s0, d1)]);

function OpeningSymbol({ o, at, steps, interior }: { o: PlanOpening; at: (s: number, d: number) => Pt; steps?: ReturnType<typeof entranceSteps>; interior?: boolean }) {
  const t = WALL_M;
  const { a, w } = o;
  const line = (p1: Pt, p2: Pt, sw: number, dash?: string) => (
    <line x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#000" strokeWidth={sw} strokeDasharray={dash} />
  );
  const casing = interior ? null : (
    <g>
      <polygon points={quad(at, a - CASING - 0.01, a - 0.01, -0.025, 0)} fill="#E3C9A1" stroke="#000" strokeWidth={LW.thin} />
      <polygon points={quad(at, a + w + 0.01, a + w + CASING + 0.01, -0.025, 0)} fill="#E3C9A1" stroke="#000" strokeWidth={LW.thin} />
    </g>
  );
  const clear = <polygon points={quad(at, a, a + w, -0.005, t + 0.005)} fill="#fff" stroke="none" />;
  const jambs = <g>{line(at(a, 0), at(a, t), LW.cut)}{line(at(a + w, 0), at(a + w, t), LW.cut)}</g>;
  if (o.kind === "window") {
    return (
      <g>
        {clear}{jambs}{casing}
        <polygon points={quad(at, a, a + w, 0.11, 0.17)} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
        {line(at(a, 0.14), at(a + w, 0.14), LW.thin)}
        {line(at(a, t), at(a + w, t), LW.thin)}
        {!interior && <polygon points={quad(at, a - 0.03, a + w + 0.03, -0.05, 0)} fill="#fff" stroke="#000" strokeWidth={LW.thin} />}
      </g>
    );
  }
  // Door: frame at the wall's middle, leaf open 90° in or out (door data), swing arc, threshold.
  const hs = o.hingeAtStart ? a + FRAME : a + w - FRAME;
  const dir = o.hingeAtStart ? 1 : -1;
  const r = w - 2 * FRAME;
  const d0 = o.inward ? 0.2 : 0.12;
  const nd = o.inward ? 1 : -1; // leaf goes inwards (+d) or outwards (−d)
  const arc: Pt[] = Array.from({ length: 13 }, (_, i) => {
    const th = (Math.PI / 2) * (i / 12);
    return at(hs + dir * r * Math.cos(th), d0 + nd * r * Math.sin(th));
  });
  return (
    <g>
      {clear}{jambs}{casing}
      <polygon points={quad(at, a, a + FRAME, 0.12, d0)} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
      <polygon points={quad(at, a + w - FRAME, a + w, 0.12, d0)} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
      {line(at(a, 0.12), at(a + w, 0.12), LW.thin)}
      {line(at(hs, d0), at(hs, d0 + nd * r), LW.mid)}
      <polyline points={poly(arc)} fill="none" stroke="#000" strokeWidth={LW.thin} />
      {steps && steps.treads.map((_, i) => (
        <polygon key={i} points={quad(at, a - steps.extraWidth / 2, a + w + steps.extraWidth / 2, -(i + 1) * steps.depth, -i * steps.depth)}
          fill="#F1E3CB" stroke="#000" strokeWidth={LW.mid} />
      ))}
    </g>
  );
}

const ENDS: Record<WallSide, [WallSide, WallSide]> = { north: ["west", "east"], south: ["west", "east"], west: ["north", "south"], east: ["north", "south"] };

/** Frame sides and panel uprights of a module's walls (drawn over all the layers, so a neighbour's wall never hides them). */
function ModuleTimbers({ m, mx, my, denom, sides }: { m: ModuleConfig; mx: number; my: number; denom: number; sides: PlanSides }) {
  const ops = moduleOpenings(m);
  return (
    <g>
      {[...sides.ext, ...sides.shared].flatMap((s) => {
        const at = wallFrame(s, mx, my, paper(MODULE_EXT_M, denom), denom);
        return wallTimbers(sides.ext.includes(s) ? wallBandsFit() : SHARED_WALL_BANDS, ...frameSpan(sides, s), ops.filter((o) => o.side === s))
          .map((t, i) => <TimberMark key={`${s}${i}`} at={at} t={t} />);
      })}
    </g>
  );
}

function ModulePlan({ m, mx, my, denom, sides, steps }: {
  m: ModuleConfig; mx: number; my: number; denom: number; sides: PlanSides; steps: ReturnType<typeof entranceSteps>;
}) {
  const p = (v: number) => paper(v, denom);
  const P = p(MODULE_EXT_M);
  const bands = wallBandsFit();
  // 5.33e: exterior walls as before; a shared wall only on its owner (sharedPlan.ts).
  const walls = sides.ext;
  const ops = moduleOpenings(m).filter((o) => walls.includes(o.side));
  const sharedOps = moduleOpenings(m).filter((o) => sides.shared.includes(o.side));
  const { furniture } = getModuleLayout(m);
  const label = ANNEX_TYPES.find((a) => a.roomType === m.moduleType)?.label.ro ?? m.moduleType;
  return (
    <g>
      {furniture.map((f) => {
        const fw = p(f.width), fd = p(f.depth);
        const name = FURNITURE_RO[f.label] ?? f.label;
        return (
          <g key={f.id}>
            <rect x={mx + p(f.x)} y={my + p(f.z)} width={fw} height={fd} fill="none" stroke="#666" strokeWidth={LW.thin} />
            {fw > 8 && fd > 4 && (
              <text x={mx + p(f.x) + fw / 2} y={my + p(f.z) + fd / 2 + 0.7} fontSize={Math.min(FS.small, fw / 6)} textAnchor="middle" fill="#555">{name}</text>
            )}
          </g>
        );
      })}
      {walls.map((s) => {
        const [a, b] = ENDS[s];
        return <WallLayers key={s} at={wallFrame(s, mx, my, P, denom)} from={0} to={MODULE_EXT_M} bands={bands} start={wallEnd(sides, a)} end={wallEnd(sides, b)} />;
      })}
      {sides.shared.map((s) => {
        const [a, c] = sharedSpan(sides, s);
        return <WallLayers key={s} at={wallFrame(s, mx, my, P, denom)} from={a} to={c} bands={SHARED_WALL_BANDS} start="open" end="open" />;
      })}
      {/* Open joint (same room, no wall): the grid axis, dashed. */}
      {sides.open.map((s) => {
        const at = wallFrame(s, mx, my, P, denom);
        const [x1, y1] = at(0, WALL_M / 2), [x2, y2] = at(MODULE_EXT_M, WALL_M / 2);
        return <line key={s} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth={LW.thin} strokeDasharray="3 1.5" />;
      })}
      {ops.map((o, i) => (
        <OpeningSymbol key={i} o={o} at={wallFrame(o.side, mx, my, P, denom)} steps={o.kind === "door" ? steps : undefined} />
      ))}
      {sharedOps.map((o, i) => <OpeningSymbol key={`s${i}`} o={o} at={wallFrame(o.side, mx, my, P, denom)} interior />)}
      <text x={mx + p(1.6)} y={my + p(2.12)} fontSize={FS.normal} fontWeight="bold" textAnchor="middle">{label.toUpperCase()}</text>
      <text x={mx + p(1.6)} y={my + p(2.12) + 3.4} fontSize={FS.small} textAnchor="middle">{`S.u. ${roNum(MODULE_INT_M * MODULE_INT_M)} m² · ±0,00`}</text>
    </g>
  );
}

/** Dimension breakpoints along one outer side, in footprint metres (from west / north). */
function sideChain(modules: ModuleConfig[], side: WallSide): number[] {
  const b = gridBox(modules);
  const horizontal = side === "north" || side === "south";
  const n = horizontal ? b.maxCol - b.minCol + 1 : b.maxRow - b.minRow + 1;
  // Walls (25 cm, ONE between two modules, 5.33e) + rooms + opening edges: "25 | 10 | 90 | 150 | 25".
  const pts = new Set<number>(wallBreaks(n));
  const edge = (m: ModuleConfig) =>
    side === "north" ? m.row === b.minRow : side === "south" ? m.row === b.maxRow : side === "west" ? m.col === b.minCol : m.col === b.maxCol;
  for (const m of modules.filter(edge)) {
    const base = horizontal ? moduleXY(m, b).x : moduleXY(m, b).y;
    for (const o of moduleOpenings(m).filter((x) => x.side === side)) {
      pts.add(Math.round((base + o.a) * 100) / 100);
      pts.add(Math.round((base + o.a + o.w) * 100) / 100);
    }
  }
  return [...pts].sort((x, y) => x - y);
}

function Chain({ pts, at, horizontal, denom, o }: { pts: number[]; at: number; horizontal: boolean; denom: number; o: number }) {
  const p = (v: number) => paper(v, denom);
  return (
    <g>
      {pts.slice(1).map((v, i) => horizontal
        ? <DimH key={i} x1={o + p(pts[i])} x2={o + p(v)} y={at} cm={(v - pts[i]) * 100} />
        : <DimV key={i} x={at} y1={o + p(pts[i])} y2={o + p(v)} cm={(v - pts[i]) * 100} />)}
    </g>
  );
}

function Axes({ ox, oy, cols, rows, denom }: { ox: number; oy: number; cols: number; rows: number; denom: number }) {
  const p = (v: number) => paper(v, denom);
  return (
    <g>
      {axisPositions(cols).map((v, i) => {
        const x = ox + p(v);
        return (
          <g key={`c${i}`}>
            <line x1={x} y1={oy - 25} x2={x} y2={oy} stroke="#000" strokeWidth={LW.thin} strokeDasharray="4 1 0.6 1" />
            <circle cx={x} cy={oy - 28.5} r={3.5} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
            <text x={x} y={oy - 27.5} fontSize={FS.normal} textAnchor="middle" fontWeight="bold">{String.fromCharCode(65 + i)}</text>
          </g>
        );
      })}
      {axisPositions(rows).map((v, i) => {
        const y = oy + p(v);
        return (
          <g key={`r${i}`}>
            <line x1={ox - 25} y1={y} x2={ox} y2={y} stroke="#000" strokeWidth={LW.thin} strokeDasharray="4 1 0.6 1" />
            <circle cx={ox - 28.5} cy={y} r={3.5} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
            <text x={ox - 28.5} y={y + 1} fontSize={FS.normal} textAnchor="middle" fontWeight="bold">{String(i + 1)}</text>
          </g>
        );
      })}
    </g>
  );
}

function NorthArrow({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={5} fill="none" stroke="#000" strokeWidth={LW.mid} />
      <polygon points={`${x},${y - 5} ${x - 2},${y + 3} ${x},${y + 1.5} ${x + 2},${y + 3}`} fill="#000" />
      <text x={x} y={y - 6.5} fontSize={FS.normal} fontWeight="bold" textAnchor="middle">N</text>
    </g>
  );
}

/** Section line A-A (north–south, looking west): dash-dot line, arrows pointing west, letters. */
function SectionLine({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  const head = (y: number) => (
    <g>
      <line x1={x} y1={y} x2={x - 6} y2={y} stroke="#000" strokeWidth={LW.cut} />
      <polygon points={`${x - 7.5},${y} ${x - 5},${y - 1.4} ${x - 5},${y + 1.4}`} fill="#000" />
      <text x={x + 1.2} y={y + 1.2} fontSize={FS.title} fontWeight="bold">A</text>
    </g>
  );
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2} stroke="#000" strokeWidth={LW.mid} strokeDasharray="6 1.5 1 1.5" />
      {head(y1)}{head(y2)}
    </g>
  );
}

function Notes({ x, y, lines, bold = [0] }: { x: number; y: number; lines: string[]; bold?: number[] }) {
  return (
    <g>
      {lines.map((l, i) => (
        <text key={i} x={x} y={y + i * 3.4} fontSize={FS.small} fontWeight={bold.includes(i) ? "bold" : undefined}>{l}</text>
      ))}
    </g>
  );
}

/** 5.33e: the shared-wall note on a multi-module plan (short lines: right column). */
export function sharedNoteRo(): string[] {
  const f = roNum(SHARED_FACE_M * 100, 1);
  return [
    "",
    "Perete comun între module 25 cm (unul singur),",
    `simetric față de ax: ${f} panou + finisaj | 10 cadru C24`,
    `pe ax | ${f} panou + finisaj; fără placare exterioară.`,
    `Pas între module ${roNum(PITCH_M)} m: L = N × ${roNum(PITCH_M)} + ${roNum(WALL_M)} m.`,
  ];
}

/** Lines of at most 62 characters: the column left of the plan. */
function splitNote(t: string): string[] {
  const out = [""];
  for (const w of t.split(" ")) {
    const last = out[out.length - 1];
    if (last && last.length + 1 + w.length > 62) out.push(w);
    else out[out.length - 1] = last ? `${last} ${w}` : w;
  }
  return out;
}

export function FloorPlanSheet({ modules, project, denom, level }: { modules: ModuleConfig[]; project: ProjectData; denom: number; level?: PackageLevel }) {
  const p = (v: number) => paper(v, denom);
  const b = gridBox(modules);
  const cols = b.maxCol - b.minCol + 1, rows = b.maxRow - b.minRow + 1;
  const Wm = spanM(cols), Hm = spanM(rows);
  const W = p(Wm), H = p(Hm);
  const ox = AREA.cx - 25 - W / 2, oy = AREA.cy - 8 - H / 2;
  const sides = planSides(modules);
  const posts = framePosts(modules);
  const steps = entranceSteps(buildUp(project));
  const stepOut = p(steps.treads.length * steps.depth);
  const doorOn = (s: WallSide) => modules.some((m) => moduleOpenings(m).some((o) => o.side === s && o.kind === "door"));
  const out = (s: WallSide) => (doorOn(s) ? stepOut : 0);
  const chains = {
    north: sideChain(modules, "north"), south: sideChain(modules, "south"),
    west: sideChain(modules, "west"), east: sideChain(modules, "east"),
  };
  const cut = sectionCut(modules);
  const t = WALL_M, P = MODULE_EXT_M;
  return (
    <g>
      <Axes ox={ox} oy={oy} cols={cols} rows={rows} denom={denom} />
      {modules.map((m) => {
        const o = moduleXY(m, b);
        const mx = ox + p(o.x), my = oy + p(o.y);
        return (
          <g key={`${m.row},${m.col}`}>
            <ModulePlan m={m} mx={mx} my={my} denom={denom} sides={sides.get(`${m.row},${m.col}`)!} steps={steps} />
            {/* Interior clear dimensions (A6). */}
            <DimH x1={mx + p(t)} x2={mx + p(P - t)} y={my + p(1.86)} cm={(P - 2 * t) * 100} />
            <DimV x={mx + p(2.6)} y1={my + p(t)} y2={my + p(P - t)} cm={(P - 2 * t) * 100} />
          </g>
        );
      })}
      {modules.map((m) => {
        const o = moduleXY(m, b);
        return <ModuleTimbers key={`t${m.row},${m.col}`} m={m} mx={ox + p(o.x)} my={oy + p(o.y)} denom={denom} sides={sides.get(`${m.row},${m.col}`)!} />;
      })}
      {posts.map((q, i) => (
        <TimberMark key={`post${i}`} at={(s, d) => [ox + p(q.x + s), oy + p(q.y + d)]} t={{ s0: -0.05, s1: 0.05, d0: -0.05, d1: 0.05, kind: "post" }} />
      ))}
      {/* Outer chains: openings + overall (A6). */}
      {<Chain pts={chains.north} at={oy - 8} horizontal denom={denom} o={ox} />}
      <DimH x1={ox} x2={ox + W} y={oy - 15} cm={Wm * 100} />
      {<Chain pts={chains.south} at={oy + H + out("south") + 8} horizontal denom={denom} o={ox} />}
      <DimH x1={ox} x2={ox + W} y={oy + H + out("south") + 15} cm={Wm * 100} />
      {<Chain pts={chains.west} at={ox - 8} horizontal={false} denom={denom} o={oy} />}
      <DimV x={ox - 15} y1={oy} y2={oy + H} cm={Hm * 100} />
      {<Chain pts={chains.east} at={ox + W + 9} horizontal={false} denom={denom} o={oy} />}
      <DimV x={ox + W + 17} y1={oy} y2={oy + H} cm={Hm * 100} />
      {doorOn("south") && steps.treads.map((lv, i) => (
        <text key={i} x={ox + W + 3} y={oy + H + p((i + 0.6) * steps.depth)} fontSize={FS.small}>{`treaptă ${levelRo(lv)}`}</text>
      ))}
      {doorOn("south") && <text x={ox + W + 2} y={oy + H + stepOut + 4} fontSize={FS.small}>{`teren ${levelRo(buildUp(project).groundLevel)}`}</text>}
      <SectionLine x={ox + p(cut.x)} y1={oy - 6} y2={oy + H + out("south") + 4} />
      <NorthArrow x={AREA.x + AREA.w - 12} y={AREA.y + 14} />
      <Caption x={ox + W / 2} y={oy + H + out("south") + 30} title="PLAN PARTER" scale={`1:${denom}`} />
      <Notes x={AREA.x + 2} y={AREA.y + 140} lines={[
        "Suprafețe",
        `Suprafață construită: ${roNum(project.builtAreaM2)} m²`,
        `Suprafață utilă: ${roNum(project.usableAreaM2)} m²`,
        `Funcțiune: ${project.useRo}`,
        "Cote în cm; ±0,00 = pardoseala finită; mobilierul este orientativ.",
        buildUp(project).sunk
          ? `Modul jos îngropat: teren natural la ${levelRo(buildUp(project).groundLevel)}; fără treaptă, grătar de ${Math.round(SUNK_PLAN.grating * 100)} cm la ușă (A-07).`
          : `Treaptă de intrare: ${steps.risers} contratrepte de ${roNum(steps.riser * 100, 0)} cm (teren ${levelRo(buildUp(project).groundLevel)}).`,
        ...(lowHeightWarningRo(project) ? ["", ...splitNote(lowHeightWarningRo(project)!)] : []),
      ]} />
      <Notes x={300} y={AREA.y + 34} bold={[0, 1]} lines={[
        "Perete exterior 25 cm (sandviș)",
        "din exterior spre interior:",
        ...bandLinesRo(wallBandsFit()),
        "panou exterior = șipci + fibră de lemn; cadru C24 10 cm",
        "cu vată minerală; panou interior subțire + finisaj.",
        "Structura: stâlpi 10×10 la colțuri și noduri, cadre cu",
        "laturi 5×10 între stâlpi, montanți 5 și 10 cm pe panouri.",
        ...(level === "P0" || level === "P1" ? [] : ["Detalii 1:5: planșele A-08 și A-09."]),
        "Alcătuire orientativă (R10), de confirmat de inginer.",
        ...(modules.length > 1 ? sharedNoteRo() : []),
      ]} />
    </g>
  );
}
