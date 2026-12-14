/**
 * 5.28 — A-07 DETALIU BAZĂ 1:10 for the sunk low module (R11 §2, sunkBase.ts):
 * (1) the current wall edge, (2) the door edge with the grating and the sill
 * flashing. Numbered marks 1–11 = the rows of SUNK_LAYERS_RO (legend below).
 * Levels vs the natural ground (TN = ±0,00). DOM SVG in A3 paper mm.
 * Orientative, to be confirmed by the engineer (R11 §7).
 */
import { FLOOR_CASSETTE_M } from "@/features/design/specs/moduleSpec";
import { SUNK_LAYERS_RO, SUNK_LEVELS as LV, SUNK_PLAN as PL } from "../sunkBase";
import { FLOOR_BANDS, wallBandsFit } from "./layers";
import { LayeredRect } from "./layerKit";
import { AREA, Caption, DimH, DimV, FS, Ground, Hatch, LW, wrapNote } from "./svgKit";
import { GRAVEL_FILL, LevelTN, Pebbles, STONE_FILL } from "./sunkBaseSide";
import { WALL_M } from "./geometry";
import { Pedestal } from "./supportsSide";

const DENOM = 10;
const p = (m: number) => (m * 1000) / DENOM;

/** Numbered mark (circle) with a leader to a point. */
export function Mark({ n, x, y, tx, ty }: { n: number; x: number; y: number; tx: number; ty: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={0.5} fill="#000" />
      <line x1={x} y1={y} x2={tx} y2={ty} stroke="#000" strokeWidth={LW.thin} />
      <circle cx={tx} cy={ty} r={2.2} fill="#fff" stroke="#000" strokeWidth={LW.mid} />
      <text x={tx} y={ty + 0.9} fontSize={FS.small} textAnchor="middle" fontWeight="bold">{String(n)}</text>
    </g>
  );
}

/**
 * One detail. Origin: outer face of the module (X = 0) on the natural
 * ground (TN = 0); X grows into the module. Drawn from X = −0,75 to +0,75.
 */
