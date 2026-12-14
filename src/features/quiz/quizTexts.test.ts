import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { STYLE_IDS, STYLE_MATERIALS } from "@/knowledge/14-quiz/scoring/style-mapping";
import { BUDGET_NAMES, LAYOUT_NAMES, MATERIAL_NAMES, QUIZ_UI, STYLE_NAMES, nameIn } from "./i18n";
import { computeProfile } from "./profile";
import { SECTIONS, TOTAL_QUESTIONS, type Text } from "./questions";

const questions = SECTIONS.flatMap((s) => s.questions);

describe("quiz texts", () => {
  it("every text exists in all languages, and no dash is left in Romanian or Dutch", () => {
    const all: Text[] = [
      ...SECTIONS.flatMap((s) => [s.title, s.subtitle]),
      ...questions.flatMap((q) => [q.text, ...q.options.map((o) => o.label)]),
      ...[QUIZ_UI, STYLE_NAMES, LAYOUT_NAMES, BUDGET_NAMES, MATERIAL_NAMES].flatMap((x) => Object.values(x) as Text[]),
    ];
    for (const t of all) for (const l of LOCALES) expect(t[l].trim()).not.toBe("");
    for (const t of all) for (const l of ["ro", "nl"] as const) expect(t[l]).not.toContain("—");
  });

  it("the texts with a number keep it in every language", () => {
    for (const k of ["keyHint", "basedOn", "articles"] as const) for (const l of LOCALES) expect(QUIZ_UI[k][l]).toContain("{n}");
  });

  it("every style, material and shape the result can give has a name", () => {
    for (const id of STYLE_IDS) for (const m of STYLE_MATERIALS[id]) expect(MATERIAL_NAMES).toHaveProperty([m]);
    for (const size of ["1", "2", "3-4", "5+"]) {
      const p = computeProfile({ "household-size": size, "hobby-space": "gym", "outdoor-time": "extensive" });
      expect(LAYOUT_NAMES).toHaveProperty([p.layout]);
      expect(BUDGET_NAMES).toHaveProperty([p.budgetLevel]);
    }
    expect(nameIn(STYLE_NAMES, "unknown", "ro")).toBe("unknown");
  });

  it("ids are unique and the count is the one shown", () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(TOTAL_QUESTIONS);
    for (const q of questions) expect(new Set(q.options.map((o) => o.value)).size).toBe(q.options.length);
  });
});
