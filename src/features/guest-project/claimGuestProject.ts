/**
 * Copy the visitor project into the signed-in account, once.
 *
 *  - always a new row: existing projects are never touched;
 *  - the row id is fixed in the browser before the first try, so a second try, a second tab
 *    or a lost answer end in the same row;
 *  - the browser copy is cleared only after the database returned the saved project.
 */
import { useAuthStore } from "@/features/auth/store";
import { getTierConfig } from "@/features/auth/types";
import {
  createProjectWithId,
  listProjects,
  loadProject,
  saveProject,
  type ProjectRecord,
} from "@/features/auth/projectService";
import { getProjectSnapshot, ACTIVE_PROJECT_KEY } from "@/features/design/projectSnapshot";
import { clearGuestStores, copyStoresToProject, switchProjectScope } from "@/features/design/switchProject";
import { clearPendingSelectedProducts } from "@/features/design/productSelection";
import { permitStorageKey } from "@/features/design/permits/storage";
import { dossierStorageKey } from "@/features/permit-package/dossier/storage";
import { fetchPlanProjects, planUiActive } from "@/features/plan-limits/client";
import { planBlockFromSaveError } from "@/features/plan-limits/errors";
import { GUEST_SCOPE, setProjectScope } from "@/shared/lib/projectScope";
import { isDemoMode } from "@/shared/lib/supabase";
import { hasGuestProject, patchGuestMeta, readGuestMeta, writeGuestMeta } from "./guestProject";

export type ClaimResult =
  | { status: "saved"; id: string; step: string }
  | { status: "limit"; max: number }
  | { status: "failed" }
  | { status: "none" };

let running: Promise<ClaimResult> | null = null;

/** Safe to call twice: calls made while one is running share its result. */
export function claimGuestProject(defaultName: string): Promise<ClaimResult> {
  running ??= claim(defaultName)
    .catch((err): ClaimResult => {
      console.warn("[guest-project] copy failed:", err);
      return { status: "failed" };
    })
    .finally(() => {
      running = null;
    });
  return running;
}

function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const uuid = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  return isDemoMode ? `local-${uuid}` : uuid;
}

/** The plan's limit when it is already reached, else null. Same count as the dashboard. */
async function reachedLimit(userId: string): Promise<number | null> {
  const plan = await fetchPlanProjects();
  if (planUiActive(plan)) return plan.canCreate ? null : plan.maxProjects;
  const max = getTierConfig(useAuthStore.getState().getEffectiveTier()).features.maxProjects;
  if (max === -1) return null;
  return (await listProjects(userId)).length >= max ? max : null;
}

async function claim(defaultName: string): Promise<ClaimResult> {
  const { userId, isAuthenticated } = useAuthStore.getState();
  if (!isAuthenticated || !userId) return { status: "failed" };
  if (!hasGuestProject()) return { status: "none" };

  switchProjectScope(GUEST_SCOPE);
  const data = getProjectSnapshot();
  const count = data.modules?.length ?? 0;
  if (count === 0) return { status: "failed" };

  const meta = readGuestMeta();
  const name = meta.name?.trim() || defaultName;
  let id = meta.cloudId ?? newId();

  if (meta.attempted) {
    // An earlier try may have saved the row without us hearing back
    const prior = await loadProject(userId, id);
    if (!prior.ok && prior.error.code !== "NOT_FOUND") return { status: "failed" };
    if (prior.ok && !prior.value.deleted_at && prior.value.updated_at === prior.value.created_at) {
      const again = await saveProject(userId, { id, name, data });
      return again.ok ? finish(again.value, count, userId) : { status: "failed" };
    }
    // Deleted, or changed since on another device: leave that one alone
    if (prior.ok) id = newId();
  }

  const max = await reachedLimit(userId);
  if (max !== null) return { status: "limit", max };

  for (let attempt = 0; attempt < 2; attempt++) {
    patchGuestMeta({ cloudId: id, attempted: true });
    const created = await createProjectWithId(userId, id, { name, data });
    if (created.ok) return finish(created.value, count, userId);
    if (planBlockFromSaveError(created.error) === "createBlocked") {
      return { status: "limit", max: getTierConfig(useAuthStore.getState().getEffectiveTier()).features.maxProjects };
    }
    // Another tab saved the same project a moment ago
    const existing = await loadProject(userId, id);
    if (existing.ok) return finish(existing.value, count, userId);
    // The id belongs to another account (two people, one browser): take a new one
    if (!/duplicate key/i.test(created.error.message)) break;
    id = newId();
  }
  return { status: "failed" };
}

/** The saved row is in hand: bind this browser to it, then clear the visitor copy. */
function finish(saved: ProjectRecord, count: number, userId: string): ClaimResult {
  if (!saved?.id || saved.data?.modules?.length !== count) return { status: "failed" };
  const id = saved.id;
  copyStoresToProject(id);
  clearPendingSelectedProducts(Date.now(), id);
  setProjectScope(id);
  moveKey(permitStorageKey(GUEST_SCOPE), permitStorageKey(id));
  moveKey(dossierStorageKey(GUEST_SCOPE), dossierStorageKey(id));
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, JSON.stringify({ id, name: saved.name }));
  } catch {
    /* the project is in the account either way */
  }
  const step = readGuestMeta().step ?? "design";
  clearGuestStores();
  writeGuestMeta({ claimedAs: id, claimedBy: userId });
  return { status: "saved", id, step };
}

/** Moved only if the new copy was written. */
function moveKey(from: string, to: string): void {
  try {
    const value = localStorage.getItem(from);
    if (value === null) return;
    localStorage.setItem(to, value);
    localStorage.removeItem(from);
  } catch {
    /* stays under the visitor key */
  }
}
