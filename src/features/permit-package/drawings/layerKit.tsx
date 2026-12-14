/**
 * 5.27 (A3/A4): walls, floor and roof drawn layer by layer (1:25 convention)
 * from drawings/layers.ts. Pure DOM-SVG in paper mm, converted by svgToPdf
 * (solid fills and lines only: no <pattern>).
 */
import type { Band } from "./layers";
import { LW } from "./svgKit";

export const FILL: Record<Band["kind"], string> = {
  cladding: "#E3C9A1", batten: "#FFFFFF", fibre: "#D8C39A", frame: "#FFFFFF", wool: "#FFFFFF",
  osb: "#C4BBA8", board: "#E9E9E9", joist: "#FFFFFF", pir: "#F2E6A6", deck: "#C4BBA8",
  membrane: "#222222", cavity: "#FFFFFF", finish: "#B88A5A",
};

/** Insulation zigzag (wool) inside a band, along its length. */
function Zigzag({ x, y, w, h, along }: { x: number; y: number; w: number; h: number; along: "x" | "y" }) {
  const t = along === "x" ? h : w;
  const len = along === "x" ? w : h;
  const step = Math.max(0.6, t * 0.7);
  const pts: string[] = [];
  for (let d = 0, i = 0; d <= len + 1e-6; d += step, i++) {
    const across = i % 2 ? t * 0.9 : t * 0.1;
    pts.push(along === "x" ? `${(x + d).toFixed(2)},${(y + across).toFixed(2)}` : `${(x + across).toFixed(2)},${(y + d).toFixed(2)}`);
  }
  return <polyline points={pts.join(" ")} fill="none" stroke="#555" strokeWidth={0.08} />;
}

/** Thin centre dash for a ventilated / service batten zone. */
function AirLine({ x, y, w, h, along }: { x: number; y: number; w: number; h: number; along: "x" | "y" }) {
  return along === "x"
    ? <line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} stroke="#777" strokeWidth={0.06} strokeDasharray="0.8 0.6" />
    : <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#777" strokeWidth={0.06} strokeDasharray="0.8 0.6" />;
}

function BandRect({ b, x, y, w, h, along }: { b: Band; x: number; y: number; w: number; h: number; along: "x" | "y" }) {
  const insulated = b.kind === "frame" || b.kind === "wool" || (b.kind === "joist" && /vată/i.test(b.ro));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={FILL[b.kind]} stroke="#444" strokeWidth={0.05} />
      {insulated && <Zigzag x={x} y={y} w={w} h={h} along={along} />}
      {b.kind === "batten" && <AirLine x={x} y={y} w={w} h={h} along={along} />}
    </g>
  );
}

/** Running start of each thickness: [0, t0, t0 + t1, …]. */
function offsets(ts: number[]): number[] {
  const out: number[] = [];
  ts.reduce((acc, t) => { out.push(acc); return acc + t; }, 0);
  return out;
}

export type Outside = "top" | "bottom" | "left" | "right";

/**
 * A wall (or floor / roof) of `bands` (outside → inside) filling the rectangle
 * x, y, w, h; `outside` says which edge faces out. Thick outline = cut line.
 */
export function LayeredRect({ x, y, w, h, bands, outside, outline = true, openEnds }: {
  x: number; y: number; w: number; h: number; bands: Band[]; outside: Outside; outline?: boolean;
  /** 5.33e: no cut line across the start (west / north) or end of the wall, where it runs on into the next module. */
  openEnds?: { start?: boolean; end?: boolean };
}) {
  const horizontal = outside === "top" || outside === "bottom"; // layers stacked in y
  const total = bands.reduce((s, b) => s + b.m, 0);
  const span = horizontal ? h : w;
  const k = span / total;
  const starts = offsets(bands.map((b) => b.m * k));
  const rects = bands.map((b, i) => {
    const t = b.m * k;
    const from = starts[i];
    const along = horizontal ? "x" : "y";
    if (horizontal) {
      const yy = outside === "top" ? y + from : y + h - from - t;
      return <BandRect key={i} b={b} x={x} y={yy} w={w} h={t} along={along} />;
    }
    const xx = outside === "left" ? x + from : x + w - from - t;
    return <BandRect key={i} b={b} x={xx} y={y} w={t} h={h} along={along} />;
  });
  return (
    <g>
      {rects}
      {outline && !openEnds && <rect x={x} y={y} width={w} height={h} fill="none" stroke="#000" strokeWidth={LW.cut} />}
      {outline && openEnds && <OpenOutline x={x} y={y} w={w} h={h} horizontal={horizontal} {...openEnds} />}
    </g>
  );
}

/** Wall outline without the cut line at an open end (5.33e). */
function OpenOutline({ x, y, w, h, horizontal, start, end }: { x: number; y: number; w: number; h: number; horizontal: boolean; start?: boolean; end?: boolean }) {
  const l = (x1: number, y1: number, x2: number, y2: number, k: string) => <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth={LW.cut} />;
  return (
    <g>
      {horizontal
        ? [l(x, y, x + w, y, "a"), l(x, y + h, x + w, y + h, "b"), !start && l(x, y, x, y + h, "s"), !end && l(x + w, y, x + w, y + h, "e")]
        : [l(x, y, x, y + h, "a"), l(x + w, y, x + w, y + h, "b"), !start && l(x, y, x + w, y, "s"), !end && l(x, y + h, x + w, y + h, "e")]}
    </g>
  );
}

/**
 * Sloped layers (roof laid to falls): the bottom edge is horizontal at
 * `yBottom`; the top of the first band (structure + firrings) runs from
 * `t0` (left) to `t1` (right) thick, and every other band follows the slope.
 * `bands` bottom → top, thicknesses in paper mm.
 */
export function SlopedBands({ x0, x1, yBottom, bands, firstLeft, firstRight }: {
  x0: number; x1: number; yBottom: number; bands: { t: number; b: Band }[]; firstLeft: number; firstRight: number;
}) {
  const tls = bands.map(({ t }, i) => (i === 0 ? firstLeft : t));
  const trs = bands.map(({ t }, i) => (i === 0 ? firstRight : t));
  const ls = offsets(tls), rs = offsets(trs);
  return (
    <g>
      {bands.map(({ b }, i) => {
        const tl = tls[i], tr = trs[i];
        const l = yBottom - ls[i], r = yBottom - rs[i];
        const pts = `${x0},${l} ${x1},${r} ${x1},${r - tr} ${x0},${l - tl}`;
        const el = (
          <g key={i}>
            <polygon points={pts} fill={FILL[b.kind]} stroke="#444" strokeWidth={0.05} />
            {b.kind === "joist" && <line x1={x0} y1={l - tl * 0.5} x2={x1} y2={r - tr * 0.5} stroke="#777" strokeWidth={0.06} strokeDasharray="2 1" />}
          </g>
        );
        return el;
      })}
    </g>
  );
}

/** Total paper thickness of sloped bands at each end (for the outline). */
export function slopedTop(yBottom: number, bands: { t: number }[], firstLeft: number, firstRight: number) {
  const rest = bands.slice(1).reduce((s, b) => s + b.t, 0);
  return { left: yBottom - firstLeft - rest, right: yBottom - firstRight - rest };
}
