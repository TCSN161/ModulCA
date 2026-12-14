/**
 * 1.08 — A-08 (plan: corner, edge of an opening, joint between modules) and
 * A-09 (section: base, roof edge, joist plans): how the module is built, at
 * 1:5. Walls come from structure.tsx and layers.ts, the same as on the 1:25
 * plan, so plan and details cannot differ. DOM SVG in A3 paper mm.
 * Orientative: sections, screws and anchors are confirmed by the engineer.
 */
import type { ReactNode } from "react";
import { MODULE_EXT_M } from "../projectData";
import { Mark } from "./baseDetailSheet";
import { buildUp, WALL_M } from "./geometry";
import { FLOOR_BANDS, roofBandsFit, SHARED_WALL_BANDS, wallBandsFit, type Band } from "./layers";
import { LayeredRect } from "./layerKit";
import type { SheetProps } from "./planSheets";
import { bandDepths, FRAME_AT_M, FRAME_BEAM_M, FRAME_LEN_M, FRAME_SIDE_M, JOIST_BAYS, joistCentres, POST_M, TimberMark, WallLayers, wallTimbers, type At, type Pt, type Timber } from "./structure";
import { AREA, Caption, DimH, DimV, FS, Ground, Hatch, levelRo, LW, wrapNote } from "./svgKit";
import { Pedestal } from "./supportsSide";

const DENOM = 5;
const p = (m: number) => (m * 1000) / DENOM;
const WALL = wallBandsFit();
const DEPTH = bandDepths(WALL);
const depthOf = (kind: Band["kind"], zone?: Band["zone"]) => DEPTH[WALL.findIndex((b) => b.kind === kind && (!zone || b.zone === zone))];
const midOf = (kind: Band["kind"], zone?: Band["zone"]) => { const [a, b] = depthOf(kind, zone); return (a + b) / 2; };
/** Membranes: wind (on the wood fibre) and vapour (on the room side of the frame). */
const WIND_D = depthOf("fibre")[0], VAPOUR_D = depthOf("frame")[1];

const pts = (list: Pt[]) => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
const Wind = ({ list }: { list: Pt[] }) => <polyline points={pts(list)} fill="none" stroke="#1F6FB2" strokeWidth={0.45} strokeDasharray="2.2 0.9" />;
const Vapour = ({ list }: { list: Pt[] }) => <polyline points={pts(list)} fill="none" stroke="#C0392B" strokeWidth={0.45} strokeDasharray="3.2 0.8 0.6 0.8" />;

/** Break line where the drawing stops but the element goes on. */
function Break({ a, b }: { a: Pt; b: Pt }) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / len, dy / len];
  const at = (k: number, off: number): Pt => [a[0] + ux * k - uy * off, a[1] + uy * k + ux * off];
  return <polyline points={pts([at(-3, 0), at(len / 2 - 2, 0), at(len / 2 - 0.8, -2), at(len / 2 + 0.8, 2), at(len / 2 + 2, 0), at(len + 3, 0)])} fill="none" stroke="#000" strokeWidth={LW.thin} />;
}

function Legend({ x, y, title, lines, max }: { x: number; y: number; title: string; lines: string[]; max: number }) {
  const rows = lines.flatMap((l) => wrapNote(l, max).map((r, i) => (i ? `     ${r}` : r)));
  return (
    <g>
      <text x={x} y={y} fontSize={FS.small} fontWeight="bold">{title}</text>
      {rows.map((l, i) => <text key={i} x={x} y={y + 3.4 * (i + 1)} fontSize={FS.small}>{l}</text>)}
    </g>
  );
}

const numbered = (list: string[], from = 1) => list.map((l, i) => `${i + from}. ${l}`);
const Timbers = ({ at, list }: { at: At; list: Timber[] }) => <g>{list.map((t, i) => <TimberMark key={i} at={at} t={t} />)}</g>;

// ── A-08 ──────────────────────────────────────────────────────────────

