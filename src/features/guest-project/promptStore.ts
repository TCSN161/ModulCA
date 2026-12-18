import { create } from "zustand";
import { patchGuestMeta, readGuestMeta } from "./guestProject";

/**
 * Which account prompt is on screen in the visitor project:
 *  save = the person pressed Save (dialog); auto = shown once by itself (a card, the page stays usable);
 *  note = Save pressed again after "Continue without an account" (one line that goes away).
 */
export type GuestPrompt = "save" | "auto" | "note";

interface GuestPromptStore {
  prompt: GuestPrompt | null;
  /** Save pressed. `always`: the header button, whose only job is to open the prompt. */
  askSave: (always?: boolean) => void;
  askOnce: () => void;
  decline: () => void;
  close: () => void;
}

export const useGuestPrompt = create<GuestPromptStore>((set) => ({
  prompt: null,
  askSave: (always = false) => {
    patchGuestMeta({ prompted: true });
    set({ prompt: !always && readGuestMeta().declined ? "note" : "save" });
  },
  askOnce: () => {
    const m = readGuestMeta();
    if (m.prompted || m.declined) return;
    patchGuestMeta({ prompted: true });
    set({ prompt: "auto" });
  },
  decline: () => {
    patchGuestMeta({ declined: true });
    set({ prompt: null });
  },
  close: () => set({ prompt: null }),
}));
