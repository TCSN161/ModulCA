/** 6.05 — sends a funnel event: only after analytics consent, once per browser session, only its name. */
import { getStoredConsent } from "@/shared/lib/analyticsConsent";
import type { FunnelEvent } from "./steps";

export function trackFunnel(event: FunnelEvent): void {
  if (getStoredConsent() !== "granted") return;
  try {
    const key = `modulca-funnel:${event}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    return; // without the marker every page view would count as a visit
  }
  void fetch("/api/funnel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
    credentials: "omit",
    keepalive: true,
  }).catch(() => { /* a missing count never disturbs the visitor */ });
}
