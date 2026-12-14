/**
 * 5.19 — E1 annex types (artist studio, garden lounge, creative workshop):
 * presets against every rule, price groups and R9 likely routes.
 * Room = the standalone module walls with the preset's `needsSolidWall` sides
 * solid. No block and no warn allowed (a tip is allowed). Fix the preset, never the rule.
 */
import { describe, it, expect } from "vitest";
import { MODULE_TYPES } from "@/shared/types";
import { getPresetsForType, modelFrame } from "../layouts";
import { checkLayout } from "../rules/check";
import { moduleCheckInput, moduleRoom, presetItemToRuleItem, standaloneWalls } from "../rules/adapt";
import type { RoomType } from "../rules/types";
import { isPlaceholderLabel } from "../furniturePlaceholders";
import { variantsForLabel } from "../components/shared/furnitureVariants";
import { checkPermitRoute } from "../permits/route";
import { E1_ROOM_LAYOUTS } from "./annexLayoutsE1";
import { ANNEX_TYPES, annexType } from "./annexTypes";
import { routeLine } from "./annexCatalogText";
import { ANNEX_ENTRY_TYPES, allowedHeights, isAnnexStartable } from "./annexStart";

const cases = E1_ROOM_LAYOUTS.flatMap((r) =>
  r.presets.map((p) => ({ name: `${r.moduleType}/${p.id}`, type: r.moduleType as RoomType, preset: p })));

const near = (a: number, b: number) => Math.abs(a - b) <= 0.05 * b;
const findings = (type: RoomType, preset: (typeof cases)[number]["preset"]) => {
  const walls = { ...standaloneWalls(type) };
  for (const d of preset.needsSolidWall ?? []) walls[d] = "solid";
  return checkLayout(moduleRoom(type, walls), preset.furniture.map(presetItemToRuleItem));
};

describe("5.19 E1 presets", () => {
  it("5 presets, all reachable through getPresetsForType, 2.50 × 2.50 interior", () => {
    expect(cases.map((c) => c.name)).toEqual([
      "artist-studio/easel", "artist-studio/drawing", "garden-lounge/sofa", "garden-lounge/dining", "workshop/creative",
    ]);
    for (const c of cases) {
      expect(getPresetsForType(c.type).some((p) => p.id === c.preset.id)).toBe(true);
      for (const f of c.preset.furniture) {
        expect(f.x, f.id).toBeGreaterThanOrEqual(0.25 - 1e-9);
        expect(f.z, f.id).toBeGreaterThanOrEqual(0.25 - 1e-9);
        expect(f.x + f.width, f.id).toBeLessThanOrEqual(2.75 + 1e-9);
        expect(f.z + f.depth, f.id).toBeLessThanOrEqual(2.75 + 1e-9);
      }
    }
    // lot 1 workshop presets keep their order
    expect(getPresetsForType("workshop").map((p) => p.id)).toEqual(["workbench", "garden-shed", "creative"]);
  });

  it.each(cases)("$name: no block / warn with its solid walls", ({ type, preset }) => {
    const v = findings(type, preset);
    expect(v.filter((x) => x.severity !== "recommend").map((x) => `${x.ruleId} [${x.items}] ${x.detail}`)).toEqual([]);
  });

  it.each(cases)("$name: RO / EN / NL name and description", ({ preset }) => {
    for (const l of ["ro", "en", "nl"] as const) expect(preset.name?.[l] && preset.about?.[l]).toBeTruthy();
  });

  it.each(cases)("$name: each item has a real model of its size, a placeholder or the old kit", ({ preset }) => {
    for (const f of preset.furniture) {
      const { modelW, modelD } = modelFrame(f);
      const real = variantsForLabel(f.label).some((m) => near(modelW, m.w) && near(modelD, m.d));
      const kit = ["outdoor sofa", "coffee table"].includes(f.label.toLowerCase()); // old kit path, listed for Chat 3
      expect(real || isPlaceholderLabel(f.label) || kit, `${f.id} ${f.label} ${modelW}×${modelD}`).toBe(true);
    }
  });

  it("garden lounge and creative workshop also fit the low module without findings", () => {
    for (const [type, preset] of [["garden-lounge", "sofa"], ["garden-lounge", "dining"], ["workshop", "creative"]] as const) {
      const low = moduleCheckInput({ moduleType: type, layoutPreset: preset, heightVariant: "low" });
      expect(checkLayout(low.room, low.items).filter((v) => v.severity !== "recommend"), `${type}/${preset}`).toEqual([]);
    }
  });
});

