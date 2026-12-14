"use client";

import { useRef } from "react";
import type { RenderInputMode } from "./renderConstants";
import { toJpegDataUrl, blobToDataUrl, BASE_IMAGE_QUALITY, STORED_RENDER_MAX_SIDE } from "./renderImage";
import { useUiText } from "@/i18n/useUiText";

/** Uploads above this are refused before decoding (phones shoot 5–12 MB). */
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

interface Props {
  value: RenderInputMode;
  onChange: (mode: RenderInputMode) => void;
  uploadImage: string | null;
  onUploadImage: (dataUrl: string | null) => void;
  compact?: boolean;
}

/** 5.03-A: the two Image → Image options first; text-only last. */
const MODES: { id: RenderInputMode; label: string; short: string }[] = [
  { id: "scene", label: "Render what you see", short: "What you see" },
  { id: "upload", label: "Your image", short: "Your image" },
  { id: "text", label: "Text only", short: "Text only" },
];

/**
 * Render input selector (BUG-ST03): text2img, 3D view as img2img base, or an
 * uploaded image as img2img base. The upload is re-encoded to a ≤1024 px JPEG
 * at pick time so the POST body stays well under Vercel's 4.5 MB limit.
 */
export default function RenderInputModeSelector({ value, onChange, uploadImage, onUploadImage, compact }: Props) {
  const tx = useUiText();
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_UPLOAD_BYTES) {
      alert(tx("Choose a JPEG or PNG image under 15 MB."));
      return;
    }
    const dataUrl = await blobToDataUrl(file);
    onUploadImage(await toJpegDataUrl(dataUrl, STORED_RENDER_MAX_SIDE, BASE_IMAGE_QUALITY));
    onChange("upload");
  };

  return (
    <div className="mb-3">
      <label className="mb-1 block text-[10px] font-bold text-gray-400 uppercase">{tx("Render Mode")}</label>
      <div className="grid grid-cols-3 gap-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              onChange(m.id);
              if (m.id === "upload" && !uploadImage) fileRef.current?.click();
            }}
            className={`rounded-lg px-2 ${compact ? "py-2" : "py-2.5"} text-center transition-colors ${value === m.id ? "bg-brand-teal-700 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
          >
            <div className="text-[10px] font-bold">{tx(compact ? m.short : m.label)}</div>
          </button>
        ))}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {value === "scene" && (
        <p className="mt-1.5 text-[10px] text-brand-teal-600 bg-brand-teal-50 border border-brand-teal-200 rounded-md px-2 py-1.5">
          {tx("The image starts from the exact 3D view on screen. Turn the camera or pick a preset first.")}
        </p>
      )}
      {value === "upload" && (
        <div className="mt-1.5 flex items-center gap-2 rounded-md border border-brand-teal-200 bg-brand-teal-50 px-2 py-1.5">
          {uploadImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={uploadImage} alt={tx("Base image")} className="h-10 w-14 rounded object-cover" />
          ) : (
            <span className="text-[10px] text-brand-teal-600">{tx("No image chosen yet.")}</span>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="ml-auto rounded border border-brand-teal-700 px-2 py-1 text-[10px] font-semibold text-brand-teal-700 hover:bg-white"
          >
            {uploadImage ? tx("Change image") : tx("Choose image")}
          </button>
        </div>
      )}
    </div>
  );
}
