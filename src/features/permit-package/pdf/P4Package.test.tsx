/**
 * 5.32 — P4 package (building permit). PDF_OUT=<folder> keeps the samples
 * (5.32-sample-MCA-2026-0005-P4.pdf: medium-module garden office on an urban
 * plot; 5.32-sample-MCA-2026-0006-P4-zona-protejata.pdf: protected zone,
 * access from a county road).
 */
// @vitest-environment node
import { describe, it, expect, beforeAll } from "vitest";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { registerPdfFonts } from "@/features/presentation/components/pdf/fonts";
import { SAMPLE_P4, SAMPLE_P4_MODULES, SAMPLE_P4_PROTECTED } from "../sampleP4";
import { SAMPLE_P3 } from "../sampleP3";
import { levelForSite } from "../levels";
import { p4Eligibility } from "../levelsP4";
import { avizeFor } from "../avize";
import { feeTable } from "../fees";
import { fA01, fA03, fCu04 } from "../permitForms";
import { permitNotice, PERMIT_NOTICES } from "../permitNotices";
import { memoriuCu, memoriuGeneralP4 } from "../memoriuP4";
import { specialtyReports } from "../memoriiSpecialitate";
import { documentsFor } from "../documents";
import { sheetsFor } from "../projectData";
import { titleBlockFields } from "../titleBlock";
import { pvClosing, pvIntro } from "../receptie";
import { packageFileName } from "./P2Package";
import { PermitPackageDocument } from "./P3Package";
import { cuSheets, worksValueEur } from "./P4Package";
import { drawingSheets } from "./DrawingSet";

