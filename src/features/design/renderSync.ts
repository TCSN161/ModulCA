"use client";

/**
 * Store wiring for project render storage (session 5.11).
 * See renderStorage.ts for the format and the bucket rules.
 *
 *  - uploadRenderImage: new render → Storage, gets `storagePath`
 *  - uploadFullRenderImage: the same render at full size → `fullPath`
 *  - fullRenderUrl: link to the largest copy, for "Download full size"
 *  - migrateInlineRenders: lazy move of old data-URI renders, run before each cloud save
 *  - ensureRenderUrls: fills signed URLs for stored renders (auto, on store change)
 *  - deleteSavedRender: removes a render and its object (best effort)
 *
 * Demo mode or no session → every function is a no-op and renders stay inline.
 */

import { useDesignStore, type SavedRender } from "./store";
import { useAuthStore } from "@/features/auth/store";
import { getSupabase } from "@/shared/lib/supabase";
import { isBrowserOnlyProject } from "@/shared/lib/projectScope";
import { toFullJpegDataUrl } from "./components/render/renderImage";
import {
  buildRenderPath,
  extForDataUrl,
  isLegacyInlineRender,
  isRenderStorageAvailable,
  isStoredRender,
  needsSignedUrl,
  removeRenderObjects,
  safePathSegment,
  signRenderPaths,
  SIGNED_URL_TTL_S,
  uploadRenderDataUrl,
} from "./renderStorage";

/** Max legacy renders moved per save, so one auto-save never blocks for long. */
export const MIGRATE_BATCH = 12;
const SIGN_RETRY_MS = 60_000;

function storageClient() {
  const sb = getSupabase();
  return sb && isRenderStorageAvailable() ? sb : null;
}

/** Cloud-backed project id (not demo or a visitor project, not a localStorage project). */
export function isCloudProjectId(projectId: string | undefined | null): projectId is string {
  return !!projectId && !isBrowserOnlyProject(projectId) && projectId !== "new" && !projectId.startsWith("local-");
}

function patchRender(id: string, patch: Partial<SavedRender>) {
  useDesignStore.setState((s) => ({
    savedRenders: s.savedRenders.map((r) => (r.id === id ? { ...r, ...patch } : r)),
  }));
}

/**
 * Put a render's image (a data URI) in Storage. Returns the render with
 * `storagePath` set, or unchanged when storage can't be used (demo, no bucket…).
 * `imageUrl` keeps the data URI for display in this session; it is stripped
 * when the project / localStorage is written (toPersistedRender).
 */
export async function uploadRenderImage(render: SavedRender, userId: string, projectId: string): Promise<SavedRender> {
  const sb = storageClient();
  if (!sb || !userId || !isCloudProjectId(projectId) || !render.imageUrl.startsWith("data:")) return render;
  let path: string;
  try {
    path = buildRenderPath(userId, projectId, render.id, extForDataUrl(render.imageUrl));
  } catch {
    return render;
  }
  const res = await uploadRenderDataUrl(sb, path, render.imageUrl);
  return res.ok ? { ...render, storagePath: path } : render;
}

/**
 * Keep the original resolution too (next to the ≤1024 px preview), as
 * `{renderId}-full.jpg`. Only for a render already in Storage. Best effort:
 * on any failure the render is returned unchanged.
 */
export async function uploadFullRenderImage(
  sourceUrl: string,
  render: SavedRender,
  userId: string,
  projectId: string,
): Promise<SavedRender> {
  const sb = storageClient();
  if (!sb || !render.storagePath || !userId || !isCloudProjectId(projectId) || !sourceUrl) return render;
  try {
    const full = await toFullJpegDataUrl(sourceUrl);
    if (!full) return render;
    const path = buildRenderPath(userId, projectId, `${render.id}-full`, "jpg");
    const res = await uploadRenderDataUrl(sb, path, full);
    return res.ok ? { ...render, fullPath: path } : render;
  } catch {
    return render;
  }
}

/** A link to the largest stored copy of a render (full size, else the preview). */
export async function fullRenderUrl(render: SavedRender): Promise<string | null> {
  const path = render.fullPath || render.storagePath;
  const fallback = render.imageUrl || null;
  const sb = getSupabase();
  if (!path || !sb) return fallback;
  const urls = await signRenderPaths(sb, [path]);
  return urls.get(path) ?? fallback;
}

