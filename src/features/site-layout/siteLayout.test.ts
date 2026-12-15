/** 5.38: placement rules of the garden sketch, on houses and annexes, several plots and all styles. */
import { describe, expect, it } from "vitest";
import { cleanViewerPrefs } from "@/features/design/viewerPrefs";
import { useDesignStore, type ModuleConfig } from "@/features/design/store";
import { moduleOrigin } from "@/features/design/sharedWalls";
import { presentationT } from "@/features/presentation/i18n";
import { siteText } from "@/features/presentation/plan/planTexts";
import { sitePlanDrawing } from "@/features/presentation/plan/sitePlan";
import { generateDesign } from "@/features/wizard/generator";
import { pathBlobs } from "./board";
import { D, DIMS } from "./dims";
import { exitsOf, outFrom } from "./exits";
import { possibleExtras, recommendedExtras } from "./extras";
import { generateSite } from "./generate";
import { box, dist, dot, gap, insetIn, pointToSegment, rectAt, sub, unit, type Blob } from "./geometry";
import { gardenModel } from "./model3d";
import { withDefaultWalls } from "./testDesigns";
import { EXTRA_TEXT, GARDEN_TEXT, STYLE_HINT, STYLE_TEXT } from "./text";
import { EXTRA_IDS, GARDEN_STYLES, type Pt, type SiteLayout } from "./types";

const LAT = 46.77;
const plot = (pts: Pt[]) => pts.map(([x, y]) => ({ lat: LAT - y / 111_320, lng: 23.6 + x / (111_320 * Math.cos((LAT * Math.PI) / 180)) }));
const house = (n: number, terrace: boolean) => generateDesign({
  householdSize: 4, bedroomsRequested: 3, targetModuleCount: n, budgetLevel: "moderate", stylePreference: "scandinavian", floors: 1, wantsTerrace: terrace,
}).modules;
const annex = (...types: string[]) => withDefaultWalls(types.map((moduleType, col) => ({ row: 0, col, moduleType })));

const DESIGNS: Record<string, ModuleConfig[]> = {
  "house 9 + terrace": house(9, true), "house 6": house(6, false),
  sauna: annex("sauna"), "office + terrace": annex("garden-office", "terrace"), kitchen: annex("summer-kitchen"),
  studio: annex("artist-studio"), gazebo: annex("gazebo"), "lounge 2": annex("garden-lounge", "garden-lounge"), workshop: annex("workshop"),
  // house of the L render series: no door into its inner corner
  "house L": withDefaultWalls([["kitchen", 0, 0], ["living", 0, 1], ["bedroom", 0, 2], ["bathroom", 1, 2], ["gazebo", 1, 1]].map(([moduleType, row, col]) => ({ row: row as number, col: col as number, moduleType: moduleType as string })))
    .map((m) => (m.moduleType === "kitchen" ? { ...m, wallConfigs: { ...m.wallConfigs, south: "window" as const } } : m)),
};
const PLOTS: Record<string, { polygon: { lat: number; lng: number }[]; rotationDeg: number }> = {
  none: { polygon: [], rotationDeg: 0 },
  "30 × 40": { polygon: plot([[0, 0], [30, 0], [30, 40], [0, 40]]), rotationDeg: 0 },
  "uneven, turned": { polygon: plot([[0, 0], [30, 3], [34, 38], [2, 42]]), rotationDeg: 25 },
  "clockwise corner order": { polygon: plot([[0, 40], [30, 40], [30, 0], [0, 0]]), rotationDeg: 90 },
  "L-shaped": { polygon: plot([[0, 0], [40, 0], [40, 40], [22, 40], [22, 30], [0, 30]]), rotationDeg: 0 },
};
const CASES = Object.entries(DESIGNS).flatMap(([d, modules]) => Object.entries(PLOTS).flatMap(([p, site]) =>
  GARDEN_STYLES.flatMap((style) => [false, true].map((extras) => ({
    name: `${d} · ${p} · ${style}${extras ? " · all extras" : ""}`, modules, style, extras, g: generateSite({ modules, ...site }, style, extras ? EXTRA_IDS : undefined)!,
  })))));