const PLAN_KEY = [
  "Stâlp de colț 10 × 10 cm, lemn C24, de la baza pardoselii până în acoperiș",
  "Latura cadrului 5 × 10 cm, lipită de stâlp și prinsă cu șuruburi (tip și număr: inginerul)",
  "Montant al panoului exterior, 5 cm adâncime (lățime 5 sau 10 cm)",
  "Vată minerală 100 mm, umple tot golul cadrului",
  "Fibră de lemn 55 mm între montanții panoului, continuă pe după colț",
  "Membrană de vânt și UV (albastru), întoarsă pe după colț, petrecere bandată ≥ 10 cm",
  "Șipci 25 mm, strat ventilat (plasă de insecte jos și sus)",
  "Lambriu 20 mm, la colț cu rost acoperit de o șipcă",
  "Membrană de vapori (roșu) și OSB 12 mm, rosturile bandate și în colț",
  "Șipci 25 mm și montanți de panou interior, loc pentru cabluri și doze",
  "Gips-fibră 12,5 mm",
  "Montantul golului 5 × 10 cm, de el se prinde tocul",
  "Tocul ferestrei sau al ușii, rost de 1 cm cu bandă elastică",
  "Ancadrament exterior, acoperă rostul și capătul șipcilor",
];

function Corner({ ox, oy }: { ox: number; oy: number }) {
  const L = 0.54;
  const north: At = (s, d) => [ox + p(s), oy + p(d)];
  const west: At = (s, d) => [ox + p(d), oy + p(s)];
  const timbers = wallTimbers(WALL, FRAME_AT_M + POST_M, MODULE_EXT_M - FRAME_AT_M - POST_M).filter((t) => t.s1 < L);
  const turn = (d: number): Pt[] => [north(L, d), north(d, d), west(L, d)];
  const post: Timber = { s0: FRAME_AT_M, s1: FRAME_AT_M + POST_M, d0: FRAME_AT_M, d1: FRAME_AT_M + POST_M, kind: "post" };
  return (
    <g>
      {[north, west].map((at, i) => <WallLayers key={i} at={at} from={0} to={L} bands={WALL} start="mitre" end="open" />)}
      <Timbers at={north} list={timbers} />
      <Timbers at={west} list={timbers} />
      <TimberMark at={north} t={post} />
      <Wind list={turn(WIND_D)} />
      <Vapour list={turn(VAPOUR_D)} />
      <Break a={north(L, 0)} b={north(L, WALL_M)} />
      <Break a={west(L, 0)} b={west(L, WALL_M)} />
      <DimV x={ox + p(L) + 7} y1={oy} y2={oy + p(WALL_M)} cm={WALL_M * 100} />
      <DimH x1={ox} x2={ox + p(FRAME_AT_M)} y={oy - 5} cm={10} />
      <DimH x1={ox + p(0.1)} x2={ox + p(0.2)} y={oy - 5} cm={10} />
      <DimH x1={ox + p(0.2)} x2={ox + p(0.25)} y={oy - 5} cm={5} />
      <text x={ox + p(0.4)} y={oy + p(0.4)} fontSize={FS.normal} textAnchor="middle">interior</text>
      <Mark n={1} x={north(0.15, 0.15)[0]} y={north(0.15, 0.15)[1]} tx={ox + p(0.33)} ty={oy + p(0.33)} />
      <Mark n={2} x={north(0.225, 0.17)[0]} y={north(0.225, 0.17)[1]} tx={ox + p(0.33)} ty={oy + p(0.29)} />
      <Mark n={3} x={north(0.425, 0.08)[0]} y={north(0.425, 0.08)[1]} tx={ox + p(0.46)} ty={oy - 9} />
      <Mark n={4} x={west(0.4, 0.15)[0]} y={west(0.4, 0.15)[1]} tx={ox + p(0.33)} ty={oy + p(0.46)} />
      <Mark n={5} x={west(0.34, midOf("fibre"))[0]} y={west(0.34, 0)[1]} tx={ox - 7} ty={oy + p(0.34)} />
      <Mark n={6} x={ox + p(WIND_D)} y={oy + p(0.26)} tx={ox - 7} ty={oy + p(0.26)} />
      <Mark n={7} x={ox + p(midOf("batten", "exterior"))} y={oy + p(0.18)} tx={ox - 7} ty={oy + p(0.18)} />
      <Mark n={8} x={ox + p(0.01)} y={oy + p(0.1)} tx={ox - 7} ty={oy + p(0.1)} />
      <Mark n={9} x={north(0.5, VAPOUR_D)[0]} y={oy + p(midOf("osb"))} tx={ox + p(0.5)} ty={oy + p(0.31)} />
      <Mark n={10} x={ox + p(0.46)} y={oy + p(midOf("batten", "interior"))} tx={ox + p(0.455)} ty={oy + p(0.31)} />
      <Mark n={11} x={ox + p(0.4)} y={oy + p(midOf("board"))} tx={ox + p(0.405)} ty={oy + p(0.31)} />
    </g>
  );
}

