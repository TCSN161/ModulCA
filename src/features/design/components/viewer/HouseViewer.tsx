"use client";

/**
 * 5.20: one 3D viewer over the user's design. Bottom switcher, few controls.
 * `readOnly` = view only (no colour choice, no saving), for shared viewing.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useAuthStore } from "@/features/auth/store";
import { useModuleText } from "@/i18n/useModuleText";
import { toJpegDataUrl } from "../render/renderImage";
import FeatureGate from "@/shared/components/FeatureGate";
import { useDesignStore } from "../../store";
import { FACADE_COLORS, THUMB_MAX_SIDE, VIEW_IDS, facadeColor, type SectionAxis, type Side, type ViewId } from "../../viewerPrefs";
import { CanvasErrorBoundary } from "../visualize/scene/SceneHelpers";
import { buildHouse, SIDES } from "./houseModel";
import type { ViewerCapture } from "./ViewerCanvas";
import { moduleAt, type WalkInput } from "./walkModel";
import { WalkPad } from "./WalkPad";
import { uiLocale } from "../../rules/uiText";
import { GARDEN_TEXT, STYLE_HINT, STYLE_TEXT } from "@/features/site-layout/text";
import { GARDEN_STYLES } from "@/features/site-layout/types";

const ViewerCanvas = dynamic(() => import("./ViewerCanvas"), { ssr: false });

const chip = (active: boolean) =>
  `shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
    active ? "bg-brand-teal-800 text-white" : "bg-white/90 text-gray-600 border border-gray-200 hover:border-gray-300"
  }`;

export default function HouseViewer({ readOnly = false, initialView = "exterior" }: { readOnly?: boolean; initialView?: ViewId }) {
  const t = useTranslations("viewer3d");
  const { roomLabel } = useModuleText();
  const modules = useDesignStore((s) => s.modules);
  const prefs = useDesignStore((s) => s.viewerPrefs);
  const setFacade = useDesignStore((s) => s.setFacadeColor);
  const setGarden = useDesignStore((s) => s.setGarden);
  const lang = uiLocale(useLocale());
  const saveView = useDesignStore((s) => s.saveViewForRender);
  const structureAllowed = useAuthStore((s) => s.canAccess("structureView"));

  const [view, setView] = useState<ViewId>(initialView);
  const [side, setSide] = useState<Side>("south");
  const [axis, setAxis] = useState<SectionAxis>("A");
  const [roomKey, setRoomKey] = useState<string | null>(null);
  const [fullHeight, setFullHeight] = useState(false);
  const [panels, setPanels] = useState(false);
  const [boards, setBoards] = useState(true);
  const [resetNonce, setResetNonce] = useState(0);
  const [justSaved, setJustSaved] = useState(false);
  /** Module you are standing in while walking (the chips follow it). */
  const [hereKey, setHereKey] = useState<string | null>(null);
  const pad = useRef<WalkInput>({ forward: 0, strafe: 0 });
  const capture = useRef<ViewerCapture | null>(null);

  const house = useMemo(() => buildHouse(modules), [modules]);
  const activeRoom = house.find((h) => h.key === roomKey) ?? house[0];
  const hereRoom = house.find((h) => h.key === hereKey) ?? activeRoom;
  const goTo = (key: string) => {
    setRoomKey(key);
    setHereKey(key);
    setResetNonce((n) => n + 1); // also brings you back when you walked away from that room
  };
  const locked = view === "structure" && !structureAllowed;
  const onReady = useCallback((c: ViewerCapture) => {
    capture.current = c;
  }, []);

  const save = async () => {
    const camera = capture.current?.camera();
    if (!camera) return;
    const frame = capture.current?.image() ?? null;
    const thumb = frame ? await toJpegDataUrl(frame, THUMB_MAX_SIDE, 0.7) : null;
    // walking: remember the room you are in; a photo taken outside is an exterior
    const standing = view === "rooms" ? moduleAt(house, camera.position[0], camera.position[2]) : undefined;
    saveView({
      ...camera,
      id: `v-${Date.now().toString(36)}`,
      view: view === "rooms" && !standing ? "exterior" : view,
      ...(view === "facade" ? { side } : {}),
      ...(view === "section" ? { axis } : {}),
      ...(standing ? { room: standing.key } : {}),
      ...(view === "interior" && fullHeight ? { fullHeight } : {}),
      ...(view === "structure" ? { panels, boards } : {}),
      ...(thumb ? { thumb } : {}),
      createdAt: Date.now(),
    });
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  if (house.length === 0) return null;
  const savedCount = prefs.savedViews?.length ?? 0;
  const showFacadeColors = !readOnly && (view === "exterior" || view === "facade" || view === "axo");

  return (
    <div className="flex h-full w-full flex-col bg-[#f6f5f1]">
      <div className="relative min-h-0 flex-1">
        {locked ? (
          <div className="flex h-full items-center justify-center p-6">
            <div className="max-w-sm">
              <FeatureGate requires="structureView">{null}</FeatureGate>
              <p className="mt-3 text-center text-xs text-gray-500">{t("structureTeaser")}</p>
            </div>
          </div>
        ) : (
          <CanvasErrorBoundary fallback={<p className="p-6 text-center text-sm text-gray-500">{t("loadError")}</p>}>
            <ViewerCanvas
              house={house} view={view} side={side} axis={axis} roomKey={roomKey} fullHeight={fullHeight}
              panels={panels} boards={boards} facade={facadeColor(prefs.facade)} resetNonce={resetNonce} pad={pad} onRoom={setHereKey} onReady={onReady}
            />
          </CanvasErrorBoundary>
        )}

        {!locked && (
          <div className="absolute right-2 top-2 flex flex-col items-end gap-2">
            {!readOnly && (
              <button onClick={save} className="rounded-full bg-brand-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-amber-600">
                {justSaved ? t("saved") : view === "rooms" ? t("takePhoto") : t("saveForRender")}
                {savedCount > 0 && <span className="ml-1.5 rounded-full bg-white/30 px-1.5">{savedCount}</span>}
              </button>
            )}
            <button onClick={() => setResetNonce((n) => n + 1)} className={chip(false)}>{t("resetCamera")}</button>
          </div>
        )}

        {(view === "exterior" || view === "axo") && prefs.garden && !readOnly && (
          <p className="pointer-events-none absolute bottom-1 left-2 max-w-[calc(100%-1rem)] rounded bg-white/85 px-2 py-1 text-[11px] leading-tight text-gray-700 md:max-w-xl">{GARDEN_TEXT.note[lang]}</p>
        )}

        {showFacadeColors && (
          <div className="absolute left-2 top-2 flex flex-col gap-1.5" role="group" aria-label={t("facadeColor")}>
            {FACADE_COLORS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFacade(f.id)}
                title={t(`facade.${f.id}`)}
                aria-label={t(`facade.${f.id}`)}
                aria-pressed={facadeColor(prefs.facade) === f.color}
                className={`h-6 w-6 rounded-full border-2 shadow-sm ${facadeColor(prefs.facade) === f.color ? "border-brand-teal-800" : "border-white"}`}
                style={{ backgroundColor: f.color }}
              />
            ))}
          </div>
        )}

        {view === "structure" && !locked && (
          <p className="pointer-events-none absolute left-2 top-2 max-w-[55%] rounded-lg bg-white/90 px-3 py-1.5 text-[11px] text-gray-600 shadow-sm">
            {t("structureNote")}
          </p>
        )}
        {view === "rooms" && (
          <>
            <WalkPad pad={pad} />
            <p className="pointer-events-none absolute right-2 bottom-2 hidden max-w-[50%] rounded-full bg-black/40 px-3 py-1 text-center text-[11px] text-white md:block">
              {t("walk.hint")}
            </p>
          </>
        )}
      </div>

      {/* options of the current view */}
      {!locked && (view === "exterior" || view === "axo" || view === "facade" || view === "section" || view === "interior" || view === "rooms" || view === "structure") && (
        <div className="flex shrink-0 gap-1.5 overflow-x-auto px-3 pt-2 md:justify-center">
          {(view === "exterior" || view === "axo") && !readOnly && (
            <>
              <button onClick={() => setGarden(null)} aria-pressed={!prefs.garden} className={chip(!prefs.garden)}>{GARDEN_TEXT.none[lang]}</button>
              {GARDEN_STYLES.map((s) => (
                <button key={s} onClick={() => setGarden(s)} aria-pressed={prefs.garden === s} title={STYLE_HINT[s][lang]} className={chip(prefs.garden === s)}>{STYLE_TEXT[s][lang]}</button>
              ))}
            </>
          )}
          {view === "facade" && SIDES.map((s) => (
            <button key={s} onClick={() => setSide(s)} aria-pressed={side === s} className={chip(side === s)}>{t(`side.${s}`)}</button>
          ))}
          {view === "section" && (["A", "B"] as const).map((a) => (
            <button key={a} onClick={() => setAxis(a)} aria-pressed={axis === a} className={chip(axis === a)}>{t(`section.${a}`)}</button>
          ))}
          {view === "interior" && (
            <>
              <button onClick={() => setFullHeight(false)} aria-pressed={!fullHeight} className={chip(!fullHeight)}>{t("wallsCut")}</button>
              <button onClick={() => setFullHeight(true)} aria-pressed={fullHeight} className={chip(fullHeight)}>{t("wallsFull")}</button>
            </>
          )}
          {view === "rooms" && house.map((h) => (
            <button key={h.key} onClick={() => goTo(h.key)} aria-pressed={hereRoom?.key === h.key} className={chip(hereRoom?.key === h.key)}>
              {roomLabel(h.module.moduleType, h.module.label)}
            </button>
          ))}
          {view === "structure" && (
            <>
              <button onClick={() => setPanels((v) => !v)} aria-pressed={panels} className={chip(panels)}>{t("panels")}</button>
              <button onClick={() => setBoards((v) => !v)} aria-pressed={boards} className={chip(boards)}>{t("boards")}</button>
            </>
          )}
        </div>
      )}

      <nav className="flex shrink-0 gap-1.5 overflow-x-auto px-3 py-2 md:justify-center" aria-label={t("views")}>
        {VIEW_IDS.map((v) => (
          <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={chip(view === v)}>
            {t(`view.${v}`)}
            {v === "structure" && !structureAllowed && <span aria-hidden className="ml-1">🔒</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
