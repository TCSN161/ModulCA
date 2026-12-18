"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { uiLocale } from "@/features/design/rules/uiText";
import { GUEST_SCOPE } from "@/shared/lib/projectScope";
import { GUEST_TEXT as T } from "../guestProjectText";

/** First step of the annex entry, without an account: where the project is kept, and the way back to one already started. */
export default function GuestEntryNote({ started }: { started: boolean }) {
  const lang = uiLocale(useLocale());
  return (
    <div className="mb-6 rounded-[12px] border border-brand-bone-300 bg-white px-4 py-3 text-sm text-brand-charcoal" data-testid="guest-entry-note">
      <p>{T.entryNote[lang]}</p>
      {started && (
        <Link href={`/project/${GUEST_SCOPE}/design`} className="mt-2 inline-block font-semibold text-brand-teal-800 underline" data-testid="guest-resume">
          {T.resume[lang]} →
        </Link>
      )}
    </div>
  );
}
