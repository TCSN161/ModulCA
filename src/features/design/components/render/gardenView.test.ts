/** 1.08: the "with garden" view: the whole plot in the picture, words only for what is drawn. */
import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { generateSite } from "@/features/site-layout/generate";
import { withDefaultWalls } from "@/features/site-layout/testDesigns";
import { EXTRA_IDS, GARDEN_STYLES } from "@/features/site-layout/types";
import { buildHouse, houseBounds } from "../viewer/houseModel";
import { boundsCenter, EYE_HEIGHT, eyeRange, focalToVerticalFov, maxPolarFor, PRESET_FOCAL_MM } from "./cameraPresets";
import { gardenEyePose, gardenPose, gardenWords } from "./gardenView";
import { PROMPT_TEMPLATES } from "./renderConstants";
import { buildViewPrompt, IMG2IMG_PROMPT_MAX } from "./viewPrompt";

const annex = withDefaultWalls([{ row: 0, col: 0, moduleType: "garden-office" }]);
const home = withDefaultWalls([{ row: 0, col: 0, moduleType: "living" }, { row: 0, col: 1, moduleType: "kitchen" }, { row: 1, col: 0, moduleType: "bedroom" }]);
const big = [[0, 0], [0, 0.0012], [0.0006, 0.0012], [0.0006, 0]].map(([lat, lng]) => ({ lat: 44 + lat, lng: 26 + lng }));

