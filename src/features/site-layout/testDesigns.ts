/** Test helper: modules with the app's default walls. */
import { computeHouseWalls, cellKey, type HouseCell } from "@/features/design/houseWalls";
import { getPresetsForType } from "@/features/design/layouts";
import type { ModuleConfig } from "@/features/design/store";

export function withDefaultWalls(cells: HouseCell[]): ModuleConfig[] {
  const walls = computeHouseWalls(cells);
  return cells.map((c) => ({
    ...c, label: c.moduleType, layoutPreset: getPresetsForType(c.moduleType)[0]?.id ?? "", floorFinish: "oak", wallColor: "alabaster",
    furnitureOverrides: {}, wallConfigs: walls.get(cellKey(c.row, c.col))!,
  }));
}
