import { describe, expect, it } from "vitest";
import { buildModules } from "@/features/design/landSync";
import { builtAreaM2 } from "@/features/design/sharedWalls";
import { computeDesignStats } from "@/features/design/store";
import { canAddModule, countedModules, fitsModuleLimit, moduleUsage } from "./moduleLimit";

const of = (rooms: number, terraces: number, extra: string[] = []) =>
  [...Array(rooms).fill("bedroom"), ...Array(terraces).fill("terrace"), ...extra].map((moduleType: string) => ({ moduleType }));

describe("plan module limit: one terrace free per 3 enclosed modules", () => {
  it.each([
    [6, 2, 6], [6, 3, 7], [2, 1, 3], [3, 1, 3], [5, 2, 6], [0, 2, 2], [0, 0, 0], [12, 4, 12], [12, 5, 13],
  ])("%i rooms + %i terraces count %i", (rooms, terraces, counted) => {
    expect(countedModules(of(rooms, terraces))).toBe(counted);
  });

  it("free plan (6): 6 + 2 fits, 6 + 3 does not; -1 is unlimited", () => {
    expect(fitsModuleLimit(of(6, 2), 6)).toBe(true);
    expect(fitsModuleLimit(of(6, 3), 6)).toBe(false);
    expect(fitsModuleLimit(of(40, 30), -1)).toBe(true);
  });

  it("at the limit a terrace can still be added, a room cannot", () => {
    expect(canAddModule(of(6, 0), "terrace", 6)).toBe(true);
    expect(canAddModule(of(6, 0), "kitchen", 6)).toBe(false);
    expect(canAddModule(of(6, 2), "terrace", 6)).toBe(false);
    // the 6th room makes the second terrace free: the count stays 6
    expect(canAddModule(of(5, 2), "kitchen", 6)).toBe(true);
  });

  it("open annexes count like any module, empty cells do not", () => {
    expect(countedModules(of(6, 0, ["gazebo", "summer-kitchen", "garden-lounge"]))).toBe(9);
    expect(moduleUsage([...of(3, 1), { moduleType: null }])).toEqual({ counted: 3, freeTerraces: 1 });
  });

  it("cost and built area (which the permit route reads) still include the free terrace", () => {
    const materials = { floor: "oak", wall: "alabaster" };
    const house = ["living", "kitchen", "bedroom"].map((moduleType, col) => ({ row: 0, col, moduleType }));
    const closed = buildModules(house, materials);
    const withTerrace = buildModules([...house, { row: 1, col: 0, moduleType: "terrace" }], materials);
    expect(countedModules(withTerrace)).toBe(countedModules(closed));
    expect(builtAreaM2(withTerrace)).toBeGreaterThan(builtAreaM2(closed) + 7);
    const a = computeDesignStats(closed, "standard"), b = computeDesignStats(withTerrace, "standard");
    expect(b.totalModules).toBe(4);
    expect(b.moduleCost).toBe(a.moduleCost + 2800); // standard, terrace without a roof
    expect(b.totalEstimate).toBeGreaterThan(a.totalEstimate);
  });
});
