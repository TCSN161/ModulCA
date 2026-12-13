// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** 6.05 — lead API. sendEmail is mocked: these tests never send a real email. */

const h = vi.hoisted(() => ({
  emailOk: true,
  mails: [] as { to: string; subject: string; html: string; replyTo?: string }[],
  hasDb: false,
  tableMissing: false,
  inserted: [] as Record<string, unknown>[],
  subscriber: null as Record<string, unknown> | null,
  deletes: [] as string[],
}));

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("@/shared/lib/api-auth", () => ({ getAuthenticatedUserId: vi.fn(async () => null), getAuthenticatedUser: vi.fn(async () => null) }));
vi.mock("@/shared/lib/email", () => ({
  isEmailConfigured: true,
  sendEmail: vi.fn(async (m: (typeof h.mails)[number]) => {
    if (h.emailOk) h.mails.push(m);
    return { success: h.emailOk };
  }),
}));

const missing = { code: "PGRST205", message: "table not in the schema cache" };
function query(table: string) {
  let op = "select";
  const result = () => {
    if (h.tableMissing) return { data: null, error: missing };
    if (op === "delete") h.deletes.push(table);
    return { data: table === "newsletter_subscribers" ? h.subscriber : null, error: null };
  };
  const q: Record<string, unknown> = {
    insert: (row: Record<string, unknown>) => {
      if (!h.tableMissing) h.inserted.push(row);
      return Promise.resolve({ error: h.tableMissing ? missing : null });
    },
    upsert: (row: Record<string, unknown>) => {
      h.subscriber = { id: "s1", unsubscribe_token: "22222222-2222-4222-8222-222222222222", ...row };
      return q;
    },
    update: (row: Record<string, unknown>) => {
      op = "update";
      h.subscriber = { ...h.subscriber, ...row };
      return q;
    },
    delete: () => { op = "delete"; return q; },
    select: () => q, eq: () => q, lt: () => q,
    single: async () => result(),
    maybeSingle: async () => result(),
    then: (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok),
  };
  return q;
}
vi.mock("@/shared/lib/supabase-server", () => ({
  getSupabaseServer: () => (h.hasDb ? { from: query, rpc: async () => ({ data: null, error: { code: "23514" } }) } : null),
}));

import { POST as postLead } from "@/app/api/leads/route";
import { POST as postSubscribe } from "@/app/api/leads/subscribe/route";
import { POST as postSubscription } from "@/app/api/leads/subscription/route";
import { confirmSubscriptionEmail, teamLeadEmail } from "./emails";
import { LEADS_UI, ROUTE_UI, TOPIC_UI } from "./i18n";
import { leadSchema, type Lead } from "./schema";
import { __resetLeadLimits } from "./server";

