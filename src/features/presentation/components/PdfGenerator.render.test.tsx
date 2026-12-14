/**
 * ST23–ST26 + 3.08 (ST29–ST32) end-to-end: render the real react-pdf document
 * in Node, with the shape of Costin's smoke-test project (9 modules, 29
 * renders, preset land). Set PDF_OUT=<folder> to keep the generated PDFs.
 */
// @vitest-environment node
import { describe, it, expect, beforeAll } from "vitest";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isValidElement, type ReactNode } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { PresentationDocument, type PdfDocumentProps } from "./PdfGenerator";
import { registerPdfFonts } from "./pdf/fonts";
import { TMPL, makeStyles } from "./pdf/theme";
import { costPages, materialPages, nextPages, productPages, renderPages } from "./pdf/detailPages";
import { coverPages, descriptionPages, floorplanPages, modulePages, sitePages, visionPages } from "./pdf/overviewPages";
import type { PdfCtx } from "./pdf/types";
import { presentationT } from "../i18n";
import { loadDataText } from "../i18n/dataText";
import { computeProjectCost } from "@/features/design/projectCost";
import { getStyleDirection } from "@/features/design/styles";
import { generateDesign } from "@/features/wizard/generator";
import { briefToWizardInput } from "@/features/express/briefToWizardInput";
import { EMPTY_ANSWERS, normalizeBrief } from "@/features/express/normalize";
import { pickProducts } from "@/features/express/pickProducts";
import { PRODUCT_CATALOG } from "@/assets";
import { generateSite } from "@/features/site-layout/generate";
import { withDefaultWalls } from "@/features/site-layout/testDesigns";
import { EXTRA_IDS } from "@/features/site-layout/types";
import type { ModuleConfig, SavedRender } from "@/features/design/store";

// 1×1 white PNG
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";

const types = ["bedroom", "bedroom", "bedroom", "kitchen", "living", "bathroom", "office", "living", "storage"];
const modules = types.map((t, i) => ({
  row: Math.floor(i / 3), col: i % 3, moduleType: t, label: `${t.toUpperCase()} ${i + 1}`,
  layoutPreset: "a", floorFinish: "oak", wallColor: "white",
  wallConfigs: { north: "solid", south: "solid", east: "solid", west: "solid" },
})) as unknown as ModuleConfig[];

const LONG = "Style prompt: modern Scandinavian bedroom with warm oak floor, linen bedding, soft daylight from a large window, photorealistic, high resolution, magazine quality interior photography";
const savedRenders = Array.from({ length: 29 }, (_, i) => ({
  id: `r${i}`, imageUrl: PNG, label: i < 20 ? "BEDROOM" : types[i % 9].toUpperCase(),
  engine: i === 0 ? "ai-horde" : "cloudflare-klein-img2img", moduleType: "bedroom",
  createdAt: new Date(1e12 + i * 1000).toISOString(), description: LONG, mode: "img2img",
  fallbackFrom: i === 0 ? ["cloudflare-klein"] : [],
})) as SavedRender[];

const ALL = ["cover", "description", "site", "floorplan", "vision", "modules", "renders", "materials", "products", "cost", "next"];

const cost = computeProjectCost({ modules, finishLevel: "standard", selectedProducts: [{ productId: "fin-01", quantity: 1 }] });

function docProps(locale: string): PdfDocumentProps {
  return {
    template: "minimal",
    slides: ALL.map((id) => ({ id, label: id, enabled: true })),
    projectName: "Smoke Test 1.03",
    clientName: "Ștefan Țăranu",
    locale,
    modules,
    cost,
    style: null,
    finishLevel: "standard",
    polygon: [],
    mapCenter: { lat: 44.4, lng: 26.1 },
    savedRenders,
  };
}

function ctx(locale: string, over: Partial<PdfDocumentProps> = {}): PdfCtx {
  const t = presentationT(locale);
  return { props: { ...docProps(locale), ...over }, t, s: makeStyles(TMPL.minimal), theme: TMPL.minimal, finishName: t.finish("standard"), label: (id) => t(`slide.${id}.label`) };
}

