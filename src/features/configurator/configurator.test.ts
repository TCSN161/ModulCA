import { describe, expect, it } from "vitest";
import { ANNEX_USES } from "@/features/showcase/uses";
import { heightSpec } from "@/features/design/annex/moduleHeight";
import { computeProjectCost } from "@/features/design/projectCost";
import { buildChoice, changeUse, layoutOptions, layoutScore, priceOf, startChoice, type Choice } from "./build";
import { isConfiguratorEnabled } from "./flag";
import { UI } from "./i18n";
import { START_SITE, routeOf, simplerChoice, type Site } from "./route";
import { SETUPS, findSetup } from "./setups";

const choices: Choice[] = SETUPS.flatMap((s) =>
  s.heights.flatMap((height) => ([1, 2] as const).flatMap((size) =>
    (s.terrace ? [false, true] : [false]).map((terrace) => ({ use: s.slug, size, terrace, height })))));
const name = (c: Choice) => `${c.use} ${c.size}${c.terrace ? "+t" : ""} ${c.height}`;

describe("setups", () => {
  it("covers every annex use of the public pages", () => {
    expect(SETUPS.map((s) => s.slug)).toEqual(ANNEX_USES.map((u) => u.slug));
    for (const s of SETUPS) expect(s.heights, s.slug).toContain(s.height);
  });
  it("falls back to the default use for an unknown slug", () => {
    expect(findSetup("nope").slug).toBe("garden-office");
    expect(startChoice(null).use).toBe("garden-office");
  });
});

describe("buildChoice", () => {
  it.each(choices.map((c) => [name(c), c] as const))("%s is furnished and nothing is blocked", (_, c) => {
    const modules = buildChoice(c);
    expect(modules).toHaveLength(c.size + (c.terrace ? 1 : 0));
    expect(modules.every((m) => !!m.layoutPreset)).toBe(true);
    expect(layoutScore(modules)).toBeLessThan(100);
    expect(layoutOptions(c).length).toBeGreaterThan(0);
  });
  it("starts every use from its own preset", () => {
    for (const s of SETUPS) expect(buildChoice(startChoice(s.slug))[0].layoutPreset, s.slug).toBe(s.preset);
  });
  it("one room of two modules has one front door", () => {
    for (const use of ["garden-office", "art-studio", "craft-workshop", "garden-storage"]) {
      const modules = buildChoice({ ...startChoice(use), size: 2 });
      expect(modules.flatMap((m) => Object.values(m.wallConfigs)).filter((w) => w === "door"), use).toHaveLength(1);
    }
  });
  it("keeps size and terrace when the use changes, not the furniture", () => {
    const c = changeUse({ ...startChoice("garden-office"), size: 2, terrace: true, preset: "yoga" }, "gazebo");
    expect(c).toEqual({ use: "gazebo", size: 2, terrace: false, height: "sunk" });
  });
});

describe("priceOf", () => {
  it("is the app's own project cost of the same modules", () => {
    for (const c of choices) {
      expect(priceOf(c).grandTotal, name(c)).toBe(computeProjectCost({ modules: buildChoice(c), finishLevel: "standard" }).grandTotal);
    }
  });
});

describe("routeOf", () => {
  const office = startChoice("garden-office");
  const kitchen = startChoice("summer-kitchen");
  const at = (site: Partial<Site>) => ({ ...START_SITE, ...site });

  it("low height, small, rural → no formalities", () => {
    expect(routeOf(kitchen, START_SITE)).toMatchObject({ route: "none", why: ["ok"], areaM2: 9, heightM: 2.5 });
  });
  it("height above 2.50 m → notification, and says so", () => {
    expect(routeOf(office, START_SITE)).toMatchObject({ route: "notification", why: ["height"], heightM: heightSpec("medium").totalM });
  });
  it("a covered terrace counts: over 20 m² → notification because of the area", () => {
    const two = { ...kitchen, size: 2 as const };
    expect(routeOf(two, START_SITE)).toMatchObject({ route: "none", areaM2: 17.25 });
    expect(routeOf({ ...two, terrace: true }, START_SITE)).toMatchObject({ route: "notification", why: ["area"], areaM2: 25.5 });
  });
  it("town, attached, commercial, foundation", () => {
    expect(routeOf(kitchen, at({ setting: "urban" }))).toMatchObject({ route: "ac", why: ["notRural"] });
    expect(routeOf(kitchen, at({ attached: true }))).toMatchObject({ route: "ac", why: ["attached"] });
    expect(routeOf(kitchen, at({ commercialUse: true }))).toMatchObject({ route: "ac", why: ["commercialUse"] });
    expect(routeOf(kitchen, at({ foundation: true }))).toMatchObject({ route: "notification", why: ["foundation"] });
    expect(routeOf(office, at({ metropolitanZone: true }))).toMatchObject({ route: "ac", why: ["metropolitanZone", "height"] });
  });
  it("always gives a reason", () => {
    for (const c of choices) for (const site of [START_SITE, at({ setting: "extravilan" }), at({ protectedZone: true })]) {
      expect(routeOf(c, site).why.length, name(c)).toBeGreaterThan(0);
    }
  });
  it("two functions: the unclear one keeps its note", () => {
    expect(routeOf(kitchen, START_SITE).notes).not.toContain("annexUseUnclear");
    expect(routeOf({ ...kitchen, size: 2 }, START_SITE).notes).toContain("annexUseUnclear");
  });
});

describe("simplerChoice", () => {
  it("offers the sunk module instead of a taller one", () => {
    const s = simplerChoice(startChoice("garden-office"), START_SITE);
    expect(s).toMatchObject({ route: "none", changes: ["height"], choice: { height: "sunk" } });
  });
  it("offers to drop the terrace when only the area is over", () => {
    const s = simplerChoice({ ...startChoice("lounge"), size: 2, terrace: true }, START_SITE);
    expect(s).toMatchObject({ route: "none", changes: ["terrace"], choice: { terrace: false, size: 2 } });
  });
  it("has nothing to offer in town or when it is already the simplest", () => {
    expect(simplerChoice(startChoice("garden-office"), { ...START_SITE, setting: "urban" })).toBeNull();
    expect(simplerChoice(startChoice("gazebo"), START_SITE)).toBeNull();
  });
});

describe("flag", () => {
  it("is on in dev and on previews, off in production unless set", () => {
    expect(isConfiguratorEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isConfiguratorEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false);
    expect(isConfiguratorEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true);
    expect(isConfiguratorEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isConfiguratorEnabled({ NODE_ENV: "production", CONFIGURATOR_ENABLED: "1" })).toBe(true);
    expect(isConfiguratorEnabled({ VERCEL_ENV: "preview", CONFIGURATOR_ENABLED: "0" })).toBe(false);
  });
});

describe("what the price covers", () => {
  it("is the module only: assembly is agreed separately (Costin, 12 Dec)", () => {
    for (const [lang, word] of [["ro", /montaj/i], ["en", /assembly/i], ["nl", /montage/i]] as const) {
      expect(UI.notCoversText[lang]).toMatch(word);
      expect(UI.coversText[lang]).not.toMatch(word);
    }
  });
});
