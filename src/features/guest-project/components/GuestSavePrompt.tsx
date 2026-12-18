"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { uiLocale } from "@/features/design/rules/uiText";
import { withReturnTo } from "@/shared/lib/returnTo";
import { GUEST_SCOPE } from "@/shared/lib/projectScope";
import { noteGuestReturn } from "../guestProject";
import { GUEST_TEXT as T } from "../guestProjectText";
import { useGuestPrompt, type GuestPrompt } from "../promptStore";

const NOTE_MS = 6000;
/** Above the step footer and the menu on a phone, above the round buttons on a computer */
const CORNER = "fixed inset-x-3 bottom-[8.5rem] z-50 md:inset-x-auto md:bottom-24 md:right-6 md:w-96";

export default function GuestSavePrompt({ kind, step }: { kind: GuestPrompt; step: string }) {
  const lang = uiLocale(useLocale());
  const { decline, close } = useGuestPrompt();
  const box = useRef<HTMLDivElement>(null);
  const returnTo = `/project/${GUEST_SCOPE}/${step}`;
  const keepWish = () => noteGuestReturn(returnTo);

  useEffect(() => {
    if (kind !== "note") return;
    const t = setTimeout(close, NOTE_MS);
    return () => clearTimeout(t);
  }, [kind, close]);

  useEffect(() => {
    if (kind !== "save") return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return decline();
      if (e.key !== "Tab" || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>("a, button")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey ? at <= 0 : at === items.length - 1) {
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0].focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, [kind, decline]);

  if (kind === "note") {
    return (
      <div role="status" data-testid="guest-note" className={`${CORNER} flex items-center justify-between gap-3 rounded-[12px] bg-brand-charcoal px-4 py-3 text-sm text-white shadow-lg`}>
        <span>{T.savedHere[lang]}</span>
        <Link href={withReturnTo("/register", returnTo)} onClick={keepWish} className="shrink-0 font-semibold underline">
          {T.create[lang]}
        </Link>
      </div>
    );
  }

  const body = (
    <>
      <h2 id="guest-prompt-title" className="text-lg font-bold text-brand-charcoal">{T.title[lang]}</h2>
      <p className="mt-1 text-sm text-brand-charcoal">{T.ask[lang]}</p>
      <p className="mt-2 text-xs text-brand-gray">{T.onlyHere[lang]}</p>
      <div className="mt-4 flex flex-col gap-2">
        <Link href={withReturnTo("/register", returnTo)} onClick={keepWish} className="btn-primary min-h-[44px] px-4 py-2.5 text-center text-sm" data-testid="guest-create">
          {T.create[lang]}
        </Link>
        <Link href={withReturnTo("/login", returnTo)} onClick={keepWish} className="flex min-h-[44px] items-center justify-center rounded-[12px] border border-brand-bone-300 px-4 py-2 text-sm font-semibold text-brand-charcoal hover:bg-brand-bone-100" data-testid="guest-signin">
          {T.signIn[lang]}
        </Link>
        <button type="button" onClick={decline} className="min-h-[44px] px-4 py-2 text-sm font-medium text-brand-gray hover:text-brand-charcoal" data-testid="guest-without">
          {T.without[lang]}
        </button>
      </div>
    </>
  );

  if (kind === "auto") {
    return (
      <section aria-labelledby="guest-prompt-title" data-testid="guest-prompt-auto" className={`${CORNER} rounded-[16px] border border-brand-bone-300 bg-white p-4 shadow-2xl`}>
        {body}
      </section>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={decline} aria-hidden />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="guest-prompt-title" tabIndex={-1} data-testid="guest-prompt" className="relative w-full max-w-sm rounded-[16px] bg-white p-5 shadow-2xl outline-none">
        {body}
      </div>
    </div>
  );
}
