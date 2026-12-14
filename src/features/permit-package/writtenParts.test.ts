/** 5.22 written parts: materials + DoP, montaj, exploatare, PV recepție, carte tehnică, ghid RNC. */
import { describe, it, expect } from "vitest";
import type { ModuleConfig } from "@/features/design/store";
import { documentsFor } from "./documents";
import { exploatare, intretinere, montaj } from "./exploatare";
import { materialList } from "./materials";
import { memoriuP2, thermalNoteRo } from "./memoriu";
import { STANDARD_ROWS } from "@/features/design/specs/moduleSpec";
import { carteTehnica, ghidRnc, pvChecks, pvIntro } from "./receptie";
import { SAMPLE_MODULES, SAMPLE_P2 } from "./sample";
import type { PackageInputs } from "./types";

const withF = (foundation: PackageInputs["project"]["foundation"]): PackageInputs => ({ ...SAMPLE_P2, project: { ...SAMPLE_P2.project, foundation } });
const allText = (secs: { title: string; paragraphs: string[]; bullets?: string[] }[]) =>
  secs.flatMap((s) => [s.title, ...s.paragraphs, ...(s.bullets ?? [])]).join("\n");

describe("materialList", () => {
  const list = materialList(SAMPLE_MODULES, SAMPLE_P2.project);
  it("one module on pads: 9 pads, EPDM roof, one window and one door, every line with a DoP reference", () => {
    expect(list.find((l) => l.nameRo.startsWith("Reazem reglabil"))?.quantity).toBe(9);
    expect(list.find((l) => l.priceId === "roof-flat-epdm")?.quantity).toBeCloseTo(10.4, 1);
    expect(list.find((l) => l.priceId === "win-pvc-double")?.quantity).toBe(1);
    expect(list.find((l) => l.priceId === "door-exterior-wood")?.spec).toContain("180 cm");
    for (const l of list) {
      expect(l.dopStandard).toBeTruthy();
      expect(l.quantity).toBeGreaterThan(0);
    }
  });
  it("5.23: has the R10 §9 lines (standards + quantities from geometry)", () => {
    const by = (std: string) => list.find((l) => l.dopStandard.startsWith(std));
    for (const std of ["EN 13171", "EN 13859-2", "EN 13859-1", "EN 15283-2", "EN 13165", "EN 13956"]) expect(by(std), std).toBeTruthy();
    expect(list.find((l) => /DHF/.test(l.nameRo))?.quantity).toBe(9); // one module: 3 × 3 m floor
    expect(list.some((l) => /anti-rozătoare/.test(l.nameRo))).toBe(true);
    expect(list.find((l) => /Șipci din lemn 50×25/.test(l.nameRo))?.unit).toBe("m");
    expect(list.filter((l) => /^Plăci OSB\/3 (12|18|22) mm/.test(l.nameRo)).length).toBe(3);
    expect(list.find((l) => l.priceId === "roof-flat-epdm")?.spec).toContain("1,14 mm");
    // fibre board ≈ exterior wall area: 4 sides × 3 m × 2.35 m, minus one window and one door
    const fibre = list.find((l) => l.dopStandard === "EN 13171")!.quantity;
    expect(fibre).toBeGreaterThan(20);
    expect(fibre).toBeLessThan(30);
  });
  it("5.23: memoriu says 'orientative', the Law 372/2005 art. 8 exemption, the height stack — never nZEB", () => {
    const txt = memoriuP2(SAMPLE_P2).flatMap((s) => [s.title, ...s.paragraphs, ...(s.bullets ?? [])]).join("\n");
    expect(txt).toContain("alcătuiri orientative; anexă independentă sub 50 m², cerințele minime Mc 001-2022 nu sunt obligatorii (Legea 372/2005 art. 8)");
    expect(txt).toContain("0,15 m spațiu sub modul + 0,25 m casetă de pardoseală + 1,90 m înălțime liberă + 0,20 m acoperiș plat = 2,50 m");
    expect(txt).toContain("fibră de lemn 55");
    expect(txt).not.toMatch(/nZEB|BENG/i);
    expect(thermalNoteRo(60)).not.toContain("nu sunt obligatorii");
    for (const s of STANDARD_ROWS) for (const l of ["ro", "en", "nl"] as const) expect(s[l]).not.toMatch(/nZEB|BENG/i);
  });
  it("names come from the app price list where the item exists", () => {
    expect(list.find((l) => l.priceId === "str-osb-18")?.unit).toBe("m²");
    expect(list.filter((l) => l.priceId).length).toBeGreaterThan(10);
    expect(list.filter((l) => /flush|white|galv\.|single-ply/i.test(l.spec))).toEqual([]);
  });
  it("support items follow the foundation variant", () => {
    expect(materialList(SAMPLE_MODULES, withF("screw-piles").project).some((l) => /Pilot metalic/.test(l.nameRo))).toBe(true);
    expect(materialList(SAMPLE_MODULES, withF("concrete").project).some((l) => /Beton C20\/25/.test(l.nameRo))).toBe(true);
    const two = [SAMPLE_MODULES[0], { ...SAMPLE_MODULES[0], col: 1 } as ModuleConfig];
    const p2 = { ...SAMPLE_P2.project, moduleCount: 2, gridCols: 2, builtAreaM2: 18, usableAreaM2: 12.5 };
    // 5.33e: one line of supports under the shared wall (on its axis): 5 × 3 = 15.
    expect(materialList(two, p2).find((l) => l.nameRo.startsWith("Reazem reglabil"))?.quantity).toBe(15);
  });
  it("no electrical lines without installation", () => {
    expect(materialList(SAMPLE_MODULES, { ...SAMPLE_P2.project, electrical: false }).some((l) => l.group === "instalatii")).toBe(false);
  });
});

