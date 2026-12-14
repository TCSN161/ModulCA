/**
 * 5.28 — "jos îngropat" (sunk low module) end to end: heights, P2 route,
 * recommendation ladder, R11 §5 site checklist (eligibility), drawings
 * (A-07 1:10 detail), written parts and materials. PDF_OUT=<folder> keeps
 * the sample package (MCA-2026-0002-P2.pdf).
 */
// @vitest-environment node
import { describe, it, expect, beforeAll } from "vitest";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { registerPdfFonts } from "@/features/presentation/components/pdf/fonts";
import { HEIGHT_ROUTE, MODULE_HEIGHTS, isP2Height, recommendTaller } from "@/features/design/annex/moduleHeight";
import type { ModuleConfig } from "@/features/design/store";
import { SAMPLE_MODULES, SAMPLE_P2_SUNK, SAMPLE_SUNK_MODULES } from "./sample";
import { buildUp, entranceSteps } from "./drawings/geometry";
import { sheetsFor } from "./projectData";
import { memoriuP2 } from "./memoriu";
import { materialList } from "./materials";
import { exploatare, intretinere, montaj } from "./exploatare";
import { checkArt299 } from "./conformity";
import { SITE_CHECKS, evaluateSiteChecks, normalizeSiteAnswers, type SiteAnswers } from "./siteChecklist";
import { SUNK_LEVELS, digVolumeM3 } from "./sunkBase";
import { normalizeDossier } from "./dossier/types";
import { BLOCK_UI, p2Eligibility } from "./sales/eligibility";
import { drawingSheets } from "./pdf/DrawingSet";
import { P2PackageDocument, packageFileName } from "./pdf/P2Package";

