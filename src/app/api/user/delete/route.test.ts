// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** 6.05 — account deletion also leaves the email list, and only for the caller's own verified address. */

const h = vi.hoisted(() => ({
  user: null as { id: string; email: string | null; emailConfirmedAt: string | null } | null,
  newsError: null as { code: string; message: string } | null,
  hardDeletes: [] as { table: string; column: string; value: unknown }[],
  updates: [] as string[],
  reported: 0,
}));

vi.mock("@sentry/nextjs", () => ({ captureException: () => { h.reported++; } }));
vi.mock("@/shared/lib/api-auth", () => ({ getAuthenticatedUser: async () => h.user }));
vi.mock("@/shared/lib/supabase-server", () => ({
  getSupabaseServer: () => ({
    auth: { admin: { signOut: async () => ({}) } },
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
      update: () => {
        h.updates.push(table);
        const done = Promise.resolve({ error: null });
        return { eq: () => Object.assign(done, { is: () => done }) };
      },
      delete: () => ({
        eq: async (column: string, value: unknown) => {
          h.hardDeletes.push({ table, column, value });
          return { error: h.newsError };
        },
      }),
    }),
  }),
}));

import { DELETE } from "./route";
const call = () => DELETE(new NextRequest("http://localhost/api/user/delete", { method: "DELETE" }));

beforeEach(() => {
  h.user = { id: "u1", email: "Ana@Example.com", emailConfirmedAt: "2026-12-01T00:00:00Z" };
  h.newsError = null;
  h.hardDeletes = [];
  h.updates = [];
  h.reported = 0;
});

describe("DELETE /api/user/delete", () => {
  it("removes only the caller's list entry; profile and projects stay soft-deleted", async () => {
    expect((await call()).status).toBe(200);
    expect(h.hardDeletes).toEqual([{ table: "newsletter_subscribers", column: "email", value: "ana@example.com" }]);
    expect(h.updates).toEqual(["profiles", "projects"]);
  });

  it("leaves the list alone when the address is not verified or missing", async () => {
    h.user = { id: "u1", email: "other@example.com", emailConfirmedAt: null };
    expect((await call()).status).toBe(200);
    h.user = { id: "u1", email: null, emailConfirmedAt: "2026-12-01T00:00:00Z" };
    expect((await call()).status).toBe(200);
    expect(h.hardDeletes).toEqual([]);
  });

  it("still deletes the account when the table is missing (quiet) or fails (reported)", async () => {
    h.newsError = { code: "PGRST205", message: "missing" };
    expect((await call()).status).toBe(200);
    expect(h.reported).toBe(0);
    h.newsError = { code: "57014", message: "timeout" };
    expect((await call()).status).toBe(200);
    expect(h.reported).toBe(1);
  });

  it("401 without a session, nothing touched", async () => {
    h.user = null;
    expect((await call()).status).toBe(401);
    expect(h.hardDeletes).toEqual([]);
    expect(h.updates).toEqual([]);
  });
});