const req = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost${path}`, {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7", ...headers },
  });

const contact = { kind: "contact", locale: "ro", name: "Ana Test", email: "Ana@Example.com ", topic: "annex", message: "Vreau o saună." };
const quote = {
  kind: "quote", locale: "ro", name: "Ana Test", email: "ana@example.com", projectId: "demo",
  project: { type: "Saună", modules: 1, areaM2: 9, heightM: 2.5, finish: "standard", estimateEur: 10044, route: "unknown", likelyRoute: "F1" },
};

beforeEach(() => {
  Object.assign(h, { emailOk: true, mails: [], hasDb: false, tableMissing: false, inserted: [], subscriber: null, deletes: [] });
  __resetLeadLimits();
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/leads", () => {
  it("without a database: emails only ModulCA, reply goes to the visitor", async () => {
    const res = await postLead(req("/api/leads", contact));
    expect(res.status).toBe(200);
    expect(h.mails).toHaveLength(1);
    expect(h.mails[0].to).toBe("contact@modulca.eu");
    expect(h.mails[0].replyTo).toBe("ana@example.com");
    expect(h.mails[0].subject).not.toContain("Ana");
  });

  it("table missing (migration 020 not applied): still accepted by email", async () => {
    h.hasDb = true;
    h.tableMissing = true;
    expect((await postLead(req("/api/leads", contact))).status).toBe(200);
    expect(h.mails[0].html).toContain("singura copie");
  });

  it("stores the quote with its project summary", async () => {
    h.hasDb = true;
    expect((await postLead(req("/api/leads", quote))).status).toBe(200);
    expect(h.inserted[0]).toMatchObject({ kind: "quote", project_id: "demo", project_summary: { type: "Saună", areaM2: 9 } });
    expect(h.mails[0].html).toContain("10044 EUR");
  });

  it("stored but not emailed counts as received; neither → 503", async () => {
    h.emailOk = false;
    h.hasDb = true;
    expect((await postLead(req("/api/leads", contact))).status).toBe(200);
    h.tableMissing = true;
    const res = await postLead(req("/api/leads", contact));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, code: "unavailable" });
  });

  it("honeypot: answers ok, sends and stores nothing", async () => {
    h.hasDb = true;
    expect((await postLead(req("/api/leads", { ...contact, website: "http://spam" }))).status).toBe(200);
    expect(h.mails).toHaveLength(0);
    expect(h.inserted).toHaveLength(0);
  });

  it("rejects bad input, other origins and large bodies", async () => {
    expect((await postLead(req("/api/leads", { ...contact, email: "nope" }))).status).toBe(400);
    expect((await postLead(req("/api/leads", { ...contact, message: "  " }))).status).toBe(400);
    expect((await postLead(req("/api/leads", "{"))).status).toBe(400);
    expect((await postLead(req("/api/leads", contact, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await postLead(req("/api/leads", { ...contact, message: "x".repeat(21_000) }))).status).toBe(413);
    expect(h.mails).toHaveLength(0);
  });

  it("limits one visitor to 5 messages in 10 minutes", async () => {
    for (let i = 0; i < 5; i++) expect((await postLead(req("/api/leads", contact))).status).toBe(200);
    expect((await postLead(req("/api/leads", contact))).status).toBe(429);
    expect((await postLead(req("/api/leads", contact, { "x-forwarded-for": "203.0.113.8" }))).status).toBe(200);
  });
});

describe("schema", () => {
  it("feedback: email optional, query string dropped from the page", () => {
    const r = leadSchema.parse({ kind: "feedback", locale: "nl", email: "", message: "x", page: "/project/demo/design?token=abc" });
    expect(r).toMatchObject({ email: undefined, page: "/project/demo/design" });
  });
  it("names cannot add lines (mail headers)", () => {
    expect(leadSchema.parse({ ...contact, name: "A\r\nBcc: x" })).toMatchObject({ name: "A Bcc: x" });
  });
});

describe("emails", () => {
  it("escapes everything the visitor typed", () => {
    const lead = leadSchema.parse({ ...contact, name: "<b>x</b>", message: "<script>1</script>" }) as Lead;
    const { html } = teamLeadEmail(lead, { stored: true });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>x</b>");
  });
  it("confirmation mail has the confirm and the unsubscribe link in each language", () => {
    for (const l of ["ro", "en", "nl"] as const) {
      const { html } = confirmSubscriptionEmail(l, "tok-c", "tok-u");
      expect(html).toMatch(/newsletter\/confirm\S*tok-c/);
      expect(html).toMatch(/newsletter\/unsubscribe\S*tok-u/);
    }
  });
});

describe("email list", () => {
  const sub = { email: "ana@example.com", consent: true, locale: "ro", source: "page" };

  it("needs the separate consent", async () => {
    expect((await postSubscribe(req("/api/leads/subscribe", { ...sub, consent: false }))).status).toBe(400);
  });

  it("double opt-in: pending until confirmed; no second mail within 10 minutes", async () => {
    h.hasDb = true;
    expect(await (await postSubscribe(req("/api/leads/subscribe", sub))).json()).toEqual({ ok: true, mode: "confirm_sent" });
    expect(h.mails[0].to).toBe("ana@example.com");
    expect(h.subscriber?.status).toBe("pending");
    await postSubscribe(req("/api/leads/subscribe", sub));
    expect(h.mails).toHaveLength(1);
    const token = h.subscriber?.confirm_token;
    expect(await (await postSubscription(req("/api/leads/subscription", { token, action: "confirm" }))).json()).toEqual({ ok: true, result: "confirmed" });
    expect(h.subscriber?.status).toBe("confirmed");
  });

  it("an old or unknown link does not confirm", async () => {
    h.hasDb = true;
    const token = "11111111-1111-4111-8111-111111111111";
    expect((await postSubscription(req("/api/leads/subscription", { token, action: "confirm" }))).status).toBe(410);
    h.subscriber = { id: "s1", status: "pending", consent_at: new Date(Date.now() - 8 * 86_400_000).toISOString() };
    expect((await postSubscription(req("/api/leads/subscription", { token, action: "confirm" }))).status).toBe(410);
  });

  it("unsubscribe deletes the address", async () => {
    h.hasDb = true;
    const res = await postSubscription(req("/api/leads/subscription", { token: "11111111-1111-4111-8111-111111111111", action: "unsubscribe" }));
    expect(res.status).toBe(200);
    expect(h.deletes).toContain("newsletter_subscribers");
  });

  it("before the migration the request goes to the team, nothing to the visitor", async () => {
    h.hasDb = true;
    h.tableMissing = true;
    expect(await (await postSubscribe(req("/api/leads/subscribe", sub))).json()).toEqual({ ok: true, mode: "manual" });
    expect(h.mails.map((m) => m.to)).toEqual(["contact@modulca.eu"]);
  });
});

describe("texts", () => {
  it("every text exists in RO, EN and NL", () => {
    for (const group of [LEADS_UI, TOPIC_UI, ROUTE_UI]) {
      for (const [k, t] of Object.entries(group)) for (const l of ["ro", "en", "nl"] as const) expect(t[l], `${k}.${l}`).toBeTruthy();
    }
  });
});