describe("garden view", () => {
  it("an L house with a corner deck is seen into its corner (Costin, 15 Dec 2026)", () => {
    const cells = [["kitchen", 0, 0], ["living", 0, 1], ["bedroom", 0, 2], ["bathroom", 1, 2], ["gazebo", 1, 1]] as const;
    const modules = withDefaultWalls(cells.map(([moduleType, row, col]) => ({ row, col, moduleType })))
      .map((m) => (m.moduleType === "kitchen" ? { ...m, wallConfigs: { ...m.wallConfigs, south: "window" as const } } : m));
    const layout = generateSite({ modules, polygon: [], rotationDeg: 0 }, "family", EXTRA_IDS)!;
    expect(layout.cornerDeck).toBe(true);
    const b = houseBounds(buildHouse(modules));
    const { position: [x, , z] } = gardenEyePose(b, layout);
    // the corner is south-west of the middle: the camera stands on that side
    const { cx, cz } = boundsCenter(b);
    expect(x).toBeLessThan(cx);
    expect(z).toBeGreaterThan(cz);
    expect(gardenWords(layout)).toContain("a second timber deck with a dining table");
    // the house to the right of the deck in the picture
    const pose = gardenEyePose(b, layout), deck = layout.areas.find((a) => a.kind === "deck")!;
    const dc = [deck.pts.reduce((s, p) => s + p[0], 0) / 4, deck.pts.reduce((s, p) => s + p[1], 0) / 4];
    const v = [pose.target[0] - pose.position[0], pose.target[2] - pose.position[2]], right = [-v[1], v[0]];
    expect((cx - dc[0]) * right[0] + (cz - dc[1]) * right[1]).toBeGreaterThan(0);
  });

  for (const [name, modules, polygon] of [["annex", annex, []], ["house", home, []], ["house on a large plot", home, big]] as const) {
    for (const style of GARDEN_STYLES) {
      it(`${name}, ${style}: the building is in the picture and not tiny, on the side of the door`, () => {
        const site = generateSite({ modules, polygon: [...polygon], rotationDeg: 0 }, style)!;
        const b = houseBounds(buildHouse(modules));
        const pose = gardenPose(b, site);
        const cam = new PerspectiveCamera(focalToVerticalFov(PRESET_FOCAL_MM.garden), 16 / 9, 0.05, 300);
        cam.position.set(...pose.position);
        cam.lookAt(...pose.target);
        cam.updateMatrixWorld(true);
        const xs = [b.minX, b.maxX].flatMap((x) => [b.minZ, b.maxZ].flatMap((z) => [0, b.maxY].map((y) => new Vector3(x, y, z).project(cam))));
        for (const p of xs) { expect(Math.abs(p.x)).toBeLessThan(0.8); expect(Math.abs(p.y)).toBeLessThan(0.8); }
        expect((Math.max(...xs.map((p) => p.x)) - Math.min(...xs.map((p) => p.x))) / 2).toBeGreaterThan(0.1);
      });
    }
  }

  for (const [name, modules, polygon] of [["annex", annex, []], ["house", home, []], ["house on a large plot", home, big]] as const) {
    for (const style of GARDEN_STYLES) {
      it(`${name}, ${style}: a person in the garden sees the whole building, not from inside a tree or a wall`, () => {
        const site = generateSite({ modules, polygon: [...polygon], rotationDeg: 0 }, style, EXTRA_IDS)!;
        const b = houseBounds(buildHouse(modules));
        const { position: [x, y, z], target } = gardenEyePose(b, site);
        expect(y).toBe(EYE_HEIGHT);
        expect(x > b.minX - 1 && x < b.maxX + 1 && z > b.minZ - 1 && z < b.maxZ + 1).toBe(false);
        for (const p of site.plants) expect(Math.hypot(p.at[0] - x, p.at[1] - z), p.kind).toBeGreaterThan(p.r);
        const cam = new PerspectiveCamera(focalToVerticalFov(PRESET_FOCAL_MM["garden-eye"]), 16 / 9, 0.05, 300);
        expect(target[1]).toBe(y); // level camera: walls stay vertical in the picture
        expect(maxPolarFor("garden-eye")).toBeGreaterThanOrEqual(Math.PI / 2); // the orbit limit must not lift it
        cam.position.set(x, y, z);
        cam.lookAt(...target);
        cam.updateMatrixWorld(true);
        const xs: number[] = [];
        for (const bx of [b.minX, b.maxX]) for (const bz of [b.minZ, b.maxZ]) for (const by of [0, b.maxY]) {
          const p = new Vector3(bx, by, bz).project(cam);
          expect(Math.abs(p.x)).toBeLessThan(0.95);
          expect(Math.abs(p.y)).toBeLessThan(0.85);
          xs.push(p.x);
        }
        const part = (Math.max(...xs) - Math.min(...xs)) / 2; // of the picture's width
        expect(part).toBeGreaterThan(0.25);
        expect(part).toBeLessThan(0.75);
      });
    }
  }

  it("the eye-level prompt names the garden, says when the eye is raised, and fits the limit", () => {
    for (const style of GARDEN_STYLES) {
      const garden = gardenWords(generateSite({ modules: home, polygon: [], rotationDeg: 0 }, style, EXTRA_IDS)!);
      const p = (raised: boolean) => buildViewPrompt({ view: "garden-eye", raised, moduleLabels: ["Living room", "Kitchen", "Bedroom"], styleName: "Scandinavian Minimalism", lighting: "daylight", garden });
      expect(p(false)).toContain("eye-level view");
      expect(p(true)).toContain("slightly elevated view");
      for (const r of [true, false]) expect(p(r).slice(0, IMG2IMG_PROMPT_MAX), style).toContain("without any text or lettering");
    }
  });

  it("eye height can be set for the views of a person, under the ceiling inside", () => {
    expect(eyeRange("overview")).toBeNull();
    expect(eyeRange("garden")).toBeNull();
    expect(eyeRange("garden-eye")).toEqual({ min: 1.6, max: 6 });
    for (const clear of [1.9, 2.2, 2.4, 2.7]) {
      const r = eyeRange("interior", clear)!;
      expect(r.max).toBeLessThan(clear - 0.1);
      expect(r.max).toBeGreaterThanOrEqual(EYE_HEIGHT);
    }
  });

  it("names the recommended elements that are drawn and still fits the limit in every style", () => {
    for (const style of GARDEN_STYLES) for (const modules of [annex, home]) {
      const site = generateSite({ modules, polygon: [], rotationDeg: 0 }, style, EXTRA_IDS)!;
      const words = gardenWords(site);
      expect(words).toContain("pergola");
      expect(words).toContain("second timber deck");
      expect(gardenWords({ ...site, extras: undefined })).not.toContain("pergola");
      const p = buildViewPrompt({ view: "garden", moduleLabels: ["Living room", "Kitchen", "Bedroom"], styleName: "Scandinavian Minimalism", lighting: "daylight", garden: words, templateSuffix: PROMPT_TEMPLATES.magazine.suffix });
      expect(p.slice(0, IMG2IMG_PROMPT_MAX), style).toContain("without any text or lettering");
    }
  });

  it("the prompt says it is a view from above, what the garden has, and fits the engine's limit", () => {
    const site = generateSite({ modules: annex, polygon: [], rotationDeg: 0 }, "natural")!;
    const words = gardenWords(site);
    expect(words).toMatch(/^natural garden .*path from the gate to the door/);
    expect(words).not.toContain("parking");
    const p = buildViewPrompt({ view: "garden", moduleLabels: ["Garden office"], styleName: "Scandinavian", lighting: "daylight", garden: words, templateSuffix: PROMPT_TEMPLATES.magazine.suffix });
    expect(p).toContain("bird's-eye view");
    expect(p).toContain(words);
    expect(p.slice(0, IMG2IMG_PROMPT_MAX)).toContain("without any text or lettering");
  });
});
