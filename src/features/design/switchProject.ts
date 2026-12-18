/**
 * Move the design + land stores between projects (see shared/lib/projectScope).
 * The in-memory stores always hold exactly one project's data.
 */

import { useDesignStore } from "./store";
import { useLandStore } from "@/features/land/store";
import { readLandFromStorage, writeLandToStorage } from "@/features/land/persistence";
import {
  DRAFT_SCOPE,
  GUEST_SCOPE,
  getProjectScope,
  setProjectScope,
  scopedKey,
  removeScoped,
} from "@/shared/lib/projectScope";
import { copySelectedProducts, removeSelectedProducts } from "./productSelection";

const KEYS = ["modulca-design", "modulca-land"] as const;

const clearScope = (scope: string) => {
  KEYS.forEach((k) => removeScoped(k, scope));
  removeSelectedProducts(scope);
};
const clearDraft = () => clearScope(DRAFT_SCOPE);
/** Only after the visitor project is safely in an account (claimGuestProject) */
export const clearGuestStores = () => clearScope(GUEST_SCOPE);

/** Load `id`'s local data into the stores. No-op when already there. */
export function switchProjectScope(id: string): void {
  if (getProjectScope() === id) return;
  // Scope first: the stores' auto-save must never write into the project we leave
  setProjectScope(id);
  const land = readLandFromStorage();
  useLandStore.setState({ ...useLandStore.getInitialState(), ...land }, true);
  useDesignStore.setState(useDesignStore.getInitialState(), true);
  useDesignStore.getState().loadFromLocalStorage();
}

/** Start an empty project that has no id yet (wizard, express, templates) */
export function startDraftProject(): void {
  setProjectScope(DRAFT_SCOPE);
  useLandStore.setState(useLandStore.getInitialState(), true);
  useDesignStore.setState(useDesignStore.getInitialState(), true);
  clearDraft();
}

export function hasDraftProject(): boolean {
  try {
    return KEYS.some((k) => localStorage.getItem(scopedKey(k, DRAFT_SCOPE)) !== null);
  } catch {
    return false;
  }
}

/**
 * Give a newly created project a local copy of what is in the stores now
 * (and of the selected products, which live only in localStorage).
 * A draft *becomes* that project (later writes go there); saving a copy of an
 * existing one (e.g. "demo" → cloud) leaves the current scope alone.
 */
export function copyStoresToProject(id: string): void {
  const from = getProjectScope();
  if (id === from) return;
  const design = useDesignStore.getState();
  setProjectScope(id);
  if (design.modules.length > 0) design.saveToLocalStorage();
  writeLandToStorage(useLandStore.getState().getSnapshot());
  copySelectedProducts(from, id);
  if (from === DRAFT_SCOPE) clearDraft();
  else setProjectScope(from);
}
