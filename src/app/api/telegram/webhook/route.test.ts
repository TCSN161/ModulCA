import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  calls: [] as Array<{ provider: string; system: string; question: string }>,
  reply: "**Da**, o anexă de 3 × 3 m poate intra pe ruta fără autorizație." as string | null,
  leads: [] as unknown[],
}));

// No database: quota counters fall back to memory. No network: the provider runner is replaced.
vi.mock("@/shared/lib/supabase-server", () => ({ getSupabaseServer: () => null }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("@/app/api/consultant/providers", async (orig) => {
  const real = await orig<typeof import("@/app/api/consultant/providers")>();
  return {
    ...real,
    providerKey: () => "test-key",
    runProvider: async (p: { id: string }, input: { stableSystem: string; volatileSystem: string; messages: Array<{ content: string }> }) => {
      h.calls.push({ provider: p.id, system: input.stableSystem + input.volatileSystem, question: input.messages.at(-1)!.content });
      return h.reply ? { text: h.reply, costUsd: 0.001 } : null;
    },
  };
});
vi.mock("@/features/leads/server", () => ({
  saveLead: async (lead: unknown) => {
    h.leads.push(lead);
    return true;
  },
}));

const SECRET = "test-secret-123";
let updateId = 1;

function update(text: string, extra: Record<string, unknown> = {}, chatId = 42) {
  return {
    update_id: updateId++,
    message: {
      message_id: updateId,
      chat: { id: chatId, type: "private" },
      from: { id: chatId, is_bot: false, language_code: "ro" },
      text,
      ...extra,
    },
  };
}

async function post(body: unknown, secret: string | null = SECRET) {
  const { POST } = await import("./route");
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret !== null) headers["x-telegram-bot-api-secret-token"] = secret;
  return POST(new NextRequest("http://localhost/api/telegram/webhook", { method: "POST", headers, body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.resetModules(); // fresh in-memory quota counters
  vi.unstubAllEnvs();
  vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("TELEGRAM_DAILY_PER_CHAT", "3");
  vi.stubEnv("TELEGRAM_DAILY_TOTAL", "100");
  h.calls = [];
  h.leads = [];
  h.reply = "**Da**, o anexă de 3 × 3 m poate intra pe ruta fără autorizație.";
});

describe("POST /api/telegram/webhook", () => {
  it("refuses a wrong or missing secret and calls no AI", async () => {
    expect((await post(update("Salut, cât costă o anexă?"), "wrong-secret")).status).toBe(401);
    expect((await post(update("Salut, cât costă o anexă?"), null)).status).toBe(401);
    expect(h.calls).toEqual([]);
  });

  it("is off (503) when TELEGRAM_WEBHOOK_SECRET is not set", async () => {
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", "");
    expect((await post(update("Salut"), "")).status).toBe(503);
  });

  it("answers a normal question with the cheap model only, as plain text", async () => {
    const res = await post(update("Cât costă o anexă de 9 mp?"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ method: "sendMessage", chat_id: 42 });
    expect(body.text).toBe("Da, o anexă de 3 × 3 m poate intra pe ruta fără autorizație.");
    expect(h.calls).toHaveLength(1);
    expect(h.calls[0].provider).toBe("anthropic");
    expect(h.calls[0].question).toBe("Cât costă o anexă de 9 mp?");
    expect(h.calls[0].system).toContain("Telegram");
    expect(h.calls.some((c) => c.provider === "anthropic-detailed")).toBe(false);
  });

  it("stops at the per-chat daily limit, other chats still get answers", async () => {
    for (let i = 0; i < 3; i++) await post(update(`Întrebarea ${i} despre casă`));
    expect(h.calls).toHaveLength(3);
    const body = await (await post(update("Încă una despre casă"))).json();
    expect(body.text).toContain("limita de mesaje");
    expect(h.calls).toHaveLength(3);
    const other = await (await post(update("Și eu am o întrebare despre casă", {}, 77))).json();
    expect(other.chat_id).toBe(77);
    expect(h.calls).toHaveLength(4);
  });

  it("stops at the bot's total daily limit", async () => {
    vi.stubEnv("TELEGRAM_DAILY_TOTAL", "1");
    await post(update("Prima întrebare despre casă", {}, 1));
    const body = await (await post(update("A doua întrebare despre casă", {}, 2))).json();
    expect(body.text).toContain("foarte ocupat");
    expect(h.calls).toHaveLength(1);
  });

  it("/start welcomes in the app language without calling the AI", async () => {
    const body = await (await post(update("/start", { from: { id: 5, language_code: "nl" } }))).json();
    expect(body.text).toContain("Hallo");
    expect(h.calls).toEqual([]);
  });

  it("/oferta asks for name and phone, the reply becomes a lead", async () => {
    const ask = await (await post(update("/oferta"))).json();
    expect(ask.reply_markup).toEqual({ force_reply: true });
    const done = await (await post(update("Ion Popescu, 0722 123 456", {
      reply_to_message: { from: { is_bot: true }, text: ask.text },
    }))).json();
    expect(done.text).toContain("Mulțumim");
    expect(h.leads).toHaveLength(1);
    expect(h.leads[0]).toMatchObject({ kind: "feedback", page: "/telegram", locale: "ro" });
    expect((h.leads[0] as { message: string }).message).toContain("0722 123 456");
    expect(h.calls).toEqual([]);
  });

  it("ignores group chats", async () => {
    const res = await post({ update_id: 9, message: { message_id: 1, chat: { id: -100, type: "group" }, text: "salut" } });
    expect(await res.json()).toEqual({ ok: true });
    expect(h.calls).toEqual([]);
  });
});
