/**
 * 5.30 — the annex's electrical installation as data: one source for the
 * single-line scheme (IE-01), the placement plan and the materials list.
 *
 * Scheme (draft, to be designed / checked by an ANRE-authorised electrician,
 * normativ I7/2011): a separate circuit from the house panel, RCBO C16 A /
 * 30 mA (or MCB 16 A + RCD 30 mA), feeder 3×2,5 mm² to a small panel TE-A in
 * the annex: main isolator, C10 lighting (3×1,5 mm²), C16 sockets (3×2,5 mm²),
 * PE bar tied to the house earthing. Per module: 3 sockets with earth, one
 * switch next to the door (lock side, 5.29 door data), one interior LED; one
 * IP44 light outside each exterior door.
 * Points are in footprint metres: x from the west edge, y from the north edge
 * (the drawings' frame, north up). Pure.
 */
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { MODULE_EXT_M } from "./projectData";
import { WALL_M, gridBox, moduleXY } from "./drawings/geometry";
import { moduleOpenings, type PlanOpening } from "./drawings/planFloor";
import { withHouseDoors } from "@/features/design/houseDoors";
import { cellKey } from "@/features/design/houseWalls";
import { siteChecks, siteLayoutFor } from "./sitePlan";
import type { PackageInputs } from "./types";

export type ElecKind = "socket" | "switch" | "light" | "light-ext" | "panel";

export interface ElecPoint {
  kind: ElecKind;
  x: number;
  y: number;
  /** Wall it sits on (none for the ceiling light). */
  side?: WallSide;
  /** Mounting height above the finished floor, m. */
  heightM: number;
  /** Circuit in TE-A: "C1" lighting, "C2" sockets; the panel itself has none. */
  circuit?: "C1" | "C2";
}

export const ELEC = {
  /** House panel protection of the annex circuit. */
  houseBreakerRo: "RCBO C16 A / 30 mA, tip A (sau MCB C16 A + RCD 30 mA)",
  feederRo: "cablu 3×2,5 mm² Cu (CYY-F / NYM-J), în tub de protecție",
  mainSwitchRo: "separator 2P 25 A",
  lightingRo: "C1 iluminat — MCB C10 A, cablu 3×1,5 mm²",
  socketsRo: "C2 prize — MCB C16 A, cablu 3×2,5 mm²",
  socketHeightM: 0.3,
  switchHeightM: 1.1,
  panelHeightM: 1.6,
  extLightHeightM: 2.0,
  /** Default feeder length when the site plan gives no house distance, m. */
  defaultFeederM: 20,
} as const;

const SIDES: WallSide[] = ["north", "south", "east", "west"];
const STEP: Record<WallSide, [number, number]> = { north: [-1, 0], south: [1, 0], east: [0, 1], west: [0, -1] };
const INNER = WALL_M + 0.06; // symbol just inside the wall
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Point on a module wall: s along it (from the west / north end), d inwards from the outer face. */
function onWall(mx: number, my: number, side: WallSide, s: number, d: number): { x: number; y: number } {
  const P = MODULE_EXT_M;
  if (side === "north") return { x: r2(mx + s), y: r2(my + d) };
  if (side === "south") return { x: r2(mx + s), y: r2(my + P - d) };
  if (side === "west") return { x: r2(mx + d), y: r2(my + s) };
  return { x: r2(mx + P - d), y: r2(my + s) };
}

const clampS = (s: number) => Math.min(MODULE_EXT_M - INNER - 0.1, Math.max(INNER + 0.1, s));

/** Lock side of a door, 15 cm from the frame (the switch goes there, inside). */
const lockS = (o: PlanOpening, gap: number) => clampS(o.hingeAtStart ? o.a + o.w + gap : o.a - gap);
const hingeS = (o: PlanOpening, gap: number) => clampS(o.hingeAtStart ? o.a - gap : o.a + o.w + gap);

/**
 * TE-A on the hinge side of the door when there is 50 cm of wall there, else on
 * the side wall next to that corner (the door is often near a corner, 5.29).
 */
function panelBeside(o: PlanOpening, solid: (s: WallSide) => boolean): { side: WallSide; s: number } {
  const lo = INNER, hi = MODULE_EXT_M - INNER;
  const room = o.hingeAtStart ? o.a - lo : hi - (o.a + o.w);
  if (room >= 0.5) return { side: o.side, s: hingeS(o, Math.min(0.35, room / 2)) };
  const horizontal = o.side === "north" || o.side === "south";
  const side: WallSide = horizontal ? (o.hingeAtStart ? "west" : "east") : (o.hingeAtStart ? "north" : "south");
  if (!solid(side)) return { side: o.side, s: hingeS(o, 0.35) };
  // Along the side wall, 45 cm from the door wall's inner face.
  const nearEnd = o.side === "south" || o.side === "east";
  return { side, s: clampS(nearEnd ? hi - 0.45 : lo + 0.45) };
}

export interface ElectricalLayout {
  points: ElecPoint[];
  /** Exterior doors (one IP44 light each). */
  exteriorDoors: number;
}