function OpeningEdge({ ox, oy }: { ox: number; oy: number }) {
  const a = 0.36, L = 0.6; // the opening starts at `a`
  const at: At = (s, d) => [ox + p(s), oy + p(d)];
  const box = (s0: number, s1: number, d0: number, d1: number, fill: string, w = LW.mid) => (
    <polygon points={pts([at(s0, d0), at(s1, d0), at(s1, d1), at(s0, d1)])} fill={fill} stroke="#000" strokeWidth={w} />
  );
  const side: Timber = { s0: a - FRAME_SIDE_M, s1: a, d0: FRAME_AT_M, d1: FRAME_AT_M + POST_M, kind: "frame" };
  const inner = depthOf("batten", "interior");
  const panel: Timber[] = [
    { s0: 0.12, s1: 0.22, d0: 0.05, d1: FRAME_AT_M, kind: "panel" },
    { s0: a - 0.05, s1: a, d0: 0.05, d1: FRAME_AT_M, kind: "panel" },
    { s0: 0.12, s1: 0.22, d0: inner[0], d1: inner[1], kind: "panel" },
    { s0: a - 0.05, s1: a, d0: inner[0], d1: inner[1], kind: "panel" },
  ];
  return (
    <g>
      <WallLayers at={at} from={0} to={a} bands={WALL} start="open" end="cut" />
      <Timbers at={at} list={[...panel, side]} />
      <Wind list={[at(0, WIND_D), at(a, WIND_D), at(a, 0.11)]} />
      <Vapour list={[at(0, VAPOUR_D), at(a, VAPOUR_D), at(a, 0.17)]} />
      {box(a + 0.01, a + 0.08, 0.11, 0.18, "#fff", LW.cut)}
      {box(a + 0.08, a + 0.14, 0.12, 0.17, "#fff", LW.cut)}
      {box(a + 0.125, L, 0.138, 0.142, "#CFE3EE", LW.thin)}
      {box(a + 0.125, L, 0.152, 0.156, "#CFE3EE", LW.thin)}
      {box(a, a + 0.01, 0.12, 0.17, "#555", LW.thin)}
      {box(a - 0.06, a + 0.02, -0.02, 0, "#E3C9A1")}
      {box(a, a + 0.02, 0, 0.11, "#E3C9A1")}
      {box(a, a + 0.015, 0.18, WALL_M, "#F0DDBC")}
      <Break a={at(0, 0)} b={at(0, WALL_M)} />
      <Break a={at(L, 0.1)} b={at(L, 0.19)} />
      <DimH x1={ox + p(a - 0.05)} x2={ox + p(a)} y={oy - 10} cm={5} />
      <text x={ox + p(0.5)} y={oy - 4} fontSize={FS.small} textAnchor="middle">gol: fereastră sau ușă</text>
      <text x={ox + p(0.14)} y={oy + p(WALL_M) + 12} fontSize={FS.normal} textAnchor="middle">interior</text>
      <Mark n={12} x={ox + p(a - 0.025)} y={oy + p(0.17)} tx={ox + p(a - 0.06)} ty={oy + p(WALL_M) + 10} />
      <Mark n={13} x={ox + p(a + 0.045)} y={oy + p(0.16)} tx={ox + p(a + 0.06)} ty={oy + p(WALL_M) + 10} />
      <Mark n={14} x={ox + p(a - 0.03)} y={oy + p(-0.01)} tx={ox + p(a - 0.11)} ty={oy - 8} />
      <Mark n={3} x={ox + p(0.17)} y={oy + p(0.07)} tx={ox + p(0.17)} ty={oy - 8} />
      <Mark n={4} x={ox + p(0.06)} y={oy + p(0.15)} tx={ox + p(0.04)} ty={oy + p(WALL_M) + 10} />
    </g>
  );
}

