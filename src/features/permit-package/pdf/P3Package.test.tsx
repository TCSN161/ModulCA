/**
 * 5.31 — P3 package (annex by notification). PDF_OUT=<folder> keeps the
 * samples (MCA-2026-0003-P3.pdf: two medium modules on screw piles;
 * MCA-2026-0004-P3.pdf: the same on a concrete raft).
 */
// @vitest-environment node
import { describe, it, expect, beforeAll } from "vitest";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { registerPdfFonts } from "@/features/presentation/components/pdf/fonts";
import { SAMPLE_P3, SAMPLE_P3_CONCRETE, SAMPLE_P3_MODULES } from "../sampleP3";
import { SAMPLE_MODULES, SAMPLE_P2 } from "../sample";
import { memoriuP3, areaBalance } from "../memoriuP3";
import { checkArt294 } from "../conformity294";
import { eligibility } from "../conformity";
import { fNot01, fNot07, panelF02 } from "../notification";
import { documentsFor } from "../documents";
import { sheetsFor } from "../projectData";
import { titleBlockFields } from "../titleBlock";
import { packageFileName } from "./P2Package";
import { PermitPackageDocument } from "./P3Package";

beforeAll(() => registerPdfFonts(resolve(process.cwd(), "public/fonts/pdf")));
const pageCount = (buf: Buffer) => (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
const text = (secs: { title: string; paragraphs: string[]; bullets?: string[] }[]) => secs.flatMap((s) => [s.title, ...s.paragraphs, ...(s.bullets ?? [])]).join("\n");

describe("P3 sample data", () => {
  it("medium modules, 17.25 m² (2 modules, 5.33 shared wall), screw piles, level P3", () => {
    expect(SAMPLE_P3.level).toBe("P3");
    expect(SAMPLE_P3.project.heightVariant).toBe("medium");
    expect(SAMPLE_P3.project.builtAreaM2).toBe(17.25); // 5.75 × 3.00
    expect(SAMPLE_P3.project.totalHeightM).toBe(3);
    expect(SAMPLE_P3.project.foundation).toBe("screw-piles");
    expect(SAMPLE_P3.client.cnp).toBeUndefined();
  });
  it("art. 294 sheet: 23.25 m² cumulated ≤ 50, metropolitan no, foundation allowed; PUG left to confirm", () => {
    const items = checkArt294(SAMPLE_P3);
    const by = Object.fromEntries(items.map((i) => [i.id, i]));
    expect(by.area.status).toBe("ok");
    expect(by.area.valueRo).toContain("23,25 m²");
    expect(by["not-metropolitan"].status).toBe("ok");
    expect(by.foundation.status).toBe("ok");
    expect(by["next-to-house"].status).toBe("ok");
    expect(by.pug.status).toBe("check");
    expect(eligibility(items)).toBe("conditional");
    const metro = checkArt294({ ...SAMPLE_P3, site: { ...SAMPLE_P3.site, metropolitanArea: "yes" } });
    expect(eligibility(metro)).toBe("not-eligible");
  });
});

describe("memoriu-sinteză (Anexa 3)", () => {
  it("has areas, POT / CUT existing and proposed, structure, fire, energy", () => {
    const t = text(memoriuP3(SAMPLE_P3));
    expect(t).toContain("art. 294 alin. (2) lit. a) pct. (i)");
    expect(t).toMatch(/POT existent: 10,61 % · POT propus: 12,35 %/);
    expect(t).toContain("CUT propus: 0,123");
    expect(t).toContain("piloți metalici înșurubați");
    expect(t).toContain("Securitatea la incendiu");
    expect(t).toContain("Performanța energetică");
    expect(t).not.toContain("art. 295 alin. 9");
  });
  it("concrete raft is marked for the engineer", () => {
    expect(text(memoriuP3(SAMPLE_P3_CONCRETE))).toMatch(/se dimensionează și se semnează numai de inginerul structurist/);
  });
  it("area balance from the site plan (22 × 45 m)", () => {
    const b = areaBalance(SAMPLE_P3);
    expect(b.plotM2).toBe(990);
    expect(b.houseScM2).toBe(99);
  });
});

describe("forms", () => {
  it("F-NOT_01: sections 1–9, A.1 suggested, personal blanks, designers left empty", () => {
    const f = fNot01(SAMPLE_P3);
    expect(f.sections.map((s) => s.no)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(f.sections[0].rows![0].value).toBe("Primăria com. Exemplu, județul Prahova");
    const personal = Object.fromEntries(f.sections[1].rows!.map((r) => [r.label, r.value]));
    expect(personal.CNP).toMatch(/^…+$/);
    expect(f.sections[3].boxes![0]).toMatchObject({ tick: "suggested" });
    expect(f.sections[4].signers).toHaveLength(4);
    expect(JSON.stringify(f)).not.toMatch(/TNA \d/);
  });
  it("F-NOT_07 and F=02 carry the project and leave the authority fields blank", () => {
    expect(fNot07(SAMPLE_P3).sections[2].rows![1].value).toContain("MCA-2026-0003");
    const p = panelF02(SAMPLE_P3);
    expect(p.rows[0].value).toContain("[X] notificare");
    expect(p.team[0].value).toMatch(/^…+$/);
  });
});

describe("level switch", () => {
  it("P3 documents: forms and memoriu-sinteză ready, the art. 299 pieces out", () => {
    const ids = documentsFor("P3", "screw-piles").filter((d) => d.status === "ready").map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining(["f-not-01", "f-02", "f-not-07", "memoriu-sinteza", "fisa-art294", "zone-plan", "site-existing", "pv-receptie"]));
    expect(ids).not.toContain("fisa-art299");
    expect(ids).not.toContain("cerere-art295-9");
  });
  it("P3 sheets open with U-01, U-02, A-00 (proposed); P2 unchanged", () => {
    expect(sheetsFor("P3", 50, { electrical: true }).map((s) => s.number)).toEqual(["U-01", "U-02", "A-00", "A-01", "A-02", "A-03", "A-04", "A-05", "A-06", "A-08", "A-09", "IE-01"]);
    expect(sheetsFor("P2", 25, { electrical: true })[0].number).toBe("A-00");
  });
  it("title block: 4 empty designer rows for P3, 3 for P2", () => {
    const sh = sheetsFor("P3", 50)[0];
    const f = titleBlockFields(SAMPLE_P3, sh, 0, 1);
    expect(f.signatures.map((r) => r.role)).toEqual(["Șef proiect arh.", "Proiectat arh.", "Structură (ing.)", "Desenat"]);
    expect(f.signatures.every((r) => r.name === "" && r.tna === "")).toBe(true);
    expect(titleBlockFields(SAMPLE_P2, sh, 0, 1).signatures).toHaveLength(3);
  });
});

describe("P3 package PDF", () => {
  it("renders the screw-pile sample", async () => {
    const buf = await renderToBuffer(<PermitPackageDocument inp={SAMPLE_P3} modules={SAMPLE_P3_MODULES} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, `5.31-sample-${packageFileName(SAMPLE_P3)}`), buf);
    expect(packageFileName(SAMPLE_P3)).toBe("MCA-2026-0003-P3.pdf");
    expect(pageCount(buf)).toBeGreaterThanOrEqual(25);
  }, 60000);
  it("renders the concrete-raft variant", async () => {
    const buf = await renderToBuffer(<PermitPackageDocument inp={SAMPLE_P3_CONCRETE} modules={SAMPLE_P3_MODULES} />);
    if (process.env.PDF_OUT) writeFileSync(join(process.env.PDF_OUT, `5.31-sample-${packageFileName(SAMPLE_P3_CONCRETE)}-radier.pdf`.replace(".pdf-radier", "-radier")), buf);
    expect(pageCount(buf)).toBeGreaterThanOrEqual(25);
  }, 60000);
  it("the dispatcher still renders P2 the old way", async () => {
    const buf = await renderToBuffer(<PermitPackageDocument inp={SAMPLE_P2} modules={SAMPLE_MODULES} />);
    expect(pageCount(buf)).toBeGreaterThanOrEqual(10);
  }, 60000);
});
