/**
 * Where to send someone after they sign in or sign up.
 *
 * The path comes from the address bar (?returnTo=…), so only a path on this
 * site is accepted: anything that could lead to another host is dropped.
 */
const STORE_KEY = "modulca-return-to";
const AUTH_PAGES = ["/login", "/register", "/reset-password", "/update-password", "/auth/", "/api/"];

export function safeReturnTo(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || /[\\\u0000-\u001f]/.test(value)) return null;
  const base = "https://site.invalid";
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  if (url.origin !== base || url.pathname.startsWith("//")) return null;
  if (AUTH_PAGES.some((p) => url.pathname.startsWith(p))) return null;
  return url.pathname + url.search;
}

/** ?returnTo= of the page now open in the browser. */
export function currentReturnTo(): string | null {
  return safeReturnTo(new URLSearchParams(window.location.search).get("returnTo"));
}

export function withReturnTo(path: string, returnTo: string | null): string {
  return returnTo ? `${path}?returnTo=${encodeURIComponent(returnTo)}` : path;
}

/** Google sign-in leaves the site: keep the path in this tab until /auth/callback. */
export function rememberReturnTo(returnTo: string | null): void {
  try {
    if (returnTo) sessionStorage.setItem(STORE_KEY, returnTo);
    else sessionStorage.removeItem(STORE_KEY);
  } catch { /* storage blocked: the dashboard is the fallback */ }
}

export function takeReturnTo(): string | null {
  try {
    const v = safeReturnTo(sessionStorage.getItem(STORE_KEY));
    sessionStorage.removeItem(STORE_KEY);
    return v;
  } catch {
    return null;
  }
}
