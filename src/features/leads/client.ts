/** 6.05 — calls to the lead API. Never throws: the forms only need the outcome. */
import { authHeaders } from "@/shared/lib/authHeaders";
import type { LeadInput } from "./schema";

export type SendOutcome = "ok" | "manual" | "invalid" | "rate_limited" | "expired" | "unavailable";

async function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<SendOutcome> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
    const r = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; mode?: string };
    if (res.ok && r.ok) return r.mode === "manual" ? "manual" : "ok";
    return r.code === "invalid" || r.code === "rate_limited" || r.code === "expired" ? r.code : "unavailable";
  } catch {
    return "unavailable";
  }
}

export const sendLead = async (lead: LeadInput) => post("/api/leads", lead, await authHeaders());

export const sendSubscribe = (b: { email: string; consent: true; locale: string; source: "contact" | "quote" | "page"; website?: string }) =>
  post("/api/leads/subscribe", b);

export const sendSubscription = (token: string, action: "confirm" | "unsubscribe") => post("/api/leads/subscription", { token, action });