export function electricalLayout(modules: ModuleConfig[]): ElectricalLayout {
  if (!modules.length) return { points: [], exteriorDoors: 0 };
  const b = gridBox(modules);
  const at = new Set(modules.map((m) => `${m.row},${m.col}`));
  const points: ElecPoint[] = [];
  let exteriorDoors = 0;
  let panelDone = false;
  const last = modules[modules.length - 1], lastKey = cellKey(last.row, last.col);
  for (const m of withHouseDoors(modules)) {
    const { x: mx, y: my } = moduleXY(m, b); // 5.33e: 2.75 m pitch
    const exterior = (s: WallSide) => !at.has(`${m.row + STEP[s][0]},${m.col + STEP[s][1]}`);
    const ops = moduleOpenings(m);
    const extDoors = ops.filter((o) => o.kind === "door" && exterior(o.side));
    const door = extDoors[0] ?? ops.find((o) => o.kind === "door");
    // Switch next to the door, lock side, inside (5.29 door data).
    const sw = door
      ? { side: door.side, s: lockS(door, 0.15) }
      : { side: SIDES.find((s) => exterior(s) && m.wallConfigs?.[s] !== "none") ?? "north", s: 0.45 };
    points.push({ kind: "switch", ...onWall(mx, my, sw.side, sw.s, INNER), side: sw.side, heightM: ELEC.switchHeightM, circuit: "C1" });
    // Panel TE-A once, on the door wall at the hinge side.
    let panel: { side: WallSide; s: number } | null = null;
    if (!panelDone && (door || cellKey(m.row, m.col) === lastKey)) {
      panel = door ? panelBeside(door, (side) => exterior(side) && !ops.some((o) => o.side === side && o.kind === "door")) : { side: sw.side, s: clampS(sw.s + 0.5) };
      points.push({ kind: "panel", ...onWall(mx, my, panel.side, panel.s, INNER), side: panel.side, heightM: ELEC.panelHeightM });
      panelDone = true;
    }
    // Ceiling light in the middle.
    points.push({ kind: "light", x: r2(mx + MODULE_EXT_M / 2), y: r2(my + MODULE_EXT_M / 2), heightM: 0, circuit: "C1" });
    // IP44 light outside each exterior door, above the lock side.
    for (const o of extDoors) {
      exteriorDoors++;
      points.push({ kind: "light-ext", ...onWall(mx, my, o.side, o.hingeAtStart ? o.a + o.w + 0.2 : o.a - 0.2, -0.08), side: o.side, heightM: ELEC.extLightHeightM, circuit: "C1" });
    }
    // 3 sockets: solid walls first, then window walls, then the door wall; away from openings and the switch / panel.
    const rank = (s: WallSide) => (m.wallConfigs?.[s] === "door" ? 2 : m.wallConfigs?.[s] === "window" ? 1 : 0);
    const sides = SIDES.filter((s) => m.wallConfigs?.[s] !== "none" && (exterior(s) || m.wallConfigs?.[s] !== undefined))
      .sort((a, c) => rank(a) - rank(c));
    const free = (side: WallSide, s: number) =>
      !ops.some((o) => o.side === side && s > o.a - 0.2 && s < o.a + o.w + 0.2) &&
      !(side === sw.side && Math.abs(s - sw.s) < 0.4) &&
      !(panel && side === panel.side && Math.abs(s - panel.s) < 0.4);
    const picks: { side: WallSide; s: number }[] = [];
    for (const s of [1.5, 0.7, 2.3]) {
      for (const side of sides) {
        if (picks.length < 3 && free(side, s) && !picks.some((p) => p.side === side)) picks.push({ side, s });
      }
    }
    for (const s of [0.7, 2.3, 1.5]) for (const side of sides) {
      if (picks.length < 3 && free(side, s) && !picks.some((p) => p.side === side && Math.abs(p.s - s) < 0.5)) picks.push({ side, s });
    }
    for (const p of picks) points.push({ kind: "socket", ...onWall(mx, my, p.side, p.s, INNER), side: p.side, heightM: ELEC.socketHeightM, circuit: "C2" });
  }
  return { points, exteriorDoors };
}

export interface ElectricalQuantities {
  sockets: number;
  switches: number;
  interiorLights: number;
  exteriorLights: number;
  /** Feeder house panel → TE-A, 3×2,5 mm², m. */
  feederM: number;
  /** Socket circuit in the annex, 3×2,5 mm², m. */
  socketCableM: number;
  /** Lighting circuit, 3×1,5 mm², m. */
  lightCableM: number;
}

/**
 * Feeder length from the annex ↔ house distance on the site plan: distance +
 * 10 m (risers, route around obstacles), rounded up to 5 m.
 */
export function feederLength(houseDistanceM?: number | null): number {
  if (houseDistanceM === undefined || houseDistanceM === null || !Number.isFinite(houseDistanceM)) return ELEC.defaultFeederM;
  return Math.max(10, Math.ceil((houseDistanceM + 10) / 5) * 5);
}

export function electricalQuantities(modules: ModuleConfig[], feederM: number = ELEC.defaultFeederM): ElectricalQuantities {
  const { points, exteriorDoors } = electricalLayout(modules);
  const n = Math.max(1, modules.length);
  const count = (k: ElecKind) => points.filter((p) => p.kind === k).length;
  return {
    sockets: count("socket"),
    switches: count("switch"),
    interiorLights: count("light"),
    exteriorLights: exteriorDoors,
    feederM,
    socketCableM: 8 * n,
    lightCableM: 6 * n + 3 * exteriorDoors,
  };
}

/** Feeder length of a package from its site plan (house drawn by the client), else the default. */
export function packageFeederM(inp: Pick<PackageInputs, "project" | "sitePlan">): number {
  const l = siteLayoutFor(inp);
  return feederLength(l.schematic.house ? null : siteChecks(l).houseM);
}