function SharedNode({ ox, oy }: { ox: number; oy: number }) {
  // ox = the grid axis; façade on top, the shared wall goes down into the house
  const R = 0.27, D = 0.5, x0 = ox - p(R);
  const facade: At = (s, d) => [x0 + p(s), oy + p(d)];
  const shared: At = (s, d) => [ox - p(WALL_M / 2) + p(d), oy + p(s)];
  const half = POST_M / 2, side = FRAME_SIDE_M;
  const f = (s0: number): Timber => ({ s0, s1: s0 + side, d0: FRAME_AT_M, d1: FRAME_AT_M + POST_M, kind: "frame" });
  const list = wallTimbers(SHARED_WALL_BANDS, FRAME_AT_M + POST_M, FRAME_AT_M + POST_M + FRAME_LEN_M).filter((t) => t.s1 < D);
  return (
    <g>
      <WallLayers at={facade} from={0} to={2 * R} bands={WALL} start="open" end="open" />
      <WallLayers at={shared} from={WALL_M} to={D} bands={SHARED_WALL_BANDS} start="open" end="open" />
      <Timbers at={facade} list={[f(R - half - side), f(R + half)]} />
      <Timbers at={shared} list={list} />
      <TimberMark at={facade} t={{ s0: R - half, s1: R + half, d0: FRAME_AT_M, d1: FRAME_AT_M + POST_M, kind: "post" }} />
      <Wind list={[facade(0, WIND_D), facade(2 * R, WIND_D)]} />
      <line x1={ox} y1={oy - 9} x2={ox} y2={oy + p(D) + 4} stroke="#000" strokeWidth={LW.thin} strokeDasharray="4 1 0.6 1" />
      <Break a={facade(0, 0)} b={facade(0, WALL_M)} />
      <Break a={facade(2 * R, 0)} b={facade(2 * R, WALL_M)} />
      <Break a={shared(D, 0)} b={shared(D, WALL_M)} />
      <text x={ox - p(0.2)} y={oy + p(0.4)} fontSize={FS.small} textAnchor="middle">modul 1</text>
      <text x={ox + p(0.2)} y={oy + p(0.4)} fontSize={FS.small} textAnchor="middle">modul 2</text>
      <Mark n={1} x={ox - p(0.03)} y={oy + p(0.13)} tx={ox - p(0.1)} ty={oy - 8} />
      <Mark n={2} x={ox} y={oy + p(0.225)} tx={ox + p(0.18)} ty={oy + p(0.32)} />
    </g>
  );
}

export function PlanDetailSheet({ modules }: SheetProps) {
  const multi = modules.length > 1;
  const top = AREA.y + 22;
  const key = numbered(PLAN_KEY);
  const x2 = AREA.x + (multi ? 141 : 185), x3 = AREA.x + 326;
  return (
    <g>
      <Corner ox={AREA.x + 14} oy={top} />
      <Caption x={AREA.x + 68} y={top + 122} title="DETALIU 1: COLȚ" scale="1:5" />
      <OpeningEdge ox={x2} oy={top} />
      <Caption x={x2 + 60} y={top + 78} title="DETALIU 2: MARGINE GOL" scale="1:5" />
      {multi && <SharedNode ox={x3} oy={top} />}
      {multi && <Caption x={x3} y={top + 115} title="DETALIU 3: ÎNTRE MODULE" scale="1:5" />}
      <Legend x={AREA.x + 2} y={top + 138} title="Vedere în plan (tăietură orizontală prin perete)" lines={key} max={100} />
      <Legend x={x2} y={top + 92} title="Structura de lemn" max={70} lines={[
        "Cadrul stă între doi stâlpi: 2,60 m, grinzi 10 × 10 cm sus și jos.",
        "Montanții panourilor, de la stâlp: 20, 65, 125, 185, 235 cm.",
        "Șipcile orizontale ale panourilor: la 35 cm între axe.",
        ...(multi ? ["Între module: un singur perete și un singur stâlp, pe ax."] : []),
        "Orientativ, de confirmat de inginer, inclusiv puntea termică.",
      ]} />
    </g>
  );
}

