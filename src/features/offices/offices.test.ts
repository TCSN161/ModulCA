import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { OFFICES_UI } from "./i18n";

type Leaf = Record<string, string>;
const leaves = (v: unknown): Leaf[] =>
  Array.isArray(v) ? v.flatMap(leaves)
  : v && typeof v === "object" && "ro" in v ? [v as Leaf]
  : v && typeof v === "object" ? Object.values(v).flatMap(leaves)
  : [];

describe("design offices page text", () => {
  it("has every text in RO, EN and NL", () => {
    const all = leaves(OFFICES_UI);
    expect(all.length).toBeGreaterThan(20);
    for (const t of all) for (const l of LOCALES) expect(t[l]?.trim(), JSON.stringify(t)).toBeTruthy();
  });

  it("names no prices: they come from the tier config", () => {
    expect(JSON.stringify(OFFICES_UI)).not.toMatch(/€|\b\d+[.,]\d{2}\b/);
  });
});
