/**
 * 8.05: how a project counts against the plan's module limit (Costin, 12 Dec
 * 2026): one terrace is free for every 3 enclosed modules.
 *
 *   counted = enclosed + max(0, terraces − ⌊enclosed / 3⌋)
 *
 * Only module type "terrace" qualifies; stand-alone open annexes (gazebo,
 * summer kitchen, garden lounge) count like any module. This is about the plan
 * limit only: cost, built area and permit route include every terrace.
 */
export const ROOMS_PER_FREE_TERRACE = 3;

type Typed = { moduleType: string | null };

/** Placed modules split into the ones that count and the terraces included for free. */
export function moduleUsage(modules: readonly Typed[]): { counted: number; freeTerraces: number } {
  const placed = modules.filter((m) => m.moduleType !== null);
  const terraces = placed.filter((m) => m.moduleType === "terrace").length;
  const enclosed = placed.length - terraces;
  const freeTerraces = Math.min(terraces, Math.floor(enclosed / ROOMS_PER_FREE_TERRACE));
  return { counted: placed.length - freeTerraces, freeTerraces };
}

export const countedModules = (modules: readonly Typed[]): number => moduleUsage(modules).counted;

/** maxModules of the tier; -1 = unlimited. */
export function fitsModuleLimit(modules: readonly Typed[], maxModules: number): boolean {
  return maxModules === -1 || countedModules(modules) <= maxModules;
}

/** Can one more module of this type be placed on the plan? */
export function canAddModule(modules: readonly Typed[], moduleType: string, maxModules: number): boolean {
  return fitsModuleLimit([...modules, { moduleType }], maxModules);
}