/**
 * Lazy migration: move up to `max` inline (data URI) renders of the current
 * store to Storage. Called before a cloud save, so the row written next holds
 * paths instead of base64. Returns how many were moved.
 */
export async function migrateInlineRenders(userId: string, projectId: string, max = MIGRATE_BATCH): Promise<number> {
  if (!storageClient() || !userId || !isCloudProjectId(projectId)) return 0;
  const legacy = useDesignStore.getState().savedRenders.filter(isLegacyInlineRender).slice(0, max);
  let moved = 0;
  for (const r of legacy) {
    const up = await uploadRenderImage(r, userId, projectId);
    if (!up.storagePath) {
      if (!isRenderStorageAvailable()) break;
      continue;
    }
    patchRender(r.id, { storagePath: up.storagePath });
    moved++;
  }
  return moved;
}

/* ── Signed URLs ──────────────────────────────────────────────────── */

let signing: Promise<void> | null = null;
const failedAt = new Map<string, number>();

/** Fill `imageUrl` with a signed URL for every stored render that lacks a fresh one. */
export function ensureRenderUrls(): Promise<void> {
  if (signing) return signing;
  signing = (async () => {
    try {
      const sb = storageClient();
      if (!sb) return;
      const now = Date.now();
      const todo = useDesignStore
        .getState()
        .savedRenders.filter((r) => needsSignedUrl(r, now))
        .map((r) => r.storagePath as string)
        .filter((p) => now - (failedAt.get(p) ?? 0) > SIGN_RETRY_MS);
      if (todo.length === 0) return;
      const urls = await signRenderPaths(sb, Array.from(new Set(todo)));
      const expiresAt = Date.now() + SIGNED_URL_TTL_S * 1000;
      for (const p of todo) if (!urls.has(p)) failedAt.set(p, Date.now());
      if (urls.size === 0) return;
      useDesignStore.setState((s) => ({
        savedRenders: s.savedRenders.map((r) => {
          const url = r.storagePath ? urls.get(r.storagePath) : undefined;
          return url && needsSignedUrl(r) ? { ...r, imageUrl: url, urlExpiresAt: expiresAt } : r;
        }),
      }));
    } finally {
      signing = null;
    }
  })();
  return signing;
}

/* ── Delete ───────────────────────────────────────────────────────── */

/** Remove a saved render from the project and (best effort) its Storage object. */
export async function deleteSavedRender(id: string): Promise<void> {
  const design = useDesignStore.getState();
  const render = design.savedRenders.find((r) => r.id === id);
  design.removeSavedRender(id);
  design.saveToLocalStorage();
  if (!render || !isStoredRender(render)) return;
  const { userId } = useAuthStore.getState();
  const sb = getSupabase();
  if (!sb || !userId) return;
  let ownPrefix: string;
  try {
    ownPrefix = `${safePathSegment(userId)}/`;
  } catch {
    return;
  }
  // Another render (e.g. a copied project) may still point to the same object.
  const others = useDesignStore.getState().savedRenders;
  const paths = [render.storagePath, render.fullPath].filter(
    (p): p is string =>
      !!p && p.startsWith(ownPrefix) && !others.some((r) => r.storagePath === p || r.fullPath === p),
  );
  if (paths.length > 0) await removeRenderObjects(sb, paths);
}

/* ── Auto: sign stored renders whenever the list changes ──────────── */

if (typeof window !== "undefined") {
  const kick = () => {
    if (useDesignStore.getState().savedRenders.some((r) => needsSignedUrl(r))) {
      queueMicrotask(() => void ensureRenderUrls());
    }
  };
  useDesignStore.subscribe((state, prev) => {
    if (state.savedRenders !== prev.savedRenders) kick();
  });
  useAuthStore.subscribe((state, prev) => {
    if (state.userId !== prev.userId && state.userId) {
      failedAt.clear();
      kick();
    }
  });
  kick();
}

/** Tests only. */
export function _resetRenderSync(): void {
  signing = null;
  failedAt.clear();
}
