/**
 * 1.08 — gazebos and terraces in the permit drawings (Costin, 15 Dec 2026):
 * a terrace is a module without walls, with or without a roof. Under a roof
 * an open side is framed like the house: the 10 × 10 post, the 5 × 10 side
 * of each frame arriving on it and a 10 × 10 top beam; a terrace without a
 * roof is only its floor. Same rules as the app (design/terraceRoof.ts,
 * viewer/frameModel.ts openPortals). A project without open modules does not
 * reach any of this, so its sheets stay as they were.
 */
import { cellKey } from "@/features/design/houseWalls";
import type { ModuleConfig, WallSide } from "@/features/design/store";
import { coverOf, type ModuleCover } from "@/features/design/terraceRoof";
import { INSULATION_RO } from "./layers";
import { planSides, type PlanSides } from "./sharedPlan";

export const hasOpenModules = (modules: ModuleConfig[]) => modules.some((m) => coverOf(m) !== "walls");
/** Some module of the project has walls (a room). */
export const hasRooms = (modules: ModuleConfig[]) => modules.some((m) => coverOf(m) === "walls");
/** Some module of the project has a roof. */
export const hasRoof = (modules: ModuleConfig[]) => modules.some((m) => coverOf(m) !== "deck");

/** Insulation line of the notes, only for the elements the project has. */
export function insulationLineRo(modules: ModuleConfig[]): string {
  const parts = [
    hasRooms(modules) && `pereți — ${INSULATION_RO.wall}`,
    `pardoseală — ${INSULATION_RO.floor}`,
    hasRoof(modules) && `acoperiș — ${INSULATION_RO.roof}`,
  ].filter(Boolean);
  return `Termoizolație (pe element): ${parts.join("; ")}`;
}

/** What one module shows on one of its sides. */
export type SideLook =
  | "wall" // its own wall (exterior or shared)
  | "house" // the wall of the room next to it
  | "portal" // open under the roof: posts, frame sides, top beam
  | "none"; // nothing above the floor (deck, or the joint to the next open module)

export function sideLook(all: Map<string, PlanSides>, m: ModuleConfig, side: WallSide): SideLook {
  const ps = all.get(cellKey(m.row, m.col))!;
  const w = ps.walls[side];
  if (ps.ext.includes(side) || w.role === "shared") return "wall";
  if (w.role === "exterior" && !w.draws) return "house";
  if (w.role === "open" || coverOf(m) === "deck") return "none";
  return "portal";
}

export interface OpenCell { m: ModuleConfig; cover: ModuleCover; look: Record<WallSide, SideLook> }

/** Every module with its cover and what each side shows. */
export function openCells(modules: ModuleConfig[]): Map<string, OpenCell> {
  const all = planSides(modules);
  const sides: WallSide[] = ["north", "south", "east", "west"];
  return new Map(modules.map((m) => [cellKey(m.row, m.col), {
    m, cover: coverOf(m), look: Object.fromEntries(sides.map((s) => [s, sideLook(all, m, s)])) as Record<WallSide, SideLook>,
  }]));
}

/** Short Romanian words for the open modules of a project, for notes. */
export function openModulesRo(modules: ModuleConfig[]): string[] {
  const posts = modules.filter((m) => coverOf(m) === "posts").length, decks = modules.filter((m) => coverOf(m) === "deck").length;
  return [
    posts > 0 && "Modulele deschise (foișor / terasă acoperită) nu au pereți: stâlpi 10 × 10 cm, laturi de cadru 5 × 10 cm și grindă 10 × 10 cm sub acoperiș.",
    decks > 0 && "Terasa fără acoperiș are doar pardoseala din lemn, fără stâlpi și fără acoperiș.",
  ].filter((x): x is string => !!x);
}

/** The same in short lines, for the right column of the plan (A-01). */
export function openModulesShortRo(modules: ModuleConfig[]): string[] {
  const posts = modules.some((m) => coverOf(m) === "posts"), decks = modules.some((m) => coverOf(m) === "deck");
  return [
    ...(posts ? ["Foișor / terasă acoperită: fără pereți; stâlpi 10×10,", "laturi de cadru 5×10 pe stâlpi, grindă 10×10 sub acoperiș."] : []),
    ...(decks ? ["Terasă fără acoperiș: doar pardoseala din lemn."] : []),
  ];
}
