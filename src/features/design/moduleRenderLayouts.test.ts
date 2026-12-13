/** Presets modelled on the module renders: texts, order and room rotation. */
import { describe, it, expect } from "vitest";
import { getPreset, getPresetsForType, presetText } from "./layouts";
import { LAYOUT_ROTATIONS, rotatePreset } from "./layoutRotation";
import { MODULE_RENDER_PRESETS } from "./moduleRenderLayouts";
import { RETIRED_PRESETS } from "./roomPresets";

const added = Object.entries(MODULE_RENDER_PRESETS).flatMap(([type, list]) => list.map((p) => ({ type, id: p.id })));

describe("module-render presets", () => {
  it.each(added)("$type/$id: added after the existing presets, with a unique id", ({ type, id }) => {
    const ids = getPresetsForType(type).map((p) => p.id);
    // 2.23: hob and sink too close, replaced by u-window; saved projects still find it
    if (RETIRED_PRESETS.includes(`${type}/${id}`)) { expect(ids).not.toContain(id); expect(getPreset(type, id)).toBeTruthy(); return; }
    expect(ids.indexOf(id)).toBe(ids.length - 1);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(added)("$type/$id: RO / EN / NL name and description, kept when rotated", ({ type, id }) => {
    const preset = getPreset(type, id)!;
    for (const rotation of LAYOUT_ROTATIONS) {
      for (const lang of ["ro", "en", "nl"] as const) {
        const text = presetText(rotatePreset(preset, rotation), lang);
        expect(text).toEqual(presetText(preset, lang));
        expect(text.name && text.about).toBeTruthy();
      }
    }
  });

  it("only the bed under the window carries the BED-01 exception note", () => {
    const noted = added.filter(({ type, id }) => presetText(getPreset(type, id)!, "ro").note);
    expect(noted).toEqual([{ type: "bedroom", id: "window-bed" }]);
    for (const lang of ["ro", "en", "nl"] as const) {
      expect(presetText(getPreset("bedroom", "window-bed")!, lang).note).toContain("BED-01");
    }
  });

  it("older presets keep their English texts", () => {
    expect(presetText(getPreset("bedroom", "rest")!, "ro")).toEqual({
      name: "Rest (Default)", about: "Double bed, nightstand & wardrobe", note: undefined,
    });
  });
});