const modulesOf = (m: ModuleConfig[]): Blob[] => m.map((c) => { const { x, z } = moduleOrigin(c.row, c.col); return { pts: box(x, z, x + 3, z + 3), r: 0 }; });
/** Everything that stands or lies on the ground, with a name. */
const elements = (g: SiteLayout): { name: string; blob: Blob }[] => [
  ...g.areas.map((a) => ({ name: a.kind, blob: { pts: a.pts, r: 0 } })),
  ...g.paths.flatMap((p) => pathBlobs({ ...p, pts: p.pts.slice(p.main ? 1 : 0) }).map((blob) => ({ name: "path", blob }))),
  ...g.barriers.map((b) => ({ name: b.kind, blob: { pts: [b.a, b.b], r: b.width / 2 } })),
  ...g.plants.map((p) => ({ name: p.kind, blob: { pts: [p.at], r: p.kind === "shrub" ? 0 : 0.12 } })),
  ...g.items.filter((i) => i.kind !== "step").map((i) => ({ name: i.kind, blob: { pts: rectAt(i.at, i.w, i.d, [Math.cos(i.rot), -Math.sin(i.rot)]), r: 0 } })),
];

describe.each(CASES)("$name", ({ modules, g }) => {
  it("overlaps no module or terrace and stays inside the plot", () => {
    for (const e of elements(g)) {
      for (const m of modulesOf(modules)) expect(gap(e.blob, m), `${e.name} on a module`).toBeGreaterThanOrEqual(-1e-6);
      expect(insetIn(e.blob, g.frame.plot), `${e.name} outside the plot`).toBeGreaterThan(-1e-6);
    }
  });

  it("reaches every outside door from the gate", () => {
    expect(g.unreached).toBe(0);
    expect(g.gate).not.toBeNull();
    expect(g.exits.length).toBeGreaterThan(0);
    // paving that hangs together: start at the gate, add what touches
    const paved: Blob[] = [...g.paths.flatMap(pathBlobs), ...g.areas.filter((a) => a.kind === "landing").map((a) => ({ pts: a.pts, r: 0 }))];
    const joined: Blob[] = [{ pts: [g.gate!.at], r: 0.1 }];
    for (let grown = true; grown;) {
      grown = false;
      for (const b of paved) if (!joined.includes(b) && joined.some((j) => gap(j, b) <= 1e-6)) { joined.push(b); grown = true; }
    }
    for (const e of g.exits) expect(joined.some((j) => gap(j, { pts: [outFrom(e, 0.5)], r: 0 }) <= 0), `${e.moduleType} ${e.side}`).toBe(true);
  });

  it("keeps doors and paths free of planting and furniture", () => {
    const ways: Blob[] = [...g.paths.filter((p) => p.main).flatMap(pathBlobs), ...g.areas.filter((a) => a.kind === "landing").map((a) => ({ pts: a.pts, r: 0 }))];
    for (const e of elements(g)) {
      if (["path", "landing", "parking"].includes(e.name)) continue;
      for (const w of ways) expect(gap(e.blob, w), e.name).toBeGreaterThan(-1e-6);
    }
  });

  it("trees: distance to buildings and boundary, no shade from the south", () => {
    const h = modulesOf(modules), south: Pt = [-g.frame.north[0], -g.frame.north[1]];
    const xs = h.flatMap((b) => b.pts.map((p) => p[0])), zs = h.flatMap((b) => b.pts.map((p) => p[1]));
    const mid: Pt = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    for (const t of g.plants.filter((p) => p.kind !== "shrub")) {
      const large = t.kind === "tree-large";
      for (const m of h) expect(gap({ pts: [t.at], r: 0 }, m)).toBeGreaterThanOrEqual(large ? D.treeLargeToBuilding : D.treeSmallToBuilding);
      expect(insetIn({ pts: [t.at], r: 0 }, g.frame.plot)).toBeGreaterThanOrEqual(large ? D.treeLargeToBoundary : D.treeSmallToBoundary);
      if (large) expect(dot(unit(sub(t.at, mid)), south)).toBeLessThanOrEqual(0.5);
    }
  });

  it("is the sketch of its style", () => {
    const kinds = new Set<string>(elements(g).map((e) => e.name));
    expect(kinds).toContain("seat");
    expect(kinds).toContain("light");
    if (g.style === "natural") expect(kinds).not.toContain("hedge");
    else expect(kinds).toContain("hedge");
    if (g.style === "family") { expect(kinds).toContain("veg"); expect(kinds).toContain("swing"); }
    expect(g.plants.some((p) => p.kind !== "shrub")).toBe(true);
  });
});

