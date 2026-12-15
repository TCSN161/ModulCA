/**
 * 5.27 (architect feedback A10): a schematic axonometry of the project in
 * wood colours, drawn as vectors so it works in Node and in the browser
 * (no 3D renderer server-side). Isometric, from the south-east (south and
 * east façades) or from the north-west (north and west, with the gutter).
 * Same openings as the drawings (moduleOpenings: door near the corner).
 * Pure DOM-SVG; units = whatever box the caller gives (mm on the PDF page).
 */
import type { ModuleConfig, WallSide } from "@/features/design/store";
import type { ProjectData } from "../types";
import { MODULE_EXT_M as M } from "../projectData";
import { heightSpec } from "@/features/design/annex/moduleHeight";
import { buildUp, entranceSteps, footprintM, gridBox, moduleXY } from "./geometry";
import { moduleOpenings } from "./planFloor";
import { withHouseDoors } from "@/features/design/houseDoors";
import { cellKey } from "@/features/design/houseWalls";
import { hasOpenModules, hasRoof, openCells } from "./openModules";
import { planSides } from "./sharedPlan";
import { OpenModuleAxo } from "./axonometryOpen";

export type AxoView = "se" | "nw";

const C = {
  lit: "#C99A63", shade: "#A7743F", board: "#8C5D31", roof: "#575C63", fascia: "#3F4349",
  glass: "#8FB0C2", frame: "#3A3A3A", door: "#6E4527", casing: "#E7CFA6", ground: "#E6EBDD", step: "#D9B98A",
};

type V3 = [number, number, number];
const COS = Math.cos(Math.PI / 6), SIN = Math.sin(Math.PI / 6);

