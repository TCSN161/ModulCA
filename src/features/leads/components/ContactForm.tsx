"use client";

import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { sendLead, sendSubscribe, type SendOutcome } from "../client";
import { LEADS_UI as T, TOPIC_UI } from "../i18n";
import { LEAD_TOPICS, type LeadTopic } from "../schema";
import { Field, Honeypot, inputCls, NewsConsent, NewsResult, PrivacyNote, SendError, TextField } from "./fields";

/** 6.05 — the form of /contact. */
export default function ContactForm({ initialTopic, initialMessage = "" }: { initialTopic: LeadTopic; initialMessage?: string }) {
  const lang = useLocale() as Locale;
  const [f, setF] = useState({ name: "", email: "", topic: initialTopic, message: initialMessage, website: "" });
  const [news, setNews] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const [newsOutcome, setNewsOutcome] = useState<SendOutcome | null>(null);
  const set = (patch: Partial<typeof f>) => setF((p) => ({ ...p, ...patch }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const r = await sendLead({ kind: "contact", locale: lang, ...f });
    if (r === "ok" && news) setNewsOutcome(await sendSubscribe({ email: f.email, consent: true, locale: lang, source: "contact", website: f.website }));
    setOutcome(r);
    setBusy(false);
  };

  if (outcome === "ok") {
    return (
      <div role="status" className="rounded-[12px] border border-emerald-200 bg-emerald-50 p-5" data-testid="contact-sent">
        <p className="font-semibold text-emerald-900">{T.sentTitle[lang]}</p>
        <p className="mt-1 text-sm text-emerald-900">{T.replyTime[lang]}</p>
        <NewsResult outcome={newsOutcome} lang={lang} />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="relative space-y-4" data-testid="contact-form">
      <Honeypot value={f.website} onChange={(website) => set({ website })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={T.name[lang]} value={f.name} onChange={(e) => set({ name: e.target.value })} required maxLength={120} autoComplete="name" />
        <Field label={T.email[lang]} type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} required maxLength={254} autoComplete="email" />
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-brand-charcoal">{T.topic[lang]}</span>
        <select className={inputCls} value={f.topic} onChange={(e) => set({ topic: e.target.value as LeadTopic })}>
          {LEAD_TOPICS.map((k) => <option key={k} value={k}>{TOPIC_UI[k][lang]}</option>)}
        </select>
      </label>
      <TextField label={T.message[lang]} value={f.message} onChange={(e) => set({ message: e.target.value })} required rows={6} />
      <NewsConsent checked={news} onChange={setNews} lang={lang} />
      <PrivacyNote lang={lang} />
      <SendError outcome={outcome} lang={lang} />
      <button type="submit" disabled={busy} className="btn-primary min-h-[44px] w-full disabled:opacity-50 sm:w-auto">
        {busy ? T.sending[lang] : T.send[lang]}
      </button>
    </form>
  );
}
