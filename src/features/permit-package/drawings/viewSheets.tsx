/**
 * A-04 / A-05 elevations (2 per sheet), drawn from the project's build-up
 * (geometry.ts). 5.27 (architect feedback A5, A7, A9): dashed opening lines
 * (apex at the hinges), exterior casing around doors and windows, window
 * sills, the roof fall seen on the east / west façades, the north gutter
 * with its downpipes, and the entrance step. The section is in sectionSheet.tsx.
 * 5.28: the sunk low module shows the dish under the natural ground dashed
 * (hidden) and the door grating instead of the step.
 * DOM SVG in A3 paper mm.
 */
import type { WallSide } from "@/features/design/store";
import { roNum } from "../conformity";
import { buildUp, downpipeCount, entranceSteps, facadeWidth, openings, paper, runCount, SIDE_RO, supportLine } from "./geometry";
import { ROOF_FALL_PCT, ROOF_FORM_RO } from "./layers";
import { AREA, type SheetProps } from "./planSheets";
import { Boards, Caption, DimH, DimV, FS, Ground, Level, LW } from "./svgKit";
import { SupportsSide } from "./supportsSide";
import { SunkBaseSide } from "./sunkBaseSide";
import { SUNK_PLAN } from "../sunkBase";

import { northEnd, OpeningView } from "./elevationKit";
import { OpenElevation } from "./elevationOpen";
import { hasOpenModules, hasRoof, hasRooms, openModulesRo } from "./openModules";

export { SectionSheet } from "./sectionSheet";

