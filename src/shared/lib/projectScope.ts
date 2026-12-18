/**
 * Per-project localStorage keys for the design and land stores.
 * ───────────────────────────────────────────────────────────
 * `modulca-design` / `modulca-land` used to be global, so one project's data
 * showed up in another. Data now lives under `<key>:<projectId>`.
 *
 * Existing saved data is never moved or deleted: the old global key stays and
 * is read only by the project that owned it (the active project at the first
 * run of this code) and by the "demo" project.
 */

const OWNER_KEY = "modulca-legacy-owner";
const ACTIVE_KEY = "modulca-active-project";

/** Scratch scope for a project that has no id yet (wizard, express, templates) */
export const DRAFT_SCOPE = "draft";
export const DEMO_SCOPE = "demo";
/** A visitor's own project, before they have an account (see features/guest-project) */
export const GUEST_SCOPE = "guest";

/** Projects that live only in this browser and are never read from or written to the cloud. */
export const isBrowserOnlyProject = (id: string): boolean => id === DEMO_SCOPE || id === GUEST_SCOPE;

let current: string | null = null;

function activeProjectId(): string | null {
  try {
    const p = JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null");
    return typeof p?.id === "string" && p.id ? p.id : null;
  } catch {
    return null;
  }
}

/** Remember, once, which project the old global keys belong to */
function legacyOwner(): string {
  let owner = localStorage.getItem(OWNER_KEY);
  if (owner === null) {
    owner = activeProjectId() ?? DEMO_SCOPE;
    try {
      localStorage.setItem(OWNER_KEY, owner);
    } catch {
      /* private mode */
    }
  }
  return owner;
}

export function getProjectScope(): string {
  if (current) return current;
  if (typeof window === "undefined") return DEMO_SCOPE;
  const fromUrl = /\/project\/([^/?#]+)/.exec(window.location.pathname)?.[1];
  current = fromUrl && fromUrl !== "new" ? fromUrl : activeProjectId() ?? DEMO_SCOPE;
  return current;
}

export function setProjectScope(id: string): void {
  current = id;
}

export const scopedKey = (base: string, scope: string = getProjectScope()) => `${base}:${scope}`;

export function readScoped(base: string, scope: string = getProjectScope()): string | null {
  if (typeof window === "undefined") return null;
  try {
    const owner = legacyOwner();
    const own = localStorage.getItem(scopedKey(base, scope));
    if (own !== null) return own;
    return scope === owner || scope === DEMO_SCOPE ? localStorage.getItem(base) : null;
  } catch {
    return null;
  }
}

/** False when the write failed (quota, private mode) or there was nothing to write */
export function writeScoped(base: string, value: string | null, scope?: string): boolean {
  if (typeof window === "undefined" || value === null) return false;
  try {
    legacyOwner(); // fix the owner before the first scoped write
    localStorage.setItem(scopedKey(base, scope), value);
    return true;
  } catch {
    return false;
  }
}

export function removeScoped(base: string, scope?: string): void {
  try {
    localStorage.removeItem(scopedKey(base, scope));
  } catch {
    /* unavailable */
  }
}
