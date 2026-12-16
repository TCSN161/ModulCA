"use client";

/**
 * "Download full size" for a saved render (16 Dec 2026).
 * Uses the full-size copy (`fullPath`) when there is one, else the stored
 * preview. Fetches the bytes first, so the browser saves a file instead of
 * opening the signed URL (the `download` attribute is ignored cross-origin).
 */

import { useState } from "react";
import type { SavedRender } from "../../store";
import { fullRenderUrl } from "../../renderSync";
import { useUiText } from "@/i18n/useUiText";

function fileName(render: SavedRender): string {
  const base = (render.label || "render").normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `modulca-${base || "render"}-${render.id}.jpg`;
}

export default function SavedRenderDownload({ render, className = "" }: { render: SavedRender; className?: string }) {
  const tx = useUiText();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const url = await fullRenderUrl(render);
      if (!url) throw new Error("no url");
      const blob = await (await fetch(url)).blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = fileName(render);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      data-testid="saved-render-download"
      className={`rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white hover:bg-black/75 disabled:opacity-60 ${className}`}
    >
      {busy ? "…" : failed ? tx("Download failed, try again") : `⬇ ${render.fullPath ? tx("Download full size") : tx("Download")}`}
    </button>
  );
}
