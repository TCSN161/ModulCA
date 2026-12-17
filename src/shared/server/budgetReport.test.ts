// @vitest-environment node
import { describe, it, expect, vi } from "vitest";

vi.mock("@/shared/lib/supabase-server", () => ({ getSupabaseServer: () => null }));

import { buildBudgetReport } from "./budgetReport";

describe("buildBudgetReport", () => {
  it("merges money + image rows per user, flags ≥80%, sorts by share", () => {
    const lines = buildBudgetReport(
      [
        { subject: "user:a", cost_micro_eur: 4_200_000 }, // architect: €4.2 of €5
        { subject: "img:gemini:user:a", cost_micro_eur: 12 },
        { subject: "user:b", cost_micro_eur: "1000000" }, // constructor: €1 of €15
        { subject: "ip:xyz", cost_micro_eur: 9 }, // ignored
      ],
      [
        { id: "a", tier: "architect" },
        { id: "b", tier: "constructor" },
      ],
    );
    expect(lines.map((l) => l.userId)).toEqual(["a", "b"]);
    expect(lines[0]).toMatchObject({ tier: "architect", usedEur: 4.2, capEur: 5, alert: true, level: "ok", paidImages: 12, paidImageQuota: 40 });
    expect(lines[1]).toMatchObject({ tier: "constructor", capEur: 15, alert: false, paidImages: 0, paidImageQuota: 150 });
  });

  it("unknown profile counts as free (no budget, no alert)", () => {
    const [l] = buildBudgetReport([{ subject: "user:z", cost_micro_eur: 5 }], []);
    expect(l).toMatchObject({ tier: "free", capEur: 0, alert: false });
  });
});
