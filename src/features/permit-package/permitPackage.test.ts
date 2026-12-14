import { describe, it, expect } from "vitest";
import type { ModuleConfig } from "@/features/design/store";
import { documentsFor, foundationFits, signersFor, PACKAGE_DOCUMENTS } from "./documents";
import { checkArt299, eligibility } from "./conformity";
import { buildProjectData, roDate, sheetsFor } from "./projectData";
import { livedInOnLow, lowHeightWarningRo, LOW_HEIGHT_UI } from "./lowHeight";
import type { SiteData } from "./types";

const mod = (over: Partial<ModuleConfig> = {}) =>
  ({
    row: 0, col: 0, moduleType: "garden-office", label: "M1", layoutPreset: "a",
    floorFinish: "oak", wallColor: "white", furnitureOverrides: {},
    wallConfigs: { north: "solid", south: "door", east: "window", west: "solid" },
    heightVariant: "low", ...over,
  }) as ModuleConfig;

const site: SiteData = {
  rural: "yes", intravilan: "yes", metropolitanArea: "no", protectedArea: "no",
  nextToHouse: "yes", otherAnnexesM2: 0, pugRespected: "yes",
};

describe("documentsFor", () => {
  it("P2 has borderou, memoriu, art. 299 sheet and the 5 ready drawings; no forms", () => {
    const ids = documentsFor("P2", "pads").map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining(["borderou", "memoriu-p2", "fisa-art299", "floor-plan", "foundation-plan", "section", "elevations", "roof-plan"]));
    expect(documentsFor("P2", "pads").some((d) => d.kind === "form")).toBe(false);
    expect(ids).not.toContain("cerere-art295-9");
  });
  it("the art. 295 (9) request appears only for screw piles", () => {
    expect(documentsFor("P2", "screw-piles").map((d) => d.id)).toContain("cerere-art295-9");
  });
  it("P3 needs F-NOT_01 and designer signatures; P2 only the client", () => {
    expect(documentsFor("P3").map((d) => d.id)).toContain("f-not-01");
    expect([...signersFor("P2")]).toEqual(["client"]);
    expect(signersFor("P3").has("designers")).toBe(true);
  });
  it("every document has RO/EN/NL titles and unique ids", () => {
    const ids = new Set(PACKAGE_DOCUMENTS.map((d) => d.id));
    expect(ids.size).toBe(PACKAGE_DOCUMENTS.length);
    for (const d of PACKAGE_DOCUMENTS) expect(d.title.ro && d.title.en && d.title.nl).toBeTruthy();
  });
  it("foundation variants per level", () => {
    expect(foundationFits("P2", "pads")).toBe("yes");
    expect(foundationFits("P2", "screw-piles")).toBe("ask-town-hall");
    expect(foundationFits("P2", "concrete")).toBe("no");
    expect(foundationFits("P3", "concrete")).toBe("yes");
  });
});

describe("buildProjectData", () => {
  it("one low garden-office module: 9 m² built, 6.25 m² usable, 2.5 m high", () => {
    const p = buildProjectData([mod()], { projectNo: "MCA-2026-0001", projectTitle: "Birou", date: "2026-12-08" });
    expect(p).toMatchObject({ builtAreaM2: 9, usableAreaM2: 6.25, totalHeightM: 2.5, heightVariant: "low", gridCols: 1, gridRows: 1, foundation: "pads", annexKind: "garden-office", useRo: "birou de grădină" });
  });
  it("any standard module makes the project standard (3.30 m)", () => {
    const p = buildProjectData([mod(), mod({ col: 1, heightVariant: undefined })], { projectNo: "x", projectTitle: "y" });
    expect(p.heightVariant).toBe("standard");
    expect(p.totalHeightM).toBe(3.3);
    expect(p.gridCols).toBe(2);
  });
  it("formats dates and lists the site plan + 6 sheets for P2 (+ IE-01 with electricity)", () => {
    expect(roDate("2026-12-08")).toBe("08.12.2026");
    expect(sheetsFor("P2", 25).map((s) => s.number)).toEqual(["A-00", "A-01", "A-02", "A-03", "A-04", "A-05", "A-06", "A-08", "A-09"]);
    expect(sheetsFor("P2", 25)[1].scale).toBe("1:25");
    expect(sheetsFor("P2", 25, { siteDenom: 200 })[0].scale).toBe("1:200");
    expect(sheetsFor("P2", 25, { electrical: true }).at(-1)?.number).toBe("IE-01");
    expect(sheetsFor("P0", 25, { electrical: true }).map((s) => s.number)).toEqual(["A-01"]);
  });
});

