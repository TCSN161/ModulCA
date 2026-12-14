"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useDesignStore, useDesignStats, type SavedRender } from "../../store";
import { useSaveDesign } from "../../hooks/useSaveDesign";
import { getStyleDirection } from "../../styles";
import { getPreset, fallbackPreset, presetText, FLOOR_MATERIALS, WALL_MATERIALS } from "../../layouts";
import { MODULE_TYPES } from "@/shared/types";
import StepNav from "../shared/StepNav";
import MobileStepFooter from "../shared/MobileStepFooter";

import type { LightingMode, CameraAngle, RenderMode, ViewMode, PromptTemplate, RenderResolution, AiEngine, RenderInputMode } from "./renderConstants";
import { AI_ENGINES, PROMPT_TEMPLATES, RENDER_RESOLUTIONS, STYLE_PINS } from "./renderConstants";
import { useLocale, useTranslations } from "next-intl";
import { useRenderEngine, readApiError } from "./useRenderEngine";
import { planBlockFromRender } from "@/features/plan-limits/errors";
import { useAutoPersistRender } from "./useAutoPersistRender";
import { authHeaders } from "@/shared/lib/authHeaders";
import RenderGallery from "./RenderGallery";
import SavedViewsPanel from "./SavedViewsPanel";
import RenderInputModeSelector from "./RenderInputModeSelector";
import RenderEngineBadge from "./RenderEngineBadge";
import RenderStatusBar from "./RenderStatusBar";
import CameraControls from "./CameraControls";
import { heightSpec } from "../../annex/moduleHeight";
import { EYE_HEIGHT, PRESET_FOCAL_MM, PRESET_LABELS, isGardenCamera, type CameraPreset } from "./cameraPresets";
import { gardenWords } from "./gardenView";
import { useSiteLayout } from "@/features/site-layout/useSiteLayout";
import { moduleWithHouseDoors } from "../../houseDoors";
import { buildViewPrompt, type RenderView } from "./viewPrompt";
import type { SceneCapture } from "./ViewportRig";
import { useAuthStore } from "@/features/auth/store";
import PublishButton from "@/features/gallery/components/PublishButton";
import { getTierConfig } from "@/features/auth/types";
import { useProjectId } from "@/shared/hooks/useProjectId";
import { useLandDesignSync } from "@/features/design/hooks/useLandDesignSync";
import { useProjectReady } from "../../hooks/useProjectReady";
import StepSkeleton from "../shared/StepSkeleton";
import { useUiText } from "@/i18n/useUiText";
import { useModuleText } from "@/i18n/useModuleText";
import { useMoney } from "@/i18n/useMoney";

// 5.34: the live preview has the 3D viewer's look (timber facade, 2.75 m pitch) for both views
const RenderHouseScene = dynamic(() => import("./RenderHouseScene"), { ssr: false });