// ── A-09 ──────────────────────────────────────────────────────────────

const ROOF = roofBandsFit();
const joistRoofM = ROOF[0].m, deckM = ROOF[1].m;
const FLOOR_DEPTH = bandDepths(FLOOR_BANDS);
const joistFloor = FLOOR_DEPTH[FLOOR_BANDS.findIndex((b) => b.kind === "joist")];
const bayCm = Math.round((FRAME_LEN_M / JOIST_BAYS) * 100);

const SECTION_KEY = [
  "Grinda cadrului 10 × 10 cm (jos și sus), între stâlpi",
  "Grindă de margine a pardoselii 10 × 20 cm, prinsă de stâlpi",
  `Grinzi de pardoseală 5 × 20 cm la ≈ ${bayCm} cm, cu vată minerală între ele`,
  "OSB 22 mm cu nut și feder, bandat, peste el pardoseala finită",
  "Placă de fibră de lemn 15 mm și plasă anti-rozătoare, sub grinzi",
  "Membrană de vapori (roșu), întoarsă și bandată pe OSB-ul pardoselii",
  "Membrană de vânt (albastru), coboară peste șorțul de tablă",
  "Șorț de tablă cu picurător, duce apa în afara bazei",
];
const ROOF_KEY = [
  "Grindă de margine a acoperișului 10 × 12 cm, prinsă de stâlpi",
  `Grinzi de acoperiș 8 × 12 cm la ≈ ${bayCm} cm, gol neumplut`,
  "OSB 18 mm în pantă 1,5–2 %, cu bariera de vapori deasupra (roșu)",
  "Izolație PIR, fixată după fișa furnizorului",
  "Membrană EPDM, întoarsă peste bordură",
  "Bordură de lemn și șorț de tablă cu picurător",
];
const SUPPORT_RO = {
  pads: "Reazem reglabil pe plăcuță EPDM, pe pietriș compactat, fără beton",
  "screw-piles": "Pilot metalic înșurubat Ø76 mm cu placă 15 × 15 cm",
  concrete: "Radier de beton armat, după calculul inginerului",
} as const;

