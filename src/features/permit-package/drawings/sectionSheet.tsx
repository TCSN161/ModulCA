/**
 * 5.27 — A-03 SECȚIUNE A-A (architect feedback A4, A5, A9): north–south
 * section looking west, through the south door. Floor, walls and roof drawn
 * by layers (layers.ts) with a legend per element; the roof falls 1,5–2 %
 * to a gutter on the north edge with a downpipe; entrance step outside the
 * door. Heights unchanged (buildUp, decision B1 pending): the roof keeps
 * 0,20 m at its high (south) edge, so the maximum stays 2,50 m.
 * 5.28: the sunk low module shows its drained gravel dish (sunkBaseSide.tsx)
 * with the levels vs the natural ground (TN) and the door grating; no step.
 */
import { heightSpec } from "@/features/design/annex/moduleHeight";
import type { ModuleConfig } from "@/features/design/store";
import { roNum } from "../conformity";
import { MODULE_EXT_M } from "../projectData";
import { buildUp, entranceSteps, gridBox, paper, PITCH_M, sectionCut, spanM, supportLine, WALL_M, type BuildUp } from "./geometry";
import { bandLinesRo, FLOOR_BANDS, ROOF_FALL_PCT, roofBandsFit, SHARED_WALL_BANDS, wallBandsFit } from "./layers";
import { planSides } from "./sharedPlan";
import { LayeredRect, SlopedBands } from "./layerKit";
import { moduleOpenings } from "./planFloor";
import type { SheetProps } from "./planSheets";
import { FRAME_AT_M, FRAME_BEAM_M, FRAME_SIDE_M, POST_M, TimberMark, bandsWithFrameAt, frameLines, wallFrameOf, type Timber } from "./structure";
import { AREA, Caption, DimV, FS, Ground, Level, levelRo, LW } from "./svgKit";
import { SupportsSide } from "./supportsSide";
import { LevelTN, SunkBaseSide, SunkLevels } from "./sunkBaseSide";
import { SUNK_LEVELS, SUNK_PLAN } from "../sunkBase";
import { cellKey } from "@/features/design/houseWalls";
import { hasOpenModules, insulationLineRo, openCells, openModulesRo } from "./openModules";
import { OpenSides } from "./sectionOpen";

/** Solid parts of a wall cut at `u` (m along the wall): [from, to] above the floor, m. */
function wallSolid(m: ModuleConfig | undefined, side: "north" | "south", cutLocal: number, bu: BuildUp, head: { door: number; window: number }) {
  const op = m && moduleOpenings(m).find((o) => o.side === side && cutLocal > o.a && cutLocal < o.a + o.w);
  if (!op) return { parts: [[0, bu.clear]] as [number, number][], op: undefined };
  if (op.kind === "door") return { parts: [[head.door, bu.clear]] as [number, number][], op };
  const sill = Math.max(0.6, head.window - 1.0);
  return { parts: [[0, sill], [head.window, bu.clear]] as [number, number][], op: { ...op, sill } };
}

function Legend({ x, y, title, lines }: { x: number; y: number; title: string; lines: string[] }) {
  return (
    <g>
      <text x={x} y={y} fontSize={FS.small} fontWeight="bold">{title}</text>
      {lines.map((l, i) => <text key={i} x={x} y={y + 3.2 * (i + 1)} fontSize={FS.small}>{l}</text>)}
    </g>
  );
}

