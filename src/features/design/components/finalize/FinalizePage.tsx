"use client";

import { useEffect, useState, useCallback } from "react";
import { formatNumber } from "@/shared/lib/format";
import Link from "next/link";
import { useDesignStore, useDesignStats } from "../../store";
import { useAuthStore } from "@/features/auth/store";
import { isPlanUiActive } from "@/features/plan-limits/client";
import { usePlanBlockStore } from "@/features/plan-limits/blockStore";
import { isCloudProjectId } from "@/features/design/renderSync";
import { listProjectsSettled } from "@/features/auth/projectService";
import { computeProjectCost } from "../../projectCost";
import { getSelectedProducts, subscribeSelectedProducts, type SelectedProduct } from "../../productSelection";
import FinalizeProducts from "./FinalizeProducts";
import { saveActiveProject, getActiveProject } from "../../projectSnapshot";
import { MODULE_TYPES, FINISH_LEVELS } from "@/shared/types";
import DesignHeader from "../shared/DesignHeader";
import MobileStepFooter from "../shared/MobileStepFooter";
import { useProjectId } from "@/shared/hooks/useProjectId";
import FeatureGate from "@/shared/components/FeatureGate";
import QuoteRequest from "@/features/leads/components/QuoteRequest";
import P2PackageEntry from "@/features/permit-package/components/P2PackageEntry";

type ContactMode = null | "quote" | "consultation";

