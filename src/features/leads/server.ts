/**
 * 6.05 — server side of the lead forms: guards, rate limit, storage, delivery.
 * A message counts as received when it is stored OR emailed to us. While migration 020 is
 * missing it goes by email only; when both fail the route says so and the form shows our address.
 */
import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { COMPANY } from "@/shared/config/company";
import { sendEmail } from "@/shared/lib/email";
import { getSupabaseServer } from "@/shared/lib/supabase-server";
import { getGuestSubject } from "@/shared/server/serverTier";
import { confirmSubscriptionEmail, teamLeadEmail, teamSubscribeEmail } from "./emails";
import { CONSENT_VERSION, type Lead } from "./schema";
import type { Locale } from "@/i18n/config";

const DAY = 86_400_000;
const MAX_BODY = 20_000;
const LEAD_RETENTION_DAYS = 365;
const PENDING_RETENTION_DAYS = 30;
const CONFIRM_VALID_DAYS = 7;
const CONFIRM_RESEND_MS = 10 * 60_000;

/** Per visitor. */
const BURST = { max: 5, windowMs: 10 * 60_000 };
const PER_DAY = 20;
/** All visitors: keeps room in the 100 emails / day of the free Resend plan for account emails. */
const EMAILS_PER_DAY = 40;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => getSupabaseServer() as any;

type DbError = { code?: string; message?: string } | null;
const isMissingTable = (e: DbError) => !!e && ["42P01", "PGRST205"].includes(e.code ?? "");

function report(err: unknown, action: string) {
  Sentry.captureException(err instanceof Error ? err : new Error((err as DbError)?.message ?? String(err)), { tags: { source: "leads", action } });
}

export const fail = (code: string, status: number) =>
  NextResponse.json({ ok: false, code }, { status, headers: { "Cache-Control": "no-store" } });

/** Same-site JSON only, small body. Returns the parsed body or the error response. */
export async function readBody(req: Request): Promise<{ body: unknown } | { error: NextResponse }> {
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
    let originHost = "";
    try { originHost = new URL(origin).host; } catch { /* "null" origin */ }
    if (originHost !== host) return { error: fail("forbidden", 403) };
  }
  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BODY) return { error: fail("too_large", 413) };
  try {
    return { body: JSON.parse(raw) };
  } catch {
    return { error: fail("invalid", 400) };
  }
}

/* ── rate limit ── */

const hits = new Map<string, number[]>();

/** Test-only. */
export const __resetLeadLimits = () => hits.clear();

export function memoryAllow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return false;
  hits.set(key, [...recent, now]);
  return true;
}

/** Daily cap in the database (012 counters); in memory per instance before migration 020. */
async function dailyAllow(subject: string, max: number): Promise<boolean> {
  const sb = db();
  if (sb) {
    const { data, error } = await sb.rpc("consume_quota", { p_subject: subject, p_kind: "lead", p_day_limit: max, p_month_limit: -1 });
    const r = (Array.isArray(data) ? data[0] : data) as { allowed: boolean } | undefined;
    if (!error && r) return r.allowed;
  }
  return memoryAllow(`day|${subject}`, max, DAY);
}

export async function allowRequest(req: Request): Promise<boolean> {
  const subject = getGuestSubject(req); // hashed IP, never the raw one
  return memoryAllow(`burst|${subject}`, BURST.max, BURST.windowMs) && dailyAllow(`lead:${subject}`, PER_DAY);
}

/* ── email ── */

async function deliver(mail: { to: string; subject: string; html: string; replyTo?: string }): Promise<boolean> {
  if (!(await dailyAllow("lead:emails", EMAILS_PER_DAY))) {
    report(new Error("lead emails: daily cap reached"), "email-cap");
    return false;
  }
  return !!(await sendEmail(mail)).success;
}

/* ── leads ── */

/** 12 months for messages, 30 days for subscriptions never confirmed. */
async function purgeOld(sb: ReturnType<typeof db>) {
  const before = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  await sb.from("leads").delete().lt("created_at", before(LEAD_RETENTION_DAYS));
  await sb.from("newsletter_subscribers").delete().eq("status", "pending").lt("consent_at", before(PENDING_RETENTION_DAYS));
}