beforeAll(() => registerPdfFonts(resolve(process.cwd(), "public/fonts/pdf")));
const pageCount = (buf: Buffer) => (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
const text = (secs: { title: string; paragraphs: string[]; bullets?: string[] }[]) => secs.flatMap((s) => [s.title, ...s.paragraphs, ...(s.bullets ?? [])]).join("\n");
const need = (inp: typeof SAMPLE_P4, id: string) => avizeFor(inp).find((r) => r.item.id === id)!.need;

describe("P4 level switch and eligibility", () => {
  it("urban plot → P4; the P3 rural sample stays P3", () => {
    expect(SAMPLE_P4.level).toBe("P4");
    expect(levelForSite(SAMPLE_P4.project, SAMPLE_P4.site)).toBe("P4");
    expect(levelForSite(SAMPLE_P3.project, SAMPLE_P3.site)).toBe("P3");
  });
  it("reasons: urban; protected zone added for the variant; a rural sample is flagged lighter", () => {
    expect(p4Eligibility(SAMPLE_P4)).toMatchObject({ ok: true, permitRoute: true, reasons: ["urban"] });
    expect(p4Eligibility(SAMPLE_P4_PROTECTED).reasons).toEqual(expect.arrayContaining(["urban", "protected"]));
    expect(p4Eligibility(SAMPLE_P3)).toMatchObject({ permitRoute: false, lighter: "P3" });
    expect(p4Eligibility({ ...SAMPLE_P4, project: { ...SAMPLE_P4.project, moduleCount: 0 } }).ok).toBe(false);
  });
});

describe("avize by location (data-driven)", () => {
  it("urban, outside protected zone, local street: environment required, culture and roads not needed", () => {
    expect(need(SAMPLE_P4, "mediu")).toBe("required");
    expect(need(SAMPLE_P4, "energie")).toBe("likely");
    expect(need(SAMPLE_P4, "cultura")).toBe("no");
    expect(need(SAMPLE_P4, "trafic")).toBe("no");
    expect(need(SAMPLE_P4, "topo")).toBe("required");
  });
  it("protected zone + county road: culture and roads required", () => {
    expect(need(SAMPLE_P4_PROTECTED, "cultura")).toBe("required");
    expect(need(SAMPLE_P4_PROTECTED, "trafic")).toBe("required");
  });
  it("every item says who issues it, when, what the client brings, in RO / EN / NL", () => {
    for (const r of avizeFor(SAMPLE_P4)) {
      expect(r.item.authorityRo && r.item.whenRo && r.item.clientRo && r.whyRo).toBeTruthy();
      expect(r.item.title.en && r.item.title.nl).toBeTruthy();
    }
  });
});

describe("fees", () => {
  it("computes only the CATUC quotas (0,1 % + 0,5 % ISC); CU, AC, OAR stay de completat", () => {
    const rows = feeTable(10000);
    const by = (s: string) => rows.find((r) => r.name.includes(s))!;
    expect(by("controlul statului").amountEur).toBeCloseTo(10);
    expect(by("tranșa 1").amountEur).toBeCloseTo(25);
    expect(by("certificatul de urbanism").amountEur).toBeUndefined();
    expect(by("autorizația de construire").rateRo).toBe("de completat");
    expect(by("timbru").rateRo).toBe("de completat");
    expect(feeTable().every((r) => r.amountEur === undefined)).toBe(true);
  });
  it("works value from the app estimate (no design fee)", () => {
    expect(worksValueEur(SAMPLE_P4, SAMPLE_P4_MODULES)).toBeGreaterThan(1000);
  });
});

describe("forms (mock-ups)", () => {
  it("F_CU_04: construire suggested, CU annexes listed, personal blanks", () => {
    const f = fCu04(SAMPLE_P4);
    expect(f.code).toBe("F_CU_04");
    expect(f.sections[0].rows![0].value).toBe("Primăria mun. Exemplu, județul Prahova");
    expect(f.sections[3].boxes![0]).toMatchObject({ label: "autorizație de construire", tick: "suggested" });
    expect(JSON.stringify(f)).toContain("CU-2");
    expect(Object.fromEntries(f.sections[1].rows!.map((r) => [r.label, r.value])).CNP).toMatch(/^…+$/);
  });
  it("F_A_01 leaves designers, CU number and works value blank; F_A_03 not pre-accepted", () => {
    const a = fA01(SAMPLE_P4);
    expect(a.sections.find((s) => s.no === "6")!.signers).toHaveLength(4);
    expect(a.sections.find((s) => s.no === "4")!.rows![0].value).toMatch(/^…+$/);
    expect(JSON.stringify(a)).not.toMatch(/TNA \d/);
    expect(fA03(SAMPLE_P4).sections.find((s) => s.no === "3")!.boxes!.every((b) => b.tick === "no")).toBe(true);
  });
  it("F_A_08 – F_A_11: start notices mention the ISC quota, end notices the reception", () => {
    const docs = PERMIT_NOTICES.map((c) => permitNotice(SAMPLE_P4, c));
    expect(docs.map((d) => d.code)).toEqual(["F_A_08", "F_A_09", "F_A_10", "F_A_11"]);
    expect(JSON.stringify(docs[1])).toContain("0,5 %");
    expect(JSON.stringify(docs[2])).toContain("art. 280");
  });
});

describe("written parts", () => {
  it("memoriu general follows Anexa 2 pct. 1.4.2 a)–k)", () => {
    const t = text(memoriuGeneralP4(SAMPLE_P4));
    for (const l of ["a)", "b)", "c)", "d)", "e)", "f)", "g)", "h)", "i)", "j)", "k)"]) expect(t).toContain(` ${l} `);
    expect(t).toContain("localitate urbană");
    expect(t).toContain("Stereo 70");
    expect(text(memoriuGeneralP4(SAMPLE_P4_PROTECTED))).toContain("avizului Direcției Județene pentru Cultură");
  });
  it("CU memoriu says why a permit is needed", () => {
    expect(text(memoriuCu(SAMPLE_P4))).toContain("localitate urbană");
  });
  it("specialty reports are placeholders for the engineers", () => {
    const r = specialtyReports(SAMPLE_P4);
    expect(r.map((x) => x.id)).toEqual(["structura", "instalatii-electrice", "instalatii-sanitare-termice"]);
    expect(r[0].fields.map((f) => f.hint).join(" ")).toContain("CR 1-1-3");
    expect(text(r[0].sections)).toContain("………");
  });
  it("PV recepție: the permit issuer's representative, three copies", () => {
    expect(pvIntro(SAMPLE_P4).join(" ")).toContain("autorizației de construire");
    expect(pvClosing(SAMPLE_P4)[2]).toContain("emitentul autorizației");
  });
});

describe("documents and sheets", () => {
  it("P4 documents: forms, memorii, avize, fees ready; the art. 299 / 294 pieces out", () => {
    const ids = documentsFor("P4", "screw-piles").filter((d) => d.status === "ready").map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining(["f-cu-04", "f-a-01", "f-a-03", "f-a-08-09", "f-a-10-11", "memoriu-cu", "memoriu-general", "memorii-specialitate", "avize-list", "fees", "networks-plan"]));
    for (const id of ["fisa-art299", "fisa-art294", "memoriu-sinteza", "f-not-01"]) expect(ids).not.toContain(id);
  });
  it("P4 sheets add U-03 (connections); CU-1 / CU-2 from U-01 / A-00", () => {
    expect(sheetsFor("P4", 50, { electrical: true }).map((s) => s.number)).toEqual(["U-01", "U-02", "A-00", "U-03", "A-01", "A-02", "A-03", "A-04", "A-05", "A-06", "A-08", "A-09", "IE-01"]);
    expect(sheetsFor("P3", 50, { electrical: true }).map((s) => s.number)).not.toContain("U-03");
    expect(cuSheets(drawingSheets(SAMPLE_P4, SAMPLE_P4_MODULES)).map((s) => s.info.number)).toEqual(["CU-1", "CU-2"]);
  });
  it("title block: empty designer rows, D.T.A.C. phase and signature note", () => {
    const f = titleBlockFields(SAMPLE_P4, sheetsFor("P4", 50)[0], 0, 1);
    expect(f.phase).toBe("D.T.A.C.");
    expect(f.signatureNote).toMatch(/verificatori/);
    expect(f.signatures.every((r) => r.name === "" && r.tna === "")).toBe(true);
  });
});

describe("P4 package PDF", () => {
  it("renders the urban sample", async () => {
    const buf = await renderToBuffer(<PermitPackageDocument inp={SAMPLE_P4} modules={SAMPLE_P4_MODULES} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, `5.32-sample-${packageFileName(SAMPLE_P4)}`), buf);
    expect(packageFileName(SAMPLE_P4)).toBe("MCA-2026-0005-P4.pdf");
    expect(pageCount(buf)).toBeGreaterThanOrEqual(40);
  }, 90000);
  it("renders the protected-zone variant", async () => {
    const buf = await renderToBuffer(<PermitPackageDocument inp={SAMPLE_P4_PROTECTED} modules={SAMPLE_P4_MODULES} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, "5.32-sample-MCA-2026-0006-P4-zona-protejata.pdf"), buf);
    expect(pageCount(buf)).toBeGreaterThanOrEqual(40);
  }, 90000);
});
