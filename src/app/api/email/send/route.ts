import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getAuthenticatedUser } from "@/shared/lib/api-auth";
import { sendPasswordResetConfirmEmail, sendWelcomeEmail } from "@/shared/lib/email";
import { getSupabaseServer } from "@/shared/lib/supabase-server";

export const dynamic = "force-dynamic";

const MAX_BODY = 2_000;
const MAX_NAME = 80;

/** Emails a signed-in user can trigger, with the daily limit per account. */
const ACCOUNT_EMAILS = {
  welcome: { perDay: 1, send: (to: string, name?: string) => sendWelcomeEmail(to, name) },
  password_reset_confirm: { perDay: 5, send: (to: string) => sendPasswordResetConfirmEmail(to) },
} as const;
type AccountEmail = keyof typeof ACCOUNT_EMAILS;

const isAccountEmail = (v: unknown): v is AccountEmail => typeof v === "string" && Object.hasOwn(ACCOUNT_EMAILS, v);

const reply = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Browsers send Origin on POST; it must be our own host. */
function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false; // "null" origin
  }
}

const memory = new Map<string, number>();

/** Daily cap in the database (012 counters); in memory per instance when the database is unavailable. */
async function underDailyLimit(type: AccountEmail, userId: string): Promise<boolean> {
  const max = ACCOUNT_EMAILS[type].perDay;
  const subject = `email:${type}:${userId}`;
  const sb = getSupabaseServer();
  if (sb) {
    try {
      // The subject keeps this counter apart from the AI quota; 012 allows only the kinds "render" and "ai_call".
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (sb as any).rpc("consume_quota", {
        p_subject: subject, p_kind: "ai_call", p_day_limit: max, p_month_limit: -1,
      });
      const row = (Array.isArray(data) ? data[0] : data) as { allowed: boolean } | undefined;
      if (!error && row) return row.allowed;
    } catch { /* fall back to memory */ }
  }
  const key = `${subject}|${new Date().toISOString().slice(0, 10)}`;
  if (memory.size > 5000) memory.clear();
  const used = memory.get(key) ?? 0;
  if (used >= max) return false;
  memory.set(key, used + 1);
  return true;
}

/**
 * POST /api/email/send — account emails requested by the browser after sign-up / password change.
 * Auth: `Authorization: Bearer` (authHeaders()). Client helper: shared/lib/accountEmail.ts.
 *
 * Body: { type: "welcome" | "password_reset_confirm", displayName?: string }
 * The recipient is always the caller's own confirmed address, never a value from the body.
 * Every other email is sent from server code through shared/lib/email.ts.
 */
export async function POST(req: NextRequest) {
  try {
    if (!isSameOrigin(req)) return reply({ error: "Forbidden" }, 403);

    const user = await getAuthenticatedUser(req);
    if (!user) return reply({ error: "Authentication required" }, 401);
    if (!user.email || !user.emailConfirmedAt) return reply({ error: "Confirmed email required" }, 403);

    const raw = await req.text();
    if (raw.length > MAX_BODY) return reply({ error: "Request too large" }, 413);
    let body: { type?: unknown; displayName?: unknown } | null;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply({ error: "Invalid JSON" }, 400);
    }

    const type = body?.type;
    if (!isAccountEmail(type)) return reply({ error: "Unknown email type" }, 400);
    if (!(await underDailyLimit(type, user.id))) return reply({ error: "Too many emails today" }, 429);

    const name = typeof body?.displayName === "string" ? body.displayName.trim().slice(0, MAX_NAME) : "";
    const result = await ACCOUNT_EMAILS[type].send(user.email, name || undefined);
    return reply({ success: result.success });
  } catch (err) {
    console.error("[Email API]", err);
    Sentry.captureException(err, { tags: { source: "email-api" } });
    return reply({ error: "Email request failed" }, 500);
  }
}