describe("recommended elements (5.39)", () => {
  const withExtras = CASES.filter((c) => c.extras);
  it("none asked for = the sketch of before, also with an empty list", () => {
    for (const c of CASES.filter((k) => !k.extras)) expect("extras" in c.g, c.name).toBe(false);
    const input = { modules: DESIGNS.workshop, ...PLOTS.none };
    expect(generateSite(input, "modern", [])).toEqual(generateSite(input, "modern"));
  });
  it("says exactly what is drawn", () => {
    for (const { g, name } of withExtras) {
      expect(g.areas.filter((a) => a.kind === "deck").length, name).toBe(g.extras!.includes("deck") ? 1 : 0);
      for (const k of ["pergola", "barrel"] as const) expect(g.items.filter((i) => i.kind === k).length, name).toBe(g.extras!.includes(k) ? 1 : 0);
    }
  });
  it("on the example plot every recommended element finds a place", () => {
    for (const [name, modules] of Object.entries(DESIGNS)) {
      if (name === "gazebo") continue; // no closed wall to lean a deck or a barrel on
      for (const style of GARDEN_STYLES) {
        const want = recommendedExtras(modules), g = generateSite({ modules, ...PLOTS.none }, style, want)!;
        expect([...g.extras!].sort(), `${name} ${style}`).toEqual([...want].sort());
      }
    }
  });
  it("L house: the second deck a few steps out of the inner corner, a table for six, a path, no screen (Costin, 15 Dec 2026)", () => {
    for (const style of GARDEN_STYLES) for (const [p, site] of Object.entries(PLOTS)) {
      const g = generateSite({ modules: DESIGNS["house L"], ...site }, style, EXTRA_IDS)!, name = `${style} ${p}`;
      // turned plots can put the way down from the terrace into the corner: then the deck goes against a wall
      if (p === "none" || p === "30 × 40") expect(g.cornerDeck, name).toBe(true);
      if (!g.cornerDeck) continue;
      const deck = g.areas.find((a) => a.kind === "deck")!, xs = deck.pts.map((q) => q[0]), zs = deck.pts.map((q) => q[1]);
      // in front of corner cell row 1, col 0: south of the kitchen, west of the gazebo, away from both
      const kitchen = moduleOrigin(0, 0), gazebo = moduleOrigin(1, 1);
      expect(Math.min(...zs) - (kitchen.z + 3), name).toBeGreaterThan(0.8);
      expect(gazebo.x - Math.max(...xs), name).toBeGreaterThan(0.8);
      expect(Math.max(...xs), name).toBeGreaterThan(gazebo.x - 3.3); // still in front of the corner, not elsewhere
      // reached by paving
      expect(g.paths.some((pa) => pathBlobs(pa).some((bl) => gap({ pts: deck.pts, r: 0 }, bl) < 0.6)), name).toBe(true);
      const inside = (q: Pt) => q[0] > Math.min(...xs) && q[0] < Math.max(...xs) && q[1] > Math.min(...zs) && q[1] < Math.max(...zs);
      expect(g.items.filter((i) => i.kind === "chair" && inside(i.at)), name).toHaveLength(6);
      expect(g.items.filter((i) => i.kind === "table" && inside(i.at) && i.h > 0.7), name).toHaveLength(1);
      for (const s of g.barriers.filter((b) => b.kind === "screen")) expect(gap({ pts: [s.a, s.b], r: 0 }, { pts: deck.pts, r: 0 }), name).toBeGreaterThan(0.3); // none on the deck
    }
  });
  it("a door into the corner keeps its landing; the deck stays out in front of it", () => {
    const modules = DESIGNS["house L"].map((m) => (m.moduleType === "kitchen" ? { ...m, wallConfigs: { ...m.wallConfigs, south: "door" as const } } : m));
    const g = generateSite({ modules, ...PLOTS.none }, "natural", EXTRA_IDS)!;
    expect(g.extras).toContain("deck");
    const landing = g.areas.filter((a) => a.kind === "landing"), deck = g.areas.find((a) => a.kind === "deck")!;
    expect(landing.length).toBe(g.exits.length);
    for (const l of landing) expect(gap({ pts: l.pts, r: 0 }, { pts: deck.pts, r: 0 })).toBeGreaterThan(0.4);
  });
  it("no inner corner, no corner deck: a straight row keeps the deck against a wall", () => {
    const g = generateSite({ modules: DESIGNS["office + terrace"], ...PLOTS.none }, "natural", EXTRA_IDS)!;
    expect(g.cornerDeck).toBeUndefined();
  });
  it("each element can be left out", () => {
    for (const e of EXTRA_IDS) {
      const g = generateSite({ modules: DESIGNS["house 6"], ...PLOTS["30 × 40"] }, "natural", EXTRA_IDS.filter((x) => x !== e))!;
      expect(g.extras).not.toContain(e);
    }
  });
  it("the sauna keeps its one screen; at most four elements", () => {
    expect(possibleExtras(DESIGNS.sauna)).not.toContain("screen");
    for (const c of withExtras.filter((k) => k.name.startsWith("sauna"))) expect(c.g.barriers.filter((b) => b.kind === "screen"), c.name).toHaveLength(1);
    for (const m of Object.values(DESIGNS)) expect(recommendedExtras(m).length).toBeLessThanOrEqual(4);
  });
  it("no furniture, plant or fence inside the deck's way: the deck keeps 0.5 m to the sitting area", () => {
    for (const { g, name } of withExtras) {
      const deck = g.areas.find((a) => a.kind === "deck"), seat = g.areas.find((a) => a.kind === "seat");
      if (!deck || !seat) continue;
      expect(gap({ pts: deck.pts, r: 0 }, { pts: seat.pts, r: 0 }), name).toBeGreaterThanOrEqual(0.5 - 1e-6);
      for (const p of g.plants) expect(gap({ pts: [p.at], r: 0 }, { pts: deck.pts, r: 0 }), name).toBeGreaterThan(0);
    }
  });
});

