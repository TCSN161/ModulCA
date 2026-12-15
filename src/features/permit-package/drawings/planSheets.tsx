/**
 * A-01 plan (5.27: own drawing, planFloor.tsx), A-02 foundation plan (3 variants), A-05 roof plan. DOM SVG in A3 paper mm
 * (420 × 297); the title block is added by the PDF page on top.
 */
import type { ModuleConfig } from "@/features/design/store";
import { roNum } from "../conformity";
import { MODULE_EXT_M } from "../projectData";
import type { PackageLevel, ProjectData } from "../types";
import { buildUp, downpipeCount, footprintM, gridBox, moduleXY, paper, supports } from "./geometry";
import { SUNK_PLAN } from "../sunkBase";
import { bandLinesRo, INSULATION_RO, ROOF_FALL_PCT, ROOF_FORM_RO, roofBandsFit } from "./layers";
import { FloorPlanSheet } from "./planFloor";
import { AREA, Caption, DimH, DimV, FS, Hatch, LW, Note } from "./svgKit";
import { hasOpenModules } from "./openModules";
import { OpenRoofSheet } from "./roofOpen";

export interface SheetProps { modules: ModuleConfig[]; project: ProjectData; denom: number; /** 5.31: P3 notes on A-02. */ level?: PackageLevel }

export { AREA };

function footprint(modules: ModuleConfig[], denom: number) {
  const b = gridBox(modules);
  const f = footprintM(modules); // 5.33e: n × 2.75 + 0.25 (one shared wall between modules)
  const W = paper(f.w, denom);
  const H = paper(f.d, denom);
  return { b, W, H, ox: AREA.cx - W / 2, oy: AREA.cy - H / 2 };
}

