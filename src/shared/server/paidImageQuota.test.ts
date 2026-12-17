// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/shared/lib/supabase-server", () => ({ getSupabaseServer: () => null }));

import { paidImageQuota, checkPaidImageQuota, recordPaidImage } from "./paidImageQuota";
import type { CostCapDeps } from "./costCap";
import { geminiAccessPath, geminiDenyReason } from "@/app/api/ai-render/engines/geminiBudget";

function fakeDb() {
  const rows = new Map<string, number>();
  const deps: CostCapDeps = {
    rpc: async (fn, args) => {
      const key = `${args.p_subject}|${args.p_month}`;
      if (fn === "cost_cap_state") return { data: rows.get(key) ?? 0, error: null };
      const v = (rows.get(key) ?? 0) + Number(args.p_micro_eur);
      rows.set(key, v);
      return { data: v, error: null };
    },
  };
  return { rows, deps };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("paidImageQuota per plan", () => {
  it("architect 40, constructor 150, others 0", () => {
    expect(paidImageQuota("architect")).toBe(40);
    expect(paidImageQuota("constructor")).toBe(150);
    expect(paidImageQuota("premium")).toBe(0);
    expect(paidImageQuota("free")).toBe(0);
    expect(paidImageQuota(undefined)).toBe(0);
  });
});

describe("checkPaidImageQuota / recordPaidImage", () => {
  it("allows until the quota, then blocks; counter has its own subject", async () => {
    const db = fakeDb();
    for (let i = 0; i < 40; i++) {
      expect((await checkPaidImageQuota("u1", "architect", db.deps)).allowed).toBe(true);
      await recordPaidImage("u1", db.deps);
    }
    expect(await checkPaidImageQuota("u1", "architect", db.deps)).toMatchObject({ allowed: false, used: 40, quota: 40 });
    expect([...db.rows.keys()][0]).toMatch(/^img:gemini:user:u1\|\d{4}-\d{2}$/);
  });

  it("month rollover resets", async () => {
    const db = fakeDb();
    const nov = new Date("2026-11-30T12:00:00Z");
    for (let i = 0; i < 40; i++) await recordPaidImage("u1", db.deps, nov);
    expect((await checkPaidImageQuota("u1", "architect", db.deps, nov)).allowed).toBe(false);
    expect((await checkPaidImageQuota("u1", "architect", db.deps, new Date("2026-12-01T00:00:01Z"))).allowed).toBe(true);
  });

  it("fails closed when the counter cannot be read", async () => {
    const deps: CostCapDeps = { rpc: async () => ({ data: null, error: { message: "timeout" } }) };
    expect((await checkPaidImageQuota("u1", "constructor", deps)).allowed).toBe(false);
    const none: CostCapDeps = { rpc: async () => null };
    expect((await checkPaidImageQuota("u1", "constructor", none)).allowed).toBe(false);
  });

  it("no user or no quota → not allowed, no RPC", async () => {
    const rpc = vi.fn();
    expect((await checkPaidImageQuota(undefined, "constructor", { rpc })).allowed).toBe(false);
    expect((await checkPaidImageQuota("u1", "premium", { rpc })).allowed).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("Gemini access path", () => {
  const base = { GEMINI_IMAGE_API_KEY: "k" };
  it("allow-list only while GEMINI_PLAN_ACCESS is off (default)", () => {
    expect(geminiAccessPath("u1", "constructor", base)).toBeNull();
    expect(geminiDenyReason("u1", base, Date.now(), "constructor")).toBe("not-allowed");
    expect(geminiAccessPath("u1", "free", { ...base, GEMINI_ALLOWED_USERS: "U1" })).toBe("allowlist");
  });
  it("plan access opens only plans with a quota", () => {
    const env = { ...base, GEMINI_PLAN_ACCESS: "1" };
    expect(geminiAccessPath("u1", "architect", env)).toBe("plan");
    expect(geminiAccessPath("u1", "premium", env)).toBeNull();
    expect(geminiAccessPath(undefined, "architect", env)).toBeNull();
    expect(geminiDenyReason("u1", env, Date.now(), "architect")).toBeNull();
  });
});
