"use client";

/**
 * Short contact form of /design-offices. Sends through the same lead API as /contact
 * (kind "contact", topic "partner"): same validation, honeypot and rate limit, no new email path.
 */
import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { sendLead, type SendOutcome } from "@/features/leads/client";
import { LEADS_UI } from "@/features/leads/i18n";
import { Field, Honeypot, inputCls, PrivacyNote, SendError, TextField } from "@/features/leads/components/fields";
import { OFFICES_UI as T } from "../i18n";

type PlanChoice = "architect" | "constructor" | "unsure";

export default function OfficeForm({ planLabels }: { planLabels: Record<"architect" | "constructor", string> }) {
  const lang = useLocale() as Locale;
  const [f, setF] = useState({ name: "", office: "", email: "", plan: "unsure" as PlanChoice, message: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const set = (patch: Partial<typeof f>) => setF((p) => ({ ...p, ...patch }));
  const planText = (p: PlanChoice) => (p === "unsure" ? T.planUnsure[lang] : planLabels[p]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    // The team reads Romanian: the tag is always the RO one, the visitor's own words follow as written.
    const head = [T.leadTag.ro, f.office.trim() && `Birou: ${f.office.trim()}`, `Plan: ${planText(f.plan)}`].filter(Boolean).join("\n");
    const r = await sendLead({
      kind: "contact",
      locale: lang,
      topic: "partner",
      name: f.name,
      email: f.email,
      message: `${head}\n\n${f.message}`,
      website: f.website,
    });
    setOutcome(r);
    setBusy(false);
  };

  if (outcome === "ok") {
    return (
      <div role="status" className="rounded-[12px] border border-emerald-200 bg-emerald-50 p-5" data-testid="office-sent">
        <p className="font-semibold text-emerald-900">{LEADS_UI.sentTitle[lang]}</p>
        <p className="mt-1 text-sm text-emerald-900">{LEADS_UI.replyTime[lang]}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="relative space-y-4" data-testid="office-form">
      <Honeypot value={f.website} onChange={(website) => set({ website })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={LEADS_UI.name[lang]} value={f.name} onChange={(e) => set({ name: e.target.value })} required maxLength={120} autoComplete="name" />
        <Field label={LEADS_UI.email[lang]} type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} required maxLength={254} autoComplete="email" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={T.office[lang]} value={f.office} onChange={(e) => set({ office: e.target.value })} maxLength={120} autoComplete="organization" />
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-brand-charcoal">{T.plan[lang]}</span>
          <select className={inputCls} value={f.plan} onChange={(e) => set({ plan: e.target.value as PlanChoice })}>
            {(["architect", "constructor", "unsure"] as const).map((p) => <option key={p} value={p}>{planText(p)}</option>)}
          </select>
        </label>
      </div>
      <TextField
        label={LEADS_UI.message[lang]}
        value={f.message}
        onChange={(e) => set({ message: e.target.value })}
        placeholder={T.messagePlaceholder[lang]}
        maxLength={3500}
        required
        rows={4}
      />
      <PrivacyNote lang={lang} />
      <SendError outcome={outcome} lang={lang} />
      <button type="submit" disabled={busy} className="btn-primary min-h-[44px] w-full disabled:opacity-50 sm:w-auto">
        {busy ? LEADS_UI.sending[lang] : LEADS_UI.send[lang]}
      </button>
    </form>
  );
}
