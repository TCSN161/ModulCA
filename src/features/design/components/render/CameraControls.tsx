"use client";

import { useUiText } from "@/i18n/useUiText";
import { useMoney } from "@/i18n/useMoney";
import {
  EYE_HEIGHT, FOCAL_MAX_MM, FOCAL_MIN_MM, PRESET_LABELS, eyeRange, focalToVerticalFov, isGardenCamera,
  type CameraPreset,
} from "./cameraPresets";
import GardenChoice from "./GardenChoice";

const PRESETS: CameraPreset[] = ["overview", "exterior", "interior", "garden", "garden-eye"];

interface Props {
  camera: CameraPreset;
  onCameraChange: (preset: CameraPreset) => void;
  focalMm: number;
  onFocalChange: (mm: number) => void;
  /** Eye height, m; not shown for the views from above. */
  eyeM: number;
  onEyeChange: (m: number) => void;
  /** Clear height of the room, m: the eye stays under the ceiling. */
  clearM?: number;
  /** Interior in the All Modules view: say which module the eye stands in */
  roomLabel?: string;
}

/**
 * Camera presets + field-of-view slider for "Randează ce vezi" (5.03-A).
 * The lens is a 35 mm equivalent: 50 mm normal … 16 mm very wide.
 */
export default function CameraControls({ camera, onCameraChange, focalMm, onFocalChange, eyeM, onEyeChange, clearM, roomLabel }: Props) {
  const tx = useUiText();
  const { num } = useMoney();
  const eye = eyeRange(camera, clearM);
  return (
    <div className="space-y-2" data-testid="camera-controls">
      <label className="block text-[10px] font-bold text-gray-400 uppercase">{tx("Camera")}</label>
      <div className="grid grid-cols-2 gap-1">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onCameraChange(p)}
            data-camera={p}
            aria-pressed={camera === p}
            className={`${p === "garden-eye" ? "col-span-2 " : ""}rounded-md px-1.5 py-1.5 text-center transition-colors ${camera === p ? "bg-brand-teal-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
          >
            <div className="text-[11px] font-semibold leading-tight">{tx(PRESET_LABELS[p].en)}</div>
          </button>
        ))}
      </div>
      {isGardenCamera(camera) && <GardenChoice />}
      {eye && (
        <div>
          <div className="flex items-center justify-between text-[10px] text-gray-500">
            <label htmlFor="render-eye">{tx("Camera height")}</label>
            <span className="font-mono">{num(eyeM)} m</span>
          </div>
          <input
            id="render-eye"
            type="range"
            min={eye.min}
            max={eye.max}
            step={0.05}
            value={Math.min(eye.max, Math.max(eye.min, eyeM))}
            onChange={(e) => onEyeChange(Number(e.target.value))}
            className="w-full accent-brand-teal-700"
          />
          {Math.abs(eyeM - EYE_HEIGHT) > 0.04 && (
            <button type="button" onClick={() => onEyeChange(EYE_HEIGHT)} className="text-[10px] font-medium text-brand-teal-700 underline">
              {tx("Back to eye level")} ({num(EYE_HEIGHT)} m)
            </button>
          )}
        </div>
      )}
      <div>
        <div className="flex items-center justify-between text-[10px] text-gray-500">
          <label htmlFor="render-fov">{tx("Field of view")}</label>
          <span className="font-mono">{Math.round(focalMm)} mm · {Math.round(focalToVerticalFov(focalMm))}°</span>
        </div>
        <input
          id="render-fov"
          type="range"
          min={FOCAL_MIN_MM}
          max={FOCAL_MAX_MM}
          step={1}
          // Right = wider: the slider runs from 50 mm (normal) to 16 mm (wide)
          value={FOCAL_MAX_MM + FOCAL_MIN_MM - focalMm}
          onChange={(e) => onFocalChange(FOCAL_MAX_MM + FOCAL_MIN_MM - Number(e.target.value))}
          className="w-full accent-brand-teal-700"
          aria-label={tx("Field of view (lens mm)")}
        />
        <div className="flex justify-between text-[9px] text-gray-400">
          <span>{tx("Normal lens")} 50 mm</span>
          <span>{tx("Wide")} 16 mm</span>
        </div>
      </div>
      {camera === "interior" && (
        <p className="text-[10px] text-gray-500">
          {roomLabel ? `${tx("Room")}: ${roomLabel}. ` : ""}
          {tx("Drag to look around, W A S D to walk.")}
        </p>
      )}
    </div>
  );
}
