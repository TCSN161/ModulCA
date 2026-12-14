/** 1.08: the everyday scene in the render prompt fits the garden, the light and the room. */
import { describe, expect, it } from "vitest";
import { MODULE_TYPES } from "@/shared/types";
import { GARDEN_STYLES } from "@/features/site-layout/types";
import { lifeByDefault, lifeScenes, lifeWords } from "./renderLife";
import { buildViewPrompt, skyWords } from "./viewPrompt";

const words = (i: Parameters<typeof lifeScenes>[0]) => lifeScenes(i).map((s) => s.prompt).join(" | ");

describe("life in the renders", () => {
  it("children with balloons play in the family garden by day, not at night", () => {
    expect(words({ view: "garden-eye", lighting: "daylight", garden: "family" })).toContain("balloons");
    expect(words({ view: "garden-eye", lighting: "night", garden: "family" })).not.toContain("child");
  });

  it("every garden and every light has a scene", () => {
    for (const garden of [...GARDEN_STYLES, null]) for (const lighting of ["daylight", "evening", "night"] as const) {
      for (const view of ["garden", "garden-eye", "exterior"] as const) expect(lifeScenes({ view, lighting, garden }).length).toBeGreaterThan(1);
    }
  });

  it("bathroom and sauna stay without people; every other room is decided", () => {
    for (const roomType of ["bathroom", "sauna"]) expect(lifeScenes({ view: "interior", lighting: "daylight", roomType })).toEqual([]);
    for (const roomType of ["living", "kitchen", "office", "garden-office"]) expect(words({ view: "interior", lighting: "daylight", roomType })).not.toBe("");
    for (const m of MODULE_TYPES) for (const s of lifeScenes({ view: "interior", lighting: "daylight", roomType: m.id })) {
      expect(s.label.ro && s.label.en && s.label.nl).toBeTruthy();
    }
  });

  it("on by default, except from above and on an own photo", () => {
    expect((["garden", "garden-eye", "exterior", "interior"] as const).every(lifeByDefault)).toBe(true);
    expect(lifeByDefault("overview") || lifeByDefault("upload")).toBe(false);
  });

  it("clouds only where the sky is in the picture, matched to the light", () => {
    expect(skyWords("garden-eye", "daylight")).toContain("white clouds");
    expect(skyWords("exterior", "night")).toContain("stars");
    for (const v of ["garden", "interior", "overview", "upload"] as const) expect(skyWords(v, "daylight")).toBe("");
  });

  it("stands right after what the picture is, so the engine does not leave it out", () => {
    for (const garden of GARDEN_STYLES) for (const s of lifeScenes({ view: "garden-eye", lighting: "daylight", garden })) {
      const p = buildViewPrompt({ view: "garden-eye", moduleLabels: ["Garden Office"], styleName: "Modern", lighting: "daylight", garden: "g".repeat(250), life: lifeWords(s) });
      expect(p.indexOf(s.prompt)).toBeLessThan(p.indexOf("Keep the exact camera"));
      expect(p.indexOf(s.prompt) + s.prompt.length).toBeLessThan(1000);
    }
  });
});
