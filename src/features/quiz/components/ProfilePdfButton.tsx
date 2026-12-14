"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { QUIZ_UI as T } from "../i18n";
import { useQuizStore } from "../store";

/** The PDF library is large: it is downloaded only when somebody asks for the PDF. */
export function ProfilePdfButton() {
  const lang = useLocale() as Locale;
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  const download = async () => {
    const profile = useQuizStore.getState().profile;
    if (!profile) return;
    setState("busy");
    try {
      const { exportQuizProfilePdf } = await import("../exportPdf");
      await exportQuizProfilePdf(profile, lang);
      setState("idle");
    } catch {
      setState("failed");
    }
  };

  return (
    <button
      onClick={download}
      disabled={state === "busy"}
      className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 hover:underline disabled:opacity-60"
    >
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
      </svg>
      <span aria-live="polite">
        {state === "busy" ? T.pdfBusy[lang] : state === "failed" ? T.pdfFailed[lang] : T.pdf[lang]}
      </span>
    </button>
  );
}