function Leader({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return (
    <g>
      <circle cx={x1} cy={y1} r={0.45} fill="#000" />
      <polyline points={`${x1},${y1} ${x2 - 3},${y2} ${x2},${y2}`} fill="none" stroke="#000" strokeWidth={LW.thin} />
    </g>
  );
}

/** 1.08: beams cut in one wall line: frame top / bottom, rails at an opening, edge beams of the floor. */
function WallBeams({ x, y, parts, clear, f0 }: {
  x: (d: number) => number; y: (z: number) => number; parts: [number, number][]; clear: number; f0: number;
}) {
  const joist = FLOOR_BANDS.findIndex((b) => b.kind === "joist");
  const above = FLOOR_BANDS.slice(0, joist).reduce((s, b) => s + b.m, 0);
  const list: [number, number][] = [[-above - FLOOR_BANDS[joist].m, -above]];
  for (const [a, c] of parts) {
    const h = (v: number) => Math.min(v, c - a);
    list.push([c - h(c >= clear ? FRAME_BEAM_M : FRAME_SIDE_M), c]);
    if (c - a > 2 * FRAME_BEAM_M) list.push([a, a + (a <= 0 ? FRAME_BEAM_M : FRAME_SIDE_M)]);
  }
  return (
    <g>
      {list.map(([a, c], i) => {
        const t: Timber = { s0: a, s1: c, d0: f0, d1: f0 + POST_M, kind: "frame" };
        return <TimberMark key={i} at={(s, d) => [x(d), y(s)]} t={t} />;
      })}
    </g>
  );
}

export function SectionSheet({ modules, project, denom }: SheetProps) {
  const p = (m: number) => paper(m, denom);
  const bu = buildUp(project);
  const b = gridBox(modules);
  const cut = sectionCut(modules);
  const colMods = modules.filter((m) => m.col - b.minCol === cut.col).sort((a, c) => c.row - a.row); // south first
  const n = b.maxRow - b.minRow + 1;
  const L = spanM(n); // 5.33e: n × 2.75 + 0.25
  const W = p(L);
  const x0 = AREA.cx - 40 - W / 2;
  const yG = AREA.cy + p(bu.total) / 2 + (bu.sunk ? -10 : 4);
  const yFloorBot = yG - p(bu.groundGap);
  const yFloorTop = yFloorBot - p(bu.floor);
  const yCeil = yFloorTop - p(bu.clear);
  const t = p(WALL_M);
  const cutLocal = cut.x - cut.col * PITCH_M;
  const hs = heightSpec(project.heightVariant);
  const head = { door: hs.doorM, window: hs.windowTopM };
  const south = colMods.find((m) => m.row === b.maxRow);
  const north = colMods.find((m) => m.row === b.minRow);
  // 1.08: with gazebos / terraces each module of the cut column draws its own north / south side.
  const open = hasOpenModules(modules);
  const cells = openCells(modules);
  const fromNorth = (m: ModuleConfig) => (m.row - b.minRow) * PITCH_M;
  const edgeS = (m: ModuleConfig) => x0 + W - p(fromNorth(m) + MODULE_EXT_M), edgeN = (m: ModuleConfig) => x0 + W - p(fromNorth(m));
  const ends = open
    ? colMods.flatMap((m) => (["south", "north"] as const).filter((s) => planSides(modules).get(cellKey(m.row, m.col))!.ext.includes(s)).map((s) => {
      const outside = !colMods.some((o) => o.row === m.row + (s === "south" ? 1 : -1));
      return s === "south"
        ? { side: s, edge: edgeS(m), outside, ...wallSolid(m, s, cutLocal, bu, head) }
        : { side: s, edge: edgeN(m), outside, ...wallSolid(m, s, MODULE_EXT_M - cutLocal, bu, head) };
    }))
    : [{ side: "south" as const, edge: x0, outside: true, ...wallSolid(south, "south", cutLocal, bu, head) },
      { side: "north" as const, edge: x0 + W, outside: true, ...wallSolid(north, "north", MODULE_EXT_M - cutLocal, bu, head) }];
  // Roof only over the modules that have one (a terrace without a roof is only its floor).
  const roofed = open ? colMods.filter((m) => cells.get(cellKey(m.row, m.col))!.cover !== "deck") : colMods;
  const hasRoofHere = roofed.length > 0;
  const rx0 = open && hasRoofHere ? edgeS(roofed[0]) : x0;
  const rW = open && hasRoofHere ? edgeN(roofed[roofed.length - 1]) - rx0 : W;
  const rL = open ? (rW * denom) / 1000 : L;
  // Roof: 0,20 m at the high (south) edge; the fall comes out of the joist zone (firrings).
  const roof = roofBandsFit(bu.roof);
  const fall = Math.min((ROOF_FALL_PCT / 100) * rL, roof[0].m * 0.5);
  const pct = roNum((fall / rL) * 100, 1);
  const rb = roof.map((x) => ({ t: p(x.m), b: x }));
  const yTopL = yCeil - p(bu.roof);
  const yTopR = yTopL + p(fall);
  const steps = entranceSteps(bu);
  const walls = wallBandsFit();
  const gx = rx0 + rW + p(0.08); // gutter centre
  const gr = p(0.0625);
  const arc = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI * (i / 8);
    return `${(gx + gr * Math.cos(a)).toFixed(2)},${(yTopR + p(0.02) + gr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  const below = bu.sunk ? p(-SUNK_LEVELS.dishBottom) + 2 : project.foundation === "screw-piles" ? p(1.2) : 2;
  const capGap = bu.sunk ? { dir: 3, cap: 10 } : { dir: 5, cap: 14 };
  const supportsX = supportLine(n).map((d) => x0 + p(d));
  // 5.33e: shared walls between the rows of the cut column, drawn once (owner's openings), symmetric bands.
  const sides = planSides(modules);
  const lines = frameLines(modules);
  const sharedCuts = colMods.flatMap((m) => {
    const ps = sides.get(`${m.row},${m.col}`)!;
    return (["north", "south"] as const).filter((s) => ps.shared.includes(s)).map((s) => {
      const fromNorth = (m.row - b.minRow) * PITCH_M + (s === "north" ? 0 : MODULE_EXT_M - WALL_M);
      const at = wallFrameOf(lines, m, b, s).at; // from the wall's outer face; the drawing runs south → north
      const f0 = s === "south" ? at : WALL_M - at - POST_M;
      return { x: x0 + W - p(fromNorth) - t, f0, ...wallSolid(m, s, s === "south" ? cutLocal : MODULE_EXT_M - cutLocal, bu, head) };
    });
  });
  const lx = Math.min(300, x0 + W + 38);
  const lastEnd = ends[ends.length - 1];
  const wallTip = lastEnd ? (lastEnd.side === "south" ? lastEnd.edge + t / 2 : lastEnd.edge - t / 2) : sharedCuts.length ? sharedCuts[0].x + t / 2 : null;
  return (
    <g>
      {bu.sunk ? (
        <g>
          <SunkBaseSide x0={x0} W={W} yG={yG} denom={denom} cut supportsX={supportsX} doorLeft={ends.some((e) => e.side === "south" && e.edge === x0 && e.op?.kind === "door")} />
          <SunkLevels x={x0 + W + p(SUNK_PLAN.overhang) + 5} yG={yG} denom={denom} />
          <LevelTN x={x0 + p(1.3)} y={yTopL} value={SUNK_LEVELS.roofTop} />
        </g>
      ) : (
        <g>
          <Ground x1={x0 - 25} x2={x0 + W + 20} y={yG} />
          <SupportsSide x={x0} yG={yG} n={n} bu={bu} denom={denom} f={project.foundation} />
        </g>
      )}
      {/* Floor cassette, full footprint (bands bottom → top). */}
      <LayeredRect x={x0} y={yFloorTop} w={W} h={yFloorBot - yFloorTop} bands={[...FLOOR_BANDS].reverse()} outside="bottom" />
      {/* South wall (left), north wall (right): sandwich bands, cut at the door / window. */}
      {ends.flatMap((e, k) => e.parts.map(([a, c], i) => (
        <LayeredRect key={`e${k}-${i}`} x={e.side === "south" ? e.edge : e.edge - t} y={yFloorTop - p(c)} w={t} h={p(c - a)} bands={walls} outside={e.side === "south" ? "left" : "right"} />
      )))}
      {sharedCuts.flatMap((c, k) => c.parts.map(([a, z], i) => (
        <LayeredRect key={`c${k}-${i}`} x={c.x} y={yFloorTop - p(z)} w={t} h={p(z - a)} bands={bandsWithFrameAt(SHARED_WALL_BANDS, c.f0)} outside="left" />
      )))}
      {[
        ...ends.map((e) => ({ x: (d: number) => (e.side === "south" ? e.edge + p(d) : e.edge - p(d)), parts: e.parts, f0: FRAME_AT_M })),
        ...sharedCuts.map((c) => ({ x: (d: number) => c.x + p(d), parts: c.parts, f0: c.f0 })),
      ].map((w, i) => <WallBeams key={`b${i}`} {...w} y={(z) => yFloorTop - p(z)} clear={bu.clear} />)}
      {ends.filter((e) => e.side === "south" && e.op?.kind === "door").map((e) => (
        <g key={`d${e.edge}`}>
          <rect x={e.edge + p(0.12)} y={yFloorTop - p(head.door)} width={p(0.06)} height={p(head.door)} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
          <rect x={e.edge + p(0.1)} y={yFloorTop - p(0.02)} width={p(0.12)} height={p(0.02)} fill="#888" stroke="#000" strokeWidth={LW.thin} />
          <rect x={e.edge - p(0.02)} y={yFloorTop - p(head.door) - p(0.06)} width={p(0.02)} height={p(0.06)} fill="#E3C9A1" stroke="#000" strokeWidth={LW.thin} />
          {e.outside && steps.treads.map((lv, i) => (
            <rect key={i} x={e.edge - p((i + 1) * steps.depth)} y={yFloorTop - p(lv)} width={p(steps.depth)} height={yG - (yFloorTop - p(lv))} fill="#F1E3CB" stroke="#000" strokeWidth={LW.mid} />
          ))}
          {e.outside && steps.treads.map((lv, i) => <Level key={`l${i}`} x={e.edge - p((i + 0.5) * steps.depth)} y={yFloorTop - p(lv)} value={lv} />)}
        </g>
      ))}
      {ends.map((e) => e.side === "north" && e.op?.kind === "window" && (
        <rect key={`w${e.edge}`} x={e.edge - p(0.17)} y={yFloorTop - p(head.window)} width={p(0.06)} height={p(head.window - ((e.op as { sill?: number }).sill ?? 0))} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
      ))}
      {open && <OpenSides cells={colMods.map((m) => cells.get(cellKey(m.row, m.col))!)} edgeS={edgeS} edgeN={edgeN} p={p} yFloorTop={yFloorTop} clear={bu.clear} />}
      {hasRoofHere && (
        <>
          {/* Roof laid to falls, high at the south. */}
          <SlopedBands x0={rx0} x1={rx0 + rW} yBottom={yCeil} bands={rb} firstLeft={rb[0].t} firstRight={rb[0].t - p(fall)} />
          {[[FRAME_AT_M, rb[0].t], [rL - FRAME_AT_M - POST_M, rb[0].t - p(fall)]].map(([d, h], i) => (
            <TimberMark key={`r${i}`} at={(s, k) => [rx0 + p(k), yCeil - s]} t={{ s0: 0, s1: h, d0: d, d1: d + POST_M, kind: "frame" }} />
          ))}
          <polygon points={`${rx0},${yCeil} ${rx0 + rW},${yCeil} ${rx0 + rW},${yTopR} ${rx0},${yTopL}`} fill="none" stroke="#000" strokeWidth={LW.cut} />
          <polyline points={`${rx0 - p(0.03)},${yTopL + p(0.06)} ${rx0 - p(0.03)},${yTopL - 0.2} ${rx0 + p(0.1)},${yTopL - 0.2}`} fill="none" stroke="#000" strokeWidth={LW.mid} />
          {/* Gutter + downpipe on the north edge (A5). */}
          <polyline points={arc} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
          <line x1={rx0 + rW} y1={yTopR} x2={gx + gr} y2={yTopR + p(0.02)} stroke="#000" strokeWidth={LW.mid} />
          <rect x={gx - p(0.04)} y={yTopR + p(0.02) + gr} width={p(0.08)} height={yG - p(0.12) - (yTopR + p(0.02) + gr)} fill="#fff" stroke="#000" strokeWidth={LW.thin} />
          <polyline points={`${gx - p(0.04)},${yG - p(0.12)} ${gx + p(0.1)},${yG - p(0.02)} ${gx + p(0.2)},${yG - p(0.02)}`} fill="none" stroke="#000" strokeWidth={LW.mid} />
          <rect x={gx} y={yG - p(0.02)} width={p(0.4)} height={p(0.02)} fill="#bbb" stroke="#000" strokeWidth={LW.thin} />
          {/* Fall arrow on the roof. */}
          <line x1={rx0 + rW * 0.3} y1={yTopL - 4} x2={rx0 + rW * 0.7} y2={yTopL - 4 + (yTopR - yTopL) * 0.4} stroke="#000" strokeWidth={LW.mid} />
          <polygon points={`${rx0 + rW * 0.7 + 1.5},${yTopL - 4 + (yTopR - yTopL) * 0.4} ${rx0 + rW * 0.7 - 1},${yTopL - 5.2} ${rx0 + rW * 0.7 - 1},${yTopL - 2.8}`} fill="#000" />
          <text x={rx0 + rW * 0.3} y={yTopL - 6} fontSize={FS.small}>{`pantă ${pct} % spre jgheab (nord)`}</text>
        </>
      )}
      {/* Dimensions and levels. */}
      <DimV x={x0 - 24} y1={yTopL} y2={yCeil} cm={bu.roof * 100} />
      <DimV x={x0 - 24} y1={yCeil} y2={yFloorTop} cm={bu.clear * 100} />
      <DimV x={x0 - 24} y1={yFloorTop} y2={yFloorBot} cm={bu.floor * 100} />
      {!bu.sunk && <DimV x={x0 - 24} y1={yFloorBot} y2={yG} cm={bu.groundGap * 100} />}
      <DimV x={x0 - 36} y1={yTopL} y2={yG} cm={bu.total * 100} />
      {hasRoofHere && <Level x={rx0 + p(0.4)} y={yTopL} value={bu.topLevel} />}
      {hasRoofHere && <Level x={gx + 6} y={yTopR} value={Math.round((bu.topLevel - fall) * 100) / 100} />}
      <Level x={x0 + W - t - p(0.5)} y={yCeil} value={bu.clear} />
      <Level x={x0 + W - t - p(0.5)} y={yFloorTop} value={0} />
      {!bu.sunk && <Level x={gx + 6} y={yG} value={bu.groundLevel} />}
      <text x={x0 + W / 2} y={yG + below + capGap.dir} fontSize={FS.small} textAnchor="middle">{"Sud ←   → Nord"}</text>
      <Caption x={x0 + W / 2} y={yG + below + capGap.cap} title="SECȚIUNE A-A" scale={`1:${denom}`} />
      {/* Layer legends with leaders (A4). */}
      {hasRoofHere && <Leader x1={rx0 + rW * 0.55} y1={yCeil - p(0.08)} x2={lx - 2} y2={AREA.y + 24} />}
      {hasRoofHere && <Legend x={lx} y={AREA.y + 24} title="ACOPERIȘ (de sus în jos)" lines={bandLinesRo([...roof].reverse())} />}
      {wallTip !== null && <Leader x1={wallTip} y1={yCeil + p(0.6)} x2={lx - 2} y2={AREA.y + 50} />}
      {wallTip !== null && <Legend x={lx} y={AREA.y + 50} title="PERETE 25 cm, sandviș (din exterior)" lines={bandLinesRo(walls)} />}
      <Leader x1={x0 + W * 0.55} y1={yFloorTop + p(0.12)} x2={lx - 2} y2={AREA.y + 82} />
      <Legend x={lx} y={AREA.y + 82} title="PARDOSEALĂ 25 cm (de sus în jos)" lines={bandLinesRo(FLOOR_BANDS)} />
      <text x={AREA.x + 2} y={AREA.y + 180} fontSize={FS.small} fontWeight="bold">
        {`Înălțimea maximă de la ${bu.sunk ? "terenul natural" : "teren"}: ${roNum(bu.total)} m (latura de sud) · înălțime liberă: ${roNum(bu.clear)} m · ±0,00 = pardoseala finită`}
      </text>
      <text x={AREA.x + 2} y={AREA.y + 184} fontSize={FS.small}>{`${insulationLineRo(modules)}.`}</text>
      <text x={AREA.x + 2} y={AREA.y + 188} fontSize={FS.small}>
        {bu.sunk
          ? `Modul jos îngropat: teren natural (TN) la ${levelRo(bu.groundLevel)} față de pardoseală; cuvă drenată fără beton (fund −0,55 TN), grătar la ușă, fără treaptă; detaliu bază: planșa A-07. Jgheab Ø125 + burlan Ø80, descărcare pe teren propriu, departe de cuvă.`
          : `${!open || ends.some((e) => e.op?.kind === "door") ? `Treaptă de intrare ${levelRo(steps.treads[0] ?? 0)} (teren ${levelRo(bu.groundLevel)}); ` : `Teren ${levelRo(bu.groundLevel)}; `}${project.foundation === "pads" ? "reazeme reglabile pe plăcuțe EPDM / DPC, până sub casetă, fără beton; " : ""}${hasRoofHere ? "jgheab Ø125 + burlan Ø80, descărcare pe teren propriu." : "fără acoperiș."}`}
      </text>
      <text x={AREA.x + 2} y={AREA.y + 192} fontSize={FS.small}>Cote în cm. Straturile sunt orientative (R10, documentația furnizorilor), de confirmat de inginer.</text>
      {open && openModulesRo(modules).map((l, i) => <text key={`o${i}`} x={AREA.x + 2} y={AREA.y + 196 + 4 * i} fontSize={FS.small}>{l}</text>)}
    </g>
  );
}
