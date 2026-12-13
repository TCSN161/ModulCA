import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import FloorplanSlide from "./FloorplanSlide";
import { presentationT } from "../../i18n";
import { TEMPLATES } from "../../templates";
import { useLandStore } from "@/features/land/store";
import type { ModuleConfig } from "@/features/design/store";
import type { SlideContext } from "./types";

describe("FloorplanSlide", () => {
  it("draws the same rooms the legend counts, whatever the land grid says", () => {
    useLandStore.getState().setGridCells([{ row: 0, col: 0, moduleType: "sauna" }]);
    const t = presentationT("en");
    const { container } = render(
      <FloorplanSlide
        // the slide only reads template + t from the shared context
        {...({ template: { ...TEMPLATES.minimal, label: "Minimal" }, t } as unknown as SlideContext)}
        slideNumber={4}
        modules={[{
          row: 0, col: 0, moduleType: "bedroom", label: "BEDROOM", layoutPreset: "rest", floorFinish: "oak", wallColor: "white", furnitureOverrides: {},
          wallConfigs: { north: "window", south: "door", east: "solid", west: "solid" },
        } as ModuleConfig]}
      />,
    );
    expect(container.textContent).toContain("Bedroom");
    expect(container.textContent).not.toContain(t.moduleType("sauna"));
  });
});
