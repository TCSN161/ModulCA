/**
 * 5.16: the R8 small-space presets (smallSpaceLayouts.ts) against every rule.
 * Room = the standalone module walls with the preset's `needsSolidWall` sides
 * solid (what the picker requires before it offers the preset). No block and
 * no warn allowed; a tip (recommend) is allowed but listed in the snapshot.
 * Fix the preset, never the rule. The furnishing rules (2.23) are for the
 * bedrooms people live in; these guest beds stand under a window on purpose.
 */
import { describe, it, expect } from "vitest";
import { SMALL_SPACE_LAYOUTS } from "../smallSpaceLayouts";
import { getPresetsForType } from "../layouts";
import { checkLayout } from "./check";
import { ROOM_RULES } from "./rules";
import { moduleRoom, presetItemToRuleItem, standaloneWalls } from "./adapt";
import { isPlaceholderLabel } from "../furniturePlaceholders";
import { variantsForLabel } from "../components/shared/furnitureVariants";
import { modelFrame } from "../layouts";
import type { RoomType } from "./types";

const cases = SMALL_SPACE_LAYOUTS.flatMap((r) =>
  r.presets.map((p) => ({ name: `${r.moduleType}/${p.id}`, type: r.moduleType as RoomType, preset: p })));

const near = (a: number, b: number) => Math.abs(a - b) <= 0.05 * b;

describe("5.16 small-space presets (R8)", () => {
  it("8 presets, all reachable through getPresetsForType", () => {
    expect(cases).toHaveLength(8);
    for (const c of cases) expect(getPresetsForType(c.type).some((p) => p.id === c.preset.id)).toBe(true);
  });

  it.each(cases)("$name: no block / warn with its solid walls", ({ type, preset }) => {
    const walls = { ...standaloneWalls(type) };
    for (const d of preset.needsSolidWall ?? []) walls[d] = "solid";
    const v = checkLayout(moduleRoom(type, walls), preset.furniture.map(presetItemToRuleItem), ROOM_RULES);
    expect(v.filter((x) => x.severity !== "recommend").map((x) => `${x.ruleId} [${x.items}] ${x.detail}`)).toEqual([]);
  });

  it.each(cases)("$name: RO / EN / NL name and description", ({ preset }) => {
    for (const l of ["ro", "en", "nl"] as const) expect(preset.name?.[l] && preset.about?.[l]).toBeTruthy();
  });

  it.each(cases)("$name: each item has a real model of its size or a placeholder", ({ preset }) => {
    for (const f of preset.furniture) {
      const { modelW, modelD } = modelFrame(f);
      const real = variantsForLabel(f.label).some((m) => near(modelW, m.w) && near(modelD, m.d));
      const kit = ["side table", "sideboard"].includes(f.label.toLowerCase()); // older kit path, listed for Chat 3
      expect(real || isPlaceholderLabel(f.label) || kit, `${f.id} ${f.label} ${modelW}×${modelD}`).toBe(true);
    }
  });
});
