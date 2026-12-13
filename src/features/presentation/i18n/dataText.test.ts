/** 8.05: nothing from the catalogue reaches a RO / NL presentation in English. */
import { beforeAll, describe, expect, it } from "vitest";
import { PRODUCT_CATALOG } from "@/assets";
import { ANNEX_ROOM_LAYOUTS } from "@/features/design/annex/annexLayouts";
import { FLOOR_MATERIALS, ROOM_LAYOUTS, WALL_MATERIALS } from "@/features/design/layouts";
import { PRESET_NAMES } from "@/features/design/presetNames";
import { STYLE_DIRECTIONS } from "@/features/design/styles";
import { dataKey } from "@/i18n/useDataText";
import { MODULE_TYPES } from "@/shared/types";
import { presentationT, type PresentationT } from ".";
import { dataText, loadDataText, type DataText } from "./dataText";

const texts = [...new Set([
  ...STYLE_DIRECTIONS.flatMap((s) => [s.label, s.tagline, s.description, ...s.palette.map((x) => x.label), ...s.materials.map((x) => x.label)]),
  ...FLOOR_MATERIALS.map((m) => m.label), ...WALL_MATERIALS.map((m) => m.label),
  ...PRODUCT_CATALOG.flatMap((p) => [p.name, p.unit]),
])];

describe.each(["ro", "nl"] as const)("catalogue texts in %s", (locale) => {
  let data: DataText, t: PresentationT;
  beforeAll(async () => { data = await loadDataText(locale); t = presentationT(locale, data); });

  it("styles, materials and products all have a translation", () => {
    expect(texts.filter((x) => !data[dataKey(x)])).toEqual([]);
  });
  it("every layout has a name of its own language", () => {
    const missing = [...ROOM_LAYOUTS, ...ANNEX_ROOM_LAYOUTS].flatMap((r) =>
      r.presets.filter((p) => !p.name?.[locale] && !PRESET_NAMES[`${r.moduleType}/${p.id}`]?.[locale]).map((p) => `${r.moduleType}/${p.id}`));
    expect(missing).toEqual([]);
  });
  it("every module type has a name and a plural", () => {
    for (const m of MODULE_TYPES) {
      expect(t.moduleType(m.id)).not.toBe(m.id);
      expect(t.rooms([m.id, m.id])).not.toBe(`2 ${m.id}`);
    }
  });
});

describe("names from the project", () => {
  it("automatic room labels are translated, typed ones stay", async () => {
    const t = presentationT("ro", await loadDataText("ro"));
    expect(t.room({ moduleType: "bedroom", label: "BEDROOM" })).toBe("Dormitor");
    expect(t.room({ moduleType: "bedroom", label: "BEDROOM02" })).toBe("Dormitor 2");
    expect(t.room({ moduleType: "living", label: "LIVINGROOM" })).toBe("Living");
    expect(t.room({ moduleType: "bedroom", label: "Camera Anei" })).toBe("Camera Anei");
    expect(t.layout("kitchen", "l-shape")).toBe("Bucătărie în L");
    expect(t.floor("walnut")).toBe("Nuc");
    expect(t.data("Text scris de om")).toBe("Text scris de om");
  });
  it("products show the unit they are sold in", async () => {
    const t = presentationT("ro", await loadDataText("ro"));
    const plain = (s: { quantity: string; price: string }) => `${s.quantity} × ${s.price}`.replace(/\s/g, " ");
    expect(plain(t.sale({ productId: "fur-08", unit: "pcs", quantity: 3, unitPrice: 195 }))).toBe("3 × 195 € pe set de 2");
    expect(plain(t.sale({ productId: "fin-01", unit: "m2", quantity: 63, unitPrice: 42 }))).toBe("63 m² × 42 € / m²");
  });
  it("English keeps the source texts", () => {
    const t = presentationT("en");
    expect(t.room({ moduleType: "bedroom", label: "BEDROOM02" })).toBe("Bedroom 2");
    expect(t.layout("bedroom", "rest")).toBe("Rest");
    expect(t.floor("walnut")).toBe("Walnut");
  });
  it("the first letter follows the original", () => {
    expect(dataText({ oak: "stejar" }, "Oak")).toBe("Stejar");
    expect(dataText({ oak: "stejar" }, "oak")).toBe("stejar");
  });
});
