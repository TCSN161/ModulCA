import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** The admin-only statistics routes: refused for guests and ordinary users, before any data is read. */
const h = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:1";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  return {
    user: null as null | { id: string; email: string | null; emailConfirmedAt: string | null },
    reads: [] as string[],
  };
});

function fakeDb() {
  const q = {
    select: () => q, gte: () => q, order: () => q,
    limit: async () => ({ data: [], error: null }),
  };
  return { from: (table: string) => { h.reads.push(table); return q; } };
}

vi.mock("@/shared/lib/api-auth", () => ({ getAuthenticatedUser: async () => h.user }));
vi.mock("@/shared/lib/supabase-server", () => ({ getSupabaseServer: fakeDb }));
vi.mock("@supabase/supabase-js", () => ({ createClient: fakeDb }));

import { GET as analytics } from "@/app/api/ai-render/analytics/route";
import { GET as galleryStats } from "@/app/api/admin/gallery-stats/route";

const at = "2026-12-01T00:00:00Z";

beforeEach(() => {
  vi.stubEnv("ADMIN_EMAILS", "boss@example.com, Second@example.com");
  h.user = null;
  h.reads = [];
});

describe.each([
  ["/api/ai-render/analytics", analytics, "render_logs"],
  ["/api/admin/gallery-stats", galleryStats, "public_renders"],
] as const)("GET %s", (path, GET, table) => {
  const call = () => GET(new NextRequest(`http://localhost${path}`));

  it.each([
    ["a guest", null],
    ["an ordinary user", { id: "u", email: "user@example.com", emailConfirmedAt: at }],
    ["an admin address that is not confirmed", { id: "u", email: "boss@example.com", emailConfirmedAt: null }],
  ])("refuses %s", async (_, user) => {
    h.user = user;
    const res = await call();
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Admin account required" });
    expect(h.reads).toEqual([]);
  });

  it("answers admins", async () => {
    h.user = { id: "a", email: "second@example.com", emailConfirmedAt: at };
    const res = await call();
    expect(res.status).toBe(200);
    expect((await res.json()).summary.totalRenders).toBe(0);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(h.reads).toEqual([table]);
  });
});
