import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  user: null as null | { id: string; email: string | null; emailConfirmedAt: string | null },
  sent: [] as Array<{ to: string; subject: string; html: string }>,
  rpc: null as null | ((args: Record<string, unknown>) => { data: unknown; error: unknown }),
}));

vi.mock("@/shared/lib/api-auth", () => ({ getAuthenticatedUser: async () => h.user }));
vi.mock("@/shared/lib/supabase-server", () => ({
  getSupabaseServer: () => (h.rpc ? { rpc: async (_: string, args: Record<string, unknown>) => h.rpc!(args) } : null),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
// The real templates run; only the delivery provider is replaced, so no test can send an email.
vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (m: { to: string; subject: string; html: string }) => {
        h.sent.push(m);
        return { data: { id: "test" }, error: null };
      },
    };
  },
}));

const ME = { id: "u1", email: "me@example.com", emailConfirmedAt: "2026-12-01T00:00:00Z" };

async function post(body: unknown, headers: Record<string, string> = {}) {
  const { POST } = await import("./route");
  return POST(new NextRequest("http://localhost/api/email/send", {
    method: "POST",
    headers: { host: "localhost", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}

beforeEach(() => {
  vi.resetModules(); // fresh in-memory counters
  vi.stubEnv("RESEND_API_KEY", "test-key");
  h.user = ME;
  h.sent = [];
  h.rpc = null;
});

describe("POST /api/email/send", () => {
  it("refuses guests", async () => {
    h.user = null;
    expect((await post({ type: "welcome" })).status).toBe(401);
    expect(h.sent).toEqual([]);
  });

  it("refuses accounts without a confirmed address", async () => {
    h.user = { ...ME, emailConfirmedAt: null };
    expect((await post({ type: "welcome" })).status).toBe(403);
    expect(h.sent).toEqual([]);
  });

  it("refuses requests from another origin", async () => {
    expect((await post({ type: "welcome" }, { origin: "https://other.example" })).status).toBe(403);
    expect((await post({ type: "welcome" }, { origin: "null" })).status).toBe(403);
    expect(h.sent).toEqual([]);
  });

  it("sends the welcome email to the account address only", async () => {
    const res = await post({ type: "welcome", to: "someone@example.org", displayName: "Ana" }, { origin: "http://localhost" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0].to).toBe("me@example.com");
    expect(h.sent[0].html).toContain("Hi Ana,");
  });

  it("sends the password confirmation", async () => {
    expect((await post({ type: "password_reset_confirm" })).status).toBe(200);
    expect(h.sent.map((m) => [m.to, m.subject])).toEqual([["me@example.com", "ModulCA — Your Password Has Been Updated"]]);
  });

  it("escapes and shortens the name", async () => {
    await post({ type: "welcome", displayName: `<b>"A"</b>${"x".repeat(200)}` });
    expect(h.sent[0].html).not.toContain("<b>");
    expect(h.sent[0].html).toContain("&#60;b&#62;&#34;A&#34;");
    expect(h.sent[0].html).not.toContain("x".repeat(80));
  });

  it("allows only the known types and valid bodies", async () => {
    for (const type of ["quote_request", "project_saved", "toString", "", undefined, 1]) {
      expect((await post({ type })).status).toBe(400);
    }
    expect((await post("not json")).status).toBe(400);
    expect((await post("null")).status).toBe(400);
    expect((await post({ type: "welcome", displayName: "x".repeat(30_000) })).status).toBe(413);
    expect(h.sent).toEqual([]);
  });

  it("limits each account per day, separately per type", async () => {
    expect((await post({ type: "welcome" })).status).toBe(200);
    expect((await post({ type: "welcome" })).status).toBe(429);
    for (let i = 0; i < 5; i++) expect((await post({ type: "password_reset_confirm" })).status).toBe(200);
    expect((await post({ type: "password_reset_confirm" })).status).toBe(429);
    h.user = { ...ME, id: "u2", email: "two@example.com" };
    expect((await post({ type: "welcome" })).status).toBe(200);
    expect(h.sent).toHaveLength(7);
  });

  it("uses the database counter when there is one, memory when it fails", async () => {
    const calls: Record<string, unknown>[] = [];
    h.rpc = (args) => { calls.push(args); return { data: [{ allowed: false }], error: null }; };
    expect((await post({ type: "welcome" })).status).toBe(429);
    expect(calls[0]).toMatchObject({ p_subject: "email:welcome:u1", p_day_limit: 1 });
    h.rpc = () => ({ data: null, error: { message: "down" } });
    expect((await post({ type: "welcome" })).status).toBe(200);
    expect((await post({ type: "welcome" })).status).toBe(429);
  });
});
