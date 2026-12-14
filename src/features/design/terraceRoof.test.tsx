import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import ro from "@/i18n/messages/ro.json";
import { computeDesignStats, useDesignStore, type ModuleConfig } from "./store";
import { getModuleLayout } from "./layoutRotation";
import { coverOf, openModuleWords } from "./terraceRoof";
import { buildFrame } from "./components/viewer/frameModel";
import { buildHouse, freeCorners } from "./components/viewer/houseModel";
import TerraceRoofPicker from "./components/configure/TerraceRoofPicker";
import FrontElevationDrawing from "./components/technical/drawings/ElevationDrawing";
import SectionAADrawing from "./components/technical/drawings/SectionDrawing";
import CombinedFloorPlanDrawing from "./components/technical/drawings/CombinedFloorPlanDrawing";
import { moduleEstimate } from "./components/configure/moduleEstimate";
import { costLines } from "@/features/permit-package/cost";
import { SAMPLE_P2 } from "@/features/permit-package/sample";
import { floorPlanDrawing } from "@/features/presentation/plan/floorPlan";

const room: ModuleConfig = {
  row: 0, col: 0, moduleType: "living", label: "LIVING", layoutPreset: "", floorFinish: "oak", wallColor: "alabaster",
  furnitureOverrides: {}, wallConfigs: { north: "solid", south: "window", east: "door", west: "solid" },
};
const terrace = (over: Partial<ModuleConfig> = {}): ModuleConfig => ({
  ...room, col: 1, moduleType: "terrace", label: "TERRACE", layoutPreset: "dining",
  wallConfigs: { north: "none", south: "none", east: "none", west: "shared" }, ...over,
});
const roofed = (over: Partial<ModuleConfig> = {}) => terrace({ terraceRoof: true, ...over });
const svg = (el: React.ReactElement) => renderToStaticMarkup(<svg>{el}</svg>);

describe("terrace with or without a roof", () => {
  it("saved terraces stay a deck; with a roof they get the roof, the posts and timber boards", () => {
    const [, open] = buildHouse([room, terrace()]);
    expect([open.open, open.deck, freeCorners(open)]).toEqual([true, true, []]);
    const [, covered] = buildHouse([room, roofed()]);
    expect([covered.open, covered.deck]).toEqual([false, true]);
    // only at the two corners away from the house
    expect(freeCorners(covered)).toEqual([[2.9, 0.1], [2.9, 2.9]]);
    expect(buildFrame(open).some((m) => m.kind === "roof")).toBe(false);
    expect(buildFrame(covered).some((m) => m.kind === "roof")).toBe(true);
  });

  it("the roof also has posts where the next terrace has none", () => {
    const shared = { north: "none", south: "none", east: "shared", west: "shared" } as const;
    const [, covered, open] = buildHouse([room, roofed({ wallConfigs: shared }), terrace({ col: 2 })]);
    expect(covered.sides.find((s) => s.side === "east")).toMatchObject({ roofEdge: true, showsAbove: covered.heights.clearM });
    expect(freeCorners(covered)).toHaveLength(2);
    expect(open.sides.some((s) => s.roofEdge)).toBe(false);
  });

  it("areas and module count are the same, the price is its own (Costin, 15 Dec 2026)", () => {
    const alone = computeDesignStats([room], "standard");
    const a = computeDesignStats([room, roofed()], "standard"), b = computeDesignStats([room, terrace()], "standard");
    expect([a.totalArea, a.floorArea, a.totalModules]).toEqual([b.totalArea, b.floorArea, b.totalModules]);
    expect([a.moduleCost - alone.moduleCost, b.moduleCost - alone.moduleCost]).toEqual([5600, 2800]);
    // no reduction for the joint or for the missing walls on top
    for (const s of [a, b]) expect([s.sharedWallDiscount, s.wallUpgradeCost]).toEqual([0, alone.wallUpgradeCost]);
    expect(moduleEstimate(roofed(), "basic").total).toBe(3600);
    expect(moduleEstimate(terrace(), "premium").total).toBe(3800);
  });

  it("the package lists terraces on their own lines and the lines add up", () => {
    const { lines } = costLines({ ...SAMPLE_P2, finishLevel: "standard" }, [room, roofed(), terrace({ col: 2 })]);
    expect(lines.map((l) => l.label)).toEqual(expect.arrayContaining(["Terasă cu acoperiș (5.600 € / terasă)", "Terasă fără acoperiș (2.800 € / terasă)"]));
    expect(lines.slice(0, -1).reduce((s, l) => s + l.eur, 0)).toBeCloseTo(lines.at(-1)!.eur, 6);
  });

  it("the grill is left out under a roof (ANX-01)", () => {
    const labels = (m: ModuleConfig) => getModuleLayout(m).furniture.map((f) => f.label);
    expect(labels(terrace())).toContain("BBQ Grill");
    expect(labels(roofed())).not.toContain("BBQ Grill");
    expect(labels(roofed())).toContain("Dining Table");
  });

  it("swapping two rooms takes the roof along", () => {
    useDesignStore.setState({ modules: [room, roofed()] });
    useDesignStore.getState().swapModules(room, terrace());
    const [a, b] = useDesignStore.getState().modules;
    expect([a.moduleType, a.terraceRoof, b.moduleType, b.terraceRoof]).toEqual(["terrace", true, "living", undefined]);
  });

  it("prompt words: covered terrace instead of gazebo, only beside rooms", () => {
    expect(openModuleWords(roofed(), true)).toContain("covered terrace");
    expect(openModuleWords(terrace({ moduleType: "gazebo" }), true)).toContain("covered terrace");
    expect(openModuleWords(terrace({ moduleType: "gazebo" }), false)).toBeNull();
    expect(openModuleWords(terrace(), true)).toBeNull();
  });
});

