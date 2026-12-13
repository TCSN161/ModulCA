"use client";

import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { sendSubscribe, type SendOutcome } from "../client";
import { LEADS_UI as T } from "../i18n";
import { Field, Honeypot, NewsConsent, SendError } from "./fields";

/** 6.05 — email list signup: unticked consent, then a confirmation link by email. */
export default function NewsletterForm() {
  const lang = useLocale() as Locale;
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !consent) return;
    setBusy(true);
    setOutcome(await sendSubscribe({ email, consent: true, locale: lang, source: "page", website }));
    setBusy(false);
  };

  if (outcome === "ok" || outcome === "manual") {
    return (
      <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900" data-testid="news-sent">
        {(outcome === "ok" ? T.newsSent : T.newsManual)[lang]}
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="relative space-y-3" data-testid="news-form">
      <Honeypot value={website} onChange={setWebsite} />
      <Field label={T.email[lang]} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} autoComplete="email" />
      <NewsConsent checked={consent} onChange={setConsent} lang={lang} required />
      <SendError outcome={outcome} lang={lang} />
      <button type="submit" disabled={busy} className="btn-secondary min-h-[44px] w-full disabled:opacity-50">
        {busy ? T.sending[lang] : T.newsSend[lang]}
      </button>
    </form>
  );
}
