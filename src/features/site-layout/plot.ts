/** 5.38: the plot from the map in the house frame, or an example plot when none is drawn. */
import { MODULE_OUTER_M, moduleOrigin } from "@/features/design/sharedWalls";
import { D } from "./dims";
import { bounds, box, centroid } from "./geometry";
import type { Pt, SiteFrame } from "./types";

interface LatLng { lat: number; lng: number }
interface Cell { row: number; col: number }

/** Plot corners in metres around their middle, y down (north up). */
export function plotMetres(polygon: LatLng[]): Pt[] {
  const lat0 = polygon.reduce((s, p) => s + p.lat, 0) / polygon.length;
  const lng0 = polygon.reduce((s, p) => s + p.lng, 0) / polygon.length;
  const k = 111_320;
  return polygon.map((p) => [(p.lng - lng0) * k * Math.cos((lat0 * Math.PI) / 180), -(p.lat - lat0) * k]);
}

/** Middle of the house footprint, house frame. */
export function houseMiddle(modules: Cell[]): Pt {
  if (modules.length === 0) return [0, 0];
  const b = bounds(modules.flatMap((m) => { const { x, z } = moduleOrigin(m.row, m.col); return box(x, z, x + MODULE_OUTER_M, z + MODULE_OUTER_M); }));
  return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
}

/** House frame → map drawing (metres, y down, north up): the house sits on the plot's centre of mass, turned as on the Land step. */
export function toMap(modules: Cell[], plot: Pt[], rotationDeg: number): (p: Pt) => Pt {
  const [cx, cy] = plot.length ? centroid(plot) : [0, 0];
  const [mx, mz] = houseMiddle(modules);
  // grid.ts turns counter-clockwise with y up; here y points down
  const a = (rotationDeg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  return ([x, z]) => {
    const dx = x - mx, up = -(z - mz);
    return [cx + dx * cos - up * sin, cy - (dx * sin + up * cos)];
  };
}

export function siteFrame(modules: Cell[], polygon: LatLng[], rotationDeg: number, annex: boolean): SiteFrame {
  const a = (rotationDeg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const north: Pt = [sin, -cos];
  const [mx, mz] = houseMiddle(modules);
  if (polygon.length >= 3) {
    const map = plotMetres(polygon);
    const [cx, cy] = centroid(map);
    return {
      north, example: false,
      plot: map.map(([X, Y]) => {
        const dx = X - cx, up = -(Y - cy);
        return [mx + dx * cos + up * sin, mz + dx * sin - up * cos];
      }),
    };
  }
  const { x, z } = { x: modules.map((m) => moduleOrigin(m.row, m.col).x), z: modules.map((m) => moduleOrigin(m.row, m.col).z) };
  const size = (v: number[], min: number) => Math.max(min, (v.length ? Math.max(...v) - Math.min(...v) : 0) + MODULE_OUTER_M + 2 * D.examplePlotMargin);
  const w = size(x, annex ? D.examplePlotAnnexW : D.examplePlotHouseW), d = size(z, annex ? D.examplePlotAnnexD : D.examplePlotHouseD);
  return { north, example: true, plot: box(mx - w / 2, mz - d / 2, mx + w / 2, mz + d / 2) };
}
