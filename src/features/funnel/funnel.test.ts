import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** 6.05 — funnel: consent, anonymity, weekly counts, admin-only view. */

const h = vi.hoisted(() => ({
  user: null as { id: string; email: string; emailConfirmedAt: string | null } | null,
  rpc: [] as unknown[],
  tables: {} as Record<string, Record<string, unknown>[] | null>,
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("@/shared/lib/api-auth", () => ({ getAuthenticatedUser: async () => h.user, getAuthenticatedUserId: async () => h.user?.id ?? null }));
vi.mock("@/shared/lib/supabase-server", () => ({
  getSupabaseServer: () => ({
    rpc: async (name: string, args: unknown) => { h.rpc.push([name, args]); return { error: null }; },
    from: (table: string) => {
      let list = h.tables[table] === undefined ? [] : h.tables[table];
      const q = {
        select: () => q, gte: () => q, order: () => q,
        eq: (c: string, v: unknown) => { list = list && list.filter((r) => r[c] === v); return q; },
        neq: (c: string, v: unknown) => { list = list && list.filter((r) => r[c] !== v); return q; },
        range: async (a: number, b: number) => (list ? { data: list.slice(a, b + 1), error: null } : { data: null, error: { code: "PGRST205" } }),
      };
      return q;
    },
  }),
}));

import { GET } from "@/app/api/admin/funnel/route";
import { POST } from "@/app/api/funnel/route";
import { __resetLeadLimits } from "@/features/leads/server";
import { trackFunnel } from "./client";
import { readFunnel } from "./server";
import { dayOf, lastWeeks, weekOf } from "./steps";

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new NextRequest("http://localhost/api/funnel", { method: "POST", headers: { host: "localhost", ...headers }, body: JSON.stringify(body) }));
const NOW = new Date("2026-12-16T10:00:00Z"); // a Wednesday

beforeEach(() => {
  h.user = null;
  h.rpc = [];
  h.tables = {};
  __resetLeadLimits();
  localStorage.clear();
  sessionStorage.clear();
});

describe("trackFunnel", () => {
  const calls = () => {
    const f = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", f);
    return f;
  };
  it("sends nothing before consent or after a refusal", () => {
    const f = calls();
    trackFunnel("visit");
    localStorage.setItem("modulca-analytics-consent", "denied");
    trackFunnel("visit");
    expect(f).not.toHaveBeenCalled();
  });
  it("after consent: once per session, the event name only", () => {
    const f = calls();
    localStorage.setItem("modulca-analytics-consent", "granted");
    trackFunnel("visit");
    trackFunnel("visit");
    expect(f).toHaveBeenCalledTimes(1);
    expect((f.mock.calls as unknown as [string, RequestInit][])[0][1]).toMatchObject({ body: '{"event":"visit"}', credentials: "omit" });
  });
});

describe("POST /api/funnel", () => {
  it("counts a known event", async () => {
    expect((await post({ event: "visit" })).status).toBe(204);
    expect(h.rpc).toEqual([["track_funnel", { p_event: "visit" }]]);
  });
  it("refuses unknown events, extra fields and other sites", async () => {
    expect((await post({ event: "paid" })).status).toBe(400);
    expect((await post({ event: "visit", email: "ana@example.com" })).status).toBe(400);
    expect((await post({ event: "visit" }, { origin: "https://evil.example" })).status).toBe(403);
    expect(h.rpc).toEqual([]);
  });
  it("limits one visitor", async () => {
    for (let i = 0; i < 30; i++) await post({ event: "visit" });
    expect((await post({ event: "visit" })).status).toBe(429);
    expect(h.rpc).toHaveLength(30);
  });
});

describe("weeks (Romania, Monday first)", () => {
  it("uses the Romanian calendar day", () => {
    expect(dayOf("2026-12-13T22:30:00Z")).toBe("2026-12-14");
    expect(weekOf("2026-12-13")).toBe("2026-12-07");
    expect(weekOf("2026-12-14")).toBe("2026-12-14");
    expect(lastWeeks(3, NOW)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
  });
});

describe("readFunnel", () => {
  it("counts each step per week; feedback and failed renders stay out, test payments apart", async () => {
    h.tables = {
      funnel_daily: [{ day: "2026-12-08", event: "visit", count: 5 }, { day: "2026-12-14", event: "visit", count: 7 }, { day: "2026-12-15", event: "permit_checked", count: 2 }],
      projects: Array.from({ length: 1001 }, () => ({ created_at: "2026-12-15T08:00:00Z" })),
      render_logs: [{ created_at: "2026-12-15T08:00:00Z", status: "success" }, { created_at: "2026-12-15T08:00:00Z", status: "failed" }],
      leads: [{ created_at: "2026-12-15T08:00:00Z", kind: "quote" }, { created_at: "2026-12-15T08:00:00Z", kind: "feedback" }],
      newsletter_subscribers: [{ consent_at: "2026-12-09T08:00:00Z" }],
      package_orders: [
        { created_at: "2026-12-15T08:00:00Z", paid_at: "2026-12-15T08:05:00Z", livemode: true },
        { created_at: "2026-12-15T08:00:00Z", paid_at: "2026-12-15T08:05:00Z", livemode: false },
      ],
    };
    const r = (await readFunnel(2, NOW))!;
    const get = (s: string) => r.steps.find((x) => x.step === s)!.cells!.map((c) => [c.count, c.test]);
    expect(get("visit")).toEqual([[5, 0], [7, 0]]);
    expect(get("permit_checked")).toEqual([[0, 0], [2, 0]]);
    expect(get("project_saved")).toEqual([[0, 0], [1001, 0]]);
    expect(get("render_made")).toEqual([[0, 0], [1, 0]]);
    expect(get("contact_left")).toEqual([[1, 0], [1, 0]]);
    expect(get("checkout_started")).toEqual([[0, 0], [1, 1]]);
    expect(get("paid")).toEqual([[0, 0], [1, 1]]);
  });
  it("a missing table gives null for its step only, not a false zero", async () => {
    h.tables = { funnel_daily: null, leads: null };
    const r = (await readFunnel(2, NOW))!;
    expect(r.steps.filter((s) => s.cells === null).map((s) => s.step)).toEqual(["visit", "permit_checked", "contact_left"]);
  });
});

describe("GET /api/admin/funnel", () => {
  const get = () => GET(new NextRequest("http://localhost/api/admin/funnel"));
  it("403 for guests, other users and an unconfirmed admin address", async () => {
    expect((await get()).status).toBe(403);
    h.user = { id: "u", email: "ana@example.com", emailConfirmedAt: "2026-12-01" };
    expect((await get()).status).toBe(403);
    vi.stubEnv("ADMIN_EMAILS", "boss@example.com");
    h.user = { id: "u", email: "boss@example.com", emailConfirmedAt: null };
    expect((await get()).status).toBe(403);
    h.user = { id: "u", email: "Boss@example.com", emailConfirmedAt: "2026-12-01" };
    expect((await get()).status).toBe(200);
    vi.unstubAllEnvs();
  });
});
