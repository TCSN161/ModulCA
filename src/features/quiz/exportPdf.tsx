"use client";

import { pdf } from "@react-pdf/renderer";
import type { Locale } from "@/i18n/config";
import { registerPdfFonts } from "@/features/presentation/components/pdf/fonts";
import { ProfilePdf } from "./pdf/ProfilePdf";
import type { QuizProfile } from "./store";

/** Make the PDF of the quiz result and save it. Loaded on demand: the PDF library is large. */
export async function exportQuizProfilePdf(profile: QuizProfile, lang: Locale): Promise<void> {
  registerPdfFonts();
  const blob = await pdf(<ProfilePdf profile={profile} lang={lang} date={new Date()} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `modulca-${profile.primaryStyle}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
