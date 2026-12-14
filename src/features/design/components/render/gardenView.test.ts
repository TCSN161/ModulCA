/** 1.08: the "with garden" view: the whole plot in the picture, words only for what is drawn. */
import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { generateSite } from "@/features/site-layout/generate";
import { withDefaultWalls } from "@/features/site-layout/testDesigns";
import { EXTRA_IDS, GARDEN_STYLES } from "@/features/site-layout/types";
import { buildHouse, houseBounds } from "../viewer/houseModel";
import { focalToVerticalFov, PRESET_FOCAL_MM } from "./cameraPresets";
import { gardenPose, gardenWords } from "./gardenView";
import { PROMPT_TEMPLATES } from "./renderConstants";
import { buildViewPrompt, IMG2IMG_PROMPT_MAX } from "./viewPrompt";

const annex = withDefaultWalls([{ row: 0, col: 0, moduleType: "garden-office" }]);
const home = withDefaultWalls([{ row: 0, col: 0, moduleType: "living" }, { row: 0, col: 1, moduleType: "kitchen" }, { row: 1, col: 0, moduleType: "bedroom" }]);
const big = [[0, 0], [0, 0.0012], [0.0006, 0.0012], [0.0006, 0]].map(([lat, lng]) => ({ lat: 44 + lat, lng: 26 + lng }));

describe("garden view", () => {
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