describe("5.19 annex catalogue: groups and R9 routes", () => {
  it("the new types are palette types, startable from the entry, in order after lot 1", () => {
    for (const id of ["artist-studio", "garden-lounge"]) expect(MODULE_TYPES.some((m) => m.id === id)).toBe(true);
    const startable = ANNEX_ENTRY_TYPES.filter(isAnnexStartable).map((a) => a.kind);
    expect(startable).toEqual(["gazebo", "summer-kitchen", "sauna", "shed-workshop", "garden-office", "artist-studio", "garden-lounge"]);
  });

  it("every type but 'other' has a price group and a likely route", () => {
    for (const a of ANNEX_TYPES.filter((x) => x.kind !== "other")) {
      expect(["A", "B", "C"], a.kind).toContain(a.group);
      expect(a.likelyRoute, a.kind).toBeDefined();
    }
    expect(annexType("other")?.group).toBeUndefined();
  });

  it("groups: open / simple A, closed B, installations C", () => {
    const g = (k: Parameters<typeof annexType>[0]) => annexType(k)?.group;
    expect([g("gazebo"), g("garden-lounge"), g("terrace-pergola"), g("shed-workshop")]).toEqual(["A", "A", "A", "A"]);
    expect([g("garden-office"), g("artist-studio")]).toEqual(["B", "B"]);
    expect([g("summer-kitchen"), g("sauna"), g("bathroom")]).toEqual(["C", "C", "C"]);
  });

  it("R9: a type without the low module cannot reach F1; only named uses are 'sure'", () => {
    for (const a of ANNEX_TYPES.filter((x) => x.likelyRoute)) {
      if (!a.lowModuleOk) expect(a.likelyRoute!.route, a.kind).not.toBe("F1");
    }
    const sure = ANNEX_TYPES.filter((a) => a.likelyRoute?.sure).map((a) => a.kind);
    expect(sure).toEqual(["summer-kitchen", "bathroom", "garage", "terrace-pergola"]);
    expect(allowedHeights(annexType("artist-studio")!)).toEqual(["sunk", "medium", "standard"]);
    expect(allowedHeights(annexType("garden-lounge")!)).toEqual(["low", "sunk", "medium", "standard"]);
  });

  it("route line: 'traseu probabil, de confirmat' where R9 has ❓", () => {
    expect(routeLine(annexType("artist-studio")!, "ro")).toBe("Traseu: notificare · traseu probabil, de confirmat");
    expect(routeLine(annexType("summer-kitchen")!, "en")).toBe("Route: no formalities · named by the law");
    expect(routeLine(annexType("other")!, "nl")).toBe("");
  });

  it("the permit card marks the new uses as unclear (R9 §5 #2)", () => {
    const base = {
      kind: "annex" as const, grossAreaM2: 9, setting: "rural-intravilan" as const, protectedZone: false,
      annexLightweight: true, annexHeightM: 2.5, attached: false, commercialUse: false,
    };
    for (const t of ["artist-studio", "garden-lounge"] as const) {
      expect(checkPermitRoute({ ...base, annexType: t }).notes, t).toContain("annexUseUnclear");
    }
  });
});

describe("5.19 E1 add-ons (data only, no prices)", () => {
  it("unique ids, RO / EN / NL texts, valid kinds, no price fields", async () => {
    const { ANNEX_ADDONS, addonsFor } = await import("./annexAddons");
    const ids = ANNEX_ADDONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kinds = new Set(ANNEX_TYPES.map((a) => a.kind));
    for (const a of ANNEX_ADDONS) {
      for (const l of ["ro", "en", "nl"] as const) {
        expect(a.label[l] && a.about[l], `${a.id} ${l}`).toBeTruthy();
        if (a.routeNote) expect(a.routeNote[l]).toBeTruthy();
        for (const o of a.options ?? []) expect(o.label[l]).toBeTruthy();
      }
      if (a.appliesTo !== "all") for (const k of a.appliesTo) expect(kinds.has(k), `${a.id} ${k}`).toBe(true);
      expect(Object.keys(a).filter((k) => /price|cost|amount/i.test(k)), a.id).toEqual([]);
      expect(JSON.stringify(a), a.id).not.toMatch(/€|\blei\b|\bRON\b|\bEUR\b/);
    }
    expect(addonsFor("artist-studio").map((a) => a.id)).toContain("panoramic-glazing");
    expect(addonsFor("gazebo").map((a) => a.id)).not.toContain("covered-porch");
    // add-ons that can change the route carry a note (R9 §3)
    expect(ANNEX_ADDONS.filter((a) => a.routeNote).map((a) => a.id)).toEqual(["covered-porch", "terrace-pergola", "panoramic-glazing"]);
  });
});
