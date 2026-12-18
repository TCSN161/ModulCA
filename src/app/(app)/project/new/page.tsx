"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/features/auth/store";
import { saveProject } from "@/features/auth/projectService";
import { BUILDING_PRESETS } from "@/shared/types";
import { applyCells, applyTemplate } from "@/features/design/projectTemplate";
import { findUse } from "@/features/showcase/uses";
import { GUEST_START_PATH } from "@/features/guest-project/guestProject";
import { startDraftProject, hasDraftProject, switchProjectScope, copyStoresToProject } from "@/features/design/switchProject";
import { DRAFT_SCOPE } from "@/shared/lib/projectScope";
import { isPlanUiActive } from "@/features/plan-limits/client";
import { planBlockFromSaveError } from "@/features/plan-limits/errors";
import { PlanBlockedMessage } from "@/features/plan-limits/components/PlanBlockedNotice";
import { useLocale } from "next-intl";
import { uiLocale } from "@/features/design/rules/uiText";
import { ANNEX_ENTRY_TEXT } from "@/features/design/annex/annexEntryText";
import { PROJECT_LIMIT_FALLBACK } from "@/shared/i18n/quotaText";
import { useTranslations } from "next-intl";
import { useUiText } from "@/i18n/useUiText";

/**
 * New Project page — wrapped in Suspense because useSearchParams() needs it.
 * Supports URL params:
 *   ?name=MyHouse&preset=house-compact
 * for pre-filling from dashboard template clicks.
 */