function Elevation({ modules, project, denom, side, cx, yG }: SheetProps & { side: WallSide; cx: number; yG: number }) {
  if (hasOpenModules(modules)) return <OpenElevation modules={modules} project={project} denom={denom} side={side} cx={cx} yG={yG} />;
  const p = (m: number) => paper(m, denom);
  const bu = buildUp(project);
  const Wm = facadeWidth(modules, side);
  const W = p(Wm);
  const x0 = cx - W / 2;
  const yBodyBot = yG - p(bu.groundGap);
  const yTop = yG - p(bu.total);
  const yFloorTop = yBodyBot - p(bu.floor);
  const runNS = facadeWidth(modules, "east"); // north–south depth of the roof
  const fall = p(Math.min((ROOF_FALL_PCT / 100) * runNS, 0.06));
  const ne = northEnd(side);
  // Top edge: high at the south, low at the north (east / west show the slope).
  const yL = side === "north" ? yTop + fall : side === "west" ? yTop + fall : yTop;
  const yR = side === "north" ? yTop + fall : side === "east" ? yTop + fall : yTop;
  const fascia = p(bu.roof);
  const ops = openings(modules, side, project);
  const steps = entranceSteps(bu);
  const pipes = downpipeCount(modules);
  const pipeXs = side === "north" ? (pipes === 2 ? [x0 + p(0.15), x0 + W - p(0.15)] : [x0 + W - p(0.15)])
    : side === "west" ? [x0 - p(0.08)] : side === "east" && pipes === 2 ? [x0 + W + p(0.08)] : [];
  const gutterY = side === "north" ? yTop + fall : yTop + fall;
  // 5.28: the dish (dashed) goes 0,55 m under the natural ground; dimensions and caption below it.
  const below = bu.sunk ? p(0.6) + 4 : 7;
  return (
    <g>
      {!bu.sunk && <Ground x1={x0 - 10} x2={x0 + W + 10} y={yG} />}
      {!bu.sunk && <SupportsSide x={x0} yG={yG} n={runCount(Wm)} bu={bu} denom={denom} f={project.foundation} />}
      <polygon points={`${x0},${yBodyBot} ${x0 + W},${yBodyBot} ${x0 + W},${yR} ${x0},${yL}`} fill="#fff" stroke="#000" strokeWidth={LW.cut} />
      <Boards x={x0} y={Math.max(yL, yR) + fascia} w={W} h={yBodyBot - Math.max(yL, yR) - fascia} step={p(0.12)} />
      {bu.sunk && (
        <SunkBaseSide x0={x0} W={W} yG={yG} denom={denom} cut={false}
          supportsX={supportLine(runCount(Wm)).map((d) => x0 + p(d))}
          doors={ops.filter((o) => o.kind === "door").map((o) => ({ x: x0 + p(o.x), w: p(o.width) }))} />
      )}
      <polygon points={`${x0 - 0.3},${yL} ${x0 + W + 0.3},${yR} ${x0 + W + 0.3},${yR + fascia} ${x0 - 0.3},${yL + fascia}`} fill="#6B6B6B" stroke="#000" strokeWidth={LW.mid} />
      {ops.map((o, i) => <OpeningView key={i} o={o} x0={x0} yFloorTop={yFloorTop} denom={denom} />)}
      {ops.filter((o) => o.kind === "door").map((o, i) => (
        <g key={`s${i}`}>
          {steps.treads.map((lv, k) => (
            <rect key={k} x={x0 + p(o.x - steps.extraWidth / 2)} y={yFloorTop - p(lv)} width={p(o.width + steps.extraWidth)} height={yG - (yFloorTop - p(lv))}
              fill="#F1E3CB" stroke="#000" strokeWidth={LW.mid} />
          ))}
        </g>
      ))}
      {/* North gutter: along the whole north façade, in profile on east / west. */}
      {ne === "all" && <rect x={x0 - p(0.05)} y={gutterY} width={W + p(0.1)} height={p(0.11)} fill="#9A9A9A" stroke="#000" strokeWidth={LW.mid} />}
      {(ne === "left" || ne === "right") && (
        <circle cx={ne === "left" ? x0 - p(0.08) : x0 + W + p(0.08)} cy={gutterY + p(0.06)} r={p(0.0625)} fill="#9A9A9A" stroke="#000" strokeWidth={LW.mid} />
      )}
      {pipeXs.map((x, i) => (
        <g key={`p${i}`}>
          <rect x={x - p(0.04)} y={gutterY + p(0.11)} width={p(0.08)} height={yG - p(0.15) - gutterY - p(0.11)} fill="#B5B5B5" stroke="#000" strokeWidth={LW.thin} />
          <rect x={x - p(0.06)} y={yG - p(0.15)} width={p(0.12)} height={p(0.13)} fill="#B5B5B5" stroke="#000" strokeWidth={LW.thin} />
        </g>
      ))}
      <DimV x={x0 - 7} y1={Math.min(yL, yR)} y2={yG} cm={bu.total * 100} />
      <DimH x1={x0} x2={x0 + W} y={yG + below} cm={Wm * 100} />
      <Level x={x0 + W + 6} y={yR} value={Math.round((bu.topLevel - (yR - yTop) * denom / 1000) * 100) / 100} />
      <Level x={x0 + W + 6} y={yFloorTop} value={0} />
      <Level x={x0 + W + 6} y={yG} value={bu.groundLevel} />
      <Caption x={cx} y={yG + below + 11} title={`FAȚADA ${SIDE_RO[side].toUpperCase()}`} scale={`1:${denom}`} />
    </g>
  );
}

