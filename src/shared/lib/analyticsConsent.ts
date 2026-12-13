/** The visitor's choice in the cookie banner. One place for the key, shared by Analytics and the funnel events. */
const CONSENT_KEY = "modulca-analytics-consent";

export type Consent = "granted" | "denied" | null;

export function getStoredConsent(): Consent {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null; // storage blocked = no consent
  }
}

export function storeConsent(c: "granted" | "denied"): void {
  try {
    localStorage.setItem(CONSENT_KEY, c);
  } catch { /* storage blocked: the banner asks again next time */ }
}
