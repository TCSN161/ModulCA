/**
 * The visitor's project: one project kept only in this browser, at /project/guest/…,
 * until the person makes an account. Separate from "demo", so the two never share data.
 *
 * No store imports here: the sign-in pages use this file and must stay light.
 * The copy into the account is in claimGuestProject.ts.
 */
import { GUEST_SCOPE, scopedKey } from "@/shared/lib/projectScope";

const META_KEY = "modulca-guest-project";
/** A sign-in this long after pressing "Create account" still saves without asking again. */
const INTENT_MS = 24 * 60 * 60 * 1000;

export const GUEST_START_PATH = `/project/${GUEST_SCOPE}/choose?start=annex`;
export const SAVE_PROJECT_PATH = "/save-project";

export interface GuestMeta {
  /** Id of the cloud row this project will get. Fixed before the first try, so a repeat cannot make a second row. */
  cloudId?: string;
  /** A copy was started; the row may exist even if no answer came back */
  attempted?: boolean;
  /** When the person asked to save it (chose "Create account" or "I have an account") */
  intentAt?: number;
  /** Step to return to */
  step?: string;
  /** Name written on the Finalize step */
  name?: string;
  /** The prompt was shown once by itself */
  prompted?: boolean;
  /** "Continue without an account" */
  declined?: boolean;
  /** The dashboard reminder was closed */
  reminderHidden?: boolean;
  /** Last project copied to an account: where /project/guest leads that person now */
  claimedAs?: string;
  claimedBy?: string;
}

export function readGuestMeta(): GuestMeta {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) ?? "{}");
    return m && typeof m === "object" && !Array.isArray(m) ? (m as GuestMeta) : {};
  } catch {
    return {};
  }
}

export function writeGuestMeta(meta: GuestMeta): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    /* storage blocked */
  }
}

export const patchGuestMeta = (patch: Partial<GuestMeta>) => writeGuestMeta({ ...readGuestMeta(), ...patch });

export const isGuestMetaKey = (key: string | null) => key === META_KEY;

/** True when this browser holds a visitor project with at least one module. */
export function hasGuestProject(): boolean {
  try {
    const d = JSON.parse(localStorage.getItem(scopedKey("modulca-design", GUEST_SCOPE)) ?? "null");
    return Array.isArray(d?.modules) && d.modules.length > 0;
  } catch {
    return false;
  }
}

/** "design" from /project/guest/design; null when the path is not in the visitor project. */
export function guestStep(path: string | null | undefined): string | null {
  return new RegExp(`^/project/${GUEST_SCOPE}/([a-z0-9-]+)`).exec(path ?? "")?.[1] ?? null;
}

/** The person wants this project in their account. Kept in localStorage: the confirmation email opens a new tab. */
export function rememberGuestIntent(step: string | null): void {
  patchGuestMeta({ intentAt: Date.now(), ...(step ? { step } : {}) });
}

export function hasGuestIntent(now = Date.now()): boolean {
  const at = readGuestMeta().intentAt;
  return typeof at === "number" && now - at < INTENT_MS;
}

/** Where a sign-in started from the visitor project goes: keep the wish across email / Google. */
export function noteGuestReturn(returnTo: string | null): void {
  const step = guestStep(returnTo);
  if (step && hasGuestProject()) rememberGuestIntent(step);
}

/**
 * Page to open after sign-in or sign-up. A visitor project in this browser leads to
 * the save page (which asks first, unless the person already said they want it saved);
 * any other page the person was heading to wins.
 */
export function afterSignIn(returnTo: string | null): string {
  const fromGuest = guestStep(returnTo) !== null;
  if (!hasGuestProject()) return fromGuest ? "/project/new?start=annex" : returnTo ?? "/dashboard";
  if (fromGuest) {
    noteGuestReturn(returnTo);
    return SAVE_PROJECT_PATH;
  }
  return returnTo && returnTo !== "/dashboard" ? returnTo : SAVE_PROJECT_PATH;
}