/** A-04 / A-05: two elevations side by side + finishes note. */
export function ElevationSheet({ sides, ...props }: SheetProps & { sides: [WallSide, WallSide] }) {
  const bu = buildUp(props.project);
  const yG = AREA.cy + paper(bu.total, props.denom) / 2 - (bu.sunk ? paper(0.55, props.denom) : 0);
  const pipes = downpipeCount(props.modules);
  if (hasOpenModules(props.modules)) {
    // 1.08: gazebos / terraces: the notes name walls, joinery and roof only where the project has them.
    const rooms = hasRooms(props.modules), roof = hasRoof(props.modules);
    const lines = [
      rooms
        ? `Finisaj exterior: ${props.project.claddingRo}; culori: ${props.project.colorRo}. Ancadramente din lemn la uși și ferestre.`
        : `Structură din lemn aparent, fără pereți; culori: ${props.project.colorRo}.`,
      roof
        ? `${ROOF_FORM_RO.charAt(0).toUpperCase() + ROOF_FORM_RO.slice(1)}; bordură din lemn cu șorț de tablă gri antracit; jgheab pe nord, ${pipes === 2 ? "două burlane" : "un burlan"} Ø80.`
        : "Fără acoperiș: doar pardoseala din lemn.",
      `${rooms ? "Tâmplărie din lemn / PVC cu geam termoizolant; linia punctată arată sensul de deschidere (vârful spre balamale). " : ""}Înălțime maximă ${roNum(roof ? bu.total : bu.groundGap + bu.floor)} m de la teren. Cote în cm.`,
      ...(props.project.foundation === "pads"
        ? ["Reazeme reglabile (plots / lemn clasa 4) pe plăcuțe EPDM / DPC, de la teren până sub caseta de pardoseală (15 cm), fără beton: construcție fără fundație."] : []),
      ...openModulesRo(props.modules),
    ];
    return (
      <g>
        <Elevation {...props} side={sides[0]} cx={AREA.cx - 95} yG={yG} />
        <Elevation {...props} side={sides[1]} cx={AREA.cx + 85} yG={yG} />
        <text x={AREA.x + 2} y={AREA.y + 180} fontSize={FS.small} fontWeight="bold">Materiale și culori</text>
        {lines.map((l, i) => <text key={i} x={AREA.x + 2} y={AREA.y + 184 + 4 * i} fontSize={FS.small}>{l}</text>)}
      </g>
    );
  }
  return (
    <g>
      <Elevation {...props} side={sides[0]} cx={AREA.cx - 95} yG={yG} />
      <Elevation {...props} side={sides[1]} cx={AREA.cx + 85} yG={yG} />
      <text x={AREA.x + 2} y={AREA.y + 180} fontSize={FS.small} fontWeight="bold">Materiale și culori</text>
      <text x={AREA.x + 2} y={AREA.y + 184} fontSize={FS.small}>{`Finisaj exterior: ${props.project.claddingRo}; culori: ${props.project.colorRo}. Ancadramente din lemn la uși și ferestre.`}</text>
      <text x={AREA.x + 2} y={AREA.y + 188} fontSize={FS.small}>
        {`${ROOF_FORM_RO.charAt(0).toUpperCase() + ROOF_FORM_RO.slice(1)}; bordură din lemn cu șorț de tablă gri antracit; jgheab pe nord, ${pipes === 2 ? "două burlane" : "un burlan"} Ø80.`}
      </text>
      <text x={AREA.x + 2} y={AREA.y + 192} fontSize={FS.small}>
        {`Tâmplărie din lemn / PVC cu geam termoizolant; linia punctată arată sensul de deschidere (vârful spre balamale). Înălțime maximă ${roNum(bu.total)} m de la ${bu.sunk ? "terenul natural" : "teren"}. Cote în cm.`}
      </text>
      {!bu.sunk && props.project.foundation === "pads" && (
        <text x={AREA.x + 2} y={AREA.y + 196} fontSize={FS.small}>
          Reazeme reglabile (plots / lemn clasa 4) pe plăcuțe EPDM / DPC, de la teren până sub caseta de pardoseală (15 cm), fără beton: construcție fără fundație.
        </text>
      )}
      {bu.sunk && (
        <text x={AREA.x + 2} y={AREA.y + 196} fontSize={FS.small}>
          {`Modul jos îngropat: sub terenul natural (linie întreruptă) cuva de pietriș drenată, reazemele, fusta perforată și drenul DN100; la ușă grătar ${Math.round(SUNK_PLAN.grating * 100)} cm peste banda de pietriș. Detaliu: planșa A-07.`}
        </text>
      )}
    </g>
  );
}
