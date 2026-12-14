import { FINISH_LEVELS } from "@/shared/types";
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

const WALL_SIDES: WallSide[] = ["north", "south", "east", "west"];

/**
 * 1.08: the estimate of one module, used by both side panels of the Configure step.
 * They showed two different prices (with and without the windows and the door).
 */
export function moduleEstimate(mod: ModuleConfig, finishLevel: string) {
  const basePrice = FINISH_LEVELS.find((f) => f.id === finishLevel)?.pricePerModule ?? 0;
  const thickness = getEffectiveThickness(mod);
  const wallCost = WALL_SIDES.reduce((sum, s) => sum + WALL_PRICES[mod.wallConfigs[s]], 0);
  const thicknessCost = WALL_SIDES.reduce((sum, s) => sum + WALL_THICKNESS_SPECS[thickness[s]].costPerWall, 0);
  return { basePrice, wallCost, thicknessCost, total: basePrice + wallCost + thicknessCost };
}
