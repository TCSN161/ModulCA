"use client";

import { useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import ToolsSidebar from "./ToolsSidebar";
import Inspector from "./Inspector";
import StepNav from "@/features/design/components/shared/StepNav";
import MobileStepFooter from "@/features/design/components/shared/MobileStepFooter";
import { useProjectId } from "@/shared/hooks/useProjectId";
import GardenPicker from "@/features/site-layout/components/GardenPicker";
import { useDesignStore } from "@/features/design/store";
import { useLandDesignSync } from "@/features/design/hooks/useLandDesignSync";
import { useUiText } from "@/i18n/useUiText";

function LoadingScene() {
  const tx = useUiText();
  return <div className="text-gray-400">{tx("Loading 3D scene...")}</div>;
}

const Scene3D = dynamic(() => import("./Scene3D"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-gray-100">
      <LoadingScene />
    </div>
  ),
});

export default function PreviewPage() {
  const tx = useUiText();
  const projectId = useProjectId();
  // Ensure design store is hydrated from localStorage before rendering 3D,
  // then fall back to grid if nothing was persisted.
  useLandDesignSync();
  const hasModules = useDesignStore((s) => s.modules.length > 0);

  const dispatchZoom = useCallback((delta: number) => {
    window.dispatchEvent(new CustomEvent("modulca-zoom", { detail: { delta } }));
  }, []);

  const dispatchReset = useCallback(() => {
    window.dispatchEvent(new CustomEvent("modulca-reset-view"));
  }, []);

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Top Nav */}
      <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl font-bold text-brand-teal-800">
            Modul<span className="text-brand-amber-500">CA</span>
          </span>
        </Link>
        <StepNav activeStep={3} />
        <div className="flex items-center gap-3">
          <Link
            href={`/project/${projectId}/style`}
            className="rounded-lg bg-brand-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-amber-600"
          >
            {tx("Choose Style")} →
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left — tools sidebar (desktop only) */}
        <div className="hidden md:block">
          <ToolsSidebar />
        </div>

        {/* Center — 3D scene */}
        <main className="flex-1 relative">
          <Scene3D />

          {/* 5.38: garden sketch around the modules */}
          <div className="absolute left-2 right-2 top-2 flex md:left-4 md:right-auto md:top-4">
            {hasModules && <GardenPicker />}
          </div>

          {/* Keyboard shortcuts hint (desktop only) */}
          <div className="hidden md:flex absolute bottom-4 left-4 items-center gap-3 rounded-lg bg-white/90 px-4 py-2 shadow-sm backdrop-blur-sm">
            {[
              { key: "G", label: "Move" },
              { key: "S", label: "Scale" },
              { key: "R", label: "Rotate" },
            ].map((s) => (
              <span key={s.key} className="flex items-center gap-1.5 text-xs text-gray-500">
                <kbd className="rounded border border-gray-300 bg-gray-50 px-1.5 py-0.5 text-[10px] font-mono font-bold text-gray-600">
                  {s.key}
                </kbd>
                {tx(s.label)}
              </span>
            ))}
          </div>

          {/* Zoom controls */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-xl bg-white/90 px-2 py-1.5 shadow-sm backdrop-blur-sm">
            <button
              onClick={() => dispatchZoom(-2)}
              className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
              title={tx("Zoom in")}
            >
              +
            </button>
            <button
              onClick={() => dispatchZoom(2)}
              className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
              title={tx("Zoom out")}
            >
              -
            </button>
            <div className="mx-1 h-5 w-px bg-gray-200" />
            <button
              onClick={dispatchReset}
              className="rounded-lg px-2 py-1.5 text-xs text-gray-500 hover:bg-gray-100"
              title={tx("Reset view")}
            >
              {tx("Reset")}
            </button>
          </div>
        </main>

        {/* Right — inspector (desktop only) */}
        <aside className="hidden md:block w-80 flex-shrink-0 border-l border-gray-200 bg-gray-50">
          <Inspector />
        </aside>
      </div>

      <MobileStepFooter activeStep={3} />
    </div>
  );
}
