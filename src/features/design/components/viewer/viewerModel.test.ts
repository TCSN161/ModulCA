import { describe, expect, it } from "vitest";
import type { ModuleConfig } from "../../store";
import { MAX_SAVED_VIEWS, addSavedView, cleanViewerPrefs, type SavedView, type ViewerPrefs } from "../../viewerPrefs";
import { buildFrame, buildHouseFrame, FRAME_LEN } from "./frameModel";
import { buildHouse, houseBounds, planCaps, sectionAt, sectionCaps, subtractRect, type Rect } from "./houseModel";

const mod = (row: number, col: number, over: Partial<ModuleConfig> = {}): ModuleConfig => ({
  row, col, moduleType: "bedroom", label: "R", layoutPreset: "sleep", floorFinish: "oak", wallColor: "alabaster",
  furnitureOverrides: {},
  wallConfigs: { north: "solid", south: "door", east: "window", west: "solid" },
  ...over,
});

const area = (rs: Rect[]) => rs.reduce((s, r) => s + (r.u1 - r.u0) * (r.y1 - r.y0), 0);

describe("houseModel", () => {
  it("cuts a hole out of a rectangle", () => {
    const parts = subtractRect({ u0: 0, u1: 3, y0: 0, y1: 2.7 }, { u0: 1, u1: 2, y0: 0.9, y1: 2.1 });
    expect(area(parts)).toBeCloseTo(3 * 2.7 - 1.2);
  });

  it("marks only sides without a closed neighbour as exterior", () => {
    const [a, b] = buildHouse([mod(0, 0), mod(0, 1, { moduleType: "terrace" })]);
    expect(a.sides.find((s) => s.side === "east")!.exterior).toBe(true); // terrace next door
    expect(b.open).toBe(true);
    expect(b.sides.find((s) => s.side === "west")!.exterior).toBe(false);
  });

  it("takes height from the module variant", () => {
    const house = buildHouse([mod(0, 0, { heightVariant: "low" }), mod(1, 0, { heightVariant: "sunk" })]);
    expect(houseBounds(house).maxY).toBeCloseTo(2.5);
    expect(houseBounds(house).minY).toBeCloseTo(-0.15);
  });

  it("clads the wall that shows above a lower neighbour", () => {
    const [tall, low] = buildHouse([mod(0, 0), mod(0, 1, { heightVariant: "low" })]);
    expect(tall.sides.find((s) => s.side === "east")!.showsAbove).toBeCloseTo(2.5 - 0.4);
    expect(low.sides.find((s) => s.side === "west")!.showsAbove).toBeUndefined();
  });

  it("leaves the door open in the plan cut and shows window glass", () => {
    const [info] = buildHouse([mod(0, 0)]);
    const caps = planCaps(info);
    expect(caps.glass).toHaveLength(1);
    // door side: two wall caps (left and right of the opening)
    expect(caps.walls.filter((w) => w.p[2] > 2.5 && w.s[2] < 0.3)).toHaveLength(2);
  });

  it("sections through the fullest row, cutting floor, roof and the crossed walls", () => {
    const house = buildHouse([mod(0, 0), mod(1, 0), mod(1, 1)]);
    const at = sectionAt(house, "A");
    expect(at).toBeCloseTo(2.75 + 1.5); // 5.33: second row on the 2.75 m pitch
    const caps = sectionCaps(house, "A", at);
    expect(caps.every((c) => c.p[2] < at)).toBe(true);
    expect(caps.length).toBeGreaterThanOrEqual(8);
  });
});

describe("frameModel", () => {
  it("an open façade has its frame (sides and top beam) but no panels; an open joint only posts and ring beams", () => {
    const [info] = buildHouse([mod(0, 0, { wallConfigs: { north: "none", south: "shared", east: "none", west: "none" } })]);
    const frame = buildFrame(info);
    expect(frame.filter((m) => m.kind === "post")).toHaveLength(4);
    expect(frame.filter((m) => m.kind === "frame")).toHaveLength(12); // four open façades × (2 sides + beam)
    expect(frame.some((m) => m.kind === "stud" || m.kind === "batten")).toBe(false);
  });

  it("keeps 2.60 m between posts and nothing across the door", () => {
    expect(FRAME_LEN).toBeCloseTo(2.6);
    const [info] = buildHouse([mod(0, 0)]);
    const o = info.sides.find((s) => s.side === "south")!.opening!;
    const floor = 0.25;
    const inDoor = buildFrame(info).filter(
      (m) => (m.kind === "stud" || m.kind === "batten") && m.p[2] > 2.7 &&
        m.p[0] > o.u0 && m.p[0] < o.u1 && m.p[1] > floor && m.p[1] < floor + o.y1,
    );
    expect(inDoor).toHaveLength(0);
  });
});

