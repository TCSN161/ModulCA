import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { handleUpdate, type TgUpdate } from "@/features/telegram/bot";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BODY = 64_000;

/** Constant-time compare of the secret header with TELEGRAM_WEBHOOK_SECRET. */
function secretOk(header: string | null): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * POST /api/telegram/webhook — Telegram pilot bot (17 Dec 2026). Logic: src/features/telegram/bot.ts.
 * Telegram sends `X-Telegram-Bot-Api-Secret-Token` (set with setWebhook, see scripts/telegram-set-webhook.mjs).
 * 401 wrong or missing secret · 503 bot not configured · 200 otherwise (the reply is the body, so
 * Telegram never retries an update we already handled).
 */
export async function POST(req: NextRequest) {
  if (!process.env.TELEGRAM_WEBHOOK_SECRET) return NextResponse.json({ ok: false }, { status: 503 });
  if (!secretOk(req.headers.get("x-telegram-bot-api-secret-token"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: TgUpdate;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return NextResponse.json({ ok: true });
    update = JSON.parse(raw) as TgUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  try {
    const reply = await handleUpdate(update);
    return NextResponse.json(reply ?? { ok: true });
  } catch (err) {
    console.error("[telegram] update failed:", err);
    Sentry.captureException(err, { tags: { source: "telegram-bot" } });
    return NextResponse.json({ ok: true });
  }
}
