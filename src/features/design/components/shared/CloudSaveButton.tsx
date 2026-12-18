"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { useAuthStore } from "@/features/auth/store";
import { saveActiveProject } from "../../projectSnapshot";
import { useDesignStore } from "../../store";
import { Cloud, CloudOff, Check, Loader2 } from "lucide-react";
import { useAuthReady } from "../../hooks/useAuthReady";
import { useProjectId } from "@/shared/hooks/useProjectId";
import { GUEST_SCOPE } from "@/shared/lib/projectScope";
import GuestSaveButton from "@/features/guest-project/components/GuestSaveButton";

/** Stored as the project name, so it stays English; translated on screen only. */
const DEFAULT_NAME = "Untitled Project";

/**
 * Cloud Save Button — shows in the design flow header.
 * Auto-saves to cloud every 60 seconds when user is authenticated.
 * Shows save status: saved, saving, unsaved, offline.
 */

type SaveStatus = "idle" | "saving" | "saved" | "error" | "offline";

export default function CloudSaveButton() {
  return useProjectId() === GUEST_SCOPE ? <GuestSaveButton /> : <AccountSaveButton />;
}

function AccountSaveButton() {
  const { isAuthenticated, userId } = useAuthStore();
  const designStore = useDesignStore();
  const t = useTranslations("cloudSave");
  const authReady = useAuthReady();

  const [status, setStatus] = useState<SaveStatus>("idle");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState(DEFAULT_NAME);
  const [showNameInput, setShowNameInput] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  // Load active project info from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem("modulca-active-project");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.id) setProjectId(parsed.id);
        if (parsed.name) setProjectName(parsed.name);
      }
    } catch { /* */ }
  }, []);

  const doSave = useCallback(async () => {
    if (!userId) return;

    setStatus("saving");

    try {
      // Single save path: snapshot (design + land + products) + active-project binding
      const result = await saveActiveProject(userId, projectName, projectId ?? undefined);

      if (result.ok) {
        setProjectId(result.value.id);
        setStatus("saved");
        setLastSaved(new Date());
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }

    // Reset status after 3s
    setTimeout(() => setStatus((s) => (s === "saved" || s === "error" ? "idle" : s)), 3000);
  }, [userId, projectId, projectName]);

  // Auto-save every 60 seconds when authenticated
  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    const interval = setInterval(() => {
      if (designStore.modules.length > 0) {
        doSave();
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [isAuthenticated, userId, doSave, designStore.modules.length]);

  // BUG-ST11: while the session is still loading, show nothing (not "Sign in to save")
  if (!isAuthenticated && !authReady) return null;

  // Not authenticated — show nothing or a subtle "sign in to save" hint
  if (!isAuthenticated) {
    return (
      <a
        href="/login"
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
        title={t("signInTitle")}
      >
        <CloudOff size={14} />
        <span className="hidden sm:inline">{t("signIn")}</span>
      </a>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      {/* Project name (click to edit) */}
      {showNameInput ? (
        <input
          type="text"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          onBlur={() => setShowNameInput(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setShowNameInput(false);
              doSave();
            }
          }}
          className="w-32 px-2 py-1 text-xs border border-gray-300 rounded focus:outline-none focus:border-brand-teal-500"
          autoFocus
        />
      ) : (
        <button
          onClick={() => setShowNameInput(true)}
          className="text-xs text-gray-500 hover:text-gray-700 transition-colors truncate max-w-[120px]"
          title={t("rename")}
        >
          {projectName === DEFAULT_NAME ? t("untitled") : projectName}
        </button>
      )}

      {/* Save button */}
      <button
        onClick={doSave}
        disabled={status === "saving"}
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
          status === "saved"
            ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
            : status === "saving"
            ? "bg-gray-100 text-gray-400 border border-gray-200"
            : status === "error"
            ? "bg-red-50 text-red-500 border border-red-200"
            : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 hover:border-gray-300"
        }`}
        title={lastSaved ? t("lastSaved", { time: lastSaved.toLocaleTimeString() }) : t("saveToCloud")}
      >
        {status === "saving" ? (
          <Loader2 size={13} className="animate-spin" />
        ) : status === "saved" ? (
          <Check size={13} />
        ) : (
          <Cloud size={13} />
        )}
        <span className="hidden sm:inline">
          {status === "saving"
            ? t("saving")
            : status === "saved"
            ? t("saved")
            : status === "error"
            ? t("error")
            : t("save")}
        </span>
      </button>
    </div>
  );
}
