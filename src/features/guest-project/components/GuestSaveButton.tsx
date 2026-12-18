"use client";

import { useLocale } from "next-intl";
import { CloudOff } from "lucide-react";
import { uiLocale } from "@/features/design/rules/uiText";
import { useAuthReady } from "@/features/design/hooks/useAuthReady";
import { useDesignStore } from "@/features/design/store";
import { GUEST_TEXT as T } from "../guestProjectText";
import { useGuestPrompt } from "../promptStore";

/** Save button in the header of the visitor project: says where the project is kept, opens the account prompt. */
export default function GuestSaveButton() {
  const lang = uiLocale(useLocale());
  const authReady = useAuthReady();
  if (!authReady) return null;

  return (
    <div className="flex items-center gap-2">
      <span className="hidden whitespace-nowrap text-xs text-gray-500 xl:inline">{T.headerNote[lang]}</span>
      <button
        type="button"
        data-testid="guest-save"
        title={T.onlyHere[lang]}
        onClick={() => {
          useDesignStore.getState().saveToLocalStorage();
          useGuestPrompt.getState().askSave(true);
        }}
        className="flex min-h-[32px] items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:border-gray-300 hover:bg-gray-50"
      >
        <CloudOff size={13} aria-hidden />
        {T.headerSave[lang]}
      </button>
    </div>
  );
}
