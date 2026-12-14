/**
 * Drawing set PDF end-to-end in Node. PDF_OUT=<folder> keeps the file
 * (sample for review: p2-drawing-set.pdf).
 */
// @vitest-environment node
import { describe, it, expect, beforeAll } from "vitest";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { registerPdfFonts } from "@/features/presentation/components/pdf/fonts";
import { SAMPLE_MODULES, SAMPLE_P2 } from "../sample";
import { buildUp, downpipeCount, entranceSteps, facadeModules, openings, sectionCut, setScale, supports } from "../drawings/geometry";
import { FLOOR_BANDS, INSULATION_LINE_RO, ROOF_BANDS, WALL_BANDS, WALL_BANDS_M, wallBandsFit } from "../drawings/layers";
import { DrawingSetDocument, drawingSheets, translateRo } from "./DrawingSet";
import { BorderouPage } from "./WrittenPages";
import { svgChildren } from "./svgToPdf";
import type { ModuleConfig } from "@/features/design/store";
import { ROOM_LAYOUTS } from "@/features/design/layouts";
import { ANNEX_ROOM_LAYOUTS } from "@/features/design/annex/annexLayouts";
import { FURNITURE_RO, planTranslateRo } from "../drawings/roLabels";

beforeAll(() => registerPdfFonts(resolve(process.cwd(), "public/fonts/pdf")));
const pageCount = (buf: Buffer) => (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;

describe("geometry", () => {
  it("low module build-up is exactly 2.50 m with ±0,00 at the floor", () => {
    const b = buildUp(SAMPLE_P2.project);
    expect(b).toMatchObject({ groundGap: 0.15, floor: 0.25, clear: 1.9, roof: 0.2, total: 2.5, groundLevel: -0.4, topLevel: 2.1 });
  });
  it("one module → 1:25; two modules → 1:50", () => {
    expect(setScale({ gridCols: 1, gridRows: 1 })).toBe(25);
    expect(setScale({ gridCols: 2, gridRows: 1 })).toBe(50);
  });
  it("scale rule: P2 keeps 1:25 for one module; P3 / P4 always 1:50 (CATUC Anexa 3)", () => {
    const one = { gridCols: 1, gridRows: 1 };
    expect(setScale(one, "P2")).toBe(25);
    expect(setScale(one, "P3")).toBe(50);
    expect(setScale(one, "P4")).toBe(50);
    expect(setScale({ gridCols: 3, gridRows: 1 }, "P2")).toBe(100);
    expect(setScale({ gridCols: 3, gridRows: 1 }, "P3")).toBe(50);
    const p3 = drawingSheets({ ...SAMPLE_P2, level: "P3" }, SAMPLE_MODULES);
    // 5.31: the site sheets (U-01 zone plan, U-02 existing, A-00 proposed) have their own scale; details are 1:5.
    expect(p3.filter((s) => !["A-00", "U-01", "U-02", "A-08", "A-09"].includes(s.info.number)).every((s) => s.info.scale === "1:50")).toBe(true);
    expect(drawingSheets(SAMPLE_P2, SAMPLE_MODULES)[1].info.scale).toBe("1:25");
    // 5.30: the 24 × 50 m sample plot fits A3 at 1:500 (1:200 would need 120 × 250 mm).
    expect(drawingSheets(SAMPLE_P2, SAMPLE_MODULES)[0].info.scale).toBe("1:500");
  });
  it("9 supports per module; ONE line under a shared wall, on its axis (5.33e); none for the concrete raft", () => {
    expect(supports(SAMPLE_MODULES, "pads")).toHaveLength(9);
    const two = [SAMPLE_MODULES[0], { ...SAMPLE_MODULES[0], col: 1 } as ModuleConfig];
    const s = supports(two, "screw-piles");
    expect(s).toHaveLength(15);
    expect([...new Set(s.map((q) => q.x))]).toEqual([0.2, 1.5, 2.875, 4.25, 5.55]);
    expect(supports(two, "concrete")).toHaveLength(0);
  });
  it("door on the south façade (5.27 A8: near the west corner), window east, nothing north", () => {
    expect(openings(SAMPLE_MODULES, "south", SAMPLE_P2.project)).toEqual([{ kind: "door", x: 0.35, width: 0.9, sill: 0, head: 1.8, hinge: "left" }]);
    const centred = [{ ...SAMPLE_MODULES[0], layoutPreset: "desk-shelf" } as ModuleConfig];
    expect(openings(centred, "south", SAMPLE_P2.project)[0].x).toBe(1.05);
    expect(openings(SAMPLE_MODULES, "east", SAMPLE_P2.project)[0].kind).toBe("window");
    expect(openings(SAMPLE_MODULES, "north", SAMPLE_P2.project)).toEqual([]);
    expect(facadeModules(SAMPLE_MODULES, "west")).toHaveLength(1);
  });
});

describe("5.27 layers, step, section, rain water", () => {
  it("wall = sandwich from T3: outside cladding first, frame in the middle, 25 cm", () => {
    expect(WALL_BANDS[0].kind).toBe("cladding");
    expect(WALL_BANDS.at(-1)!.kind).toBe("board");
    expect(WALL_BANDS.map((b) => b.zone)).toEqual(["exterior", "exterior", "exterior", "cadru", "interior", "interior", "interior"]);
    expect(WALL_BANDS_M).toBeCloseTo(0.25, 2);
    expect(wallBandsFit().reduce((a, b) => a + b.m, 0)).toBeCloseTo(0.25, 6);
  });
  it("floor 25 cm with the finish on top; roof ≈ 20 cm with membranes kept in the labels", () => {
    expect(FLOOR_BANDS.reduce((a, b) => a + b.m, 0)).toBeCloseTo(0.25, 6);
    expect(FLOOR_BANDS[0].kind).toBe("finish");
    expect(ROOF_BANDS.map((b) => b.ro).join(" ")).toMatch(/barieră de vapori/);
  });
  it("A1: one insulation wording per element (walls wool, roof PIR)", () => {
    expect(INSULATION_LINE_RO).toBe("Termoizolație (pe element): pereți — vată minerală 100 mm + fibră de lemn 55 mm; pardoseală — vată minerală 200 mm; acoperiș — PIR 60 mm");
  });
  it("A9: ground at −0,40 → two risers of 20 cm, one tread at −0,20", () => {
    expect(entranceSteps(buildUp(SAMPLE_P2.project))).toMatchObject({ risers: 2, treads: [-0.2] });
    expect(entranceSteps({ groundLevel: -0.25 }).risers).toBe(2);
  });
  it("A5: section through the south door; one downpipe up to 6 m of gutter", () => {
    expect(sectionCut(SAMPLE_MODULES)).toEqual({ col: 0, x: 0.8 });
    expect(downpipeCount(SAMPLE_MODULES)).toBe(1);
    const three = [0, 1, 2].map((c) => ({ ...SAMPLE_MODULES[0], col: c }) as ModuleConfig);
    expect(downpipeCount(three)).toBe(2);
  });
});

describe("svgToPdf", () => {
  it("drops patterns and url() fills, keeps text with the PDF font", () => {
    const out = svgChildren(
      <g><defs><pattern id="p" /></defs><rect fill="url(#p)" width="2" height="2" /><text x="1" y="1" fontSize="3">Plan {"parter"}</text></g>,
    ) as { props: { children: { props: Record<string, unknown> }[] } };
    const [, rect, text] = out.props.children as unknown as { props: Record<string, unknown> }[];
    expect(rect.props.fill).toBe("none");
    expect(rect.props.width).toBe(2);
    expect(text.props.children).toBe("Plan parter");
    expect((text.props.style as { fontFamily: string }).fontFamily).toBe("Inter");
  });
  it("translates English labels", () => {
    expect(translateRo("LEGEND")).toBe("LEGENDĂ");
    expect(translateRo("1 modules")).toBe("1 modul");
    expect(translateRo("Garden Office (1)")).toBe("Birou de grădină (1)");
  });
  it("plan sheet: every app furniture label has a Romanian name; mm → cm", () => {
    const labels = new Set(
      [...ROOM_LAYOUTS, ...ANNEX_ROOM_LAYOUTS].flatMap((r) => r.presets.flatMap((p) => p.furniture.map((f) => f.label))),
    );
    expect([...labels].filter((l) => !FURNITURE_RO[l])).toEqual([]);
    expect(planTranslateRo("Office Desk")).toBe("Birou");
    expect(planTranslateRo("3000")).toBe("300");
    expect(planTranslateRo("6000")).toBe("600");
    expect(planTranslateRo("LEGEND")).toBe("LEGENDĂ");
  });
  it("the A-01 plan prints Romanian furniture and cm, no English or mm", () => {
    const plan = drawingSheets(SAMPLE_P2, SAMPLE_MODULES).find((s) => s.info.number === "A-01")!;
    const texts: string[] = [];
    const walk = (n: unknown) => {
      if (Array.isArray(n)) return n.forEach(walk);
      const el = n as { props?: { children?: unknown } } | null;
      if (!el?.props) return;
      if (typeof el.props.children === "string") texts.push(el.props.children);
      else walk(el.props.children);
    };
    walk(svgChildren(plan.tree, translateRo));
    expect(texts).toContain("300");
    expect(texts).not.toContain("3000");
    expect(texts.some((t) => /Desk|Chair|Shelf/.test(t))).toBe(false);
    expect(texts).toContain("Cote în cm; ±0,00 = pardoseala finită; mobilierul este orientativ.");
    expect(texts).toContain("250");
    expect(texts.some((t) => t.startsWith("treaptă"))).toBe(true);
  });
});

describe("5.30 A-00 site plan", () => {
  const texts = (inp: typeof SAMPLE_P2) => {
    const sheet = drawingSheets(inp, SAMPLE_MODULES).find((s) => s.info.number === "A-00")!;
    const out: string[] = [];
    const walk = (n: unknown) => {
      if (Array.isArray(n)) return n.forEach(walk);
      const el = n as { props?: { children?: unknown } } | null;
      if (!el?.props) return;
      if (typeof el.props.children === "string") out.push(el.props.children);
      else walk(el.props.children);
    };
    walk(svgChildren(sheet.tree, translateRo));
    return out;
  };
  it("sample: plot, house, annex, distances, table; no 'indicativ' banner", () => {
    const t = texts(SAMPLE_P2);
    expect(t).toContain("LOCUINȚĂ EXISTENTĂ");
    expect(t).toContain("ANEXĂ PROPUSĂ");
    expect(t).toContain("4,00");
    expect(t).toContain("6,00");
    expect(t).toContain("1200,00 m²");
    expect(t.some((x) => x.startsWith("INDICATIV"))).toBe(false);
  });
  it("no site data → indicative layout marked 'de completat de beneficiar'", () => {
    const t = texts({ ...SAMPLE_P2, sitePlan: undefined });
    expect(t.find((x) => x.startsWith("INDICATIV"))).toContain("de completat de beneficiar");
  });
});

describe("drawing set PDF", () => {
  for (const foundation of ["pads", "screw-piles", "concrete"] as const) {
    it(`renders borderou + 10 A3 sheets (${foundation})`, async () => {
      const inp = { ...SAMPLE_P2, project: { ...SAMPLE_P2.project, foundation } };
      const sheets = drawingSheets(inp, SAMPLE_MODULES);
      const buf = await renderToBuffer(
        <DrawingSetDocument inp={inp} modules={SAMPLE_MODULES} borderou={<BorderouPage inp={inp} sheets={sheets.map((s) => s.info)} />} />,
      );
      if (process.env.PDF_OUT && foundation === "pads") writeFileSync(join(process.env.PDF_OUT, "p2-drawing-set.pdf"), buf);
      expect(pageCount(buf)).toBe(11);
    }, 30000);
  }
});