export function Axonometry({ modules, project, view, x, y, w, h }: {
  modules: ModuleConfig[]; project: ProjectData; view: AxoView; x: number; y: number; w: number; h: number;
}) {
  const b = gridBox(modules);
  const { w: Wm, d: Dm } = footprintM(modules); // 5.33e: 2.75 m pitch, each module keeps its 3.00 m box
  const bu = buildUp(project);
  // 5.28 sunk: the walls are seen from the natural ground up; the gravel dish is drawn around.
  const gap = bu.sunk ? 0 : bu.groundGap, top = bu.total, roofT = bu.roof;
  const hs = heightSpec(project.heightVariant);
  const fl = bu.groundGap + bu.floor; // ±0,00 above ground
  // Rotate the world for the north-west view, then isometric projection.
  const rot = ([X, Y, H]: V3): V3 => (view === "se" ? [X, Y, H] : [Wm - X, Dm - Y, H]);
  const raw = (v: V3) => { const [X, Y, H] = rot(v); return [(X - Y) * COS, (X + Y) * SIN - H] as [number, number]; };
  const corners: V3[] = [[0, 0, 0], [Wm, 0, 0], [0, Dm, 0], [Wm, Dm, 0], [0, 0, top], [Wm, 0, top], [0, Dm, top], [Wm, Dm, top]];
  const pad = 0.9;
  const pts = corners.map(raw);
  const minU = Math.min(...pts.map((p) => p[0])) - pad, maxU = Math.max(...pts.map((p) => p[0])) + pad;
  const minV = Math.min(...pts.map((p) => p[1])) - 0.3, maxV = Math.max(...pts.map((p) => p[1])) + pad;
  const k = Math.min(w / (maxU - minU), h / (maxV - minV));
  const ox = x + (w - (maxU - minU) * k) / 2, oy = y + (h - (maxV - minV) * k) / 2;
  const P = (v: V3) => { const [u, vv] = raw(v); return `${(ox + (u - minU) * k).toFixed(2)},${(oy + (vv - minV) * k).toFixed(2)}`; };
  const poly = (vs: V3[], fill: string, stroke = "#2b2b2b", sw = 0.15, extra: Record<string, unknown> = {}) =>
    <polygon points={vs.map(P).join(" ")} fill={fill} stroke={stroke} strokeWidth={sw} {...extra} />;

  const at = new Set(modules.map((m) => `${m.row},${m.col}`));
  const visible: WallSide[] = view === "se" ? ["south", "east"] : ["north", "west"];
  const nb: Record<WallSide, [number, number]> = { north: [-1, 0], south: [1, 0], east: [0, 1], west: [0, -1] };
  const depth = (m: ModuleConfig) => { const o = moduleXY(m, b); const [X, Y] = rot([o.x + M / 2, o.y + M / 2, 0]); return X + Y; };
  const sorted = [...withHouseDoors(modules)].sort((a, c) => depth(a) - depth(c));
  const steps = entranceSteps(bu);
  // 1.08: gazebos / terraces: open modules drawn by axonometryOpen.tsx, rooms show every exterior wall.
  const open = hasOpenModules(modules);
  const cells = open ? openCells(modules) : null;
  const ext = open ? planSides(modules) : null;

  /** World point on a face: s along the wall from its west / north end, z height above ground. */
  const face = (m: ModuleConfig, side: WallSide) => {
    const { x: x0, y: y0 } = moduleXY(m, b);
    return (s: number, z: number, out = 0): V3 =>
      side === "south" ? [x0 + s, y0 + M + out, z] : side === "north" ? [x0 + s, y0 - out, z]
        : side === "east" ? [x0 + M + out, y0 + s, z] : [x0 - out, y0 + s, z];
  };

  return (
    <g>
      {poly([[-0.8, -0.8, 0], [Wm + 0.8, -0.8, 0], [Wm + 0.8, Dm + 0.8, 0], [-0.8, Dm + 0.8, 0]], C.ground, "none")}
      {bu.sunk && poly([[-0.6, -0.6, 0], [Wm + 0.6, -0.6, 0], [Wm + 0.6, Dm + 0.6, 0], [-0.6, Dm + 0.6, 0]], "#D9D2C0", "#8a8170", 0.15)}
      {poly([[0.1, 0.1, 0], [Wm + 0.35, 0.1, 0], [Wm + 0.35, Dm + 0.35, 0], [0.1, Dm + 0.35, 0]], "#000", "none", 0, { fillOpacity: 0.18 })}
      {sorted.map((m) => {
        const { x: x0, y: y0 } = moduleXY(m, b);
        const cell = cells?.get(cellKey(m.row, m.col));
        if (cell && cell.cover !== "walls") {
          return (
            <OpenModuleAxo key={`${m.row},${m.col}`} cell={cell} origin={{ x: x0, y: y0 }} view={view} top={top} roofT={roofT} gap={gap} fl={fl}
              poly={(vs, fill, stroke, sw) => poly(vs, fill, stroke, sw)} depth={(v) => { const [X, Y] = rot(v); return X + Y; }} />
          );
        }
        const sides = ext
          ? visible.filter((s) => ext.get(cellKey(m.row, m.col))!.ext.includes(s))
          : visible.filter((s) => !at.has(`${m.row + nb[s][0]},${m.col + nb[s][1]}`));
        return (
          <g key={`${m.row},${m.col}`}>
            {sides.map((side) => {
              const f = face(m, side);
              const fill = side === "south" || side === "west" ? C.lit : C.shade;
              const ops = moduleOpenings(m).filter((o) => o.side === side);
              return (
                <g key={side}>
                  {poly([f(0, gap), f(3, gap), f(3, top), f(0, top)], fill, "#2b2b2b", 0.2)}
                  {Array.from({ length: 19 }, (_, j) => (
                    <polyline key={j} points={`${P(f(0.15 * (j + 1), gap + 0.02))} ${P(f(0.15 * (j + 1), top - roofT))}`} stroke={C.board} strokeWidth={0.08} fill="none" />
                  ))}
                  {ops.map((o, j) => {
                    const sill = o.kind === "door" ? 0 : Math.max(0.6, hs.windowTopM - 1.0);
                    const head = o.kind === "door" ? hs.doorM : hs.windowTopM;
                    const z0 = fl + sill, z1 = fl + head;
                    return (
                      <g key={j}>
                        {poly([f(o.a - 0.07, z0 - (o.kind === "door" ? 0 : 0.03)), f(o.a + o.w + 0.07, z0), f(o.a + o.w + 0.07, z1 + 0.07), f(o.a - 0.07, z1 + 0.07)], C.casing)}
                        {poly([f(o.a, z0), f(o.a + o.w, z0), f(o.a + o.w, z1), f(o.a, z1)], o.kind === "door" ? C.door : C.glass, C.frame, 0.25)}
                        {o.kind === "window" && <polyline points={`${P(f(o.a + o.w / 2, z0))} ${P(f(o.a + o.w / 2, z1))}`} stroke={C.frame} strokeWidth={0.25} fill="none" />}
                        {o.kind === "door" && steps.treads.map((lv, t) => {
                          const zt = fl + lv;
                          const d0 = t * steps.depth, d1 = (t + 1) * steps.depth;
                          const a0 = o.a - steps.extraWidth / 2, a1 = o.a + o.w + steps.extraWidth / 2;
                          return (
                            <g key={t}>
                              {poly([f(a0, zt, d1), f(a1, zt, d1), f(a1, 0, d1), f(a0, 0, d1)], C.shade)}
                              {poly([f(a0, zt, d0), f(a1, zt, d0), f(a1, zt, d1), f(a0, zt, d1)], C.step)}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                  {poly([f(0, top - roofT), f(3, top - roofT), f(3, top), f(0, top)], C.fascia, "#222", 0.15)}
                </g>
              );
            })}
            {poly([[x0, y0, top], [x0 + 3, y0, top], [x0 + 3, y0 + 3, top], [x0, y0 + 3, top]], C.roof, "#222", 0.2)}
          </g>
        );
      })}
      {view === "nw" && (!open || hasRoof(modules)) && (
        <g>
          <polyline points={`${P([-0.05, -0.08, top - 0.08])} ${P([Wm + 0.05, -0.08, top - 0.08])}`} stroke="#8A8A8A" strokeWidth={Math.max(0.6, 0.12 * k)} fill="none" />
          <polyline points={`${P([0.15, -0.1, top - 0.1])} ${P([0.15, -0.1, 0.12])}`} stroke="#8A8A8A" strokeWidth={Math.max(0.5, 0.08 * k)} fill="none" />
        </g>
      )}
    </g>
  );
}
