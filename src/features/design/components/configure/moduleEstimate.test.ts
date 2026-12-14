import { describe, it, expect } from "vitest";
import { FINISH_LEVELS } from "@/shared/types";
import type { ModuleConfig } from "../../store";
import { moduleEstimate } from "./moduleEstimate";

const mod = (w: ModuleConfig["wallConfigs"]) => ({ row: 0, col: 0, moduleType: "bedroom", wallConfigs: w }) as ModuleConfig;

describe("moduleEstimate (1.08)", () => {
  it("adds the door and the windows to the finish price", () => {
    const base = FINISH_LEVELS.find((f) => f.id === "standard")!.pricePerModule;
    const e = moduleEstimate(mod({ north: "solid", south: "door", east: "window", west: "window" }), "standard");
    expect(e.wallCost).toBe(2200);
    expect(e.total).toBe(base + 2200 + e.thicknessCost);
  });
});
