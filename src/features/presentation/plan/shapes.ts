/**
 * 8.05: the presentation's plans as plain shapes, so the slide (DOM SVG) and
 * the PDF (react-pdf SVG) draw exactly the same thing. Units: the drawing's own
 * (floor plan cm, site sketch m), y down
 * (north is up).
 */
export interface Paint { fill?: string; stroke?: string; width?: number; dash?: string; opacity?: number }

export type Shape =
  | ({ k: "poly"; pts: [number, number][]; open?: boolean } & Paint)
  | ({ k: "path"; d: string } & Paint)
  | { k: "text"; x: number; y: number; text: string; size: number; bold?: boolean; color: string; anchor?: "start" | "middle" | "end"; rotate?: number };

export interface Drawing {
  /** viewBox: x, y, width, height */
  box: [number, number, number, number];
  shapes: Shape[];
}

export const rect = (x: number, y: number, w: number, h: number, paint: Paint): Shape =>
  ({ k: "poly", pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], ...paint });
export const line = (a: [number, number], b: [number, number], paint: Paint): Shape =>
  ({ k: "poly", pts: [a, b], open: true, ...paint });

const r2 = (v: number) => Math.round(v * 100) / 100;
export const points = (pts: [number, number][]) => pts.map(([x, y]) => `${r2(x)},${r2(y)}`).join(" ");

export const INK = "#1F2933";
export const SOFT = "#7B8794";

/** North arrow, tip up, `s` cm tall, centred on x. */
export function northArrow(x: number, y: number, s: number, label: string, angleDeg = 0): Shape[] {
  const a = (angleDeg * Math.PI) / 180;
  const at = (dx: number, dy: number): [number, number] =>
    [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)];
  const [tx, ty] = at(0, -s * 0.85);
  return [
    { k: "poly", pts: [at(0, -s / 2), at(s * 0.28, s / 2), at(0, s * 0.28)], fill: INK },
    { k: "poly", pts: [at(0, -s / 2), at(-s * 0.28, s / 2), at(0, s * 0.28)], fill: "#FFFFFF", stroke: INK, width: s / 30 },
    { k: "text", x: tx, y: ty + s * 0.15, text: label, size: s * 0.45, bold: true, color: INK, anchor: "middle" },
  ];
}

/** Dimension line from a to b with end ticks and the text above (or rotated, left of it). */
export function dimension(a: [number, number], b: [number, number], text: string, size: number): Shape[] {
  const vertical = a[0] === b[0];
  const t = size * 0.4;
  const tick = ([x, y]: [number, number]) => line([x - t, y + t], [x + t, y - t], { stroke: INK, width: size / 10 });
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  return [
    line(a, b, { stroke: INK, width: size / 18 }), tick(a), tick(b),
    vertical
      ? { k: "text", x: mx - size * 0.45, y: my, text, size, color: INK, anchor: "middle", rotate: -90 }
      : { k: "text", x: mx, y: my - size * 0.45, text, size, color: INK, anchor: "middle" },
  ];
}