function NewProjectForm() {
  const tx = useUiText();
  const tPreset = useTranslations("buildingPresets");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userId, canCreateProject, isAuthenticated, sessionChecked } = useAuthStore();

  // Pre-fill from URL params (arriving from dashboard template)
  const initialName = searchParams.get("name") || "";
  const initialPreset = searchParams.get("preset");
  // /uses/[slug] → same module types, in a row
  const use = findUse(searchParams.get("use"));

  const [name, setName] = useState(initialName);
  const [preset, setPreset] = useState<string | null>(
    initialPreset && BUILDING_PRESETS.some((p) => p.id === initialPreset) ? initialPreset : null
  );
  // 5.17: "Vreau o anexă" — create an empty project, then the annex entry (?start=annex)
  const [annex, setAnnex] = useState(searchParams.get("start") === "annex");
  const lang = uiLocale(useLocale());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitBlocked, setLimitBlocked] = useState(false);

  // If URL changes post-mount, keep in sync
  useEffect(() => {
    const n = searchParams.get("name");
    const p = searchParams.get("preset");
    if (n) setName(n);
    if (p && BUILDING_PRESETS.some((bp) => bp.id === p)) setPreset(p);
  }, [searchParams]);

  // An old sign-in cookie let a signed-out visitor through: annexes start without an account
  const annexLink = searchParams.get("start") === "annex";
  useEffect(() => {
    if (annexLink && sessionChecked && !isAuthenticated) router.replace(GUEST_START_PATH);
  }, [annexLink, sessionChecked, isAuthenticated, router]);

  const handleCreate = async () => {
    setError(null);
    setLimitBlocked(false);

    if (!name.trim()) {
      setError(tx("Please enter a project name."));
      return;
    }

    // Respect tier limits — prevents silent failure when user hits cap
    const permission = canCreateProject(lang);
    if (!permission.allowed) {
      // 5.15: with plan limits enforced, the translated text with the ways out
      if (await isPlanUiActive()) {
        setLimitBlocked(true);
        return;
      }
      setError(permission.reason || PROJECT_LIMIT_FALLBACK[lang]);
      return;
    }

    setCreating(true);

    try {
      // BUG-ST10: the template's modules + grid are saved (and applied) with the project
      // A template or blank project starts empty; without a template, keep the wizard's draft
      if (annex || preset || use || !hasDraftProject()) startDraftProject();
      else switchProjectScope(DRAFT_SCOPE);
      const data: Record<string, unknown> = {
        preset: (!annex && preset) || undefined,
        ...(annex
          ? {}
          : use && !preset
          ? applyCells(use.modules.map((m, col) => ({ row: 0, col, moduleType: m.type })))
          : applyTemplate(preset)),
      };
      const result = await saveProject(userId ?? "demo", { name: name.trim(), data });

      if (result.ok) {
        copyStoresToProject(result.value.id);
        try {
          localStorage.setItem(
            "modulca-active-project",
            JSON.stringify({ id: result.value.id, name: result.value.name })
          );
        } catch {
          /* non-critical: localStorage might be disabled */
        }
        router.push(annex ? `/project/${result.value.id}/choose?start=annex` : `/project/${result.value.id}/land`);
        return; // Don't reset creating — page is navigating
      }

      if (planBlockFromSaveError(result.error) === "createBlocked") {
        setLimitBlocked(true);
        return;
      }

      // Save failed — show concrete error instead of silently re-enabling button
      setError(
        result.error?.message ||
          tx("Could not create project. Please try again, or sign in if you haven't.")
      );
    } catch (err) {
      console.error("[NewProject] Failed to create:", err);
      setError(err instanceof Error ? err.message : tx("An unexpected error occurred."));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-lg">
        <Link
          href="/dashboard"
          className="mb-6 inline-flex items-center gap-1 text-sm text-gray-400 hover:text-brand-teal-800"
        >
          ← {tx("Back to Dashboard")}
        </Link>

        <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100">
          <h1 className="mb-1 text-xl font-bold text-brand-teal-800">{annex ? ANNEX_ENTRY_TEXT.cardTitle[lang] : tx("New Project")}</h1>
          <p className="mb-6 text-sm text-gray-500">
            {annex ? ANNEX_ENTRY_TEXT.newProjectText[lang] : tx("Name your project and optionally pick a starting template.")}
          </p>

          <div className="mb-5">
            <label
              htmlFor="project-name"
              className="mb-1 block text-xs font-medium text-gray-600"
            >
              {tx("Project Name")}
            </label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && name.trim() && !creating) handleCreate();
              }}
              placeholder={annex ? ANNEX_ENTRY_TEXT.newProjectPlaceholder[lang] : tx("My Modular Home")}
              autoFocus={!initialName}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-brand-teal-500 focus:ring-1 focus:ring-brand-teal-500"
            />
          </div>

          <button
            type="button"
            aria-pressed={annex}
            data-testid="new-project-annex"
            onClick={() => {
              setAnnex(!annex);
              if (!annex) setPreset(null);
            }}
            className={`mb-5 w-full rounded-lg border-2 px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
              annex ? "border-brand-amber-500 bg-brand-amber-50 text-brand-teal-800" : "border-gray-100 text-gray-700 hover:border-gray-200"
            }`}
          >
            🌲 {ANNEX_ENTRY_TEXT.newProjectOption[lang]}
          </button>

          <div className={`mb-6 ${annex ? "pointer-events-none opacity-40" : ""}`}>
            <span id="template-label" className="mb-2 block text-xs font-medium text-gray-600">
              {tx("Start from template (optional)")}
            </span>
            <div role="group" aria-labelledby="template-label" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BUILDING_PRESETS.map((bp) => (
                <button
                  key={bp.id}
                  type="button"
                  aria-label={`${tPreset(`${bp.id}.label`)}, ${bp.cells.length} ${tx("Modules").toLowerCase()}`}
                  aria-pressed={preset === bp.id}
                  data-testid={`template-${bp.id}`}
                  onClick={() => {
                    setPreset(preset === bp.id ? null : bp.id);
                    if (error) setError(null);
                  }}
                  className={`rounded-lg border-2 px-2 py-2 text-left transition-colors ${
                    preset === bp.id
                      ? "border-brand-amber-500 bg-brand-amber-50"
                      : "border-gray-100 hover:border-gray-200"
                  }`}
                >
                  <div className="text-xs font-semibold text-gray-700">{tPreset(`${bp.id}.label`)}</div>
                  <div className="text-[10px] text-gray-400">{bp.cells.length} {tx("modules")}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Error display — user sees concrete reason if save fails */}
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {limitBlocked && (
            <div className="mb-4">
              <PlanBlockedMessage block="createBlocked" />
            </div>
          )}

          <button
            onClick={handleCreate}
            disabled={!name.trim() || creating}
            className="w-full rounded-lg bg-brand-amber-500 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-amber-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {creating ? tx("Creating...") : tx("Create Project")}
          </button>
          {!name.trim() && (
            <p className="mt-2 text-center text-xs text-gray-500" data-testid="new-project-name-hint">
              {tx("Write a project name above to continue.")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function NewProjectPage() {
  const tx = useUiText();
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <div className="text-sm text-gray-400">{tx("Loading...")}</div>
        </div>
      }
    >
      <NewProjectForm />
    </Suspense>
  );
}