describe("rules per use", () => {
  it("same input, same garden", () => {
    const input = { modules: DESIGNS.sauna, ...PLOTS["uneven, turned"] };
    expect(generateSite(input, "natural")).toEqual(generateSite(input, "natural"));
  });
  it("sauna always has a screen; only houses get a parking place", () => {
    for (const c of CASES) {
      if (c.name.startsWith("sauna")) expect(c.g.barriers.some((b) => b.kind === "screen"), c.name).toBe(true);
      expect(c.g.areas.some((a) => a.kind === "parking"), c.name).toBe(c.name.startsWith("house"));
    }
  });
  it("the artist studio keeps its north light", () => {
    const { x, z } = moduleOrigin(0, 0);
    for (const c of CASES.filter((k) => k.name.startsWith("studio"))) for (const p of c.g.plants) {
      if (p.kind === "shrub") continue;
      const v = sub(p.at, [x + 1.5, z + 1.5]);
      if (dist(v, [0, 0]) < 14) expect(dot(unit(v), c.g.frame.north), c.name).toBeLessThanOrEqual(0.6);
    }
  });
  it("a door that opens onto the terrace is reached over the terrace", () => {
    const exits = exitsOf(DESIGNS["house 9 + terrace"], [0, -1]);
    expect(exits.filter((e) => e.kind === "terrace")).toHaveLength(1);
    expect(exits[0].kind).toBe("door");
  });
  it("a plot that is too small does not break: what does not fit is left out", () => {
    for (const style of GARDEN_STYLES) for (const s of [3.5, 6, 9]) {
      const g = generateSite({ modules: DESIGNS.sauna, polygon: plot([[0, 0], [s, 0], [s, s], [0, s]]), rotationDeg: 0 }, style)!;
      for (const e of elements(g)) expect(insetIn(e.blob, g.frame.plot)).toBeGreaterThan(-1e-6);
    }
    expect(generateSite({ modules: [], polygon: [], rotationDeg: 0 }, "modern")).toBeNull();
  });
  it("a very large plot keeps the garden near the house and the model small", () => {
    const g = generateSite({ modules: DESIGNS["house 9 + terrace"], polygon: plot([[0, 0], [150, 0], [150, 200], [0, 200]]), rotationDeg: 0 }, "natural")!;
    expect(g.unreached).toBe(0);
    const m = gardenModel(g);
    expect(m.blobs.length + m.boxes.length).toBeLessThan(1500);
  });
});