function Detail({ ox, oyG, door }: { ox: number; oyG: number; door: boolean }) {
  const X = (m: number) => ox + p(m);
  const Y = (tn: number) => oyG - p(tn);
  const left = -0.75, right = 0.75, top = 0.45;
  const xa = -PL.overhang;
  const wall = wallBandsFit();
  const sup = { a: 0.06, b: 0.34 };
  const drainX = xa + 0.15;
  const gr = { a: -PL.grating - 0.01, b: -0.01, t: 0.03 };
  return (
    <g>
      {/* Earth beyond the dish + natural ground. */}
      <rect x={X(left)} y={Y(0)} width={p(xa - left)} height={p(-LV.dishBottom + 0.05)} fill="#EFE7DA" />
      <Hatch x={X(left)} y={Y(0)} w={p(xa - left)} h={p(-LV.dishBottom + 0.05)} step={2.5} />
      <rect x={X(left)} y={Y(LV.dishBottom)} width={p(right - left)} height={p(0.05)} fill="#EFE7DA" />
      <Ground x1={X(left)} x2={X(xa)} y={Y(0)} />
      {/* 3 crushed stone, 5 gravel bed / strip. */}
      <rect x={X(xa)} y={Y(LV.stoneTop)} width={p(right - xa)} height={p(LV.stoneTop - LV.dishBottom)} fill={STONE_FILL} />
      <Hatch x={X(xa)} y={Y(LV.stoneTop)} w={p(right - xa)} h={p(LV.stoneTop - LV.dishBottom)} step={2} />
      <rect x={X(xa)} y={Y(LV.gravelTop)} width={p(right - xa)} height={p(LV.gravelTop - LV.stoneTop)} fill={GRAVEL_FILL} stroke="#555" strokeWidth={0.08} />
      <Pebbles x={X(xa)} y={Y(LV.gravelTop)} w={p(right - xa)} h={p(LV.gravelTop - LV.stoneTop)} r={0.7} />
      {/* 1 dig outline + metal L edging, 2 geotextile. */}
      <polyline points={`${X(xa)},${Y(0)} ${X(xa)},${Y(LV.dishBottom)} ${X(right)},${Y(LV.dishBottom)}`} fill="none" stroke="#000" strokeWidth={LW.cut} />
      <polyline points={`${X(xa - 0.04)},${Y(0.02)} ${X(xa)},${Y(0.02)} ${X(xa)},${Y(LV.gravelTop - 0.02)} ${X(xa + 0.05)},${Y(LV.gravelTop - 0.02)}`} fill="none" stroke="#333" strokeWidth={LW.heavy} />
      <polyline points={`${X(xa + 0.01)},${Y(LV.gravelTop)} ${X(xa + 0.01)},${Y(LV.dishBottom + 0.01)} ${X(right)},${Y(LV.dishBottom + 0.01)}`} fill="none" stroke="#2a6" strokeWidth={0.25} strokeDasharray="1.5 0.8" />
      {/* 4 drain DN100 in gravel 16/32 wrapped in geotextile. */}
      <circle cx={X(drainX)} cy={Y(-0.45)} r={p(0.1)} fill={GRAVEL_FILL} stroke="#2a6" strokeWidth={0.25} strokeDasharray="1.5 0.8" />
      <circle cx={X(drainX)} cy={Y(-0.45)} r={p(PL.drainDia / 2)} fill="#fff" stroke="#000" strokeWidth={LW.cut} />
      {/* 6 support on EPDM pad, 7 waterproof strip. */}
      <Pedestal cx={X((sup.a + sup.b) / 2)} yG={Y(LV.gravelTop)} yTop={Y(LV.cassetteBottom - 0.012)} denom={DENOM} />
      <rect x={X(sup.a - 0.01)} y={Y(LV.cassetteBottom)} width={p(sup.b - sup.a + 0.02)} height={p(0.012)} fill="#222" />
      {/* 8 floor cassette (bands top → bottom; outside = bottom). */}
      <LayeredRect x={X(0)} y={Y(LV.floorTop)} w={p(right)} h={p(FLOOR_CASSETTE_M)} bands={[...FLOOR_BANDS].reverse()} outside="bottom" />
      {/* Wall above the cassette (bands outside → inside), cut at the top. */}
      {!door && <LayeredRect x={X(0)} y={Y(top)} w={p(WALL_M)} h={p(top - LV.floorTop)} bands={wall} outside="left" />}
      {door && (
        <g>
          {/* Door frame + leaf on the threshold (prag 2–3 cm). */}
          <rect x={X(0.02)} y={Y(top)} width={p(0.07)} height={p(top - LV.floorTop - 0.025)} fill="#E3C9A1" stroke="#000" strokeWidth={LW.cut} />
          <rect x={X(0)} y={Y(LV.floorTop + 0.025)} width={p(0.16)} height={p(0.025)} fill="#B88A5A" stroke="#000" strokeWidth={LW.mid} />
          <polyline points={`${X(-0.035)},${Y(LV.floorTop + 0.012)} ${X(-0.035)},${Y(LV.floorTop - 0.004)} ${X(0.18)},${Y(LV.floorTop - 0.004)} ${X(0.18)},${Y(LV.floorTop + 0.02)}`} fill="none" stroke="#000" strokeWidth={LW.heavy} />
          {/* 11 grating ≥ 30 cm over the gravel strip, ≈ +0,05 TN, on two bearers. */}
          <rect x={X(gr.a)} y={Y(LV.grating + gr.t / 2)} width={p(gr.b - gr.a)} height={p(gr.t)} fill="#9a9a9a" stroke="#000" strokeWidth={LW.mid} />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1={X(gr.a + ((i + 1) * (gr.b - gr.a)) / 9)} y1={Y(LV.grating + gr.t / 2)} x2={X(gr.a + ((i + 1) * (gr.b - gr.a)) / 9)} y2={Y(LV.grating - gr.t / 2)} stroke="#fff" strokeWidth={0.4} />
          ))}
          {[gr.a + 0.03, gr.b - 0.03].map((bx, i) => (
            <rect key={i} x={X(bx) - p(0.02)} y={Y(LV.grating - gr.t / 2)} width={p(0.04)} height={p(LV.grating - gr.t / 2 - LV.gravelTop)} fill="#bbb" stroke="#000" strokeWidth={LW.mid} />
          ))}
        </g>
      )}
      {/* 10 base flashing with drip edge over the cassette edge, 9 perforated skirt. */}
      <polyline points={`${X(0.0)},${Y(LV.floorTop + (door ? 0 : 0.05))} ${X(-0.006)},${Y(LV.floorTop + (door ? 0 : 0.04))} ${X(-0.006)},${Y(LV.cassetteBottom - 0.015)} ${X(-PL.drip)},${Y(LV.cassetteBottom - 0.03)}`} fill="none" stroke="#000" strokeWidth={LW.heavy} />
      <line x1={X(-0.012)} y1={Y(LV.cassetteBottom - 0.03)} x2={X(-0.012)} y2={Y(LV.gravelTop)} stroke="#000" strokeWidth={0.5} strokeDasharray="0.9 0.6" />
      {/* Air arrows under the cassette. */}
      <text x={X(0.45)} y={Y(-0.22)} fontSize={FS.small} textAnchor="middle">aer ↔</text>
      {/* Dimensions. */}
      <DimV x={X(right) + 6} y1={Y(LV.cassetteBottom)} y2={Y(LV.gravelTop)} cm={(LV.cassetteBottom - LV.gravelTop) * 100} />
      <DimV x={X(right) + 6} y1={Y(LV.floorTop)} y2={Y(LV.cassetteBottom)} cm={FLOOR_CASSETTE_M * 100} />
      <DimV x={X(right) + 6} y1={Y(LV.stoneTop)} y2={Y(LV.dishBottom)} cm={(LV.stoneTop - LV.dishBottom) * 100} />
      <DimH x1={X(xa)} x2={X(0)} y={Y(LV.dishBottom) + 7} cm={PL.overhang * 100} />
      {door && <DimH x1={X(gr.a)} x2={X(gr.b)} y={Y(LV.grating + 0.08)} cm={PL.grating * 100} />}
      {/* Levels vs the natural ground. */}
      {[LV.floorTop, 0, LV.cassetteBottom, LV.gravelTop, LV.stoneTop, LV.dishBottom].map((v, i) => (
        <LevelTN key={i} x={X(left) - 1} y={Y(v)} value={v} left />
      ))}
      {door && <LevelTN x={X(gr.a) + 2} y={Y(LV.grating + gr.t / 2)} value={LV.grating} left />}
      {/* Numbered marks = SUNK_LAYERS_RO rows. */}
      <Mark n={1} x={X(xa)} y={Y(-0.1)} tx={X(xa) - 10} ty={Y(0.25)} />
      <Mark n={2} x={X(-0.2)} y={Y(LV.dishBottom + 0.01)} tx={X(-0.2)} ty={Y(LV.dishBottom) + 9} />
      <Mark n={3} x={X(0.2)} y={Y(-0.45)} tx={X(0.2)} ty={Y(LV.dishBottom) + 9} />
      <Mark n={4} x={X(drainX)} y={Y(-0.45)} tx={X(drainX) - 6} ty={Y(LV.dishBottom) + 9} />
      <Mark n={5} x={X(-0.3)} y={Y(-0.32)} tx={X(-0.3)} ty={Y(door ? -0.08 : 0.12)} />
      <Mark n={6} x={X(0.2)} y={Y(-0.24)} tx={X(0.55)} ty={Y(-0.4)} />
      <Mark n={7} x={X(sup.b)} y={Y(LV.cassetteBottom - 0.005)} tx={X(0.65)} ty={Y(-0.25)} />
      <Mark n={8} x={X(0.5)} y={Y(0.0)} tx={X(0.62)} ty={Y(0.3)} />
      <Mark n={9} x={X(-0.012)} y={Y(-0.24)} tx={X(-0.12)} ty={Y(-0.2)} />
      <Mark n={10} x={X(-PL.drip)} y={Y(LV.cassetteBottom - 0.03)} tx={X(-0.15)} ty={Y(0.02)} />
      {door && <Mark n={11} x={X(-0.2)} y={Y(LV.grating)} tx={X(-0.32)} ty={Y(0.3)} />}
    </g>
  );
}