export default function RenderPage() {
  const { eur } = useMoney();
  const tx = useUiText();
  const { typeName, roomLabel } = useModuleText();
  const lang = useLocale();
  const projectId = useProjectId();
  const tPlan = useTranslations("plan");
  const tDesign = useTranslations("design");
  // Granular selectors — each subscribes to one slice, avoiding whole-store re-renders
  const modules = useDesignStore((s) => s.modules);
  const selectedModule = useDesignStore((s) => s.selectedModule);
  const setSelectedModule = useDesignStore((s) => s.setSelectedModule);
  const styleDirection = useDesignStore((s) => s.styleDirection);
  const finishLevel = useDesignStore((s) => s.finishLevel);

  const { saved, handleSave } = useSaveDesign();
  const [chosenViewMode, setViewMode] = useState<ViewMode>("single");
  const [mobileSidebar, setMobileSidebar] = useState<"left" | "right" | null>(null);
  const [renderMode, setRenderMode] = useState<RenderMode>("template");
  const [lighting, setLighting] = useState<LightingMode>("daylight");
  const [camera, setCameraState] = useState<CameraAngle>("overview");
  // the garden is drawn around the whole house
  const viewMode: ViewMode = isGardenCamera(camera) ? "all" : chosenViewMode;
  // Lens, 35 mm equivalent; each preset brings its own default (5.03-A)
  const [focalMm, setFocalMm] = useState<number>(PRESET_FOCAL_MM.overview);
  const [eyeM, setEyeM] = useState(EYE_HEIGHT);
  const setCamera = useCallback((c: CameraPreset) => {
    setCameraState(c);
    setEyeM(EYE_HEIGHT);
    setFocalMm(PRESET_FOCAL_MM[c]);
    // 1.08: the garden view needs a sketch; the choice is the one of the Preview step
    const d = useDesignStore.getState();
    if (isGardenCamera(c) && !d.viewerPrefs.garden) d.setGarden("natural");
  }, []);
  const garden = useSiteLayout();
  const [atmosphere, setAtmosphere] = useState({ naturalLight: true, plants: true, people: false });
  const [renderedImage, setRenderedImage] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [savedPins, setSavedPins] = useState<Set<string>>(new Set());
  const [aiPrompt, setAiPrompt] = useState("");
  const [promptTemplate, setPromptTemplate] = useState<PromptTemplate>("magazine");
  const [renderResolution, setRenderResolution] = useState<RenderResolution>("standard");
  const [includePeople, setIncludePeople] = useState(false);
  const [includePlants, setIncludePlants] = useState(false);
  const [aiEngine, setAiEngine] = useState<AiEngine>("auto");
  // 5.03-A: "Randează ce vezi" (the 3D frame) is the default AI input
  const [inputMode, setInputMode] = useState<RenderInputMode>("scene");
  const [uploadImage, setUploadImage] = useState<string | null>(null);
  const captureRef = useRef<(() => string | null) | null>(null);
  const depthCaptureRef = useRef<(() => string | null) | null>(null);

  const {
    aiImageUrl,
    aiLoading,
    aiError,
    aiErrorInfo,
    aiElapsed,
    aiUsedEngine,
    aiEngineMeta,
    handleGenerateAiRender: generateAiRender,
    resetAiImage,
  } = useRenderEngine({ projectId, aiEngine, renderResolution, inputMode, captureRef, depthCaptureRef, uploadImage });
  const savedRenders = useDesignStore((s) => s.savedRenders);
  const [shownSavedId, setShownSavedId] = useState<string | null>(null);

  // Tier-based render limits
  const userTier = useAuthStore((s) => s.getEffectiveTier());
  const tierConfig = useMemo(() => getTierConfig(userTier), [userTier]);
  const maxRendersPerMonth = tierConfig.features.aiRendersPerMonth;
  const tierResolution = tierConfig.features.renderResolution;
  /** Check if a resolution is locked for the current tier */
  const isResLocked = useCallback((res: string) => {
    if (tierResolution === "4k") return false;
    if (tierResolution === "hd") return false;
    // SD tier: only draft + standard allowed
    if (tierResolution === "sd" && res === "high") return true;
    return false;
  }, [tierResolution]);

  // Monthly render quota — server-side via auth store (Supabase + localStorage fallback)
  const monthlyRenderCount = useAuthStore((s) => s.monthlyRenderCount);
  // BUG-ST20: a selector, not getState(), so hydration sees the server snapshot
  const canRender = useAuthStore((s) => s.canUseMonthlyRender().allowed);
  const atRenderLimit = !canRender;
  const incrementMonthlyRenders = useAuthStore((s) => s.incrementMonthlyRenders);
  // 1.10: "Share with Friends" only where the Web Share API exists. Before, browsers without it (desktop
  // Firefox, embedded browsers) silently copied the private project URL to the clipboard on this click.
  const [canWebShare, setCanWebShare] = useState(false);
  useEffect(() => setCanWebShare(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);

  const handleGenerateAiRender = useCallback(async () => {
    if (atRenderLimit) return;
    // BUG-ST04: count only renders that produced an image (the server refunds failures)
    if (await generateAiRender(aiPrompt)) incrementMonthlyRenders();
  }, [generateAiRender, aiPrompt, atRenderLimit, incrementMonthlyRenders]);

  // BUG-ST02: after a 503, offer "Try again" only once Retry-After has passed
  const [retryWait, setRetryWait] = useState(0);
  useEffect(() => {
    const wait = aiErrorInfo?.status === 503 ? aiErrorInfo.retryAfterSec ?? 0 : 0;
    setRetryWait(wait);
    if (wait <= 0) return;
    const id = setInterval(() => setRetryWait((w) => (w <= 1 ? (clearInterval(id), 0) : w - 1)), 1000);
    return () => clearInterval(id);
  }, [aiErrorInfo]);
  const quotaError = aiErrorInfo?.status === 429;

  // Both views (Single Module and All Modules) register RGB + depth capture of their live camera
  const handleSceneReady = useCallback((capture: SceneCapture) => {
    captureRef.current = capture.rgb;
    depthCaptureRef.current = capture.depth;
  }, []);

  // Until the new view's canvas registers, never send the previous view's frame
  useEffect(() => {
    captureRef.current = null;
    depthCaptureRef.current = null;
  }, [viewMode]);


  // Engines that can serve the chosen input; reset a choice that no longer fits
  const engineKeys = useMemo(
    () => (Object.keys(AI_ENGINES) as AiEngine[]).filter((k) =>
      AI_ENGINES[k].capabilities.includes(inputMode === "text" ? "text2img" : "img2img")),
    [inputMode],
  );
  useEffect(() => {
    if (!engineKeys.includes(aiEngine)) setAiEngine("auto");
  }, [engineKeys, aiEngine]);

  // Hydrate from localStorage first (preserves furnitureOverrides from Step 6),
  // then fall back to land store if localStorage had nothing.
  useLandDesignSync();
  const projectReady = useProjectReady(); // 1.10: no "No modules" flash

  useEffect(() => {
    if (modules.length > 0 && !selectedModule) {
      setSelectedModule({ row: modules[0].row, col: modules[0].col });
    }
  }, [modules, selectedModule, setSelectedModule]);

  // Reset rendered image when settings change
  useEffect(() => {
    setRenderedImage(null);
  }, [lighting, camera, focalMm, eyeM, selectedModule, garden]);

  const currentMod = useMemo(
    () => (selectedModule
      ? modules.find((m) => m.row === selectedModule.row && m.col === selectedModule.col) ?? null
      : null),
    [selectedModule, modules],
  );

  const previewModules = useMemo(
    () => (viewMode === "all" ? modules : currentMod ? [moduleWithHouseDoors(modules, currentMod)] : []),
    [viewMode, modules, currentMod],
  );

  const style = useMemo(
    () => (styleDirection ? getStyleDirection(styleDirection) : null),
    [styleDirection],
  );
  const preset = useMemo(
    () => (currentMod
      ? getPreset(currentMod.moduleType, currentMod.layoutPreset)
        || fallbackPreset(currentMod.moduleType)
      : null),
    [currentMod],
  );
  const moduleType = useMemo(
    () => (currentMod ? MODULE_TYPES.find((mt) => mt.id === currentMod.moduleType) : null),
    [currentMod],
  );
  const floorMat = useMemo(
    () => (currentMod ? FLOOR_MATERIALS.find((f) => f.id === currentMod.floorFinish) : null),
    [currentMod],
  );
  const wallMat = useMemo(
    () => (currentMod ? WALL_MATERIALS.find((w) => w.id === currentMod.wallColor) : null),
    [currentMod],
  );
  // BUG-ST20: selector-derived stats (getStats() reads live state during hydration)
  const stats = useDesignStats();

  // BUG-ST36: the SavedRender for the image on screen (metadata of that image, not the current UI choice)
  const makeAiRender = useCallback((imageUrl: string): SavedRender => {
    const usedMode = aiEngineMeta?.inputMode ?? inputMode;
    const styleName = style?.label || "Modern";
    const moduleName = currentMod?.label || "Module";
    const modeLabel = usedMode === "scene" ? "3D scene conversion" : usedMode === "upload" ? "photo conversion" : "AI text-to-image";
    const engineName = aiEngineMeta?.engine || "AI";
    const resLabel = RENDER_RESOLUTIONS[renderResolution]?.label || "Standard";
    const description = [
      `${styleName} interior design visualization of ${moduleName}.`,
      `Generated via ${modeLabel} using ${engineName} engine at ${resLabel} resolution.`,
      aiPrompt ? `Style prompt: "${aiPrompt.slice(0, 150)}${aiPrompt.length > 150 ? "..." : ""}"` : "",
    ].filter(Boolean).join(" ");
    return {
      id: `render-${Date.now()}`,
      imageUrl,
      label: `${moduleName} — ${styleName} AI Render`,
      engine: engineName,
      moduleType: currentMod?.moduleType || "unknown",
      createdAt: new Date().toISOString(),
      description,
      prompt: aiPrompt,
      mode: usedMode === "text" ? "text2img" : "img2img",
      baseSource: usedMode === "text" ? undefined : usedMode,
      fallbackFrom: aiEngineMeta?.fallbackFrom.length ? aiEngineMeta.fallbackFrom : undefined,
      resolution: resLabel,
      view: usedMode === "scene" ? { camera, focalMm, viewMode } : undefined,
    };
  }, [aiEngineMeta, inputMode, style, currentMod, renderResolution, aiPrompt, camera, focalMm, viewMode]);
  // Wait for the engine meta so the saved render names the right engine
  const { status: autoSave, retry: retryAutoSave } = useAutoPersistRender(
    aiImageUrl && aiEngineMeta ? aiImageUrl : null,
    makeAiRender,
    projectId,
  );
  const shownSaved = useMemo(
    () => (shownSavedId ? savedRenders.find((r) => r.id === shownSavedId) ?? null : null),
    [shownSavedId, savedRenders],
  );

  const pins = useMemo(
    () => STYLE_PINS[styleDirection || "scandinavian"] || STYLE_PINS.scandinavian,
    [styleDirection],
  );

  // Build default AI prompt from module data
  useEffect(() => {
    if (promptTemplate === "custom") return; // Don't overwrite custom prompts
    const styleName = styleDirection ? (getStyleDirection(styleDirection)?.label || styleDirection) : "modern";
    const templateSuffix = PROMPT_TEMPLATES[promptTemplate].suffix;

    // 5.03-A / bake-off §4.2: Image → Image prompts describe the picture first
    if (inputMode !== "text") {
      const labelOf = (t: string) => MODULE_TYPES.find((mt) => mt.id === t)?.label || t;
      const view: RenderView = inputMode === "upload" ? "upload" : camera;
      const inGarden = view !== "upload" && isGardenCamera(view);
      const extras: string[] = [];
      if (includePeople) extras.push(inGarden ? "people in the garden" : "people living in the space");
      if (includePlants) extras.push(inGarden ? "lush greenery" : "indoor plants, greenery");
      const finishes: string[] = [];
      if (currentMod && view === "interior") {
        const floor = FLOOR_MATERIALS.find((f) => f.id === currentMod.floorFinish)?.label;
        const wall = WALL_MATERIALS.find((w) => w.id === currentMod.wallColor)?.label;
        if (floor) finishes.push(`${floor} flooring`);
        if (wall) finishes.push(`${wall} walls`);
      }
      const shown = viewMode === "all" ? modules : currentMod ? [currentMod] : [];
      setAiPrompt(buildViewPrompt({
        view,
        moduleLabels: shown.map((m) => labelOf(m.moduleType)),
        roomLabel: currentMod ? labelOf(currentMod.moduleType) : undefined,
        styleName,
        lighting,
        finishes,
        extras,
        templateSuffix,
        raised: eyeM > 2.2,
        garden: inGarden && garden ? gardenWords(garden) : undefined,
      }));
      return;
    }

    if (viewMode === "all") {
      const moduleLabels = modules.map((m) => {
        const mt = MODULE_TYPES.find((t) => t.id === m.moduleType);
        return mt?.label || m.moduleType;
      });
      const uniqueLabels = [...new Set(moduleLabels)];
      const extras: string[] = [];
      if (includePeople) extras.push("people living in the space, lifestyle photography");
      if (includePlants) extras.push("indoor plants, greenery, biophilic design");
      setAiPrompt(
        `Photorealistic exterior and interior render of a modern modular building with ${uniqueLabels.join(", ")} modules, ${styleName} design style, ${lighting} lighting, professional architectural photography, interior design magazine, 8k, photorealistic, soft natural lighting${extras.length ? ", " + extras.join(", ") : ""}${templateSuffix ? ", " + templateSuffix : ""}`
      );
      return;
    }
    if (!currentMod) return;
    const modLabel = MODULE_TYPES.find((mt) => mt.id === currentMod.moduleType)?.label || currentMod.moduleType;
    const floor = FLOOR_MATERIALS.find((f) => f.id === currentMod.floorFinish)?.label || currentMod.floorFinish;
    const wall = WALL_MATERIALS.find((w) => w.id === currentMod.wallColor)?.label || currentMod.wallColor;

    // Describe wall features (windows, doors)
    const wallFeatures: string[] = [];
    const wc = currentMod.wallConfigs;
    if (wc) {
      const sides = ["north", "south", "east", "west"] as const;
      const windowCount = sides.filter((s) => wc[s] === "window").length;
      const doorCount = sides.filter((s) => wc[s] === "door").length;
      if (windowCount > 0) wallFeatures.push(`${windowCount} large window${windowCount > 1 ? "s" : ""} with natural light`);
      if (doorCount > 0) wallFeatures.push(`${doorCount} door${doorCount > 1 ? "s" : ""}`);
    }

    // Describe furniture from layout preset
    const furnitureDesc = preset?.furniture.map((f) => f.label).join(", ") || "";

    // People and plants toggles
    const extras: string[] = [];
    if (includePeople) extras.push("people living in the space, lifestyle photography");
    if (includePlants) extras.push("indoor plants, greenery, biophilic design");

    const parts = [
      `Photorealistic interior render of a modern ${modLabel}`,
      `${styleName} design style`,
      `${lighting} lighting`,
      `${floor} flooring`,
      `${wall} walls`,
      wallFeatures.length ? wallFeatures.join(", ") : "",
      furnitureDesc ? `furnished with ${furnitureDesc}` : "",
      ...extras,
      "professional architectural photography, interior design magazine, 8k, photorealistic, soft natural lighting",
      templateSuffix,
    ].filter(Boolean);

    setAiPrompt(parts.join(", "));
  }, [currentMod, styleDirection, lighting, viewMode, modules, promptTemplate, includePeople, includePlants, preset, inputMode, camera, eyeM, garden]);

  // Reset AI image when prompt changes
  useEffect(() => {
    resetAiImage();
  }, [aiPrompt, resetAiImage]);

  const handleGenerateRender = useCallback(() => {
    setIsRendering(true);
    // Give Three.js a moment to render the frame
    setTimeout(() => {
      const img = captureRef.current?.();
      if (img) setRenderedImage(img);
      setIsRendering(false);
    }, 500);
  }, []);

  const handleTogglePin = useCallback((label: string) => {
    setSavedPins((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  }, []);

  // in AI mode the live 3D view is the input, so the finished 3D image does not cover it
  const templateImage = renderMode === "ai" ? null : renderedImage;

  if (!projectReady) return <StepSkeleton />;

  if (modules.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500">{tx("No modules configured yet.")}</p>
          <Link href={`/project/${projectId}/land`} className="mt-4 inline-block rounded-lg bg-brand-amber-500 px-4 py-2 text-sm font-semibold text-white">
            {tx("Go to Step 1")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Top Nav */}
      <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-3 md:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl font-bold text-brand-teal-800">
            Modul<span className="text-brand-amber-500">CA</span>
          </span>
        </Link>
        <StepNav activeStep={7} />
        <button onClick={handleSave} className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors ${saved ? "bg-green-600" : "bg-brand-teal-800 hover:bg-brand-teal-700"}`}>{saved ? tx("Saved!") : tx("Save")}</button>
      </header>

      {/* Module selector bar */}
      <div className="flex items-center gap-2 border-b border-gray-200 bg-white px-3 md:px-6 py-3 overflow-x-auto">
        {modules.map((mod) => {
          const mt = MODULE_TYPES.find((m) => m.id === mod.moduleType);
          const isActive = selectedModule?.row === mod.row && selectedModule?.col === mod.col;
          return (
            <button key={`${mod.row}-${mod.col}`} onClick={() => setSelectedModule({ row: mod.row, col: mod.col })}
              className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-sm whitespace-nowrap transition-all ${isActive ? "border-brand-amber-500 bg-brand-amber-50" : "border-gray-100 bg-white hover:border-gray-200"}`}>
              <div className="h-4 w-4 rounded" style={{ backgroundColor: mt?.color || "#888" }} />
              <span className={isActive ? "font-semibold text-brand-teal-800" : "text-gray-600"}>{roomLabel(mod.moduleType, mod.label)}</span>
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/project/${projectId}/visualize`} className="text-sm text-gray-500 hover:text-brand-teal-800">← {tx("Back to Visualize")}</Link>
          <Link href={`/project/${projectId}/technical`} className="rounded-lg bg-brand-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-amber-600">{tx("Technical Drawings")} →</Link>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Left Sidebar */}
        <aside className="hidden md:block w-64 flex-shrink-0 border-r border-gray-200 bg-white overflow-y-auto p-4">
          <h3 className="mb-4 text-xs font-bold text-gray-500 uppercase tracking-wider">{tx("Render Settings")}</h3>

          {/* Render mode */}
          <div className="mb-5">
            <label className="mb-2 block text-[10px] font-bold text-gray-400 uppercase">{tx("Mode")}</label>
            <div className="flex rounded-lg border border-gray-200 overflow-hidden">
              <button onClick={() => setRenderMode("template")}
                className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${renderMode === "template" ? "bg-brand-amber-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
                {tx("3D Render")}
              </button>
              <button onClick={() => setRenderMode("ai")}
                className={`flex-1 px-3 py-2 text-xs font-medium transition-colors flex items-center justify-center gap-1 ${renderMode === "ai" ? "bg-brand-amber-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
                {tx("AI Premium")}
              </button>
            </div>
          </div>

          {/* Lighting */}
          <div className="mb-5">
            <label className="mb-2 block text-[10px] font-bold text-gray-400 uppercase">{tx("Lighting")}</label>
            <div className="flex gap-1">
              {(["daylight", "evening", "night"] as LightingMode[]).map((l) => (
                <button key={l} onClick={() => setLighting(l)}
                  className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors ${lighting === l ? "bg-brand-teal-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                  {tx(l)}
                </button>
              ))}
            </div>
          </div>

          {/* Camera: presets + field of view (5.03-A) */}
          <div className="mb-5">
            <CameraControls camera={camera} onCameraChange={setCamera} focalMm={focalMm} onFocalChange={setFocalMm} eyeM={eyeM} onEyeChange={setEyeM} clearM={heightSpec(currentMod?.heightVariant).clearM} roomLabel={currentMod ? roomLabel(currentMod.moduleType, currentMod.label) : undefined} />
          </div>

          {/* Atmosphere */}
          <div className="mb-5">
            <label className="mb-2 block text-[10px] font-bold text-gray-400 uppercase">{tx("Atmosphere")}</label>
            <div className="space-y-2">
              {[
                { key: "naturalLight" as const, label: "Natural Light" },
                { key: "plants" as const, label: "Plants & Decor" },
                { key: "people" as const, label: "People" },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 cursor-pointer">
                  <span className="text-xs text-gray-700">{tx(label)}</span>
                  <button type="button" role="switch" aria-checked={atmosphere[key]}
                    onClick={() => setAtmosphere((p) => ({ ...p, [key]: !p[key] }))}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${atmosphere[key] ? "bg-brand-amber-500" : "bg-gray-300"}`}>
                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${atmosphere[key] ? "translate-x-4" : "translate-x-0.5"}`} />
                  </button>
                </label>
              ))}
            </div>
          </div>

          {/* Generate button — mode-aware */}
          {renderMode === "template" ? (
            <>
              <button
                onClick={handleGenerateRender}
                disabled={isRendering}
                className="w-full rounded-lg bg-brand-amber-500 px-4 py-3 text-sm font-bold text-white hover:bg-brand-amber-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
              >
                {isRendering ? tx("Rendering...") : tx("Generate Render")}
              </button>
              {renderedImage && (
                <a
                  href={renderedImage}
                  download={`render-${currentMod?.label || "module"}-${lighting}.png`}
                  className="mt-2 block w-full rounded-lg border border-brand-teal-800 px-4 py-2 text-center text-xs font-semibold text-brand-teal-800 hover:bg-brand-teal-50"
                >
                  {tx("Download PNG")}
                </a>
              )}
            </>
          ) : (
            <>
              {/* Prompt Template */}
              <div className="mb-3">
                <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("Prompt Template")}</label>
                <select
                  value={promptTemplate}
                  onChange={(e) => setPromptTemplate(e.target.value as PromptTemplate)}
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500"
                >
                  {(Object.keys(PROMPT_TEMPLATES) as PromptTemplate[]).map((key) => (
                    <option key={key} value={key}>{tx(PROMPT_TEMPLATES[key].label)}</option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-gray-400">{tx(PROMPT_TEMPLATES[promptTemplate].description)}</p>
              </div>

              {/* Resolution */}
              <div className="mb-3">
                <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("Resolution")}</label>
                <div className="flex gap-1">
                  {(Object.keys(RENDER_RESOLUTIONS) as RenderResolution[]).map((r) => {
                    const locked = isResLocked(r);
                    return (
                      <button key={r} onClick={() => !locked && setRenderResolution(r)} disabled={locked}
                        className={`flex-1 rounded-md px-1 py-1.5 text-[10px] font-medium transition-colors ${locked ? "bg-gray-50 text-gray-300 cursor-not-allowed" : renderResolution === r ? "bg-brand-teal-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                        <div>{tx(RENDER_RESOLUTIONS[r].label)}{locked ? " 🔒" : ""}</div>
                        <div className="text-[8px] opacity-70">{RENDER_RESOLUTIONS[r].width}x{RENDER_RESOLUTIONS[r].height}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* AI Engine selector: the automatic choice is right for almost everybody */}
              <details className="mb-3" data-testid="render-engine-details">
                <summary className="mb-1 cursor-pointer text-[10px] font-bold text-gray-400 uppercase">{tx("AI engine (advanced)")}</summary>
                <select
                  value={aiEngine}
                  onChange={(e) => setAiEngine(e.target.value as AiEngine)}
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500"
                >
                  {engineKeys.map((key) => (
                    <option key={key} value={key}>
                      {key === "auto" ? tx("Automatic (recommended)") : AI_ENGINES[key].label}{AI_ENGINES[key].speed ? ` (${AI_ENGINES[key].speed})` : ""}
                    </option>
                  ))}
                </select>
                {aiEngine !== "auto" && <p className="mt-1 text-[10px] text-gray-400">{AI_ENGINES[aiEngine].description}</p>}
              </details>

              {/* Render input — text2img / 3D img2img / uploaded img2img (BUG-ST03) */}
              <RenderInputModeSelector value={inputMode} onChange={setInputMode} uploadImage={uploadImage} onUploadImage={setUploadImage} />

              {/* Include People / Plants toggles */}
              <div className="mb-3 space-y-2">
                <label className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 cursor-pointer">
                  <span className="text-xs text-gray-700">{tx("Include People")}</span>
                  <button type="button" role="switch" aria-checked={includePeople}
                    onClick={() => setIncludePeople((p) => !p)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${includePeople ? "bg-brand-amber-500" : "bg-gray-300"}`}>
                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${includePeople ? "translate-x-4" : "translate-x-0.5"}`} />
                  </button>
                </label>
                <label className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 cursor-pointer">
                  <span className="text-xs text-gray-700">{tx("Include Plants")}</span>
                  <button type="button" role="switch" aria-checked={includePlants}
                    onClick={() => setIncludePlants((p) => !p)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${includePlants ? "bg-brand-amber-500" : "bg-gray-300"}`}>
                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${includePlants ? "translate-x-4" : "translate-x-0.5"}`} />
                  </button>
                </label>
              </div>

              {/* AI prompt textarea */}
              <div className="mb-3">
                <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("AI Prompt")}</label>
                <textarea
                  value={aiPrompt}
                  onChange={(e) => { setAiPrompt(e.target.value); if (promptTemplate !== "custom") setPromptTemplate("custom"); }}
                  rows={5}
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 focus:border-brand-amber-500 focus:outline-none focus:ring-1 focus:ring-brand-amber-500 resize-none"
                  placeholder={tx("Describe the render you want...")}
                />
              </div>
              <button
                onClick={handleGenerateAiRender}
                disabled={aiLoading || !aiPrompt.trim() || atRenderLimit}
                className="w-full rounded-lg bg-brand-amber-500 px-4 py-3 text-sm font-bold text-white hover:bg-brand-amber-600 transition-colors disabled:opacity-50 disabled:cursor-wait"
              >
                {atRenderLimit
                  ? tx("Monthly render limit reached")
                  : aiLoading
                  ? `${tx("Rendering...")} ${aiElapsed}s`
                  : `${tx("Generate with")} ${aiEngine === "auto" ? "AI" : AI_ENGINES[aiEngine].label}`}
              </button>
              {maxRendersPerMonth !== -1 && (
                <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
                  <span>{monthlyRenderCount}/{maxRendersPerMonth === -1 ? "∞" : maxRendersPerMonth} {tx("renders this month")}</span>
                  {atRenderLimit && (
                    <a href="/pricing" className="text-brand-amber-500 font-semibold hover:underline">{tx("Upgrade")}</a>
                  )}
                </div>
              )}
              {aiImageUrl && (
                <div className="mt-3 space-y-2">
                  {aiEngineMeta && (
                    <RenderEngineBadge engine={aiEngineMeta.engine} fallbackFrom={aiEngineMeta.fallbackFrom} baseNotKept={aiEngineMeta.baseNotKept} />
                  )}
                  <a
                    href={aiImageUrl}
                    download={`modulca-render-${currentMod?.label || "module"}-${Date.now()}.png`}
                    className="block w-full rounded-lg border border-brand-teal-800 px-4 py-2 text-center text-xs font-semibold text-brand-teal-800 hover:bg-brand-teal-50 transition-colors"
                  >
                    {"💾 " + tx("Save Image")}
                  </a>
                  {canWebShare && (
                    <button
                      data-testid="render-share"
                      onClick={() => {
                        if (!aiImageUrl) return;
                        fetch(aiImageUrl)
                          .then((r) => r.blob())
                          .then((blob) => {
                            const file = new File([blob], `modulca-render.png`, { type: blob.type });
                            navigator.share({ title: "ModulCA AI Render", text: tx("Check out my modular home design!"), files: [file] }).catch(() => {});
                          })
                          .catch(() => {});
                      }}
                      className="block w-full rounded-lg border border-brand-amber-500 px-4 py-2 text-center text-xs font-semibold text-brand-amber-600 hover:bg-brand-amber-50 transition-colors"
                    >
                      {"📤 " + tx("Share with Friends")}
                    </button>
                  )}
                  {/* BUG-ST36: saved automatically; this line reports it */}
                  <div className="rounded-lg bg-brand-teal-50 px-3 py-2 text-center text-[11px] text-brand-teal-800" data-testid="render-autosave-status">
                    {autoSave.state === "saving" && tx("Saving to presentation…")}
                    {autoSave.state === "saved" && `✓ ${tx("Saved to presentation")}`}
                    {autoSave.state === "limit" && `${tx("Image limit of your plan:")} ${autoSave.limit}. ${tx("Remove one in the presentation.")}`}
                    {autoSave.state === "error" && (
                      <button type="button" onClick={retryAutoSave} className="font-semibold text-brand-amber-600 underline">
                        {tx("Save failed, retry")}
                      </button>
                    )}
                  </div>

                  {/* Publish to public gallery — opt-in, contributes to the public /gallery */}
                  {aiImageUrl && (
                    <div className="pt-2 border-t border-gray-100">
                      <p className="text-[10px] font-bold text-gray-400 uppercase mb-2">
                        {tx("Share with community")}
                      </p>
                      <PublishWrapper
                        aiImageUrl={aiImageUrl}
                        engineId={aiUsedEngine || "unknown"}
                        promptExcerpt={aiPrompt || ""}
                        roomType={currentMod?.moduleType}
                        styleDirection={styleDirection || undefined}
                      />
                    </div>
                  )}

                  {/* Upscale & Remove BG buttons — premium features */}
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">{tx("Enhance")}</p>
                    <button
                      onClick={async () => {
                        try {
                          const resp = await fetch(aiImageUrl);
                          const blob = await resp.blob();
                          const reader = new FileReader();
                          reader.onloadend = async () => {
                            const base64 = (reader.result as string).split(",")[1];
                            const upRes = await fetch("/api/ai-render/upscale", {
                              method: "POST",
                              headers: { "Content-Type": "application/json", ...(await authHeaders()) },
                              body: JSON.stringify({ image: base64, mode: "upscale" }),
                            });
                            if (!upRes.ok) { alert((await readApiError(upRes)).message); return; }
                            const upBlob = await upRes.blob();
                            const url = URL.createObjectURL(upBlob);
                            const a = document.createElement("a");
                            a.href = url; a.download = `modulca-upscaled-${Date.now()}.png`;
                            document.body.appendChild(a); a.click(); document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                          };
                          reader.readAsDataURL(blob);
                        } catch { alert(tx("Upscale failed.")); }
                      }}
                      className="block w-full rounded-lg border border-purple-300 px-4 py-2 text-center text-xs font-semibold text-purple-700 hover:bg-purple-50 transition-colors"
                    >
                      {"🔍 " + tx("Upscale (HD)")}
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          const resp = await fetch(aiImageUrl);
                          const blob = await resp.blob();
                          const reader = new FileReader();
                          reader.onloadend = async () => {
                            const base64 = (reader.result as string).split(",")[1];
                            const bgRes = await fetch("/api/ai-render/upscale", {
                              method: "POST",
                              headers: { "Content-Type": "application/json", ...(await authHeaders()) },
                              body: JSON.stringify({ image: base64, mode: "remove-bg" }),
                            });
                            if (!bgRes.ok) { alert((await readApiError(bgRes)).message); return; }
                            const bgBlob = await bgRes.blob();
                            const url = URL.createObjectURL(bgBlob);
                            const a = document.createElement("a");
                            a.href = url; a.download = `modulca-nobg-${Date.now()}.png`;
                            document.body.appendChild(a); a.click(); document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                          };
                          reader.readAsDataURL(blob);
                        } catch { alert(tx("Background removal failed.")); }
                      }}
                      className="block w-full rounded-lg border border-indigo-300 px-4 py-2 text-center text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors"
                    >
                      {"✂️ " + tx("Remove Background")}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </aside>

        {/* Center */}
        <main className="flex-1 overflow-y-auto p-3 md:p-6">
          {currentMod && (
            <div className="flex flex-col gap-6">
              {/* View mode toggle */}
              {modules.length > 1 && !isGardenCamera(camera) && (
                <div className="flex items-center justify-center gap-1 rounded-full bg-gray-100 p-1 mx-auto">
                  <button
                    onClick={() => setViewMode("single")}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                      viewMode === "single" ? "bg-white text-brand-teal-800 shadow-sm" : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {tx("Single Module")}
                  </button>
                  <button
                    onClick={() => setViewMode("all")}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                      viewMode === "all" ? "bg-white text-brand-teal-800 shadow-sm" : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {tx("All Modules")}
                  </button>
                </div>
              )}

              {/* Render viewport — fixed 16:9 aspect ratio */}
              <div className="relative mx-auto w-full overflow-hidden rounded-2xl shadow-lg" style={{ maxWidth: 800 }}>
                <div style={{ aspectRatio: "16/9", position: "relative" }}>
                  {/* 1.08: the 3D view stays mounted under the finished image. Replacing it left the
                      capture on a dead canvas, so the AI got a blank picture and drew another house. */}
                  <RenderHouseScene
                    key={viewMode}
                    modules={previewModules}
                    lighting={lighting}
                    camera={camera}
                    focalMm={focalMm}
                    eyeM={eyeM}
                    onEyeChange={setEyeM}
                    garden={garden}
                    showPlants={viewMode === "single" && atmosphere.plants}
                    showPeople={viewMode === "single" && (atmosphere.people || includePeople)}
                    onReady={handleSceneReady}
                  />
                  {templateImage && (
                    <div className="absolute inset-0">
                      <img src={templateImage} alt={tx("Generated render")} className="h-full w-full object-contain bg-gray-900 rounded-2xl" />
                    </div>
                  )}

                  {/* A saved render picked from the strip below (BUG-ST36) */}
                  {renderMode === "ai" && !aiImageUrl && !aiLoading && shownSaved && (
                    <div className="absolute inset-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shownSaved.imageUrl} alt={shownSaved.label} className="h-full w-full object-cover rounded-2xl" />
                      <button type="button" onClick={() => setShownSavedId(null)} className="absolute right-3 top-3 rounded-full bg-black/50 px-3 py-1 text-xs text-white">
                        ✕ 3D
                      </button>
                    </div>
                  )}
                  {/* AI generated image (from blob URL) */}
                  {renderMode === "ai" && aiImageUrl && !aiLoading && (
                    <div className="absolute inset-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={aiImageUrl} alt={tx("AI generated render")} className="h-full w-full object-cover rounded-2xl" />
                    </div>
                  )}
                  {/* Camera badge */}
                  <div className="absolute top-3 right-3 rounded-full bg-black/30 px-3 py-1 text-[10px] font-medium text-white uppercase backdrop-blur-sm">
                    {tx(PRESET_LABELS[camera].en)} · {tx(lighting)}
                  </div>
                </div>
              </div>

              <RenderStatusBar
                aiMode={renderMode === "ai"}
                loading={aiLoading}
                error={planBlockFromRender(aiErrorInfo?.status ?? 0, aiErrorInfo?.code) ? tPlan("locked.renderBlocked") : aiError}
                showPreviewHint={!templateImage && !(renderMode === "ai" && (aiImageUrl || shownSaved))}
                engineLabel={aiEngine === "auto" ? "AI" : AI_ENGINES[aiEngine].label}
                elapsed={aiElapsed}
                quotaError={quotaError}
                retryWait={retryWait}
                onRetry={handleGenerateAiRender}
              />

              {renderMode === "ai" && aiImageUrl && !aiLoading && aiEngineMeta && (
                <RenderEngineBadge className="-mt-4 text-center text-xs text-gray-500" engine={aiEngineMeta.engine} fallbackFrom={aiEngineMeta.fallbackFrom} baseNotKept={aiEngineMeta.baseNotKept} />
              )}

              {renderMode === "ai" && savedRenders.length > 0 && (
                <div className="mx-auto w-full" style={{ maxWidth: 800 }} data-testid="saved-renders-strip">
                  <div className="mb-1 text-[10px] font-bold uppercase text-gray-400">
                    {tx("Saved renders")} ({savedRenders.length})
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {[...savedRenders].reverse().map((r) => (
                      <button key={r.id} type="button" onClick={() => { resetAiImage(); setShownSavedId(r.id); }}
                        className={`h-14 w-24 flex-shrink-0 overflow-hidden rounded-md border-2 ${shownSavedId === r.id ? "border-brand-amber-500" : "border-transparent"}`}
                        title={r.label}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={r.imageUrl} alt={r.label} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 5.20 E2: views saved in the 3D viewer */}
              <SavedViewsPanel projectId={projectId} resolution={renderResolution} />

              <RenderGallery
                pins={pins}
                styleLabel={style?.label || "Scandinavian Minimal"}
                savedPins={savedPins}
                onTogglePin={handleTogglePin}
              />
            </div>
          )}
        </main>

        {/* Right Sidebar */}
        <aside className="hidden md:block w-80 flex-shrink-0 border-l border-gray-200 bg-white overflow-y-auto p-4">
          <h3 className="mb-4 text-xs font-bold text-gray-500 uppercase tracking-wider">{tx("Render Details")}</h3>

          {currentMod && (
            <div className="space-y-5">
              <div className="rounded-lg bg-gray-50 p-3 space-y-2">
                <div className="text-[10px] font-bold text-gray-400 uppercase">{tx("Current Module")}</div>
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded" style={{ backgroundColor: moduleType?.color || "#888" }} />
                  <span className="text-sm font-semibold text-brand-teal-800">{roomLabel(currentMod.moduleType, currentMod.label)}</span>
                </div>
                <div className="text-xs text-gray-500">{tx("Type")}: {typeName(currentMod.moduleType)}</div>
                <div className="text-xs text-gray-500">{tx("Layout")}: {preset ? presetText(preset, lang, currentMod.moduleType).name : currentMod.layoutPreset}</div>
                <div className="text-xs text-gray-500">{tx("Style")}: {tx(style?.label || "Default")}</div>
              </div>

              <div className="rounded-lg bg-gray-50 p-3 space-y-2">
                <div className="text-[10px] font-bold text-gray-400 uppercase">{tx("Materials")}</div>
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded border border-gray-200" style={{ backgroundColor: floorMat?.color || "#D4A76A" }} />
                  <span className="text-xs text-gray-700">{tx("Floor")}: {tx(floorMat?.label || currentMod.floorFinish)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded border border-gray-200" style={{ backgroundColor: wallMat?.color || "#F0EDE5" }} />
                  <span className="text-xs text-gray-700">{tx("Walls")}: {tx(wallMat?.label || currentMod.wallColor)}</span>
                </div>
              </div>

              {preset && (
                <div className="rounded-lg bg-gray-50 p-3 space-y-2">
                  <div className="text-[10px] font-bold text-gray-400 uppercase">{tx("Furniture")} ({preset.furniture.length})</div>
                  {preset.furniture.map((item) => (
                    <div key={item.id} className="flex items-center gap-2 text-xs text-gray-600">
                      <div className="h-3 w-3 rounded-sm border border-gray-200" style={{ backgroundColor: item.color }} />
                      {tx(item.label)}
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-lg bg-gray-50 p-3 space-y-2">
                <div className="text-[10px] font-bold text-gray-400 uppercase">{tx("Cost Summary")}</div>
                <div className="flex justify-between text-xs text-gray-600" suppressHydrationWarning>
                  <span>{tx("Module cost")} ({tx(finishLevel)})</span>
                  <span className="font-medium">{eur(stats.moduleCost)}</span>
                </div>
                {stats.sharedWallDiscount > 0 && (
                  <div className="flex justify-between text-xs text-green-600">
                    <span>{tx("Shared wall discount")}</span>
                    <span className="font-medium">-{eur(stats.sharedWallDiscount)}</span>
                  </div>
                )}
                {/* 1.08: without this line the rows did not add up to the total */}
                {stats.wallUpgradeCost + stats.thicknessUpgradeCost !== 0 && (
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>{tDesign("wallUpgrades")}</span>
                    <span className="font-medium">{eur(stats.wallUpgradeCost + stats.thicknessUpgradeCost)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-gray-600">
                  <span>{tx("Design fee (8%)")}</span>
                  <span className="font-medium">{eur(stats.designFee)}</span>
                </div>
                <div className="mt-1 border-t border-gray-200 pt-1 flex justify-between text-sm font-bold text-brand-teal-800" suppressHydrationWarning>
                  <span>{tx("Total")}</span>
                  <span>{eur(stats.totalEstimate)}</span>
                </div>
              </div>

              <Link href={`/project/${projectId}/technical`}
                className="block w-full rounded-lg bg-brand-amber-500 px-4 py-3 text-center text-sm font-bold text-white hover:bg-brand-amber-600 transition-colors">
                {tx("CONTINUE")} →
              </Link>
            </div>
          )}
        </aside>

        {/* Mobile FAB to toggle sidebars */}
        <div className="md:hidden fixed bottom-36 right-3 flex flex-col gap-2 z-50">
          <button
            onClick={() => setMobileSidebar(mobileSidebar === "left" ? null : "left")}
            className="h-12 w-12 rounded-full bg-brand-teal-800 text-white shadow-lg flex items-center justify-center"
            aria-label={tx("Toggle render settings")}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
          </button>
          <button
            onClick={() => setMobileSidebar(mobileSidebar === "right" ? null : "right")}
            className="h-12 w-12 rounded-full bg-brand-amber-500 text-white shadow-lg flex items-center justify-center"
            aria-label={tx("Toggle render details")}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </button>
        </div>

        {/* Mobile slide-over panel */}
        {mobileSidebar !== null && (
          <div className="md:hidden fixed inset-0 z-40">
            <div className="absolute inset-0 bg-black/30" onClick={() => setMobileSidebar(null)} />
            <aside
              className={`absolute top-0 bottom-0 w-full max-w-xs bg-white shadow-xl overflow-y-auto ${
                mobileSidebar === "left" ? "left-0" : "right-0"
              }`}
            >
              <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
                <span className="text-sm font-bold text-brand-teal-800">
                  {mobileSidebar === "left" ? tx("Render Settings") : tx("Render Details")}
                </span>
                <button onClick={() => setMobileSidebar(null)} className="text-gray-400 hover:text-gray-600">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
              {mobileSidebar === "left" ? (
                <div className="p-4">
                  <h3 className="mb-4 text-xs font-bold text-gray-500 uppercase tracking-wider">{tx("Render Settings")}</h3>
                  <div className="mb-5">
                    <label className="mb-2 block text-[10px] font-bold text-gray-400 uppercase">{tx("Mode")}</label>
                    <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                      <button onClick={() => setRenderMode("template")}
                        className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${renderMode === "template" ? "bg-brand-amber-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
                        {tx("3D Render")}
                      </button>
                      <button onClick={() => setRenderMode("ai")}
                        className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${renderMode === "ai" ? "bg-brand-amber-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}>
                        {tx("AI Premium")}
                      </button>
                    </div>
                  </div>
                  <div className="mb-5">
                    <label className="mb-2 block text-[10px] font-bold text-gray-400 uppercase">{tx("Lighting")}</label>
                    <div className="flex gap-1">
                      {(["daylight", "evening", "night"] as LightingMode[]).map((l) => (
                        <button key={l} onClick={() => setLighting(l)}
                          className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors ${lighting === l ? "bg-brand-teal-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                          {tx(l)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mb-5">
                    <CameraControls camera={camera} onCameraChange={setCamera} focalMm={focalMm} onFocalChange={setFocalMm} eyeM={eyeM} onEyeChange={setEyeM} clearM={heightSpec(currentMod?.heightVariant).clearM} roomLabel={currentMod ? roomLabel(currentMod.moduleType, currentMod.label) : undefined} />
                  </div>
                  {renderMode === "template" ? (
                    <button
                      onClick={handleGenerateRender}
                      disabled={isRendering}
                      className="w-full rounded-lg bg-brand-amber-500 px-4 py-3 text-sm font-bold text-white hover:bg-brand-amber-600 transition-colors disabled:opacity-50"
                    >
                      {isRendering ? tx("Rendering...") : tx("Generate Render")}
                    </button>
                  ) : (
                    <>
                      <div className="mb-3">
                        <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("Prompt Template")}</label>
                        <select value={promptTemplate} onChange={(e) => setPromptTemplate(e.target.value as PromptTemplate)}
                          className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 focus:border-brand-amber-500 focus:outline-none">
                          {(Object.keys(PROMPT_TEMPLATES) as PromptTemplate[]).map((key) => (
                            <option key={key} value={key}>{tx(PROMPT_TEMPLATES[key].label)}</option>
                          ))}
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("Resolution")}</label>
                        <div className="flex gap-1">
                          {(Object.keys(RENDER_RESOLUTIONS) as RenderResolution[]).map((r) => {
                            const locked = isResLocked(r);
                            return (
                              <button key={r} onClick={() => !locked && setRenderResolution(r)} disabled={locked}
                                className={`flex-1 rounded-md px-1 py-1.5 text-[10px] font-medium transition-colors ${locked ? "bg-gray-50 text-gray-300 cursor-not-allowed" : renderResolution === r ? "bg-brand-teal-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                                {tx(RENDER_RESOLUTIONS[r].label)}{locked ? " 🔒" : ""}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {/* Render Mode selector (mobile) */}
                      <RenderInputModeSelector compact value={inputMode} onChange={setInputMode} uploadImage={uploadImage} onUploadImage={setUploadImage} />
                      {/* AI Engine selector (mobile) */}
                      <div className="mb-3">
                        <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("AI Engine")}</label>
                        <select value={aiEngine} onChange={(e) => setAiEngine(e.target.value as AiEngine)}
                          className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 focus:border-brand-amber-500 focus:outline-none">
                          {engineKeys.map((key) => (
                            <option key={key} value={key}>{key === "auto" ? tx("Automatic (recommended)") : AI_ENGINES[key].label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="mb-3 space-y-2">
                        <label className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 cursor-pointer">
                          <span className="text-xs text-gray-700">{tx("Include People")}</span>
                          <button type="button" role="switch" aria-checked={includePeople} onClick={() => setIncludePeople((p) => !p)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${includePeople ? "bg-brand-amber-500" : "bg-gray-300"}`}>
                            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${includePeople ? "translate-x-4" : "translate-x-0.5"}`} />
                          </button>
                        </label>
                        <label className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 cursor-pointer">
                          <span className="text-xs text-gray-700">{tx("Include Plants")}</span>
                          <button type="button" role="switch" aria-checked={includePlants} onClick={() => setIncludePlants((p) => !p)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${includePlants ? "bg-brand-amber-500" : "bg-gray-300"}`}>
                            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${includePlants ? "translate-x-4" : "translate-x-0.5"}`} />
                          </button>
                        </label>
                      </div>
                      <div className="mb-3">
                        <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("AI Prompt")}</label>
                        <textarea
                          value={aiPrompt}
                          onChange={(e) => { setAiPrompt(e.target.value); if (promptTemplate !== "custom") setPromptTemplate("custom"); }}
                          rows={5}
                          className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 focus:border-brand-amber-500 focus:outline-none resize-none"
                          placeholder={tx("Describe the render you want...")}
                        />
                      </div>
                      <button
                        onClick={handleGenerateAiRender}
                        disabled={aiLoading || !aiPrompt.trim()}
                        className="w-full rounded-lg bg-brand-amber-500 px-4 py-3 text-sm font-bold text-white hover:bg-brand-amber-600 transition-colors disabled:opacity-50"
                      >
                        {aiLoading ? `${tx("Rendering...")} ${aiElapsed}s` : `${tx("Generate with")} ${aiEngine === "auto" ? "AI" : AI_ENGINES[aiEngine].label}`}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="p-4">
                  <h3 className="mb-4 text-xs font-bold text-gray-500 uppercase tracking-wider">{tx("Render Details")}</h3>
                  {currentMod && (
                    <div className="space-y-5">
                      <div className="rounded-lg bg-gray-50 p-3 space-y-2">
                        <div className="text-[10px] font-bold text-gray-400 uppercase">{tx("Current Module")}</div>
                        <div className="flex items-center gap-2">
                          <div className="h-4 w-4 rounded" style={{ backgroundColor: moduleType?.color || "#888" }} />
                          <span className="text-sm font-semibold text-brand-teal-800">{roomLabel(currentMod.moduleType, currentMod.label)}</span>
                        </div>
                        <div className="text-xs text-gray-500">{tx("Style")}: {tx(style?.label || "Default")}</div>
                      </div>
                      <div className="rounded-lg bg-gray-50 p-3 space-y-2">
                        <div className="text-[10px] font-bold text-gray-400 uppercase">{tx("Cost Summary")}</div>
                        <div className="mt-1 flex justify-between text-sm font-bold text-brand-teal-800" suppressHydrationWarning>
                          <span>{tx("Total")}</span>
                          <span>{eur(stats.totalEstimate)}</span>
                        </div>
                      </div>
                      <Link href={`/project/${projectId}/technical`}
                        className="block w-full rounded-lg bg-brand-amber-500 px-4 py-3 text-center text-sm font-bold text-white hover:bg-brand-amber-600 transition-colors">
                        {tx("CONTINUE")} →
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
      <MobileStepFooter activeStep={7} />
    </div>
  );
}

/**
 * PublishWrapper — converts an AI image URL (or blob URL) to a data URL
 * required by /api/renders/publish, then delegates to PublishButton.
 * Kept inline because it's specific to the render-step integration.
 */
function PublishWrapper(props: {
  aiImageUrl: string;
  engineId: string;
  promptExcerpt: string;
  roomType?: string;
  styleDirection?: string;
}) {
  const tx = useUiText();
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // Convert URL → data URL (PublishButton needs base64 payload)
    fetch(props.aiImageUrl)
      .then((r) => r.blob())
      .then((blob) => {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
      })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        /* ignore — PublishButton will show disabled state */
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [props.aiImageUrl]);

  if (loading || !dataUrl) {
    return (
      <p className="text-[10px] text-gray-400 italic">
        {loading ? tx("Preparing image...") : tx("Image unavailable")}
      </p>
    );
  }

  return (
    <PublishButton
      imageDataUrl={dataUrl}
      engineId={props.engineId}
      promptExcerpt={props.promptExcerpt}
      roomType={props.roomType}
      styleDirection={props.styleDirection}
      showPrice
      size="sm"
    />
  );
}
