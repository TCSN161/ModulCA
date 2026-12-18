"use client";

/**
 * Project snapshot — the ONE place that assembles / restores projects.data.
 * ────────────────────────────────────────────────────────────────────────
 * Replaces the 4 hand-built payloads that used to live in FinalizePage,
 * useSaveDesign, CloudSaveButton and CloudSyncProvider
 * (MCA-SPEC-EXPRESS-MODE-v1 §5, MAIN row). Express uses the same functions.
 *
 * Lives in features/design (not auth/projectService) so the persistence
 * service stays free of store imports.
 */

import { useDesignStore } from "./store";
import {
  getSelectedProducts,
  setSelectedProducts,
  parseSelectedProducts,
  hasPendingSelectedProducts,
  clearPendingSelectedProducts,
} from "./productSelection";
import { toPersistedRender } from "./renderStorage";
import { cleanViewerPrefs } from "./viewerPrefs";
import { copyStoresToProject } from "./switchProject";
import { isCloudProjectId, migrateInlineRenders } from "./renderSync";
import { useLandStore } from "@/features/land/store";
import { GUEST_SCOPE, getProjectScope } from "@/shared/lib/projectScope";
import { planBlockFromSaveError } from "@/features/plan-limits/errors";
import { usePlanBlockStore } from "@/features/plan-limits/blockStore";
import { landToProjectData, landFromProjectData } from "@/features/land/persistence";
import {
  saveProject,
  type ProjectDesignData,
  type ProjectRecord,
  type ProjectResult,
} from "@/features/auth/projectService";

export const ACTIVE_PROJECT_KEY = "modulca-active-project";

/** design store + land (BUG-X02) + selected products (BUG-X03) */
export function getProjectSnapshot(): ProjectDesignData {
  const d = useDesignStore.getState();
  return {
    modules: d.modules,
    finishLevel: d.finishLevel,
    styleDirection: d.styleDirection ?? undefined,
    styleDescription: d.styleDescription,
    stylePhoto: d.stylePhoto,
    moodboardPins: d.moodboardPins,
    // Stored renders go out as { storagePath, meta } with no image bytes (5.11)
    savedRenders: d.savedRenders.map(toPersistedRender),
    moduleFixtures: d.moduleFixtures as Record<string, unknown>,
    viewerPrefs: d.viewerPrefs,
    landBaseline: d.landBaseline,
    orientation: d.orientation,
    ...landToProjectData(useLandStore.getState().getSnapshot()),
    selectedProducts: getSelectedProducts(),
  };
}

/**
 * Inverse of getProjectSnapshot: hydrate design + land + products from projects.data.
 * BUG-ST06: products edited locally and not yet saved for `opts.projectId` are kept
 * (the cloud copy is older); the next auto-save sends them up.
 */
export function applyProjectSnapshot(
  data: Record<string, unknown>,
  opts: { projectId?: string } = {},
): void {
  const patch: Record<string, unknown> = {};
  if (Array.isArray(data.modules) && data.modules.length > 0) {
    patch.modules = data.modules;
    // Missing on projects saved before the land sync / orientation fix
    patch.landBaseline = data.landBaseline && typeof data.landBaseline === "object" ? data.landBaseline : null;
    patch.orientation = typeof data.orientation === "number" ? data.orientation : 1;
  }
  if (typeof data.finishLevel === "string") patch.finishLevel = data.finishLevel;
  if (typeof data.gridRotation === "number") patch.gridRotation = data.gridRotation;
  if (typeof data.styleDirection === "string") patch.styleDirection = data.styleDirection;
  if (typeof data.styleDescription === "string") patch.styleDescription = data.styleDescription;
  if (typeof data.stylePhoto === "string") patch.stylePhoto = data.stylePhoto;
  if (Array.isArray(data.moodboardPins)) patch.moodboardPins = data.moodboardPins;
  if (Array.isArray(data.savedRenders)) patch.savedRenders = data.savedRenders;
  if (data.moduleFixtures && typeof data.moduleFixtures === "object") patch.moduleFixtures = data.moduleFixtures;
  if (data.viewerPrefs) patch.viewerPrefs = cleanViewerPrefs(data.viewerPrefs);
  if (Object.keys(patch).length > 0) useDesignStore.setState(patch);

  useLandStore.getState().hydrate(landFromProjectData(data));
  if (Array.isArray(data.selectedProducts) && !hasPendingSelectedProducts(opts.projectId)) {
    setSelectedProducts(parseSelectedProducts(data.selectedProducts), { source: "cloud" });
  }
}

export interface ActiveProjectRef {
  id?: string;
  name?: string;
}

export function getActiveProject(): ActiveProjectRef {
  if (typeof window === "undefined") return {};
  // The saved ref is an account's project (maybe of someone who used this browser before)
  if (getProjectScope() === GUEST_SCOPE) return {};
  try {
    const raw = localStorage.getItem(ACTIVE_PROJECT_KEY);
    const p = raw ? JSON.parse(raw) : null;
    if (!p || typeof p !== "object") return {};
    return {
      id: typeof p.id === "string" ? p.id : undefined,
      name: typeof p.name === "string" ? p.name : undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Save the current snapshot and bind it as the active project.
 * `id` defaults to the active project (update); none → insert.
 */
export async function saveActiveProject(
  userId: string,
  name: string,
  id?: string,
): Promise<ProjectResult<ProjectRecord>> {
  // The visitor project has one way into an account: claimGuestProject
  if (getProjectScope() === GUEST_SCOPE) {
    return { ok: false, error: { code: "STORAGE_ERROR", message: "This project is kept only in this browser" } };
  }
  const startedAt = Date.now();
  const targetId = id ?? getActiveProject().id;
  // Lazy migration (5.11): old inline renders move to Storage before the row is written.
  if (isCloudProjectId(targetId)) {
    try {
      await migrateInlineRenders(userId, targetId);
    } catch {
      /* best effort: the row keeps the inline image */
    }
  }
  const result = await saveProject(userId, {
    id: targetId,
    name,
    data: getProjectSnapshot(),
  });
  // 5.15: every editor save passes here, so a plan refusal is reported once for all of them
  const planBlock = result.ok ? null : planBlockFromSaveError(result.error);
  if (planBlock) usePlanBlockStore.getState().report(planBlock, targetId || undefined);
  else if (result.ok && usePlanBlockStore.getState().block !== "renderBlocked") usePlanBlockStore.getState().clear();
  if (result.ok && typeof window !== "undefined") {
    // A newly created project gets its own local copy before we navigate to it
    if (result.value.id !== targetId) copyStoresToProject(result.value.id);
    // The saved project's marker, and the open one's when a copy was saved
    clearPendingSelectedProducts(startedAt, result.value.id);
    clearPendingSelectedProducts(startedAt);
    try {
      localStorage.setItem(
        ACTIVE_PROJECT_KEY,
        JSON.stringify({ id: result.value.id, name: result.value.name ?? name }),
      );
    } catch {
      /* non-fatal */
    }
  }
  return result;
}