beforeAll(() => registerPdfFonts(resolve(process.cwd(), "public/fonts/pdf")));
const pageCount = (buf: Buffer) => (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;

const PASS: SiteAnswers = { waterTable: "no", infiltration: "yes", drainOutlet: "yes", floodZone: "no", claySoil: "no", maintenance: "yes" };
const DOSSIER = normalizeDossier({
  fullName: "Ana Exemplu", siteAddress: "Str. Livezii nr. 12", locality: "com. Exemplu", county: "Ilfov",
  cadastralNo: "654321", rural: "yes", outsideProtected: "yes", otherAnnexesM2: 0, siteChecks: PASS,
});
const sunk = SAMPLE_SUNK_MODULES as ModuleConfig[];

describe("5.28 sunk low module — heights and route", () => {
  it("2,20 m clear, cassette −0,15 / +0,10, 2,50 m above the natural ground, P2", () => {
    expect(MODULE_HEIGHTS.sunk).toMatchObject({ clearM: 2.2, totalM: 2.5, baseM: -0.15, floorTopM: 0.1 });
    expect(HEIGHT_ROUTE.sunk).toBe("P2");
    expect(isP2Height("sunk")).toBe(true);
    expect(isP2Height("medium")).toBe(false);
  });
  it("always recommends the taller option: low → sunk → medium; tall has none", () => {
    expect(recommendTaller("low")).toBe("sunk");
    expect(recommendTaller("sunk")).toBe("medium");
    expect(recommendTaller("medium")).toBeUndefined();
    expect(recommendTaller(undefined)).toBeUndefined();
  });
  it("build-up: no ground gap, ground at −0,10 under the floor, no entrance step", () => {
    const b = buildUp(SAMPLE_P2_SUNK.project);
    expect(b).toMatchObject({ sunk: true, groundGap: -0.15, total: 2.5, groundLevel: -0.1 });
    expect(entranceSteps(b).treads).toEqual([]);
    expect(buildUp({ ...SAMPLE_P2_SUNK.project, foundation: "concrete" }).sunk).toBe(false);
  });
  it("art. 299 height check passes, measured from the natural ground", () => {
    const h = checkArt299(SAMPLE_P2_SUNK).find((i) => i.id === "height")!;
    expect(h.status).toBe("ok");
    expect(h.valueRo).toBe("2,50 m de la terenul natural");
  });
});

describe("5.28 R11 §5 site checklist", () => {
  it("every check has RO/EN/NL questions", () => {
    expect(SITE_CHECKS.map((c) => c.id)).toEqual(["waterTable", "infiltration", "drainOutlet", "floodZone", "claySoil", "maintenance"]);
    for (const c of SITE_CHECKS) for (const l of ["ro", "en", "nl"] as const) expect(c.question[l]).toBeTruthy();
  });
  it("incomplete / passed / failed; clay only fails without a drain outlet", () => {
    expect(evaluateSiteChecks(undefined)).toEqual({ complete: false, failed: [], ok: false });
    expect(evaluateSiteChecks(PASS).ok).toBe(true);
    expect(evaluateSiteChecks({ ...PASS, claySoil: "yes" }).ok).toBe(true);
    expect(evaluateSiteChecks({ ...PASS, claySoil: "yes", drainOutlet: "no" }).failed).toEqual(["drainOutlet", "claySoil"]);
    expect(evaluateSiteChecks({ ...PASS, waterTable: "yes" }).failed).toEqual(["waterTable"]);
    expect(normalizeSiteAnswers({ waterTable: "maybe", floodZone: "no", x: "yes" })).toEqual({ floodZone: "no" });
  });
  it("P2 eligibility: sunk needs the checklist; a failed site recommends the medium module", () => {
    expect(p2Eligibility(sunk, DOSSIER)).toEqual({ ok: true, reasons: [] });
    expect(p2Eligibility(sunk, { ...DOSSIER, siteChecks: {} }).reasons).toEqual(["site-check-incomplete"]);
    expect(p2Eligibility(sunk, { ...DOSSIER, siteChecks: { ...PASS, floodZone: "yes" } }).reasons).toEqual(["site-check-failed"]);
    expect(BLOCK_UI["site-check-failed"].ro).toContain("modulul mediu");
    // The plain low module does not ask the checklist.
    expect(p2Eligibility(SAMPLE_MODULES, { ...DOSSIER, siteChecks: {} }).ok).toBe(true);
  });
});

describe("5.28 drawings and written parts", () => {
  it("adds A-07, the 1:10 base detail, only for the sunk module", () => {
    expect(sheetsFor("P2", 25, { sunk: true }).map((s) => s.number)).toEqual(["A-00", "A-01", "A-02", "A-03", "A-04", "A-05", "A-06", "A-07", "A-08", "A-09"]);
    expect(sheetsFor("P2", 25, { sunk: true })[7].scale).toBe("1:10");
    expect(drawingSheets(SAMPLE_P2_SUNK, sunk).map((s) => s.info.number)).toContain("A-07");
  });
  it("memoriu: height stack from the natural ground, base, site checks and maintenance", () => {
    const t = memoriuP2(SAMPLE_P2_SUNK).flatMap((s) => [s.title, ...s.paragraphs, ...(s.bullets ?? [])]).join("\n");
    expect(t).toContain("2,50 m peste terenul natural");
    expect(t).toContain("4.1. Baza modulului jos îngropat");
    expect(t).toContain("grătar");
    expect(t).toContain("4.3. Întreținerea bazei");
    expect(t).toContain("Grătarul de la ușă se ridică și se curăță");
    expect(t).not.toContain("treaptă din lemn");
    expect(t).not.toContain("Atenție: înălțime liberă mică");
  });
  it("assembly, maintenance and materials follow the sunk base", () => {
    expect(montaj(SAMPLE_P2_SUNK)[2].title).toContain("cuva drenată");
    expect(intretinere(SAMPLE_P2_SUNK).some((r) => /grătarul/.test(r.what))).toBe(true);
    expect(exploatare(SAMPLE_P2_SUNK)[3].paragraphs[0]).toContain("cuva se umple");
    const names = materialList(sunk, SAMPLE_P2_SUNK.project).map((m) => m.nameRo);
    expect(names).toContain("Țeavă de dren perforată DN100");
    expect(names).toContain("Grătar de intrare detașabil");
    expect(names).not.toContain("Plăcuță EPDM / DPC sub reazem");
    expect(names).not.toContain("Treaptă de intrare din lemn");
    expect(digVolumeM3(3, 3)).toBeCloseTo(9.7, 1);
    expect(SUNK_LEVELS).toMatchObject({ dishBottom: -0.55, stoneTop: -0.35, gravelTop: -0.3, cassetteBottom: -0.15, floorTop: 0.1, roofTop: 2.5 });
  });
  it("renders the whole sunk package with the A-07 sheet", async () => {
    const buf = await renderToBuffer(<P2PackageDocument inp={SAMPLE_P2_SUNK} modules={sunk} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, packageFileName(SAMPLE_P2_SUNK)), buf);
    expect(pageCount(buf)).toBeGreaterThanOrEqual(20);
    expect(packageFileName(SAMPLE_P2_SUNK)).toBe("MCA-2026-0002-P2.pdf");
  }, 60000);
});