function Base({ ox, oy, project }: { ox: number; oy: number; project: SheetProps["project"] }) {
  const bu = buildUp(project);
  const X = (d: number) => ox + p(d), Y = (z: number) => oy - p(z);
  const H = 0.28, R = 0.47, floor = WALL_FLOOR, under = -floor, ground = -floor - bu.groundGap;
  const at: At = (s, d) => [X(d), Y(s)];
  const rim: Timber = { s0: -joistFloor[1], s1: -joistFloor[0], d0: FRAME_AT_M, d1: FRAME_AT_M + POST_M, kind: "frame" };
  const line = (list: Pt[], w = LW.heavy) => <polyline points={pts(list)} fill="none" stroke="#000" strokeWidth={w} />;
  let support: ReactNode = null;
  if (!bu.sunk && project.foundation === "pads") support = <Pedestal cx={X(0.2)} yG={Y(ground)} yTop={Y(under)} denom={DENOM} />;
  if (!bu.sunk && project.foundation === "screw-piles") support = (
    <g>
      <rect x={X(0.2 - 0.038)} y={Y(under)} width={p(0.076)} height={p(bu.groundGap + 0.07)} fill="#d9d9d9" stroke="#000" strokeWidth={LW.mid} />
      <rect x={X(0.125)} y={Y(under)} width={p(0.15)} height={p(0.01)} fill="#555" stroke="#000" strokeWidth={LW.thin} />
    </g>
  );
  if (project.foundation === "concrete") support = (
    <g>
      <rect x={X(-0.1)} y={Y(under)} width={p(R + 0.1)} height={p(0.15)} fill="#eee" stroke="#000" strokeWidth={LW.cut} />
      <Hatch x={X(-0.1)} y={Y(under)} w={p(R + 0.1)} h={p(0.15)} step={3} />
    </g>
  );
  return (
    <g>
      {!bu.sunk && project.foundation !== "concrete" && <Ground x1={X(-0.18)} x2={X(R)} y={Y(ground)} />}
      {!bu.sunk && project.foundation === "concrete" && <Ground x1={X(-0.18)} x2={X(-0.1)} y={Y(ground)} />}
      {support}
      <LayeredRect x={X(0)} y={Y(0)} w={p(R)} h={p(floor)} bands={[...FLOOR_BANDS].reverse()} outside="bottom" openEnds={{ end: true }} />
      <TimberMark at={at} t={rim} />
      <WallLayers at={at} from={0} to={H} bands={WALL} start="cut" end="open" />
      <TimberMark at={at} t={{ s0: 0, s1: FRAME_BEAM_M, d0: FRAME_AT_M, d1: FRAME_AT_M + POST_M, kind: "frame" }} />
      <Wind list={[at(H, WIND_D), at(0.02, WIND_D), at(0.02, -0.004)]} />
      <Vapour list={[at(H, VAPOUR_D), at(-FLOOR_DEPTH[0][1], VAPOUR_D), at(-FLOOR_DEPTH[0][1], 0.33)]} />
      {line([at(0.06, WIND_D - 0.003), at(0.01, WIND_D - 0.003), at(0, -0.006), at(under - 0.015, -0.006), at(under - 0.03, -0.035)])}
      <rect x={X(WALL_M)} y={Y(0.07)} width={p(0.015)} height={p(0.07)} fill="#F0DDBC" stroke="#000" strokeWidth={LW.thin} />
      <Break a={at(H, 0)} b={at(H, WALL_M)} />
      <Break a={at(0, R)} b={at(under, R)} />
      <DimH x1={X(0)} x2={X(0.1)} y={Y(H) - 5} cm={10} />
      <DimH x1={X(0.1)} x2={X(0.2)} y={Y(H) - 5} cm={10} />
      <DimH x1={X(0.2)} x2={X(0.25)} y={Y(H) - 5} cm={5} />
      <DimV x={X(R) + 8} y1={Y(0)} y2={Y(under)} cm={floor * 100} />
      {!bu.sunk && <DimV x={X(R) + 8} y1={Y(under)} y2={Y(ground)} cm={bu.groundGap * 100} />}
      <text x={X(0.28)} y={Y(0) - 1.5} fontSize={FS.small}>{levelRo(0)}</text>
      {!bu.sunk && <text x={X(-0.18)} y={Y(ground) - 1.5} fontSize={FS.small}>{`teren ${levelRo(bu.groundLevel)}`}</text>}
      {bu.sunk && <text x={X(0)} y={Y(under) + 8} fontSize={FS.small}>Reazeme, pietriș, dren și ventilare: planșa A-07.</text>}
      <Mark n={1} x={X(0.15)} y={Y(0.05)} tx={X(0.31)} ty={Y(0.14)} />
      <Mark n={2} x={X(0.15)} y={Y(-0.1)} tx={X(-0.06)} ty={Y(-0.1)} />
      <Mark n={3} x={X(0.33)} y={Y(-0.13)} tx={X(0.4)} ty={Y(-0.13)} />
      <Mark n={4} x={X(0.36)} y={Y(-0.024)} tx={X(0.42)} ty={Y(0.06)} />
      <Mark n={5} x={X(0.4)} y={Y(under + 0.007)} tx={X(0.4)} ty={Y(under) + 7} />
      <Mark n={6} x={X(VAPOUR_D)} y={Y(0.21)} tx={X(0.31)} ty={Y(0.21)} />
      <Mark n={7} x={X(WIND_D)} y={Y(0.18)} tx={X(-0.06)} ty={Y(0.18)} />
      <Mark n={8} x={X(-0.006)} y={Y(-0.18)} tx={X(-0.06)} ty={Y(-0.18)} />
      {!bu.sunk && <Mark n={9} x={X(0.2)} y={Y(under - 0.05)} tx={X(0.03)} ty={Y(under) + 12} />}
    </g>
  );
}
const WALL_FLOOR = FLOOR_DEPTH[FLOOR_DEPTH.length - 1][1];