describe("low module + lived-in use warning", () => {
  it("garden office on the low module warns; standard module or a shed does not", () => {
    expect(livedInOnLow([mod()])).toEqual(["birou de grădină"]);
    expect(lowHeightWarningRo(buildProjectData([mod()], { projectNo: "x", projectTitle: "y" })))
      .toBe("Atenție: înălțime liberă mică (1,90 m în modulul jos) pentru birou de grădină — recomandăm varianta mai înaltă: modulul jos îngropat (≈ 2,20 m liber, tot fără formalități, după verificarea terenului) sau modulul mediu (notificare, P3).");
    expect(livedInOnLow([mod({ heightVariant: "standard" })])).toEqual([]);
    expect(livedInOnLow([mod({ moduleType: "gazebo" }), mod({ moduleType: "storage" })])).toEqual([]);
    expect(livedInOnLow([mod({ moduleType: "bedroom" }), mod({ moduleType: "workshop" })])).toEqual(["cameră de oaspeți / dormitor", "atelier"]);
    expect(lowHeightWarningRo({ lowClearanceUsesRo: [] })).toBeUndefined();
    expect(LOW_HEIGHT_UI.en && LOW_HEIGHT_UI.nl && LOW_HEIGHT_UI.ro).toBeTruthy();
  });
});

describe("checkArt299", () => {
  const project = buildProjectData([mod()], { projectNo: "x", projectTitle: "y" });
  it("low module on pads, rural, next to a house, 2 m from the limits → eligible", () => {
    expect(eligibility(checkArt299({ site: { ...site, distanceToBoundaryM: 2 }, project }))).toBe("eligible");
  });
  it("5.30 distances: unknown → to confirm; 0,60–2,00 → to confirm; < 0,60 → fail", () => {
    const d = (m?: number) => checkArt299({ site: { ...site, distanceToBoundaryM: m }, project }).find((i) => i.id === "distances")!;
    expect(d(undefined).status).toBe("check");
    expect(d(undefined).valueRo).toContain("A-00");
    expect(d(1.2).status).toBe("check");
    expect(d(0.4).status).toBe("fail");
    expect(d(2.5).status).toBe("ok");
  });
  it("screw piles → conditional (town hall must confirm)", () => {
    const items = checkArt299({ site, project: { ...project, foundation: "screw-piles" } });
    expect(items.find((i) => i.id === "no-foundation")?.status).toBe("check");
    expect(eligibility(items)).toBe("conditional");
  });
  it("standard height, > 20 m² cumulated or urban → not eligible", () => {
    expect(eligibility(checkArt299({ site, project: { ...project, totalHeightM: 3 } }))).toBe("not-eligible");
    expect(eligibility(checkArt299({ site: { ...site, otherAnnexesM2: 12 }, project }))).toBe("not-eligible");
    expect(eligibility(checkArt299({ site: { ...site, rural: "no" }, project }))).toBe("not-eligible");
  });
  it("unknown other annexes → area to confirm", () => {
    const items = checkArt299({ site: { ...site, otherAnnexesM2: undefined }, project });
    expect(items.find((i) => i.id === "area")?.status).toBe("check");
  });
});