function Notes({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  return (
    <g>
      {lines.map((l, i) => (
        <text key={i} x={x} y={y + i * 4} fontSize={FS.small} fontWeight={i === 0 ? "bold" : undefined}>{l}</text>
      ))}
    </g>
  );
}

/** A-01: 5.27 own plan (walls by layers, dimensions, step) — planFloor.tsx. */
export function PlanSheet(props: SheetProps) {
  return <FloorPlanSheet {...props} />;
}

const FOUNDATION_NOTES: Record<ProjectData["foundation"], string[]> = {
  pads: [
    "Varianta (a) — reazeme reglabile așezate (fără fundație)",
    "Reazeme reglabile (plots din plastic / oțel zincat, sau grinzi de lemn clasa 4) pe plăcuță EPDM / DPC,",
    "pe pat de pietriș compactat 10 cm; umplu cei 15 cm până sub casetă; fără beton; se ridică la demontare.",
    "Implicită pentru P2 (art. 299 alin. 2 lit. c): „fără fundație”.",
  ],
  "screw-piles": [
    "Varianta (b) — piloți metalici înșurubați",
    "Piloți Ø76 mm, L ≈ 1,0–1,5 m (după teren), cu placă de capăt 15×15 cm, zincați;",
    "se scot prin deșurubare la demontare.",
    "P2 numai cu răspunsul scris al primăriei (cerere art. 295 alin. 9); altfel P3.",
  ],
  concrete: [
    "Varianta (c) — radier din beton armat",
    "Radier 15 cm pe pat de pietriș 15 cm și folie; depășește conturul cu 10 cm.",
    "NU se încadrează la „fără formalități”: notificare (P3) sau autorizație (P4).",
  ],
};

/** 5.31: P3 (notification, art. 294 (2) a) (i)) — a foundation is allowed; what the engineer must confirm. */
const P3_FOUNDATION_NOTES: Record<ProjectData["foundation"], string[]> = {
  pads: [
    "Varianta (a) — reazeme reglabile așezate (fără beton)",
    "Reazeme reglabile din oțel zincat / plastic tehnic pe plăcuță EPDM / DPC, pe pat de pietriș compactat 10 cm.",
    "P3 (notificare): admisă; numărul reazemelor și ancorarea la vânt se verifică de inginerul structurist.",
  ],
  "screw-piles": [
    "Varianta (b) — piloți metalici înșurubați (recomandată P3)",
    "Piloți Ø76 mm, zincați, cu placă de capăt 15×15 cm, L ≈ 1,0–1,5 m; fără beton; se scot prin deșurubare.",
    "Adâncimea și capacitatea portantă: de confirmat de INGINERUL STRUCTURIST (test de înșurubare al furnizorului).",
  ],
  concrete: [
    "Varianta (c) — radier din beton armat — NECESITĂ DIMENSIONARE DE INGINER",
    "Orientativ: radier C20/25 de 15 cm pe pietriș compactat 15 cm și folie, depășește conturul cu 10 cm.",
    "Grosimea, armarea, adâncimea de fundare (îngheț) și prinderile modul–radier: numai după calculul și semnătura inginerului.",
  ],
};

/** 5.28: the sunk low module (gravel dish, perimeter drain, adjustable supports). */
const SUNK_NOTES = [
  "Modul jos îngropat — cuvă de pietriș drenată, fără beton (detaliu A-07)",
  "Săpătură −0,55 TN pe amprentă + 0,60 m pe contur; geotextil, piatră spartă 0/32 (20 cm), pietriș 16/32;",
  "dren DN100 pe contur, pantă ≥ 1:50 spre puț de infiltrare (≥ 3 m) sau aer liber; reazeme reglabile pe EPDM.",
  "Implicită pentru P2 (art. 299 alin. 2 lit. c): „fără fundație” = fără beton; numai după verificarea terenului.",
];

/** A-02: supports under the modules (or the raft), with the variant's notes. */
export function FoundationSheet({ modules, project, denom, level }: SheetProps) {
  const { W, H, ox, oy } = footprint(modules, denom);
  const sup = supports(modules, project.foundation);
  const xs = [...new Set(sup.map((s) => s.x))].sort((a, c) => a - c);
  const ys = [...new Set(sup.map((s) => s.y))].sort((a, c) => a - c);
  const b = gridBox(modules);
  const sunk = buildUp(project).sunk;
  const pad = paper(project.foundation === "pads" ? 0.3 : 0.15, denom);
  const notes = sunk ? SUNK_NOTES : (level === "P3" || level === "P4" ? P3_FOUNDATION_NOTES : FOUNDATION_NOTES)[project.foundation];
  const ov = paper(SUNK_PLAN.overhang, denom), dr = paper(SUNK_PLAN.overhang - 0.15, denom);
  // Notes under the dish (it reaches the left text column at 1:25).
  const ny = sunk ? Math.max(AREA.y + 160, oy + H + ov + 18) : AREA.y + 160;
  return (
    <g>
      {sunk && (
        <g>
          <rect x={ox - ov} y={oy - ov} width={W + 2 * ov} height={H + 2 * ov} fill="#F4EEDC" stroke="#000" strokeWidth={LW.cut} />
          <rect x={ox - dr} y={oy - dr} width={W + 2 * dr} height={H + 2 * dr} fill="none" stroke="#000" strokeWidth={LW.mid} strokeDasharray="3 0.8 0.6 0.8" />
          <line x1={ox + W + dr} y1={oy + H + dr} x2={ox + W + dr + 10} y2={oy + H + dr + 6} stroke="#000" strokeWidth={LW.mid} />
          <polygon points={`${ox + W + dr + 10},${oy + H + dr + 6} ${ox + W + dr + 7.6},${oy + H + dr + 5.9} ${ox + W + dr + 8.8},${oy + H + dr + 3.9}`} fill="#000" />
          <text x={ox + W + dr + 11} y={oy + H + dr + 8} fontSize={FS.small}>spre puț de infiltrare (≥ 3 m) / aer liber</text>
          <text x={ox - ov} y={oy - ov - 1.5} fontSize={FS.small}>cuvă de pietriș (amprentă + 60 cm), dren DN100 pe contur (linie-punct)</text>
        </g>
      )}
      {project.foundation === "concrete" && (
        <g>
          <rect x={ox - paper(0.1, denom)} y={oy - paper(0.1, denom)} width={W + paper(0.2, denom)} height={H + paper(0.2, denom)} fill="none" stroke="#000" strokeWidth={LW.cut} />
          <Hatch x={ox - paper(0.1, denom)} y={oy - paper(0.1, denom)} w={W + paper(0.2, denom)} h={H + paper(0.2, denom)} step={2} />
        </g>
      )}
      {modules.map((m) => {
        const o = moduleXY(m, b);
        return (
          <rect key={`${m.row},${m.col}`} x={ox + paper(o.x, denom)} y={oy + paper(o.y, denom)}
            width={paper(MODULE_EXT_M, denom)} height={paper(MODULE_EXT_M, denom)} fill="none" stroke="#000" strokeWidth={LW.mid} strokeDasharray="2 1" />
        );
      })}
      {sup.map((s, i) => {
        const x = ox + paper(s.x, denom), y = oy + paper(s.y, denom);
        return project.foundation === "pads" ? (
          <g key={i}>
            <rect x={x - pad / 2} y={y - pad / 2} width={pad} height={pad} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
            <circle cx={x} cy={y} r={paper(0.03, denom)} fill="none" stroke="#000" strokeWidth={LW.mid} />
            <circle cx={x} cy={y} r={paper(0.1, denom)} fill="none" stroke="#000" strokeWidth={LW.thin} />
          </g>
        ) : (
          <g key={i}>
            <rect x={x - pad / 2} y={y - pad / 2} width={pad} height={pad} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
            <circle cx={x} cy={y} r={paper(0.038, denom)} fill="#000" />
          </g>
        );
      })}
      {xs.length > 1 && xs.slice(1).map((x, i) => (
        <DimH key={i} x1={ox + paper(xs[i], denom)} x2={ox + paper(x, denom)} y={oy - 8} cm={(x - xs[i]) * 100} />
      ))}
      {ys.length > 1 && ys.slice(1).map((y, i) => (
        <DimV key={i} x={ox - 8} y1={oy + paper(ys[i], denom)} y2={oy + paper(y, denom)} cm={(y - ys[i]) * 100} />
      ))}
      <DimH x1={ox} x2={ox + W} y={oy - 15} cm={(W * denom) / 10} />
      <DimV x={ox - 17} y1={oy} y2={oy + H} cm={(H * denom) / 10} />
      <text x={ox + W + 4} y={oy + H + 4} fontSize={FS.small}>conturul modulului (deasupra)</text>
      <Caption x={AREA.cx} y={oy + H + (sunk ? ov + 10 : 22)} title="PLAN FUNDARE" scale={`1:${denom}`} />
      <Notes x={AREA.x + 2} y={ny} lines={notes} />
      <text x={AREA.x + 2} y={ny + notes.length * 4 + 2} fontSize={FS.small}>
        Celelalte variante: (a) reazeme reglabile · (b) piloți înșurubați · (c) radier beton — vezi memoriul tehnic.
      </text>
      <text x={AREA.x + 2} y={ny + notes.length * 4 + 6} fontSize={FS.small}>Cote în cm.</text>
    </g>
  );
}

/** A-06: flat roof, 1,5–2 % fall to a gutter on the north edge, 1–2 downpipes (A2, A5). */
export function RoofSheet({ modules, project, denom }: SheetProps) {
  if (hasOpenModules(modules)) return <OpenRoofSheet modules={modules} project={project} denom={denom} />; // 1.08: gazebos / terraces
  const { W, H, ox, oy } = footprint(modules, denom);
  const p = (m: number) => paper(m, denom);
  const t = p(0.05);
  const g = p(0.125);
  const pipes = downpipeCount(modules);
  const pipeX = pipes === 2 ? [ox + p(0.15), ox + W - p(0.15)] : [ox + p(0.15)];
  const arrows = Math.max(1, Math.round(W / p(1.5)));
  return (
    <g>
      <rect x={ox} y={oy} width={W} height={H} fill="#F4F4F4" stroke="#000" strokeWidth={LW.heavy} />
      <rect x={ox + t} y={oy + t} width={W - 2 * t} height={H - 2 * t} fill="none" stroke="#000" strokeWidth={LW.thin} />
      {Array.from({ length: arrows }, (_, i) => {
        const x = ox + (W * (i + 0.5)) / arrows;
        return (
          <g key={i}>
            <line x1={x} y1={oy + H - 8} x2={x} y2={oy + 10} stroke="#000" strokeWidth={LW.mid} />
            <polygon points={`${x},${oy + 7} ${x - 1.5},${oy + 11} ${x + 1.5},${oy + 11}`} fill="#000" />
          </g>
        );
      })}
      <text x={ox + W / (2 * arrows) + 2} y={oy + H / 2} fontSize={FS.normal}>{`pantă 1,5–${ROOF_FALL_PCT} %`}</text>
      <text x={ox + W / (2 * arrows) + 2} y={oy + H / 2 + 3.5} fontSize={FS.small}>spre jgheab (nord)</text>
      <rect x={ox - p(0.05)} y={oy - g} width={W + p(0.1)} height={g} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
      <line x1={ox - p(0.05)} y1={oy - g / 2} x2={ox + W + p(0.05)} y2={oy - g / 2} stroke="#000" strokeWidth={LW.thin} strokeDasharray="1 0.8" />
      {pipeX.map((x, i) => <circle key={i} cx={x} cy={oy - g / 2} r={p(0.04)} fill="#fff" stroke="#000" strokeWidth={LW.mid} />)}
      <Note x={ox + W * 0.6} y={oy - g / 2} tx={ox + W + 12} ty={oy - 10} text="jgheab semirotund Ø125 mm, tablă zincată vopsită" />
      <Note x={pipeX[0]} y={oy - g / 2} tx={ox - 12} ty={oy - 12} text={`burlan Ø80 mm (${pipes} buc.), descărcare pe teren propriu`} />
      <Note x={ox + W - t / 2} y={oy + H * 0.3} tx={ox + W + 12} ty={oy + H * 0.3} text="bordură din lemn, șorț de tablă" />
      <DimH x1={ox} x2={ox + W} y={oy + H + 8} cm={(W * denom) / 10} />
      <DimV x={ox - 8} y1={oy} y2={oy + H} cm={(H * denom) / 10} />
      <Caption x={AREA.cx} y={oy + H + 24} title="PLAN ACOPERIȘ" scale={`1:${denom}`} />
      <Notes x={300} y={AREA.y + 40} lines={[
        "Acoperiș, de sus în jos",
        ...bandLinesRo([...roofBandsFit()].reverse()),
        `Termoizolație acoperiș: ${INSULATION_RO.roof} (orientativ, R10).`,
      ]} />
      <Notes x={AREA.x + 2} y={AREA.y + 166} lines={[
        ROOF_FORM_RO.charAt(0).toUpperCase() + ROOF_FORM_RO.slice(1),
        `Înălțimea maximă a construcției de la teren: ${roNum(project.totalHeightM)} m (la marginea de sud, cea mai înaltă).`,
        `Apele pluviale: jgheab pe latura de nord + ${pipes === 2 ? "două burlane" : "un burlan"}, descărcate pe terenul propriu,`,
        "la cel puțin 1 m de limita vecină (Codul civil art. 611). Cote în cm.",
      ]} />
    </g>
  );
}
