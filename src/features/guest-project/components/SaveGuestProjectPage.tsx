"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useAuthStore } from "@/features/auth/store";
import { ANNEX_ENTRY_TEXT } from "@/features/design/annex/annexEntryText";
import { uiLocale } from "@/features/design/rules/uiText";
import { GUEST_SCOPE } from "@/shared/lib/projectScope";
import { withReturnTo } from "@/shared/lib/returnTo";
import { claimGuestProject, type ClaimResult } from "../claimGuestProject";
import { SAVE_PROJECT_PATH, hasGuestIntent, hasGuestProject, readGuestMeta } from "../guestProject";
import { GUEST_TEXT as T } from "../guestProjectText";

type State = "wait" | "ask" | "saving" | Extract<ClaimResult, { status: "limit" | "failed" }>;

const LINK = "flex min-h-[44px] items-center justify-center rounded-[12px] border border-brand-bone-300 px-4 py-2 text-sm font-semibold text-brand-charcoal hover:bg-brand-bone-100";
const MAIN = "btn-primary min-h-[44px] w-full px-4 py-2.5 text-sm";

/** /save-project — opened after sign-in: copies the visitor's annex into the account, then opens it there. */
export default function SaveGuestProjectPage() {
  const router = useRouter();
  const lang = uiLocale(useLocale());
  const { isAuthenticated, sessionChecked } = useAuthStore();
  const [state, setState] = useState<State>("wait");
  const started = useRef(false);

  const save = useCallback(async () => {
    setState("saving");
    const r = await claimGuestProject(ANNEX_ENTRY_TEXT.newProjectPlaceholder[lang]);
    if (r.status === "saved") router.replace(`/project/${r.id}/${r.step}`);
    else if (r.status === "none") router.replace("/dashboard");
    else setState(r);
  }, [lang, router]);

  useEffect(() => {
    // sessionChecked, not just isAuthenticated: the plan (and its project limit) is known only then
    if (!sessionChecked || started.current) return;
    if (!isAuthenticated) {
      router.replace(withReturnTo("/login", SAVE_PROJECT_PATH));
      return;
    }
    started.current = true;
    if (!hasGuestProject()) router.replace("/dashboard");
    else if (hasGuestIntent()) void save();
    else setState("ask");
  }, [sessionChecked, isAuthenticated, router, save]);

  const result = typeof state === "object" ? state : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-bone-100 px-4">
      <div className="w-full max-w-md rounded-[16px] bg-white p-6 shadow-card" data-testid="save-project">
        <h1 className="mb-2 text-xl font-bold text-brand-charcoal">{T.title[lang]}</h1>
        {(state === "wait" || state === "saving") && (
          <p role="status" className="flex items-center gap-3 text-sm text-brand-gray">
            <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-brand-olive-700 border-t-transparent" aria-hidden />
            {state === "saving" && T.saving[lang]}
          </p>
        )}
        {state === "ask" && (
          <>
            <p className="mb-5 text-sm text-brand-charcoal">{T.found[lang]}</p>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={save} className={MAIN} data-testid="save-yes">{T.keep[lang]}</button>
              <Link href="/dashboard" className={LINK}>{T.notNow[lang]}</Link>
            </div>
          </>
        )}
        {result && (
          <>
            <p role="alert" className="mb-5 text-sm text-brand-charcoal" data-testid={`save-${result.status}`}>
              {result.status === "limit" ? T.limit[lang].replace("{n}", String(result.max)) : T.failed[lang]}
            </p>
            <div className="flex flex-col gap-2">
              {result.status === "limit" && <Link href="/dashboard" className={`${MAIN} text-center`}>{T.myProjects[lang]}</Link>}
              <button type="button" onClick={save} className={result.status === "limit" ? LINK : MAIN} data-testid="save-retry">{T.retry[lang]}</button>
              <Link href={`/project/${GUEST_SCOPE}/${readGuestMeta().step ?? "design"}`} className={LINK}>{T.backToAnnex[lang]}</Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
