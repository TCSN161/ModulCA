/** 8.05: doors and windows behind the "doors and windows" cost line (each wall once, as priced). */
import { cellKey } from "@/features/design/houseWalls";
import { deriveWalls, pricedSides } from "@/features/design/sharedWalls";
import type { ModuleConfig } from "@/features/design/store";

export function countOpenings(modules: ModuleConfig[]): { doors: number; windows: number } {
  const types = pricedSides(modules).map((p) => p.type);
  return {
    doors: types.filter((t) => t === "door").length,
    windows: types.filter((t) => t === "window" || t === "window-high").length,
  };
}

/** The same for one module's own walls (floor plan table). */
export function moduleOpenings(m: ModuleConfig): { doors: number; windows: number } {
  const types = Object.values(m.wallConfigs ?? {});
  return { doors: types.filter((t) => t === "door").length, windows: types.filter((t) => t.startsWith("window")).length };
}

/**
 * Room types of the house, one per room: modules of the same type with no wall
 * between them are one room (three open living modules = "1 living").
 */
export function houseRooms(modules: ModuleConfig[]): string[] {
  const walls = deriveWalls(modules);
  const byCell = new Map(modules.map((m) => [cellKey(m.row, m.col), m]));
  const seen = new Set<string>();
  const rooms: string[] = [];
  for (const start of modules) {
    if (seen.has(cellKey(start.row, start.col))) continue;
    rooms.push(start.moduleType);
    const queue = [start];
    while (queue.length) {
      const m = queue.pop()!, k = cellKey(m.row, m.col);
      if (seen.has(k)) continue;
      seen.add(k);
      const w = walls.get(k)!;
      for (const [side, dr, dc] of [["north", -1, 0], ["south", 1, 0], ["west", 0, -1], ["east", 0, 1]] as const) {
        const next = byCell.get(cellKey(m.row + dr, m.col + dc));
        if (next && next.moduleType === m.moduleType && w[side].role === "open") queue.push(next);
      }
    }
  }
  return rooms;
}