/** All text in a react-pdf element tree (builders return plain JSX, no hooks) */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(" ");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}
const pageCount = (buf: Buffer) => (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;

beforeAll(() => registerPdfFonts(resolve(process.cwd(), "public/fonts/pdf")));

describe("PDF document (ST23–ST26)", () => {
  it("renders; page count = slides + floor plan table + extra module page + render pages (curated)", async () => {
    const buf = await renderToBuffer(<PresentationDocument {...docProps("en")} />);
    // 11 slides, + 1 (floor plan: drawing + room table, 8.05), + 1 (Module Details 2/2, ST24), renders: identical images dedupe to 1 → 1 page
    expect(pageCount(buf)).toBe(13);
    expect(buf.length).toBeLessThan(500_000);
  }, 30_000);
});

describe("3.08 — RO PDF, costs, captions, fallback", () => {
  it("ST32: Romanian PDF with the Inter font embedded (no Helvetica)", async () => {
    const buf = await renderToBuffer(<PresentationDocument {...docProps("ro")} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, "presentation-ro.pdf"), buf);
    expect(pageCount(buf)).toBe(13);
    const raw = buf.toString("latin1");
    expect(raw).toMatch(/\/BaseFont\s*\/[A-Z]{6}\+Inter/);
    expect(raw).not.toMatch(/\/BaseFont\s*\/Helvetica/);
    expect(buf.length).toBeLessThan(500_000);
  }, 30_000);

  it("5.39: the garden chosen by the user is on the site plan, still one page", async () => {
    const annex = withDefaultWalls([{ row: 0, col: 0, moduleType: "garden-office" }]);
    const garden = generateSite({ modules: annex, polygon: [], rotationDeg: 0 }, "natural", EXTRA_IDS);
    const site = textOf(sitePages(ctx("ro", { modules: annex, garden })));
    expect(site).toContain("teren exemplu");
    expect(site).toContain("Schiță orientativă");
    expect(textOf(sitePages(ctx("ro", { modules: annex })))).not.toContain("Schiță orientativă. Plantele");
    const p = docProps("ro");
    const buf = await renderToBuffer(<PresentationDocument {...p} modules={annex} garden={garden} slides={p.slides.filter((s) => s.id === "site")} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, "garden-ro.pdf"), buf);
    expect(pageCount(buf)).toBe(1);
  }, 30_000);

  it("ST32: Romanian texts on the cover and cost pages", () => {
    const c = ctx("ro");
    const cover = textOf(coverPages(c));
    expect(cover).toContain("Pregătit pentru Ștefan Țăranu");
    expect(cover).toContain("SUPRAFAȚĂ TOTALĂ");
    expect(textOf(costPages(c))).toContain("Sumar costuri");
  });

  it("ST31: per-m² product priced on the usable area; total = computeProjectCost grandTotal", () => {
    const c = ctx("ro");
    const t = c.t;
    expect(cost.productLines[0]).toMatchObject({ unit: "m2", quantity: 63, total: 63 * 42 });
    const products = textOf(productPages(c));
    expect(products).toContain("63 m²");
    expect(products).toContain(t.eur(63 * 42));
    const costText = textOf(costPages(c));
    expect(costText).toContain(t.eur(cost.grandTotal));
    expect(cost.grandTotal).toBe(cost.totalEstimate + 63 * 42);
    expect(textOf(coverPages(c))).toContain(t.eur(cost.grandTotal));
  });

  it("ST30 + ST29: captions cut at a word, fallback only when the list is not empty", () => {
    const two = [
      { ...savedRenders[0], id: "a", imageUrl: `${PNG}#a`, label: "BEDROOM" },
      { ...savedRenders[1], id: "b", imageUrl: `${PNG}#b`, label: "KITCHEN", moduleType: "kitchen" },
    ];
    const text = textOf(renderPages(ctx("ro", { savedRenders: two })));
    expect(text).toContain("…");
    const kept = text.slice(text.indexOf("Style prompt"), text.indexOf("…"));
    expect(LONG.startsWith(kept)).toBe(true);
    expect(LONG[kept.length]).toMatch(/[\s,]/);
    expect(text).toContain("(alternativă: FLUX.2 klein (Cloudflare) indisponibil)");
    expect(text.match(/alternativă/g)?.length).toBe(1);
  });
});

describe("8.05: Costin's Express run (Cluj, 3 bedrooms, 110 m²) as a presentation", () => {
  const brief = normalizeBrief(
    { ...EMPTY_ANSWERS, householdSize: 4, bedrooms: 3, targetAreaSqm: 110, terrace: true, styleId: "warm-contemporary", finishLevel: "standard", county: "CJ", plotAreaSqm: 600 },
    { locale: "ro", maxModules: 50, rendersPerDay: 10 },
  );
  const design = generateDesign(briefToWizardInput(brief));
  const types13 = design.modules.map((m) => m.moduleType);
  const picks = pickProducts(PRODUCT_CATALOG, design.styleDirection, types13, design.finishLevel);
  const side = 24.5 / 111_320, k = Math.cos((46.77 * Math.PI) / 180);
  const plot = [[0, 0], [0, 1], [-1, 1], [-1, 0]].map(([y, x]) => ({ lat: 46.77 + y * side, lng: 23.6 + (x * side) / k }));
  const over = async (locale: string): Promise<Partial<PdfDocumentProps>> => ({
    projectName: "Express Cluj", modules: design.modules, polygon: plot, mapCenter: plot[0], style: getStyleDirection("warm-contemporary") ?? null,
    cost: computeProjectCost({ modules: design.modules, finishLevel: "standard", selectedProducts: picks }),
    savedRenders: [], dataText: await loadDataText(locale as "ro"),
  });
  const ctxOf = async (locale: string): Promise<PdfCtx> => {
    const o = await over(locale);
    return { ...ctx(locale, o), t: presentationT(locale, o.dataText) };
  };

  it.each(["ro", "en", "nl"])("renders in %s", async (locale) => {
    const buf = await renderToBuffer(<PresentationDocument {...docProps(locale)} {...await over(locale)} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, `express-${locale}.pdf`), buf);
    expect(pageCount(buf)).toBe(14); // 14 modules: materials take 2 pages
  }, 30_000);

  it("no English names or ids on the Romanian pages", async () => {
    const c = await ctxOf("ro");
    const all = [descriptionPages, sitePages, floorplanPages, visionPages, modulePages, materialPages, productPages, costPages, nextPages]
      .map((f) => textOf(f(c))).join(" ");
    expect(all).toContain("Dormitor 2");
    expect(all).toContain("contemporan cald");
    expect(all).toContain("1 living, 1 bucătărie"); // open living modules = one room
    for (const word of ["BEDROOM", "LIVINGROOM", "Warm", "Walnut", "walnut", "sage", "rest-120", "l-shape", "lounge", "certificați", "noștri"]) {
      expect(all, word).not.toContain(word);
    }
    expect(all).toMatch(/Uși, ferestre și deschideri \(\d+/);
    expect(all).toContain("în curs de selectare");
  });
});