describe("drawings", () => {
  const elevation = (m: ModuleConfig) => svg(<FrontElevationDrawing wallColor="#fff" wallMat={undefined as never} wallConfigs={m.wallConfigs} cover={coverOf(m)} />);
  const section = (m: ModuleConfig) => svg(<SectionAADrawing wallColor="#fff" floorColor="#fff" floorMat={undefined as never} wallConfigs={m.wallConfigs} cover={coverOf(m)} />);

  it("façade and section: deck only, posts and roof, or walls", () => {
    for (const draw of [elevation, section]) {
      expect(draw(terrace())).not.toMatch(/data-testid="roof"|terrace-post|2 700/);
      expect(draw(roofed()).match(/terrace-post/g)).toHaveLength(2);
      expect(draw(roofed())).toContain('data-testid="roof"');
      expect(draw(room)).not.toContain("terrace-post");
      expect(draw(room)).toContain('data-testid="roof"');
    }
    expect(section(terrace())).toContain("OPEN TERRACE");
    expect(section(roofed())).toContain("COVERED TERRACE");
  });

  it("plans show the posts of a covered terrace only", () => {
    expect(svg(<CombinedFloorPlanDrawing modules={[room, roofed()]} />)).toContain("COVERED TERRACE");
    expect(svg(<CombinedFloorPlanDrawing modules={[room, terrace()]} />)).not.toContain("covered-terrace");
    const t = { room: () => "x", metres: String, size: String, north: "N" };
    const n = (m: ModuleConfig) => floorPlanDrawing([room, m], t).shapes.length;
    expect(n(roofed({ layoutPreset: "lounge" })) - n(terrace({ layoutPreset: "lounge" }))).toBe(2);
  });
});

describe("TerraceRoofPicker", () => {
  const show = (mod: ModuleConfig) => render(
    <NextIntlClientProvider locale="ro" messages={ro}><TerraceRoofPicker mod={mod} /></NextIntlClientProvider>,
  );
  beforeEach(() => useDesignStore.setState({ modules: [room, terrace()] }));

  it("stores the choice and goes back to a plain deck", () => {
    const { unmount } = show(terrace());
    expect(screen.getByRole("radio", { checked: true }).textContent).toContain("Fără acoperiș");
    fireEvent.click(screen.getByRole("radio", { name: /Cu acoperiș/ }));
    expect(useDesignStore.getState().modules[1].terraceRoof).toBe(true);
    unmount();
    show(roofed());
    expect(screen.getByTestId("terrace-grill-note").textContent).toContain("61 cm");
    fireEvent.click(screen.getByRole("radio", { name: /Fără acoperiș/ }));
    expect(useDesignStore.getState().modules[1].terraceRoof).toBeUndefined();
  });

  it("is shown only for a terrace", () => {
    show(room);
    expect(screen.queryByTestId("terrace-roof-picker")).toBeNull();
  });
});
