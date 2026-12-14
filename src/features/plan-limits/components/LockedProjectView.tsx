"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuthStore } from "@/features/auth/store";
import { deleteProject, loadProject, type ProjectRecord } from "@/features/auth/projectService";
import { getTierConfig } from "@/features/auth/types";
import { useAuthReady } from "@/features/design/hooks/useAuthReady";
import { signRenderPaths } from "@/features/design/renderStorage";
import { getSupabase } from "@/shared/lib/supabase";
import { useModuleText } from "@/i18n/useModuleText";
import { buildLockedSummary, buildProjectExport, exportFileStem } from "../lockedSummary";
import { formatPlanDate, usePlanProjects } from "../usePlanProjects";
import { LockIcon, ProjectThumb } from "./ProjectThumb";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadImage(url: string, filename: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    downloadBlob(await res.blob(), filename);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

/**
 * Read-only view of a locked project (5.14): summary (modules, area, saved renders, plan), export (JSON summary,
 * print-to-PDF, renders) and delete. No editor link, no render, no duplicate. Reads are allowed on locked rows;
 * only writes are refused by the DB (017).
 */
export function LockedProjectView({ projectId }: { projectId: string }) {
  const t = useTranslations("plan");
  const locale = useLocale();
  const router = useRouter();
  const { typeName } = useModuleText();
  const authReady = useAuthReady();
  const userId = useAuthStore((s) => s.userId);
  const userTier = useAuthStore((s) => s.getEffectiveTier());
  const { plan } = usePlanProjects(authReady && !!userId);

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [signed, setSigned] = useState<Map<string, string>>(new Map());
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!userId || !projectId) {
      setState("missing");
      return;
    }
    let live = true;
    loadProject(userId, projectId).then((r) => {
      if (!live) return;
      if (r.ok) {
        setProject(r.value);
        setState("ready");
      } else setState("missing");
    });
    return () => {
      live = false;
    };
  }, [authReady, userId, projectId]);

  const summary = useMemo(() => (project ? buildLockedSummary(project) : null), [project]);

  useEffect(() => {
    const sb = getSupabase();
    const paths = summary?.renders.filter((r) => !r.imageUrl && r.storagePath).map((r) => r.storagePath as string) ?? [];
    if (!sb || paths.length === 0) return;
    let live = true;
    signRenderPaths(sb, paths).then((m) => live && setSigned(m));
    return () => {
      live = false;
    };
  }, [summary]);

  const item = plan?.projects.find((p) => p.id === projectId) ?? null;
  const tierKey = plan?.effectiveTier ?? userTier;
  const tierLabel = getTierConfig(tierKey as Parameters<typeof getTierConfig>[0]).label;
  const max = plan?.maxProjects ?? getTierConfig(userTier).features.maxProjects;
  const renders = (summary?.renders ?? []).map((r) => ({ ...r, url: r.imageUrl || (r.storagePath ? signed.get(r.storagePath) ?? "" : "") }));

  const handleDelete = async () => {
    if (!userId || deleting || !confirm(t("view.deleteConfirm"))) return;
    setDeleting(true);
    setDeleteError(false);
    const r = await deleteProject(userId, projectId);
    if (r.ok) router.push("/dashboard");
    else {
      setDeleteError(true);
      setDeleting(false);
    }
  };

  const exportJson = () => {
    if (!summary || !project) return;
    const body = buildProjectExport(summary, project.data as Record<string, unknown>);
    downloadBlob(new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }), `${exportFileStem(summary.name)}-summary.json`);
  };

  const exportRenders = async () => {
    const stem = summary ? exportFileStem(summary.name) : "project";
    for (const [i, r] of renders.entries()) {
      if (!r.url) continue;
      await downloadImage(r.url, `${stem}-render-${i + 1}.jpg`);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-brand-bone-100">
      <div className="max-w-2xl w-full mx-auto py-8 px-4 md:px-6">
        <Link href="/dashboard" className="text-xs font-semibold text-brand-olive-700 hover:text-brand-olive-900 print:hidden">
          {t("view.back")}
        </Link>

        {state === "loading" && (
          <div className="flex items-center justify-center py-16" aria-label={t("view.loading")}>
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-olive-700 border-t-transparent" />
          </div>
        )}

        {state === "missing" && (
          <p className="mt-8 rounded-[12px] bg-white border border-brand-bone-300/60 p-5 text-sm text-brand-gray">{t("view.notFound")}</p>
        )}

        {state === "ready" && summary && (
          <>
            <div className="mt-4 flex items-center gap-4">
              <ProjectThumb src={item?.thumbnail ?? project?.thumbnail ?? null} modules={summary.modules} locked size="h-20 w-20" />
              <div className="min-w-0">
                <p className="label-caps mb-1 inline-flex items-center gap-1">
                  <LockIcon className="w-3 h-3" />
                  {t("view.title")}
                </p>
                <h1 className="text-2xl font-bold text-brand-charcoal tracking-heading truncate">{summary.name}</h1>
              </div>
            </div>

            {/* Why it is locked + what to do */}
            <div className="mt-6 rounded-[12px] bg-amber-50 border border-amber-200 p-4" role="note">
              <p className="text-sm text-brand-charcoal">{t("locked.readOnlyNotice", { tier: tierLabel, max: Math.max(0, max) })}</p>
              <p className="mt-1 text-xs text-brand-gray">{t("locked.noEdit")}</p>
              <div className="mt-3 flex flex-wrap gap-2 print:hidden">
                <Link href="/dashboard/active-projects" className="text-xs font-bold text-white bg-brand-olive-700 hover:bg-brand-olive-800 rounded-lg px-3 py-1.5 transition-colors">
                  {t("locked.chooseActive")}
                </Link>
                <Link href="/pricing" className="text-xs font-bold text-amber-800 border border-amber-300 hover:bg-amber-100 rounded-lg px-3 py-1.5 transition-colors">
                  {t("locked.seePlans")}
                </Link>
              </div>
            </div>

            {/* Summary */}
            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                [t("view.modules"), String(summary.modules)],
                [t("view.area"), t("view.areaValue", { m2: summary.areaM2 })],
                [t("view.renders"), String(summary.renders.length)],
                [t("view.updated"), formatPlanDate(summary.updatedAt, locale) || "—"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-[12px] bg-brand-bone-200 p-4">
                  <dt className="text-[10px] font-bold text-brand-gray uppercase tracking-[0.05em]">{k}</dt>
                  <dd className="mt-1 text-lg font-bold text-brand-charcoal">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-brand-gray">
              {t("view.plan")}: {t("view.planValue", { tier: tierLabel, max: Math.max(0, max) })}
            </p>
            {summary.moduleTypes.length > 0 && (
              <p className="mt-1 text-xs text-brand-gray">
                {summary.moduleTypes.map((m) => `${m.count} × ${typeName(m.type)}`).join(" · ")}
              </p>
            )}

            {/* Renders */}
            <h2 className="mt-8 mb-3 text-base font-bold text-brand-charcoal">{t("view.renders")}</h2>
            {renders.length === 0 ? (
              <p className="text-xs text-brand-gray">{t("view.noRenders")}</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {renders.map((r, i) => (
                  <figure key={r.id} className="rounded-[12px] overflow-hidden bg-white border border-brand-bone-300/60">
                    {r.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.url} alt={r.label} className="aspect-[4/3] w-full object-cover" />
                    ) : (
                      <div className="aspect-[4/3] w-full bg-brand-bone-200 animate-pulse" />
                    )}
                    <figcaption className="flex items-center justify-between gap-2 p-2">
                      <span className="text-[11px] text-brand-gray truncate">{r.label || formatPlanDate(r.createdAt, locale)}</span>
                      {r.url && (
                        <button
                          onClick={() => downloadImage(r.url, `${exportFileStem(summary.name)}-render-${i + 1}.jpg`)}
                          className="text-[11px] font-semibold text-brand-olive-700 hover:text-brand-olive-900 print:hidden"
                        >
                          {t("view.downloadRender")}
                        </button>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}

            {/* Export + delete */}
            <div className="mt-8 rounded-[12px] bg-white border border-brand-bone-300/60 p-5 print:hidden">
              <h2 className="text-base font-bold text-brand-charcoal">{t("view.exportTitle")}</h2>
              <p className="mt-1 text-xs text-brand-gray">{t("export.locked")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={exportJson} className="text-xs font-semibold text-brand-olive-700 border border-brand-olive-300 hover:bg-brand-olive-50 rounded-lg px-3 py-1.5 transition-colors">
                  {t("view.exportJson")}
                </button>
                <button onClick={() => window.print()} className="text-xs font-semibold text-brand-olive-700 border border-brand-olive-300 hover:bg-brand-olive-50 rounded-lg px-3 py-1.5 transition-colors">
                  {t("view.exportPdf")}
                </button>
                {renders.some((r) => r.url) && (
                  <button onClick={exportRenders} className="text-xs font-semibold text-brand-olive-700 border border-brand-olive-300 hover:bg-brand-olive-50 rounded-lg px-3 py-1.5 transition-colors">
                    {t("view.exportRenders")}
                  </button>
                )}
              </div>
              <div className="mt-5 pt-4 border-t border-brand-bone-300/60">
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="text-xs font-semibold text-red-600 border border-red-200 hover:bg-red-50 rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50"
                >
                  {deleting ? t("view.deleting") : t("view.delete")}
                </button>
                {deleteError && <p role="alert" className="mt-2 text-xs text-red-600">{t("view.deleteFailed")}</p>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
