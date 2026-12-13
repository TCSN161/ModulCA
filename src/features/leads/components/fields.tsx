"use client";

/** 6.05 — small parts shared by the lead forms. */
import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/features/showcase/uses"; // not COMPANY: it would put the phone and bank data in the browser bundle
import type { Locale } from "@/i18n/config";
import type { SendOutcome } from "../client";
import { LEADS_UI as T } from "../i18n";

/** 16 px on phones: iOS zooms into smaller fields. */
export const inputCls =
  "w-full rounded-lg border border-brand-bone-300 bg-white px-3 py-2.5 text-base text-brand-charcoal focus:border-brand-teal-800 focus:outline-none focus:ring-1 focus:ring-brand-teal-800 sm:text-sm";
const labelCls = "mb-1 block text-xs font-semibold text-brand-charcoal";

export function Field({ label, ...p }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <input id={id} className={inputCls} {...p} />
    </div>
  );
}

export function TextField({ label, ...p }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <textarea id={id} rows={4} maxLength={4000} className={inputCls} {...p} />
    </div>
  );
}

/** Off screen, out of the tab order and the accessibility tree: only bots fill it. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}

export function PrivacyNote({ lang }: { lang: Locale }) {
  return (
    <p className="text-xs leading-relaxed text-brand-gray">
      {T.privacyNote[lang]} <Link href="/privacy" className="underline">{T.privacyLink[lang]}</Link>.
    </p>
  );
}

/** Separate consent, never pre-ticked. */
export function NewsConsent({ checked, onChange, lang, required }: { checked: boolean; onChange: (v: boolean) => void; lang: Locale; required?: boolean }) {
  return (
    <label className="flex items-start gap-2.5 text-xs leading-relaxed text-brand-gray">
      <input
        type="checkbox"
        checked={checked}
        required={required}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-teal-800"
      />
      <span>{T.newsConsent[lang]}</span>
    </label>
  );
}

export const MailLink = () => (
  <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">{CONTACT_EMAIL}</a>
);

export function SendError({ outcome, lang }: { outcome: SendOutcome | null; lang: Locale }) {
  if (!outcome || outcome === "ok" || outcome === "manual") return null;
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {outcome === "invalid" ? T.errInvalid[lang] : <>{(outcome === "rate_limited" ? T.errLimit : T.errSend)[lang]} <MailLink />.</>}
    </p>
  );
}

/** Line under "message received" when the visitor also ticked the news box. */
export function NewsResult({ outcome, lang }: { outcome: SendOutcome | null; lang: Locale }) {
  if (!outcome) return null;
  const t = outcome === "ok" ? T.newsSent : outcome === "manual" ? T.newsManual : T.newsNotSent;
  return <p className="mt-2 text-sm text-emerald-900">{t[lang]}</p>;
}