function RoofEdge({ ox, oy, from }: { ox: number; oy: number; from: number }) {
  // ox = outer face, oy = ceiling (underside of the joists)
  const X = (d: number) => ox + p(d), Y = (z: number) => oy - p(z);
  const H = 0.27, R = 0.45, top = ROOF.reduce((s, b) => s + b.m, 0);
  const at: At = (s, d) => [X(d), Y(s - H)];
  const z: At = (s, d) => [X(d), Y(s)];
  const curb = 0.05;
  const beam = (s0: number, s1: number): Timber => ({ s0, s1, d0: FRAME_AT_M, d1: FRAME_AT_M + POST_M, kind: "frame" });
  const deckTop = joistRoofM + deckM;
  return (
    <g>
      <WallLayers at={at} from={0} to={H} bands={WALL} start="open" end="cut" />
      <LayeredRect x={X(0)} y={Y(top)} w={p(R)} h={p(top)} bands={[...ROOF].reverse()} outside="top" openEnds={{ end: true }} />
      {/* A joist seen along its length, between the edge beams. */}
      <rect x={X(0.2)} y={Y(joistRoofM)} width={p(R - 0.2)} height={p(joistRoofM)} fill="#F0DDBC" stroke="#000" strokeWidth={LW.thin} />
      {[0.35, 0.65].map((k) => <line key={k} x1={X(0.21)} y1={Y(joistRoofM * k)} x2={X(R)} y2={Y(joistRoofM * k)} stroke="#A98" strokeWidth={0.07} />)}
      {/* The outer insulation goes on up to the deck. */}
      <polygon points={pts([z(0, WIND_D), z(joistRoofM, WIND_D), z(joistRoofM, FRAME_AT_M), z(0, FRAME_AT_M)])} fill="#D8C39A" stroke="#444" strokeWidth={0.05} />
      <TimberMark at={z} t={beam(0, joistRoofM)} />
      <TimberMark at={z} t={beam(-FRAME_BEAM_M, 0)} />
      <TimberMark at={z} t={{ s0: deckTop, s1: top + 0.015, d0: 0, d1: curb, kind: "frame" }} />
      <Wind list={[at(0, WIND_D), z(0, WIND_D), z(deckTop, WIND_D)]} />
      <Vapour list={[at(0, VAPOUR_D), z(-0.002, VAPOUR_D)]} />
      <Vapour list={[z(deckTop, curb), z(deckTop, R)]} />
      <polyline points={pts([z(top + 0.003, R), z(top + 0.003, curb + 0.02), z(top + 0.019, curb - 0.005), z(top + 0.019, 0.004)])} fill="none" stroke="#000" strokeWidth={0.8} />
      <polyline points={pts([z(top + 0.024, curb), z(top + 0.024, -0.008), z(joistRoofM - 0.05, -0.008), z(joistRoofM - 0.065, -0.03)])} fill="none" stroke="#000" strokeWidth={LW.cut} />
      <Break a={at(0, 0)} b={at(0, WALL_M)} />
      <Break a={z(0, R)} b={z(top, R)} />
      <DimV x={X(R) + 8} y1={Y(top)} y2={Y(0)} cm={top * 100} />
      <text x={X(0.34)} y={Y(-0.13)} fontSize={FS.normal} textAnchor="middle">interior</text>
      <Mark n={1} x={X(0.15)} y={Y(-0.05)} tx={X(0.31)} ty={Y(-0.06)} />
      <Mark n={from} x={X(0.15)} y={Y(0.05)} tx={X(-0.07)} ty={Y(0.03)} />
      <Mark n={from + 1} x={X(0.36)} y={Y(0.02)} tx={X(0.4)} ty={Y(-0.06)} />
      <Mark n={from + 2} x={X(0.24)} y={Y(deckTop - 0.008)} tx={X(0.2)} ty={Y(top) - 8} />
      <Mark n={from + 3} x={X(0.32)} y={Y(deckTop + 0.03)} tx={X(0.28)} ty={Y(top) - 8} />
      <Mark n={from + 4} x={X(0.39)} y={Y(top + 0.003)} tx={X(0.36)} ty={Y(top) - 8} />
      <Mark n={from + 5} x={X(0.025)} y={Y(top)} tx={X(0.06)} ty={Y(top) - 10} />
    </g>
  );
}

