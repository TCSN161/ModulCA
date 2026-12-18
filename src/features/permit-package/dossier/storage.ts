"use client";

/**
 * 5.24 — where the P2 dossier is kept, per project:
 *  - cloud project + Supabase → `projects.client_dossier` (migration 018; RLS = own projects only);
 *  - demo mode, local projects, or migration 018 not applied yet → localStorage `modulca-dossier:<id>`.
 */
import { getSupabase, isDemoMode } from "@/shared/lib/supabase";
import { isCloudProjectId } from "@/features/design/renderSync";
import { normalizeDossier, type P2Dossier } from "./types";

const LS_PREFIX = "modulca-dossier:";
export const dossierStorageKey = (projectId: string) => LS_PREFIX + projectId;
/** Postgres "undefined column": migration 018 not applied yet. */
const MISSING_COLUMN = "42703";

export type DossierSource = "cloud" | "local";

function readLocal(projectId: string): P2Dossier | null {
  try {
    const raw = localStorage.getItem(LS_PREFIX + projectId);
    return raw ? normalizeDossier(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocal(projectId: string, d: P2Dossier) {
  localStorage.setItem(LS_PREFIX + projectId, JSON.stringify(d));
}

const useCloud = (projectId: string) => !isDemoMode && isCloudProjectId(projectId) && !!getSupabase();

export async function loadDossier(projectId: string): Promise<{ dossier: P2Dossier | null; source: DossierSource }> {
  if (useCloud(projectId)) {
    const { data, error } = await getSupabase()!
      .from("projects")
      .select("client_dossier")
      .eq("id", projectId)
      .maybeSingle();
    if (!error) {
      const raw = (data as { client_dossier?: unknown } | null)?.client_dossier;
      return { dossier: raw ? normalizeDossier(raw) : readLocal(projectId), source: "cloud" };
    }
    if (error.code !== MISSING_COLUMN) throw error;
  }
  return { dossier: readLocal(projectId), source: "local" };
}

export async function saveDossier(projectId: string, d: P2Dossier): Promise<DossierSource> {
  const clean = { ...normalizeDossier(d), updatedAt: new Date().toISOString() };
  if (useCloud(projectId)) {
    const { error } = await getSupabase()!
      .from("projects")
      .update({ client_dossier: clean })
      .eq("id", projectId);
    if (!error) {
      // A local copy from before the migration is no longer needed (minimisation).
      try { localStorage.removeItem(LS_PREFIX + projectId); } catch { /* ignore */ }
      return "cloud";
    }
    if (error.code !== MISSING_COLUMN) throw error;
  }
  writeLocal(projectId, clean);
  return "local";
}