export function BaseDetailSheet() {
  const oyG = AREA.y + 62;
  const legend = [
    ...SUNK_LAYERS_RO.flatMap((l, i) => wrapNote(`${i + 1}. ${l}`, 112).map((line, k) => (k ? `    ${line}` : line))),
    ...wrapNote("Ventilare: ≥ 1.500 mm² liber pe metru de perete, pe cel puțin două laturi opuse, lemnul nu stă sub nivelul pietrișului din jur, cote în cm, de confirmat de inginer.", 112),
  ];
  const top = oyG + p(LV.dishBottom * -1) + 30;
  return (
    <g>
      <Detail ox={AREA.x + 100} oyG={oyG} door={false} />
      <Caption x={AREA.x + 100} y={oyG + p(0.55) + 20} title="DETALIU 1 — PERETE CURENT" scale="1:10" />
      <Detail ox={AREA.x + 288} oyG={oyG} door />
      <Caption x={AREA.x + 288} y={oyG + p(0.55) + 20} title="DETALIU 2 — LA UȘĂ (GRĂTAR)" scale="1:10" />
      {wrapNote("Modul jos îngropat: bază în cuvă de pietriș drenată, fără beton (R11), cote de nivel față de terenul natural (TN = ±0,00), ±0,00 al celorlalte planșe = pardoseala finită = +0,10 TN.", 112).map((l, i) => (
        <text key={`h${i}`} x={AREA.x + 2} y={top + i * 3.1} fontSize={FS.small} fontWeight="bold">{l}</text>
      ))}
      {legend.map((l, i) => (
        <text key={i} x={AREA.x + 2} y={top + 7 + i * 3.1} fontSize={FS.small}>{l}</text>
      ))}
    </g>
  );
}
