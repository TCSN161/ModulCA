"use client";

/**
 * Waiting-list form of /anexa-construita. Sends through the same lead API as /contact
 * (kind "contact", topic "regularization"): same validation, honeypot and rate limit, no new email path.
 */
import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { sendLead, type SendOutcome } from "@/features/leads/client";
import { LEADS_UI } from "@/features/leads/i18n";
import { Field, Honeypot, inputCls, PrivacyNote, SendError, TextField } from "@/features/leads/components/fields";
import { COUNTY_CENTROIDS } from "@/features/express/countyCentroids";
import { ANNEX_KINDS, REGULARIZATION_UI as T, type AnnexKind } from "../i18n";
import { hasContact, regularizationLead, type RegularizationAnswers } from "../message";

const COUNTIES = Object.values(COUNTY_CENTROIDS).map((c) => c.name).sort((a, b) => a.localeCompare(b, "ro"));
const labelCls = "mb-1 block text-xs font-semibold text-brand-charcoal";

export default function RegularizationForm() {
  const lang = useLocale() as Locale;
  const [f, setF] = useState<RegularizationAnswers>({
    name: "", email: "", phone: "", county: "", areaM2: "", kind: "kitchen", cadastral: "", notes: "", website: "",
  });
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const [noContact, setNoContact] = useState(false);
  const set = (patch: Partial<RegularizationAnswers>) => setF((p) => ({ ...p, ...patch }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!hasContact(f)) {
      setNoContact(true);
      return;
    }
    setNoContact(false);
    setBusy(true);
    setOutcome(await sendLead(regularizationLead(f, lang)));
    setBusy(false);
  };

  if (outcome === "ok") {
    return (
      <div role="status" className="rounded-[12px] border border-emerald-200 bg-emerald-50 p-5" data-testid="regularization-sent">
        <p className="font-semibold text-emerald-900">{T.sentTitle[lang]}</p>
        <p className="mt-1 text-sm text-emerald-900">{T.sentText[lang]}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="relative space-y-4" data-testid="regularization-form">
      <Honeypot value={f.website} onChange={(website) => set({ website })} />
      <Field label={LEADS_UI.name[lang]} value={f.name} onChange={(e) => set({ name: e.target.value })} required maxLength={120} autoComplete="name" />
      <div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={T.email[lang]} type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} maxLength={254} autoComplete="email" />
          <Field label={T.phone[lang]} type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={40} autoComplete="tel" />
        </div>
        <p className={`mt-1 text-xs ${noContact ? "font-semibold text-red-700" : "text-brand-gray"}`} role={noContact ? "alert" : undefined}>
          {noContact ? T.contactMissing[lang] : T.contactHint[lang]}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className={labelCls}>{T.county[lang]}</span>
          <select className={inputCls} value={f.county} onChange={(e) => set({ county: e.target.value })} required>
            <option value="">{T.countyPick[lang]}</option>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <Field
          label={T.area[lang]}
          type="number"
          inputMode="numeric"
          min={1}
          max={2000}
          step="any"
          value={f.areaM2}
          onChange={(e) => set({ areaM2: e.target.value })}
          required
        />
        <label className="block">
          <span className={labelCls}>{T.kind[lang]}</span>
          <select className={inputCls} value={f.kind} onChange={(e) => set({ kind: e.target.value as AnnexKind })}>
            {ANNEX_KINDS.map((k) => <option key={k} value={k}>{T.kinds[k][lang]}</option>)}
          </select>
        </label>
      </div>
      <div>
        <Field label={T.cadastral[lang]} value={f.cadastral} onChange={(e) => set({ cadastral: e.target.value })} maxLength={40} />
        <p className="mt-1 text-xs text-brand-gray">{T.cadastralHint[lang]}</p>
      </div>
      <TextField label={T.notes[lang]} value={f.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={2000} rows={3} />
      <PrivacyNote lang={lang} />
      <SendError outcome={outcome} lang={lang} />
      <button type="submit" disabled={busy} className="btn-primary min-h-[44px] w-full disabled:opacity-50 sm:w-auto">
        {busy ? LEADS_UI.sending[lang] : T.send[lang]}
      </button>
    </form>
  );
}