export async function saveLead(lead: Lead, userId: string | null): Promise<boolean> {
  const sb = db();
  let stored = false;
  if (sb) {
    const { error } = await sb.from("leads").insert({
      kind: lead.kind,
      locale: lead.locale,
      name: "name" in lead ? lead.name : null,
      email: lead.email ?? null,
      phone: "phone" in lead ? lead.phone || null : null,
      topic: lead.kind === "contact" ? lead.topic : null,
      message: lead.message || null,
      page: lead.kind === "feedback" ? lead.page : null,
      project_id: "projectId" in lead ? lead.projectId ?? null : null,
      project_summary: "project" in lead ? lead.project : null,
      user_id: userId,
    });
    stored = !error;
    if (error && !isMissingTable(error)) report(error, "store");
    if (stored) await purgeOld(sb);
  }
  const emailed = await deliver({ to: COMPANY.contact.email, replyTo: lead.email, ...teamLeadEmail(lead, { stored }) });
  if (!emailed && stored) report(new Error("lead stored but the email to the team failed"), "email");
  return stored || emailed;
}

/* ── newsletter ── */

export type SubscribeResult = "confirm_sent" | "manual" | "unavailable";

/** Same answer for a new, a pending and a confirmed address: the form never tells who is on the list. */
export async function subscribe(email: string, locale: Locale, source: string): Promise<SubscribeResult> {
  const sb = db();
  if (sb) {
    const found = await sb.from("newsletter_subscribers").select("status, confirm_sent_at").eq("email", email).maybeSingle();
    if (!found.error) {
      const row = found.data as { status: string; confirm_sent_at: string | null } | null;
      if (row?.status === "confirmed") return "confirm_sent";
      if (row?.confirm_sent_at && Date.now() - Date.parse(row.confirm_sent_at) < CONFIRM_RESEND_MS) return "confirm_sent";
      const now = new Date().toISOString();
      const { data, error } = await sb
        .from("newsletter_subscribers")
        .upsert(
          { email, locale, source, status: "pending", consent_version: CONSENT_VERSION, consent_at: now, confirm_token: crypto.randomUUID(), confirm_sent_at: now },
          { onConflict: "email" },
        )
        .select("confirm_token, unsubscribe_token")
        .single();
      if (error) {
        report(error, "subscribe");
        return "unavailable";
      }
      if (await deliver({ to: email, ...confirmSubscriptionEmail(locale, data.confirm_token, data.unsubscribe_token) })) return "confirm_sent";
      await sb.from("newsletter_subscribers").update({ confirm_sent_at: null }).eq("email", email); // let the visitor retry now
      return "unavailable";
    }
    if (!isMissingTable(found.error)) {
      report(found.error, "subscribe");
      return "unavailable";
    }
  }
  const sent = await deliver({ to: COMPANY.contact.email, ...teamSubscribeEmail(email, locale, CONSENT_VERSION) });
  return sent ? "manual" : "unavailable";
}

export type SubscriptionResult = "confirmed" | "unsubscribed" | "expired" | "unavailable";

export async function changeSubscription(token: string, action: "confirm" | "unsubscribe"): Promise<SubscriptionResult> {
  const sb = db();
  if (!sb) return "unavailable";
  if (action === "unsubscribe") {
    const { error } = await sb.from("newsletter_subscribers").delete().eq("unsubscribe_token", token);
    if (error) report(error, "unsubscribe");
    return error ? "unavailable" : "unsubscribed"; // an unknown token is already off the list
  }
  const { data, error } = await sb
    .from("newsletter_subscribers")
    .select("id, status, consent_at")
    .eq("confirm_token", token)
    .maybeSingle();
  if (error) {
    report(error, "confirm");
    return "unavailable";
  }
  const row = data as { id: string; status: string; consent_at: string } | null;
  if (!row) return "expired";
  if (row.status === "confirmed") return "confirmed";
  if (Date.now() - Date.parse(row.consent_at) > CONFIRM_VALID_DAYS * DAY) return "expired";
  const upd = await sb.from("newsletter_subscribers").update({ status: "confirmed", confirmed_at: new Date().toISOString() }).eq("id", row.id);
  if (upd.error) report(upd.error, "confirm");
  return upd.error ? "unavailable" : "confirmed";
}