export default function FinalizePage() {
  const projectId = useProjectId();
  const modules = useDesignStore((s) => s.modules);
  const finishLevel = useDesignStore((s) => s.finishLevel);
  const styleDirection = useDesignStore((s) => s.styleDirection);
  // BUG-ST20: selector-derived stats (getStats() reads live state during hydration)
  const stats = useDesignStats();
  // BUG-ST08 / ST12: products in the summary and in the total (one cost function)
  const [selectedProducts, setSelectedProductsState] = useState<SelectedProduct[]>([]);
  useEffect(() => {
    setSelectedProductsState(getSelectedProducts());
    return subscribeSelectedProducts(() => setSelectedProductsState(getSelectedProducts()));
  }, []);
  const cost = computeProjectCost({ modules, finishLevel, selectedProducts });

  const { userId, isAuthenticated, canCreateProject } = useAuthStore();

  const [projectName, setProjectName] = useState("My Modular Home");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [projectCount, setProjectCount] = useState<number | null>(null);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [contactMode, setContactMode] = useState<ContactMode>(null);

  const finish = FINISH_LEVELS.find((f) => f.id === finishLevel) || FINISH_LEVELS[1];

  // Load existing project count
  useEffect(() => {
    (async () => {
      if (!userId) return;
      // BUG-ST08: same source as the dashboard (retry once on an early empty list)
      const projects = await listProjectsSettled(userId);
      setProjectCount(projects.length);
    })();
  }, [userId]);

  // Check if resuming an existing project
  useEffect(() => {
    try {
      const active = localStorage.getItem("modulca-active-project");
      if (active) {
        const parsed = JSON.parse(active);
        if (parsed?.name) setProjectName(parsed.name);
      }
    } catch { /* ignore */ }
  }, []);

  const handleSaveProject = useCallback(async () => {
    // Check tier limits
    const access = canCreateProject();
    if (!access.allowed) {
      // 5.15: with plan limits enforced, an existing project can still be saved (the database decides)
      // and a new one gets the translated message instead of the upgrade box.
      if (!(await isPlanUiActive())) {
        setShowUpgrade(true);
        return;
      }
      if (!isCloudProjectId(getActiveProject().id)) {
        usePlanBlockStore.getState().report("createBlocked");
        return;
      }
    }

    setSaving(true);

    // Single save path: snapshot (design + land + products) + active-project binding
    const existingId = getActiveProject().id;
    const result = await saveActiveProject(userId ?? "", projectName);

    if (result.ok) {
      setSaved(true);
      setProjectCount((c) => (existingId || c === null ? c : c + 1));
    }

    setSaving(false);
  }, [userId, projectName, canCreateProject]);

  // Module type summary
  const typeCounts: Record<string, number> = {};
  for (const m of modules) {
    typeCounts[m.moduleType] = (typeCounts[m.moduleType] || 0) + 1;
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header */}
      <DesignHeader activeStep={11} />

      {/* Main content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto py-8 md:py-12 px-4 md:px-6">
          {/* Success banner */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-100 mb-4">
              <svg className="w-10 h-10 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-brand-teal-800 mb-2">
              Your Design is Complete!
            </h1>
            <p className="text-gray-500 max-w-md mx-auto">
              You&apos;ve successfully designed your modular building. Review the summary below and save your project.
            </p>
          </div>

          {/* Project summary card */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
            <h2 className="text-lg font-semibold text-brand-teal-800 mb-4">Project Summary</h2>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Location</div>
                <div className="text-sm font-medium text-brand-teal-800">Demo Location</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Style</div>
                <div className="text-sm font-medium text-brand-teal-800 capitalize">{styleDirection || "Not selected"}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Finish Level</div>
                <div className="text-sm font-medium text-brand-teal-800">{finish.label}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Total Area</div>
                <div className="text-sm font-medium text-brand-teal-800" suppressHydrationWarning>{stats.totalArea}m² ({stats.usableArea}m² usable)</div>
              </div>
            </div>

            {/* Module breakdown */}
            <h3 className="text-sm font-semibold text-gray-700 mb-2" suppressHydrationWarning>Modules ({stats.totalModules})</h3>
            <div className="flex flex-wrap gap-2 mb-6">
              {Object.entries(typeCounts).map(([type, count]) => {
                const mt = MODULE_TYPES.find((m) => m.id === type);
                return (
                  <span
                    key={type}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white"
                    style={{ backgroundColor: mt?.color || "#888" }}
                  >
                    {mt?.label || type} x{count}
                  </span>
                );
              })}
            </div>

            {/* Investment Breakdown */}
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-brand-charcoal">Investment Breakdown</h3>
              <div className="h-8 w-8 rounded-[8px] bg-brand-bone-200 flex items-center justify-center">
                <svg className="w-4 h-4 text-brand-olive-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
                </svg>
              </div>
            </div>

            {/* Category breakdown cards */}
            <div className="space-y-3 mb-4">
              {(() => {
                const structuralCost = Math.round(stats.moduleCost * 0.64);
                const interiorCost = Math.round(stats.moduleCost * 0.22 + stats.wallUpgradeCost);
                const systemCost = Math.round(stats.moduleCost * 0.14);
                return (
                  <>
                    <div className="flex items-center justify-between rounded-[12px] bg-brand-bone-100 p-4">
                      <div>
                        <div className="text-sm font-semibold text-brand-charcoal">Structural Shell</div>
                        <div className="text-[11px] text-brand-gray">CLT Panels &amp; Insulation</div>
                      </div>
                      <span className="text-sm font-bold text-brand-charcoal" suppressHydrationWarning>&euro;{formatNumber(structuralCost)}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-[12px] bg-brand-bone-100 p-4">
                      <div>
                        <div className="text-sm font-semibold text-brand-charcoal">Interior Finishes</div>
                        <div className="text-[11px] text-brand-gray">{finish.label} &amp; Wall Details</div>
                      </div>
                      <span className="text-sm font-bold text-brand-charcoal" suppressHydrationWarning>&euro;{formatNumber(interiorCost)}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-[12px] bg-brand-bone-100 p-4">
                      <div>
                        <div className="text-sm font-semibold text-brand-charcoal">System Integration</div>
                        <div className="text-[11px] text-brand-gray">HVAC, Electrical &amp; Plumbing</div>
                      </div>
                      <span className="text-sm font-bold text-brand-charcoal" suppressHydrationWarning>&euro;{formatNumber(systemCost)}</span>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Discounts */}
            {stats.sharedWallDiscount > 0 && (
              <div className="flex justify-between text-sm text-emerald-600 mb-2 px-1">
                <span>Shared wall savings ({stats.sharedWalls} walls)</span>
                <span className="font-medium">-&euro;{formatNumber(stats.sharedWallDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm text-brand-gray mb-3 px-1">
              <span>Design fee (8%)</span>
              <span className="font-medium">&euro;{formatNumber(Math.round(stats.designFee))}</span>
            </div>

            {cost.productCost > 0 && (
              <div className="flex justify-between text-sm text-brand-gray mb-3 px-1">
                <span>Products ({cost.productLines.length})</span>
                <span className="font-medium">&euro;{formatNumber(Math.round(cost.productCost))}</span>
              </div>
            )}

            {/* Total */}
            <div className="border-t border-brand-bone-300/60 pt-3">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-[10px] font-bold text-brand-olive-500 uppercase tracking-[0.08em]">Estimated Total</div>
                  <span className="text-2xl font-bold text-brand-charcoal" suppressHydrationWarning>&euro;{formatNumber(Math.round(cost.grandTotal))}</span>
                </div>
                <span className="text-[10px] text-brand-gray">*Excluding land &amp; permits</span>
              </div>
            </div>
          </div>

          <FinalizeProducts lines={cost.productLines} total={cost.productCost} projectId={projectId} />

          {/* Save project */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
            <h2 className="text-lg font-semibold text-brand-teal-800 mb-4">
              {isAuthenticated ? "Save to Cloud" : "Save Your Project"}
            </h2>
            {!isAuthenticated && (
              <div className="mb-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                <Link href="/login" className="font-semibold underline">Log in</Link> to save your project to the cloud and access it from any device.
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <input
                type="text"
                value={projectName}
                onChange={(e) => { setProjectName(e.target.value); setSaved(false); }}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-amber-400"
                placeholder="Project name..."
              />
              <button
                onClick={handleSaveProject}
                disabled={saving || saved}
                className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  saved
                    ? "bg-emerald-100 text-emerald-700 cursor-default"
                    : saving
                    ? "bg-gray-200 text-gray-500 cursor-wait"
                    : "bg-brand-amber-500 text-white hover:bg-brand-amber-600"
                }`}
              >
                {saved ? "Saved!" : saving ? "Saving..." : "Save Project"}
              </button>
            </div>
            {isAuthenticated && (
              <p className="text-xs text-gray-400">
                {projectCount === null ? "--" : projectCount} project{projectCount !== 1 ? "s" : ""} saved
                {isAuthenticated && " — synced to cloud"}
              </p>
            )}
          </div>

          {/* Upgrade modal */}
          {showUpgrade && (
            <div className="bg-gradient-to-br from-brand-teal-800 to-brand-teal-700 rounded-xl shadow-lg p-6 mb-6 text-white">
              <h2 className="text-lg font-bold mb-2">Upgrade Your Plan</h2>
              <p className="text-sm text-brand-teal-200 mb-4">
                You&apos;ve reached your project limit. Upgrade to save more projects and unlock premium features.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div className="bg-white/10 rounded-lg p-4">
                  <div className="text-sm font-semibold mb-1">Explorer (Free)</div>
                  <ul className="text-xs text-brand-teal-200 space-y-1">
                    <li>- 1 saved project</li>
                    <li>- Basic AI renders</li>
                    <li>- PDF exports</li>
                  </ul>
                </div>
                <div className="bg-white/10 rounded-lg p-4 ring-2 ring-brand-amber-400">
                  <div className="text-sm font-semibold mb-1 text-brand-amber-400">Premium &mdash; &euro;19.99/mo</div>
                  <ul className="text-xs text-brand-teal-200 space-y-1">
                    <li>- 10 projects</li>
                    <li>- HD AI renders</li>
                    <li>- Priority support</li>
                    <li>- AI Consultant</li>
                  </ul>
                </div>
              </div>
              <div className="flex gap-3">
                <Link href="/pricing" className="px-5 py-2 rounded-lg bg-brand-amber-500 text-white text-sm font-semibold hover:bg-brand-amber-600 transition-colors">
                  Upgrade Now
                </Link>
                <button
                  onClick={() => setShowUpgrade(false)}
                  className="px-5 py-2 rounded-lg border border-white/30 text-sm hover:bg-white/10 transition-colors"
                >
                  Maybe Later
                </button>
              </div>
            </div>
          )}

          {/* Next steps */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-6">
            <h2 className="text-lg font-semibold text-brand-teal-800 mb-4">What&apos;s Next?</h2>
            <div className="mb-4 empty:hidden"><P2PackageEntry /></div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <FeatureGate requires="pdfPresentation" fallback={
                <div className="text-center p-4 rounded-lg bg-gray-50 border border-dashed border-gray-200">
                  <div className="text-2xl mb-2">🔒</div>
                  <div className="text-xs font-semibold text-gray-500 mb-1">PDF Presentation</div>
                  <div className="text-[10px] text-gray-400">Upgrade to Premium</div>
                </div>
              }>
                <Link href={`/project/${projectId}/presentation`} className="text-center p-4 rounded-lg bg-brand-amber-50 border border-brand-amber-200 hover:bg-brand-amber-100 transition-colors">
                  <div className="text-2xl mb-2">🎨</div>
                  <div className="text-xs font-semibold text-brand-amber-700 mb-1">Create Presentation</div>
                  <div className="text-[10px] text-gray-400">Generate a professional PDF deck</div>
                </Link>
              </FeatureGate>
              <button onClick={() => setContactMode("quote")} className="text-center p-4 rounded-lg bg-brand-teal-50 border border-brand-teal-200 hover:bg-brand-teal-100 transition-colors">
                <div className="text-2xl mb-2">📋</div>
                <div className="text-xs font-semibold text-brand-teal-700 mb-1">Request a Quote</div>
                <div className="text-[10px] text-gray-400">Get a detailed cost breakdown</div>
              </button>
              <button onClick={() => setContactMode("consultation")} className="text-center p-4 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors">
                <div className="text-2xl mb-2">📞</div>
                <div className="text-xs font-semibold text-blue-700 mb-1">Ask for a Call</div>
                <div className="text-[10px] text-gray-400">Talk to the ModulCA team</div>
              </button>
              <Link href={`/project/${projectId}/design`} className="text-center p-4 rounded-lg bg-gray-50 border border-gray-200 hover:bg-gray-100 transition-colors">
                <div className="text-2xl mb-2">🔄</div>
                <div className="text-xs font-semibold text-gray-700 mb-1">Revise Design</div>
                <div className="text-[10px] text-gray-400">Go back and make changes</div>
              </Link>
            </div>

            {/* Contact Form Modal */}
            {contactMode && (
              <div className="mt-6">
                {/* 6.05: really sent (POST /api/leads); key = a fresh form for each kind */}
                <QuoteRequest key={contactMode} kind={contactMode} />
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <Link
              href={`/project/${projectId}/products`}
              className="text-sm text-brand-teal-800 hover:text-brand-amber-500 transition-colors"
            >
              &larr; Back to Products
            </Link>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
              <Link
                href={`/project/${projectId}/presentation`}
                className="w-full sm:w-auto text-center px-6 py-3 rounded-lg bg-brand-amber-500 text-white text-sm font-semibold hover:bg-brand-amber-600 transition-colors"
              >
                Create Presentation &rarr;
              </Link>
              <Link
                href="/dashboard"
                className="w-full sm:w-auto text-center px-6 py-3 rounded-lg bg-brand-teal-800 text-white text-sm font-semibold hover:bg-brand-teal-700 transition-colors"
              >
                My Projects
              </Link>
            </div>
          </div>
        </div>
      </div>
      <MobileStepFooter activeStep={11} />
    </div>
  );
}
