"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { sendSubscription, type SendOutcome } from "../client";
import { LEADS_UI as T } from "../i18n";
import { MailLink } from "./fields";

/**
 * 6.05 — /newsletter/confirm#token and /newsletter/unsubscribe#token.
 * The token is in the hash, so it never reaches server logs, referrers or analytics.
 * A button does the work, because mail scanners open every link.
 */
export default function SubscriptionAction({ action }: { action: "confirm" | "unsubscribe" }) {
  const lang = useLocale() as Locale;
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const confirm = action === "confirm";

  useEffect(() => {
    const read = () => setToken(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const run = async () => {
    setBusy(true);
    setOutcome(await sendSubscription(token ?? "", action));
    setBusy(false);
  };

  const expired = token === "" || outcome === "expired" || outcome === "invalid";
  return (
    <div className="rounded-[16px] border border-brand-bone-300 bg-white p-6 text-center sm:p-10">
      <h1 className="mb-3 text-2xl font-bold tracking-heading text-brand-charcoal">{(confirm ? T.confirmTitle : T.unsubTitle)[lang]}</h1>
      {outcome === "ok" ? (
        <p role="status" className="text-sm text-emerald-800">{(confirm ? T.confirmed : T.unsubscribed)[lang]}</p>
      ) : expired ? (
        <p role="alert" className="text-sm text-brand-gray">
          {T.linkExpired[lang]} <Link href="/contact#newsletter" className="font-semibold underline">{T.metaTitle[lang]}</Link>.
        </p>
      ) : (
        <>
          <p className="mb-5 text-sm text-brand-gray">{(confirm ? T.newsText : T.unsubText)[lang]}</p>
          <button type="button" onClick={run} disabled={busy || !token} className="btn-primary min-h-[44px] disabled:opacity-50">
            {busy ? T.sending[lang] : (confirm ? T.confirmCta : T.unsubCta)[lang]}
          </button>
          {outcome && <p role="alert" className="mt-4 text-sm text-red-800">{T.tokenError[lang]} <MailLink />.</p>}
        </>
      )}
    </div>
  );
}
