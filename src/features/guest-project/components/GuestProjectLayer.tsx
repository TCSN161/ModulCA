"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/features/auth/store";
import { useDesignStore } from "@/features/design/store";
import { GUEST_SCOPE, getProjectScope } from "@/shared/lib/projectScope";
import { SAVE_PROJECT_PATH, guestStep, hasGuestProject, isGuestMetaKey, readGuestMeta, rememberGuestIntent } from "../guestProject";
import { useGuestPrompt } from "../promptStore";
import GuestSavePrompt from "./GuestSavePrompt";

/** Steps that show the annex in 3D or its price: leaving one is the natural moment to offer an account. */
const SEEN_STEPS = ["output", "visualize", "walkthrough", "finalize"];

/** Everything specific to /project/guest/…: local saving, the account prompt, and the way out once signed in. */
export default function GuestProjectLayer() {
  const router = useRouter();
  const step = guestStep(usePathname());
  const { isAuthenticated, userId, sessionChecked } = useAuthStore();
  const { prompt, askOnce, close } = useGuestPrompt();
  const lastStep = useRef(step);

  useEffect(() => {
    const from = lastStep.current;
    lastStep.current = step;
    if (from === step || useDesignStore.getState().modules.length === 0) return;
    // The store saves itself only when the modules change; finishes and style are saved here
    if (getProjectScope() === GUEST_SCOPE) useDesignStore.getState().saveToLocalStorage();
    if (sessionChecked && !isAuthenticated && from && SEEN_STEPS.includes(from)) askOnce();
  }, [step, sessionChecked, isAuthenticated, askOnce]);

  // Signed in, nothing kept here: already copied → that project; else the normal start
  useEffect(() => {
    if (!sessionChecked || !isAuthenticated || hasGuestProject()) return;
    const m = readGuestMeta();
    router.replace(m.claimedAs && m.claimedBy === userId ? `/project/${m.claimedAs}/${step ?? "design"}` : "/project/new?start=annex");
  }, [sessionChecked, isAuthenticated, userId, step, router]);

  // Signed in and Save pressed: no prompt needed, straight to the account
  useEffect(() => {
    if (!prompt || !isAuthenticated) return;
    close();
    if (!hasGuestProject()) return;
    rememberGuestIntent(step);
    router.push(SAVE_PROJECT_PATH);
  }, [prompt, isAuthenticated, step, router, close]);

  // Another tab copied this project into an account: do not keep editing the old copy
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isGuestMetaKey(e.key) && readGuestMeta().claimedAs && !hasGuestProject()) window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // A prompt left open must not follow the visitor out of the project
  useEffect(() => close, [close]);

  return prompt && !isAuthenticated ? <GuestSavePrompt kind={prompt} step={step ?? "design"} /> : null;
}
