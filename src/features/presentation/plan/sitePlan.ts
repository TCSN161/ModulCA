/**
 * 8.05: site sketch of the presentation: the plot as drawn on the map and the
 * house footprint in its middle, turned as on the Land step. The house is not
 * surveyed in: the caption says the position is indicative.
 */
import { isOutdoor } from "@/features/design/houseWalls";
import { MODULE_OUTER_M, moduleOrigin } from "@/features/design/sharedWalls";
import type { ModuleConfig } from "@/features/design/store";
import { isAnnexDesign } from "@/features/site-layout/exits";
import { centroid, signedArea } from "@/features/site-layout/geometry";
import { COLORS } from "@/features/site-layout/palette";
import { gardenShapes } from "@/features/site-layout/planShapes";
import { plotMetres, toMap } from "@/features/site-layout/plot";
import type { SiteLayout } from "@/features/site-layout/types";
import { INK, northArrow, type Drawing, type Shape } from "./shapes";

interface LatLng { lat: number; lng: number }
export interface SiteText { plot: string; house: string; metres: (m: number) => string; north: string; /** Label of the example plot (garden chosen, no plot drawn). */ examplePlot?: string; /** Name of the building when it is an annex in a garden. */ annex?: string }

export { plotMetres };

/** Real area of the plot, m² (0 = no plot). */
export function plotAreaM2(polygon: LatLng[]): number {
  return polygon.length < 3 ? 0 : Math.round(Math.abs(signedArea(plotMetres(polygon))));
}

/** y of the plot's upper edge at a given x (slanted edges: the label must clear them). */
function topEdgeAt(pts: [number, number][], x: number): number {
  const ys = pts.flatMap(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % pts.length];
    return ax !== bx && x >= Math.min(ax, bx) && x <= Math.max(ax, bx) ? [ay + ((x - ax) / (bx - ax)) * (by - ay)] : [];
  });
  return ys.length ? Math.min(...ys) : Math.min(...pts.map((p) => p[1]));
}

/**
 * Without a plot only the house is drawn: no plot is invented, unless the user
 * chose a garden sketch (5.38): then its example plot, named as such.
 */
export function sitePlanDrawing(modules: ModuleConfig[], polygon: LatLng[], rotationDeg: number, t: SiteText, garden?: SiteLayout | null): Drawing {
  const shapes: Shape[] = [];
  const drawn = polygon.length >= 3 ? plotMetres(polygon) : [];
  const toDrawing = toMap(modules, drawn, rotationDeg);
  const plot = drawn.length ? drawn : (garden?.frame.plot ?? []).map(toDrawing);
  const cx = plot.length ? centroid(plot)[0] : 0;
  const o = modules.map((m) => ({ m, ...moduleOrigin(m.row, m.col) }));
  const place = (x: number, z: number): [number, number] => toDrawing([x, z]);
  const S = MODULE_OUTER_M;
  const boxes = o.map(({ m, x, z }) => ({ outdoor: isOutdoor(m.moduleType), pts: [place(x, z), place(x + S, z), place(x + S, z + S), place(x, z + S)] }));

  const all = [...plot, ...boxes.flatMap((b) => b.pts)];
  if (all.length === 0) return { box: [0, 0, 100, 100], shapes };
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const u = Math.max(x1 - x0, y1 - y0) / 100; // 1 % of the drawing: keeps text readable for any plot

  if (plot.length) {
    shapes.push({ k: "poly", pts: plot, fill: garden ? COLORS[garden.style].lawn : "#E6F4EA", stroke: "#3F9142", width: 0.5 * u, dash: `${2.4 * u} ${1.2 * u}` });
    if (garden) shapes.push(...gardenShapes(garden, toDrawing, u));
    const turn = Math.sign(signedArea(plot)) || 1;
    plot.forEach((p, i) => {
      const q = plot[(i + 1) % plot.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 6 * u) return;
      const nx = ((q[1] - p[1]) / len) * turn, ny = (-(q[0] - p[0]) / len) * turn; // outwards
      let deg = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
      if (deg > 90 || deg <= -90) deg += 180;
      shapes.push({ k: "text", x: (p[0] + q[0]) / 2 + nx * 3.2 * u, y: (p[1] + q[1]) / 2 + ny * 3.2 * u + 1.1 * u, text: t.metres(len), size: 3.2 * u, color: "#2F6B33", anchor: "middle", rotate: Math.abs(deg) < 0.5 ? undefined : deg });
    });
    // with a garden the name goes outside: trees and hedges fill the inside
    shapes.push({ k: "text", x: cx, y: topEdgeAt(plot, cx) + (garden ? -6.4 : 6) * u, text: garden?.frame.example ? t.examplePlot ?? t.plot : t.plot, size: 3.4 * u, bold: true, color: "#2F6B33", anchor: "middle" });
  }
  for (const b of boxes) if (b.outdoor) shapes.push({ k: "poly", pts: b.pts, fill: "#FFFFFF", stroke: INK, width: 0.25 * u, dash: `${u} ${0.7 * u}` });
  for (const b of boxes) if (!b.outdoor) shapes.push({ k: "poly", pts: b.pts, fill: "#C8956C", stroke: "#C8956C", width: 0.2 * u });
  if (boxes.length && garden) {
    // the name sits on the house: the garden fills the space around it
    const c = (boxes.find((b) => !b.outdoor) ?? boxes[0]).pts;
    shapes.push({ k: "text", x: (c[0][0] + c[2][0]) / 2, y: (c[0][1] + c[2][1]) / 2 + 0.3, text: (isAnnexDesign(modules) && t.annex) || t.house, size: Math.min(3.4 * u, 0.9), bold: true, color: INK, anchor: "middle" });
  } else if (boxes.length) {
    const low = Math.max(...boxes.flatMap((b) => b.pts.map((p) => p[1])));
    shapes.push({ k: "text", x: cx, y: low + 4.6 * u, text: t.house, size: 3.4 * u, bold: true, color: INK, anchor: "middle" });
  }
  shapes.push(...northArrow(x1 + 11 * u, y0 + 8 * u, 9 * u, t.north));
  const top = garden ? 11 : 8;
  return { box: [x0 - 9 * u, y0 - top * u, x1 - x0 + 27 * u, y1 - y0 + (top + 8) * u], shapes };
}