describe("viewerPrefs", () => {
  const view = (i: number): SavedView => ({ id: `v${i}`, view: "plan", position: [0, 1, 2], target: [0, 0, 0], createdAt: i });

  it("drops unknown shapes and keeps valid ones", () => {
    expect(cleanViewerPrefs(null)).toEqual({});
    expect(cleanViewerPrefs({ facade: "pink", savedViews: [{ id: "x" }, view(1)] })).toEqual({ savedViews: [view(1)] });
  });

  it("keeps the newest views up to the limit", () => {
    let prefs: ViewerPrefs = {};
    for (let i = 0; i < MAX_SAVED_VIEWS + 3; i++) prefs = addSavedView(prefs, view(i));
    expect(prefs.savedViews).toHaveLength(MAX_SAVED_VIEWS);
    expect(prefs.savedViews![0].id).toBe("v3");
  });
});

/** 5.33: shared walls. A single module must stay exactly as before (fingerprints taken from the pre-5.33 code). */
describe("shared walls in the viewer", () => {
  const SOLID = { north: "solid", south: "solid", east: "solid", west: "solid" } as const;
  const fp = (info: ReturnType<typeof buildHouse>[number]) => {
    const f = buildFrame(info);
    const sum = f.reduce((t, x) => t + x.p[0] + x.p[1] * 2 + x.p[2] * 3 + x.s[0] * 5 + x.s[1] * 7 + x.s[2] * 11, 0);
    return { n: f.length, sum: Math.round(sum * 1000) / 1000 };
  };

  it("single module: same frame and plan cut as before 5.33", () => {
    const expected = { low: { n: 188, sum: 3648.624 }, medium: { n: 208, sum: 4253.824 }, standard: { n: 228, sum: 4752.423 } };
    for (const hv of ["low", "medium", "standard"] as const) {
      const [info] = buildHouse([mod(0, 0, { heightVariant: hv })]);
      expect(fp(info)).toEqual(expected[hv]);
      expect([info.x, info.z]).toEqual([0, 0]);
      expect(planCaps(info).walls).toHaveLength(6);
      expect(info.sides.every((s) => s.exterior && s.draws && s.role === "exterior")).toBe(true);
    }
    expect(houseBounds(buildHouse([mod(0, 0)]))).toMatchObject({ minX: 0, maxX: 3, minZ: 0, maxZ: 3 });
  });

  it("two modules: 5.75 m long, the shared wall built once, 25 cm", () => {
    const house = buildHouse([mod(0, 0, { wallConfigs: { ...SOLID } }), mod(0, 1, { wallConfigs: { ...SOLID } })]);
    expect(house[1].x).toBeCloseTo(2.75);
    expect(houseBounds(house).maxX).toBeCloseTo(5.75);
    const east = house[0].sides.find((s) => s.side === "east")!, west = house[1].sides.find((s) => s.side === "west")!;
    expect([east.draws, west.draws]).toEqual([true, false]);
    expect(east.thickness).toBeCloseTo(0.25);
    expect(west.pieces).toHaveLength(0);
    expect(east.exterior || west.exterior).toBe(false);
    // plan cut: 4 + 3 wall caps (west module's own three exterior walls + its share of none)
    expect(planCaps(house[0]).walls.length + planCaps(house[1]).walls.length).toBe(7);
  });

  it("posts: one per grid node (2 modules → 6, 2 × 2 → 9), on the axis of shared walls", () => {
    const two = buildHouseFrame(buildHouse([mod(0, 0, { wallConfigs: { ...SOLID } }), mod(0, 1, { wallConfigs: { ...SOLID } })]));
    const posts = two.filter((m) => m.kind === "post");
    expect(posts).toHaveLength(6);
    // the middle posts sit centred on the axis x = 2.875 (2.75 + 0.125)
    expect(posts.filter((p) => Math.abs(p.p[0] - 2.875) < 1e-6)).toHaveLength(2);
    const grid = buildHouse([0, 1].flatMap((r) => [0, 1].map((c) => mod(r, c, { wallConfigs: { ...SOLID } }))));
    expect(buildHouseFrame(grid).filter((m) => m.kind === "post")).toHaveLength(9);
  });
});
