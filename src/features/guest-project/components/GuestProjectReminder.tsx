"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { uiLocale } from "@/features/design/rules/uiText";
import { SAVE_PROJECT_PATH, hasGuestProject, patchGuestMeta, readGuestMeta, rememberGuestIntent } from "../guestProject";
import { GUEST_TEXT as T } from "../guestProjectText";

/** Dashboard: an annex started without an account is still only in this browser. */
export default function GuestProjectReminder() {
  const lang = uiLocale(useLocale());
  const [show, setShow] = useState(false);
  // localStorage only after mount
  useEffect(() => setShow(hasGuestProject() && !readGuestMeta().reminderHidden), []);
  if (!show) return null;

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-[12px] border border-brand-bone-300 bg-white p-4 sm:flex-row sm:items-center sm:justify-between" data-testid="guest-reminder">
      <p className="text-sm text-brand-charcoal">{T.found[lang]}</p>
      <div className="flex shrink-0 gap-2">
        <Link href={SAVE_PROJECT_PATH} onClick={() => rememberGuestIntent(null)} className="btn-primary px-4 py-2 text-sm">
          {T.keep[lang]}
        </Link>
        <button
          type="button"
          onClick={() => {
            patchGuestMeta({ reminderHidden: true });
            setShow(false);
          }}
          className="px-3 py-2 text-sm text-brand-gray hover:text-brand-charcoal"
        >
          {T.close[lang]}
        </button>
      </div>
    </div>
  );
}