/** Joist plan of one module at 1:50: posts, edge beams, joists. */
function JoistPlan({ ox, oy, width, lines }: { ox: number; oy: number; width: number; lines: string[] }) {
  const q = (m: number) => (m * 1000) / 50;
  const a = FRAME_AT_M, b = MODULE_EXT_M - FRAME_AT_M, c = POST_M;
  const beam = (x: number, y: number, w: number, h: number, k: string) => (
    <rect key={k} x={ox + q(x)} y={oy + q(y)} width={q(w)} height={q(h)} fill="#F0DDBC" stroke="#000" strokeWidth={LW.thin} />
  );
  const cs = joistCentres();
  return (
    <g>
      <rect x={ox} y={oy} width={q(MODULE_EXT_M)} height={q(MODULE_EXT_M)} fill="none" stroke="#000" strokeWidth={LW.mid} strokeDasharray="2 1" />
      {cs.map((x, i) => beam(x - width / 2, a + c, width, b - a - 2 * c, `j${i}`))}
      {beam(a + c, a, FRAME_LEN_M, c, "n")}{beam(a + c, b - c, FRAME_LEN_M, c, "s")}{beam(a, a + c, c, FRAME_LEN_M, "w")}{beam(b - c, a + c, c, FRAME_LEN_M, "e")}
      {[a, b - c].flatMap((x) => [a, b - c].map((y) => (
        <TimberMark key={`${x}${y}`} at={(s, d) => [ox + q(s), oy + q(d)]} t={{ s0: x, s1: x + c, d0: y, d1: y + c, kind: "post" }} />
      )))}
      <DimH x1={ox + q(cs[0])} x2={ox + q(cs[1])} y={oy - 3} cm={(cs[1] - cs[0]) * 100} />
      {lines.map((l, i) => <text key={i} x={ox + q(1.5)} y={oy + q(3) + 4 + i * 3.2} fontSize={FS.small} textAnchor="middle" fontWeight={i ? undefined : "bold"}>{l}</text>)}
    </g>
  );
}

export function SectionDetailSheet({ project }: SheetProps) {
  const sunk = buildUp(project).sunk;
  const base = [...SECTION_KEY, ...(sunk ? [] : [SUPPORT_RO[project.foundation]])];
  const from = base.length + 1;
  const jx = AREA.x + 316;
  return (
    <g>
      <Base ox={AREA.x + 40} oy={AREA.y + 72} project={project} />
      <Caption x={AREA.x + 85} y={AREA.y + 176} title="DETALIU 4: BAZA" scale="1:5" />
      <RoofEdge ox={AREA.x + 188} oy={AREA.y + 62} from={from} />
      <Caption x={AREA.x + 230} y={AREA.y + 132} title="DETALIU 5: ACOPERIȘ" scale="1:5" />
      <JoistPlan ox={jx} oy={AREA.y + 12} width={0.05} lines={["Grinzi pardoseală, un modul", "margine 10 × 20, grinzi 5 × 20 cm, scara 1:50"]} />
      <JoistPlan ox={jx} oy={AREA.y + 94} width={0.08} lines={["Grinzi acoperiș, un modul", "margine 10 × 12, grinzi 8 × 12 cm, scara 1:50"]} />
      <Legend x={AREA.x + 2} y={AREA.y + 190} title="Baza (tăietură verticală prin perete)" lines={numbered(base)} max={100} />
      <Legend x={AREA.x + 2} y={AREA.y + 190 + 3.4 * (base.length + 1) + 2} title="Acoperișul, la marginea înaltă" lines={numbered(ROOF_KEY, from)} max={100} />
      <Legend x={AREA.x + 160} y={AREA.y + 146} title="De reținut" max={76} lines={[
        "La marginea joasă se montează jgheabul (planșa A-06).",
        "Stâlpii trec de la baza pardoselii până la fața de sus a grinzilor de acoperiș.",
        "Aerul trece liber pe sub modul, lemnul nu atinge pământul.",
        "Secțiunile și prinderile sunt orientative, de confirmat de inginer.",
      ]} />
    </g>
  );
}
