/**
 * 1.08 — A-06 roof plan of a project with gazebos or terraces (Costin, 15 Dec
 * 2026): the roof covers the rooms, the gazebos and the covered terraces; a
 * terrace without a roof is drawn dashed (its floor, seen from above). The
 * fall, the north gutter and the downpipes follow the covered modules column
 * by column. Projects without open modules keep RoofSheet (planSheets.tsx).
 */
import type { ModuleConfig } from "@/features/design/store";
import { coverOf } from "@/features/design/terraceRoof";
import { roNum } from "../conformity";
import { MODULE_EXT_M } from "../projectData";
import { downpipeCount, footprintM, gridBox, moduleXY, paper } from "./geometry";
import { bandLinesRo, INSULATION_RO, ROOF_FALL_PCT, ROOF_FORM_RO, roofBandsFit } from "./layers";
import type { SheetProps } from "./planSheets";
import { AREA, Caption, DimH, DimV, FS, LW, Note } from "./svgKit";

function Lines({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  return <g>{lines.map((l, i) => <text key={i} x={x} y={y + i * 4} fontSize={FS.small} fontWeight={i === 0 ? "bold" : undefined}>{l}</text>)}</g>;
}

export function OpenRoofSheet({ modules, project, denom }: SheetProps) {
  const p = (m: number) => paper(m, denom);
  const b = gridBox(modules), f = footprintM(modules);
  const W = p(f.w), H = p(f.d), ox = AREA.cx - W / 2, oy = AREA.cy - H / 2;
  const S = p(MODULE_EXT_M);
  const at = (m: ModuleConfig) => { const o = moduleXY(m, b); return { x: ox + p(o.x), y: oy + p(o.y) }; };
  const covered = modules.filter((m) => coverOf(m) !== "deck"), decks = modules.filter((m) => coverOf(m) === "deck");
  const isCovered = new Set(covered.map((m) => `${m.row},${m.col}`));
  const g = p(0.125);
  // One run of roof per column: from its southmost to its northmost covered module.
  const cols = [...new Set(covered.map((m) => m.col))].sort((a, c) => a - c).map((col) => {
    const here = covered.filter((m) => m.col === col);
    const north = here.reduce((a, c) => (c.row < a.row ? c : a)), south = here.reduce((a, c) => (c.row > a.row ? c : a));
    return { x: at(north).x, yN: at(north).y, yS: at(south).y + S };
  });
  const pipes = downpipeCount(modules);
  const pipeX = cols.length ? (pipes === 2 && cols.length > 1 ? [cols[0].x + p(0.15), cols[cols.length - 1].x + S - p(0.15)] : [cols[0].x + p(0.15)]) : [];
  const edges = covered.flatMap((m) => {
    const { x, y } = at(m);
    const free = (dr: number, dc: number) => !isCovered.has(`${m.row + dr},${m.col + dc}`);
    return [
      free(-1, 0) && [x, y, x + S, y], free(1, 0) && [x, y + S, x + S, y + S],
      free(0, -1) && [x, y, x, y + S], free(0, 1) && [x + S, y, x + S, y + S],
    ].filter((e): e is number[] => !!e);
  });
  const last = cols[cols.length - 1];
  return (
    <g data-open="roof">
      {decks.map((m) => {
        const { x, y } = at(m);
        return (
          <g key={`d${m.row},${m.col}`}>
            <rect x={x} y={y} width={S} height={S} fill="none" stroke="#000" strokeWidth={LW.mid} strokeDasharray="2 1.2" />
            <text x={x + S / 2} y={y + S / 2} fontSize={FS.small} textAnchor="middle">terasă fără acoperiș</text>
          </g>
        );
      })}
      {covered.map((m) => { const { x, y } = at(m); return <rect key={`c${m.row},${m.col}`} x={x} y={y} width={S} height={S} fill="#F4F4F4" stroke="none" />; })}
      {edges.map(([x1, y1, x2, y2], i) => <line key={`e${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth={LW.heavy} />)}
      {cols.map((c, i) => (
        <g key={`a${i}`}>
          <line x1={c.x + S / 2} y1={c.yS - 8} x2={c.x + S / 2} y2={c.yN + 10} stroke="#000" strokeWidth={LW.mid} />
          <polygon points={`${c.x + S / 2},${c.yN + 7} ${c.x + S / 2 - 1.5},${c.yN + 11} ${c.x + S / 2 + 1.5},${c.yN + 11}`} fill="#000" />
          <rect x={c.x - p(0.05)} y={c.yN - g} width={S + p(0.1)} height={g} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
          <line x1={c.x - p(0.05)} y1={c.yN - g / 2} x2={c.x + S + p(0.05)} y2={c.yN - g / 2} stroke="#000" strokeWidth={LW.thin} strokeDasharray="1 0.8" />
        </g>
      ))}
      {cols.length > 0 && (
        <g>
          <text x={cols[0].x + S / 2 + 2} y={(cols[0].yN + cols[0].yS) / 2} fontSize={FS.normal}>{`pantă 1,5–${ROOF_FALL_PCT} %`}</text>
          <text x={cols[0].x + S / 2 + 2} y={(cols[0].yN + cols[0].yS) / 2 + 3.5} fontSize={FS.small}>spre jgheab (nord)</text>
          {pipeX.map((x, i) => <circle key={i} cx={x} cy={(i ? last.yN : cols[0].yN) - g / 2} r={p(0.04)} fill="#fff" stroke="#000" strokeWidth={LW.mid} />)}
          <Note x={last.x + S * 0.6} y={last.yN - g / 2} tx={ox + W + 12} ty={oy - 10} text="jgheab semirotund Ø125 mm, tablă zincată vopsită" />
          <Note x={pipeX[0]} y={cols[0].yN - g / 2} tx={ox - 12} ty={oy - 12} text={`burlan Ø80 mm (${pipeX.length} buc.), descărcare pe teren propriu`} />
          <Note x={last.x + S} y={(last.yN + last.yS) / 2} tx={ox + W + 12} ty={oy + H * 0.3} text="bordură din lemn, șorț de tablă" />
        </g>
      )}
      <DimH x1={ox} x2={ox + W} y={oy + H + 8} cm={(W * denom) / 10} />
      <DimV x={ox - 8} y1={oy} y2={oy + H} cm={(H * denom) / 10} />
      <Caption x={AREA.cx} y={oy + H + 24} title="PLAN ACOPERIȘ" scale={`1:${denom}`} />
      {cols.length > 0 && (
        <Lines x={300} y={AREA.y + 40} lines={[
          "Acoperiș, de sus în jos",
          ...bandLinesRo([...roofBandsFit()].reverse()),
          `Termoizolație acoperiș: ${INSULATION_RO.roof} (orientativ, R10).`,
        ]} />
      )}
      <Lines x={AREA.x + 2} y={AREA.y + 166} lines={cols.length ? [
        ROOF_FORM_RO.charAt(0).toUpperCase() + ROOF_FORM_RO.slice(1),
        `Înălțimea maximă a construcției de la teren: ${roNum(project.totalHeightM)} m (la marginea de sud, cea mai înaltă).`,
        `Apele pluviale: jgheab pe latura de nord + ${pipeX.length === 2 ? "două burlane" : "un burlan"}, descărcate pe terenul propriu,`,
        "la cel puțin 1 m de limita vecină (Codul civil art. 611). Cote în cm.",
        ...(decks.length ? ["Terasa fără acoperiș (linie întreruptă) are doar pardoseala din lemn."] : []),
      ] : [
        "Fără acoperiș",
        "Terasa fără acoperiș (linie întreruptă) are doar pardoseala din lemn: nu are acoperiș, jgheab sau burlane.",
        "Cote în cm.",
      ]} />
    </g>
  );
}