describe("montaj / exploatare", () => {
  it("stage 2 follows the foundation variant a / b / c", () => {
    expect(allText(montaj(SAMPLE_P2))).toMatch(/varianta \(a\)/);
    expect(allText(montaj(withF("screw-piles")))).toMatch(/art\. 295 alin\. 9/);
    expect(allText(montaj(withF("concrete")))).toMatch(/nu se încadrează/);
    expect(allText(montaj(SAMPLE_P2))).toMatch(/art\. 299 alin\. 5/);
  });
  it("maintenance table and art. 530 obligations", () => {
    expect(intretinere(SAMPLE_P2).length).toBeGreaterThanOrEqual(5);
    const t = allText(exploatare(SAMPLE_P2));
    expect(t).toContain("art. 530 alin. 4 și 7");
    expect(t).toContain("1,90 m");
  });
});

describe("PV recepție / carte tehnică / ghid RNC", () => {
  it("PV: beneficiar + constructor, art. 299 (5), project data filled", () => {
    const intro = pvIntro(SAMPLE_P2).join(" ");
    expect(intro).toContain(SAMPLE_P2.client.fullName);
    expect(intro).toContain("art. 299 alin. 5");
    expect(pvChecks(SAMPLE_P2).some((c) => c.text.includes("2,50 m"))).toBe(true);
  });
  it("carte tehnică: 4 chapters (art. 530), lists the 10 sheets (A-00 … A-06, A-08, A-09, IE-01); piles add the town-hall answer", () => {
    const ct = carteTehnica(SAMPLE_P2);
    expect(ct.map((c) => c.title[0])).toEqual(["A", "B", "C", "D"]);
    const sheets = ct[0].items.filter((i) => i.title.startsWith("Planșa")).map((i) => i.title);
    expect(sheets).toHaveLength(10);
    expect(sheets[0]).toBe("Planșa A-00 — Plan de situație");
    expect(sheets.at(-1)).toMatch(/^Planșa IE-01 — Schemă electrică monofilară/);
    expect(carteTehnica({ ...SAMPLE_P2, project: { ...SAMPLE_P2.project, electrical: false } })[0].items.some((i) => /IE-01/.test(i.title))).toBe(false);
    expect(carteTehnica(withF("screw-piles"))[0].items.some((i) => /Răspunsul scris al primăriei/.test(i.title))).toBe(true);
  });
  it("RNC guide: beneficiary registers (art. 530 (9)); ISC copy until the registry works (art. 298 (6))", () => {
    const t = allText(ghidRnc(SAMPLE_P2));
    expect(t).toContain("art. 530 alin. 9");
    expect(t).toContain("art. 298 alin. 6");
    expect(t).toContain("județul Ilfov");
  });
  it("borderou: no written part of P2 is still 'în pregătire'", () => {
    const planned = documentsFor("P2", "pads").filter((d) => d.status === "planned");
    expect(planned.filter((d) => d.kind === "written")).toEqual([]);
    // 5.30: the site plan (A-00) and the electrical scheme (IE-01) are drawn; only the general details remain.
    expect(planned.map((d) => d.id).sort()).toEqual(["details"]);
  });
});

describe("5.27 architect feedback (A1, A2, A9, A10, A11)", () => {
  it("A1/A2: memoriu names insulation per element and one roof wording", async () => {
    const { memoriuP2 } = await import("./memoriu");
    const { INSULATION_LINE_RO, ROOF_FORM_RO } = await import("./drawings/layers");
    const t = memoriuP2(SAMPLE_P2).flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])]).join("\n");
    expect(t).toContain(INSULATION_LINE_RO);
    expect(t).toContain(ROOF_FORM_RO);
    expect(t).not.toMatch(/termoizolație PIR,/);
    expect(t).toMatch(/treaptă din lemn \(2 contratrepte de câte 20 cm\)/);
  });
  it("A10/A11: images and estimated cost are listed right after the borderou", () => {
    const ids = documentsFor("P2", "pads").map((d) => d.id);
    expect(ids.slice(0, 3)).toEqual(["borderou", "images", "cost-estimate"]);
  });
  it("A11: cost lines come from computeProjectCost and end with the total", async () => {
    const { costLines, eurRo } = await import("./cost");
    const { computeProjectCost } = await import("@/features/design/projectCost");
    const { lines } = costLines(SAMPLE_P2, SAMPLE_MODULES);
    const total = lines.at(-1)!;
    expect(total).toMatchObject({ label: "Total estimativ", total: true });
    expect(total.eur).toBe(computeProjectCost({ modules: SAMPLE_MODULES, finishLevel: "standard" }).grandTotal);
    expect(lines.slice(0, -1).reduce((s, l) => s + l.eur, 0)).toBeCloseTo(total.eur, 6);
    expect(eurRo(11556.4)).toBe("11.556 €");
  });
});