describe("drawing, storage, words", () => {
  const t = siteText(presentationT("ro"));
  const modules = DESIGNS.sauna;
  it("no garden = the drawing of before; with one, the example plot is named", () => {
    const before = sitePlanDrawing(modules, [], 0, t);
    expect(sitePlanDrawing(modules, [], 0, t, null)).toEqual(before);
    const d = sitePlanDrawing(modules, [], 0, t, generateSite({ modules, polygon: [], rotationDeg: 0 }, "modern"));
    const words = d.shapes.flatMap((s) => (s.k === "text" ? [s.text] : []));
    expect(words).toContain("Teren exemplu");
    expect(words).toContain("Anexă");
  });
  it("draws the garden on the plot of the map, turned like the house", () => {
    const { polygon, rotationDeg } = PLOTS["uneven, turned"];
    const d = sitePlanDrawing(modules, polygon, rotationDeg, t, generateSite({ modules, polygon, rotationDeg }, "modern"));
    const [boundary, ...rest] = d.shapes.flatMap((s) => (s.k === "poly" ? [s] : []));
    const hedges = rest.filter((s) => s.fill === "#4F7145");
    expect(hedges.length).toBeGreaterThan(3);
    for (const p of hedges.flatMap((s) => s.pts)) {
      const edge = Math.min(...boundary.pts.map((a, i) => pointToSegment(p, a, boundary.pts[(i + 1) % boundary.pts.length])));
      expect(edge).toBeLessThan(1.1);
    }
  });
  it("the choice is stored with the viewer settings and cleaned on load", () => {
    expect(cleanViewerPrefs({ garden: "modern" })).toEqual({ garden: "modern" });
    expect(cleanViewerPrefs({ garden: "jungle" })).toEqual({});
    expect(cleanViewerPrefs({})).toEqual({});
    expect(cleanViewerPrefs({ garden: "modern", gardenExtras: ["barrel", "pool", "deck", "deck"] })).toEqual({ garden: "modern", gardenExtras: ["deck", "barrel"] });
    expect(cleanViewerPrefs({ gardenExtras: "deck" })).toEqual({});
    useDesignStore.getState().setGardenExtras(["deck"]);
    expect(useDesignStore.getState().viewerPrefs.gardenExtras).toEqual(["deck"]);
    useDesignStore.getState().setGardenExtras([]);
    expect("gardenExtras" in useDesignStore.getState().viewerPrefs).toBe(false);
    useDesignStore.getState().setGarden("family");
    expect(useDesignStore.getState().viewerPrefs.garden).toBe("family");
    useDesignStore.getState().setGarden(null);
    expect("garden" in useDesignStore.getState().viewerPrefs).toBe(false);
  });
  it("every text has RO, EN and NL; every dimension names its source", () => {
    for (const x of [...Object.values(GARDEN_TEXT), ...Object.values(STYLE_TEXT), ...Object.values(STYLE_HINT), ...Object.values(EXTRA_TEXT)]) for (const l of ["ro", "en", "nl"] as const) expect(x[l]).toBeTruthy();
    for (const d of Object.values(DIMS)) expect(d.source).toMatch(/^(Neufert p\. \d+|OWN|CC)/);
  });
});
