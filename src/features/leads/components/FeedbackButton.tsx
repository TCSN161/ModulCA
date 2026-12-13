"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { useProjectId } from "@/shared/hooks/useProjectId";
import { sendLead, type SendOutcome } from "../client";
import { LEADS_UI as T } from "../i18n";
import { Field, Honeypot, SendError, TextField } from "./fields";

/** 6.05 — small feedback button on every project step: what went wrong, which page, optional email. */
export default function FeedbackButton() {
  const lang = useLocale() as Locale;
  const pathname = usePathname() ?? "/";
  const projectId = useProjectId();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ message: "", email: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector("textarea")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const r = await sendLead({ kind: "feedback", locale: lang, page: pathname, projectId, ...f });
    setOutcome(r);
    if (r === "ok") setF({ message: "", email: "", website: "" });
    setBusy(false);
  };

  const toggle = () => {
    setOpen((o) => !o);
    setOutcome(null);
  };

  return (
    <div ref={root} className="fixed bottom-[8.5rem] left-3 z-40 md:bottom-6 md:left-6">
      {open && (
        <div
          role="dialog"
          aria-label={T.fbOpen[lang]}
          className="absolute bottom-12 left-0 w-[min(20rem,calc(100vw-1.5rem))] rounded-[16px] border border-brand-bone-300 bg-white p-4 shadow-2xl"
          data-testid="feedback-panel"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-brand-charcoal">{T.fbOpen[lang]}</h3>
            <button type="button" onClick={toggle} aria-label={T.close[lang]} className="flex h-8 w-8 items-center justify-center text-brand-gray hover:text-brand-charcoal">✕</button>
          </div>
          {outcome === "ok" ? (
            <p role="status" className="text-sm text-emerald-800" data-testid="feedback-sent">{T.fbSent[lang]}</p>
          ) : (
            <form onSubmit={submit} className="relative space-y-3">
              <Honeypot value={f.website} onChange={(website) => setF((p) => ({ ...p, website }))} />
              <TextField label={T.fbMessage[lang]} value={f.message} onChange={(e) => setF((p) => ({ ...p, message: e.target.value }))} required rows={3} />
              <Field label={T.fbEmail[lang]} type="email" value={f.email} onChange={(e) => setF((p) => ({ ...p, email: e.target.value }))} maxLength={254} autoComplete="email" />
              <p className="break-all text-[11px] text-brand-gray">{T.fbPage[lang]} {pathname}</p>
              <SendError outcome={outcome} lang={lang} />
              <button type="submit" disabled={busy} className="min-h-[40px] w-full rounded-lg bg-brand-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-teal-700 disabled:opacity-50">
                {busy ? T.sending[lang] : T.fbSend[lang]}
              </button>
            </form>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        title={T.fbOpen[lang]}
        data-testid="feedback-button"
        className="rounded-full border border-brand-bone-300 bg-white/95 px-3 py-2 text-xs font-semibold text-brand-charcoal shadow-md hover:bg-brand-bone-100"
      >
        {T.fbShort[lang]}
      </button>
    </div>
  );
}
