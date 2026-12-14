import { FINISH_LEVELS } from "@/shared/types";
import { basePriceOf, pricedWithoutWalls } from "../../terraceRoof";
import { getEffectiveThickness, WALL_THICKNESS_SPECS } from "../../store";
import type { ModuleConfig, WallSide, WallType } from "../../store";

/** Wall upgrade pricing (EUR), mirrors the store constants */
export const WALL_PRICES: Record<WallType, number> = {
  solid: 0,
  window: 800,
  "window-high": 350,
  door: 600,
  none: -200,
  shared: 0,
};

/** A terrace's or gazebo's price already leaves the walls out. */
export const wallPrice = (moduleType: string, type: WallType) => (type === "none" && pricedWithoutWalls(moduleType) ? 0 : WALL_PRICES[type]);

const WALL_SIDES: WallSide[] = ["north", "south", "east", "west"];

/**
 * 1.08: the estimate of one module, used by both side panels of the Configure step.
 * They showed two different prices (with and without the windows and the door).
 */
export function moduleEstimate(mod: ModuleConfig, finishLevel: string) {
  const finish = FINISH_LEVELS.find((f) => f.id === finishLevel);
  const basePrice = finish ? basePriceOf(mod, finish) : 0;
  const thickness = getEffectiveThickness(mod);
  const wallCost = WALL_SIDES.reduce((sum, s) => sum + wallPrice(mod.moduleType, mod.wallConfigs[s]), 0);
  const thicknessCost = WALL_SIDES.reduce((sum, s) => sum + WALL_THICKNESS_SPECS[thickness[s]].costPerWall, 0);
  return { basePrice, wallCost, thicknessCost, total: basePrice + wallCost + thicknessCost };
}
