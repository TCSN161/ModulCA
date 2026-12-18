"use client";

/**
 * 5.24 — /project/[id]/package: sell the P2 package of one project.
 * Dossier form (A) → server quote (price by group, eligibility) → free
 * watermarked preview → Stripe TEST Checkout → download with the dossier data.
 * Hidden ("not open yet") while PACKAGE_SALES_ENABLED is off on the server.
 * 5.34: the title follows the level the project needs (levels.ts
 * levelForSite); P3 / P4 are not on sale → a "coming soon" card with contents.
 * 5.35: P3 is sold too when the server says so (quote.level = "P3", flag
 * PACKAGE_SALES_P3_ENABLED): P3 dossier → quote (with the P2 upgrade credit) →
 * checkout → the P3 PDF, a draft the architect signs before filing.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { useDesignStore } from "@/features/design/store";
import { useLandDesignSync } from "@/features/design/hooks/useLandDesignSync";
import DesignHeader from "@/features/design/components/shared/DesignHeader";
import { uiLocale } from "@/features/design/rules/uiText";
import { useProjectId } from "@/shared/hooks/useProjectId";
import { GUEST_SCOPE, getProjectScope } from "@/shared/lib/projectScope";
import DossierForm from "../dossier/DossierForm";
import { loadDossier } from "../dossier/storage";
import { EMPTY_DOSSIER, type P2Dossier } from "../dossier/types";
import { PREVIEW_WATERMARK_RO } from "../pdf/Watermark";
import { BLOCK_UI, SOFT_REASONS, buildP2Inputs, p2Eligibility } from "../sales/eligibility";
import { isP2Height, isSunk, tallestVariant } from "@/features/design/annex/moduleHeight";
import { SALES_UI, SALES_UI_P3 } from "../sales/i18n";
import { LEVEL_TITLE } from "../sales/levelUi";
import {
  buildP3SaleInputs, P3_BLOCK_UI, P3_SOFT_REASONS, packageLevel, p3SaleEligibility, withoutPersonalP3,
} from "../sales/eligibilityP3";
import PackageLevelSoon from "./PackageLevelSoon";
import PackagePrice, { money } from "./PackagePrice";
import {
  confirmPayment, downloadPackagePdf, fetchQuote, rememberedSession, rememberSession, startCheckout, type QuoteResponse,
} from "../sales/client";
import BillingForm from "@/features/invoicing/components/BillingForm";
import { billingErrors, EMPTY_BILLING } from "@/features/invoicing/buyer";
import type { BillingInput } from "@/features/invoicing/types";

type Busy = null | "preview" | "pay" | "download" | "checking";
type Notice = null | "cancelled" | "notConfirmed" | "error" | "signIn" | "saveProject" | "ordersNotReady";

function activeProjectName(): string {
  // A visitor project has no saved name; the stored one belongs to an account's project
  if (getProjectScope() === GUEST_SCOPE) return "";
  try {
    return (JSON.parse(localStorage.getItem("modulca-active-project") || "{}") as { name?: string }).name ?? "";
  } catch {
    return "";
  }
}

export default function P2PackagePage() {
  useLandDesignSync();
  const projectId = useProjectId();
  const lang = uiLocale(useLocale());
  const localModules = useDesignStore((s) => s.modules);
  const [dossier, setDossier] = useState<P2Dossier>(EMPTY_DOSSIER);
  const [q, setQ] = useState<QuoteResponse | null>(null);
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [notice, setNotice] = useState<Notice>(null);
  // 4.10: billing data, asked only when the server has invoicing on (q.invoicing).
  const [billing, setBilling] = useState<BillingInput>(EMPTY_BILLING);
  const [billingErr, setBillingErr] = useState(false);

  const cloud = q?.mode === "cloud";
  const modules = cloud && q?.modules ? q.modules : localModules;
  const projectName = (cloud ? q?.projectName : "") || activeProjectName();
  const body = useCallback(
    // 5.31b / 5.35: the P3 personal part (CNP, ID…) never goes to the quote / checkout API (data minimisation);
    // only the P3 site answers (intravilan, metropolitan zone) do.
    (d: P2Dossier = dossier) => ({ projectId, modules: localModules, dossier: withoutPersonalP3(d), projectName: activeProjectName(), locale: lang }),
    [projectId, localModules, dossier, lang],
  );

  const refresh = useCallback(async (d?: P2Dossier) => {
    const r = await fetchQuote(body(d));
    setQ(r);
    if (r.paid) setPaid(true);
    if (r.code === "auth_required") setNotice("signIn");
    else if (r.code === "project_not_found") setNotice("saveProject");
    else if (r.enabled && r.ordersReady === false) setNotice("ordersNotReady");
    return r;
  }, [body]);

  // First load: dossier, quote, then the return from Stripe (or the remembered demo payment).
  useEffect(() => {
    let alive = true;
    (async () => {
      let d = EMPTY_DOSSIER;
      try {
        d = (await loadDossier(projectId)).dossier ?? EMPTY_DOSSIER;
      } catch (e) {
        console.error("[P2] dossier load failed", e);
      }
      if (!alive) return;
      setDossier(d);
      setBilling((b) => (b.name ? b : { ...b, name: d.fullName })); // 4.10: billing name prefilled from the dossier
      const r = await refresh(d);
      if (!alive || !r.enabled) return;
      const url = new URL(window.location.href);
      const sessionId = url.searchParams.get("session_id") || (r.mode === "demo" ? rememberedSession(projectId) : null);
      if (url.searchParams.get("cancelled")) setNotice("cancelled");
      if (sessionId && !r.paid) {
        setBusy("checking");
        const ok = await confirmPayment({ ...body(d), sessionId }).catch(() => false);
        if (!alive) return;
        setBusy(null);
        if (ok) {
          setPaid(true);
          if (r.mode === "demo") rememberSession(projectId, sessionId);
        } else if (url.searchParams.get("session_id")) setNotice("notConfirmed");
      }
      if (url.searchParams.has("session_id") || url.searchParams.has("cancelled") || url.searchParams.has("paid")) {
        window.history.replaceState(null, "", url.pathname);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // 5.35: the server decides which level this project buys (P3 only with PACKAGE_SALES_P3_ENABLED).
  const p3Sale = q?.quote?.level === "P3";
  const p2Elig = useMemo(() => p2Eligibility(modules, dossier), [modules, dossier]);
  const p3Elig = useMemo(() => (p3Sale ? p3SaleEligibility(modules, dossier) : null), [p3Sale, modules, dossier]);
  const elig = p3Elig ?? p2Elig;
  const hardBlocks = p2Elig.reasons.filter((r) => !SOFT_REASONS.includes(r));
  const blocks: string[] = p3Elig ? p3Elig.reasons.filter((r) => !P3_SOFT_REASONS.includes(r)) : hardBlocks;
  const softBlocks: string[] = p3Elig
    ? p3Elig.reasons.filter((r) => P3_SOFT_REASONS.includes(r))
    : p2Elig.reasons.filter((r) => SOFT_REASONS.includes(r));
  const blockText = (r: string) => (p3Elig ? P3_BLOCK_UI[r as keyof typeof P3_BLOCK_UI] : BLOCK_UI[r as keyof typeof BLOCK_UI])[lang];
  const sunk = isSunk(tallestVariant(modules.map((m) => m.heightVariant)));
  // 5.31b: medium / tall module → P3 route; the dossier asks the notification data (P3 itself is not on sale yet).
  const p3 = modules.length > 0 && !isP2Height(tallestVariant(modules.map((m) => m.heightVariant)));
  const serverOk = q?.eligibility?.ok ?? false;
  // 5.34: the level from the same route logic as the generator (P2 / P3 / P4); 5.35: P3 sold when the server says so.
  const routeLevel = useMemo(() => packageLevel(modules, dossier), [modules, dossier]);
  const level = p3Sale ? "P3" : routeLevel;
  const forSale = level === "P2" || p3Sale;
  // 5.35: the P2 credit covers P3 → no Stripe, no billing data.
  const freeUpgrade = p3Sale && q?.quote?.amountCents === 0;
  const T = p3Sale ? { ...SALES_UI, ...SALES_UI_P3 } : SALES_UI;

  const inputs = (watermark?: string) => ({
    ...(p3Sale
      ? buildP3SaleInputs(modules, dossier, { projectId, projectName })
      : buildP2Inputs(modules, dossier, { projectId, projectName })),
    ...(watermark ? { watermark } : {}),
  });

  const runPdf = async (kind: "preview" | "download") => {
    setBusy(kind);
    setNotice(null);
    try {
      await downloadPackagePdf(inputs(kind === "preview" ? PREVIEW_WATERMARK_RO : undefined), modules);
    } catch (e) {
      console.error("[P2] PDF failed", e);
      setNotice("error");
    } finally {
      setBusy(null);
    }
  };

  const pay = async () => {
    setBusy("pay");
    setNotice(null);
    try {
      if (q?.invoicing && !freeUpgrade && billingErrors(billing).length > 0) {
        setBillingErr(true);
        setBusy(null);
        return;
      }
      const r = await startCheckout(q?.invoicing ? { ...body(), billing } : body());
      if (r.url) {
        window.location.href = r.url;
        return;
      }
      if (r.paid || r.code === "already_paid") setPaid(true);
      else if (r.code === "auth_required") setNotice("signIn");
      else if (r.code === "orders_not_ready" || r.code === "invoicing_not_ready" || r.code === "invoicing_required") setNotice("ordersNotReady");
      else if (r.code === "billing_invalid") setBillingErr(true);
      else setNotice("error");
      await refresh();
    } catch {
      setNotice("error");
    }
    setBusy(null);
  };

  const btn = "rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  const quote = q?.quote;

  return (
    <div className="min-h-screen bg-gray-50">
      <DesignHeader activeStep={11} />
      <main className="mx-auto max-w-3xl px-4 py-6 space-y-5">
        <div>
          <Link href={`/project/${projectId}/finalize`} className="text-xs text-brand-teal-800 hover:underline">← {SALES_UI.back[lang]}</Link>
          <h1 className="mt-2 text-xl font-bold text-brand-teal-800" data-testid="package-title" data-level={level}>{LEVEL_TITLE[level][lang]}</h1>
          {forSale && <p className="mt-1 text-sm text-gray-600">{T.pageIntro[lang]}</p>}
          {p3Sale && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900" data-testid="p3-sign-note">{SALES_UI_P3.signNote[lang]}</p>}
        </div>

        {!q && <p className="text-sm text-gray-500">{SALES_UI.loading[lang]}</p>}
        {q && !q.enabled && forSale && (
          <p className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-600" data-testid="p2-not-open">{SALES_UI.notAvailable[lang]}</p>
        )}

        {q?.enabled && (
          <>
            {!paid && (
              <DossierForm projectId={projectId} value={dossier} onChange={setDossier} lang={lang} sunk={sunk} p3={p3 || level === "P3"} onSaved={(d) => void refresh(d)} />
            )}

            {!forSale && !paid && (
              <PackageLevelSoon level={level} lang={lang} reasons={hardBlocks} dossierShown />
            )}

            {forSale && blocks.length > 0 && !paid && (
              <section className="rounded-xl border border-red-200 bg-red-50 p-4" data-testid="p2-blocked">
                <h2 className="text-sm font-bold text-red-800">{T.blockedTitle[lang]}</h2>
                <ul className="mt-2 list-disc pl-5 text-sm text-red-800 space-y-1">
                  {blocks.map((r) => <li key={r}>{blockText(r)}</li>)}
                </ul>
              </section>
            )}

            {forSale && q.invoicing && !paid && !freeUpgrade && (
              <BillingForm
                value={billing}
                onChange={setBilling}
                lang={lang}
                showErrors={billingErr}
                disabled={busy !== null}
              />
            )}

            {(forSale || paid) && <section className="rounded-xl border border-gray-200 bg-white p-5 space-y-3" data-testid="p2-buy">
              {quote && !paid && <PackagePrice quote={quote} lang={lang} />}

              {paid ? (
                <>
                  <p className="text-sm font-semibold text-green-700" data-testid="p2-paid">{SALES_UI.paid[lang]}</p>
                  {blocks.length > 0 && (
                    <ul className="list-disc pl-5 text-xs text-red-700">{blocks.map((r) => <li key={r}>{blockText(r)}</li>)}</ul>
                  )}
                  <button className={`${btn} bg-brand-teal-800 text-white hover:bg-brand-teal-700`} disabled={busy !== null} onClick={() => runPdf("download")}>
                    {busy === "download" ? SALES_UI.generating[lang] : T.download[lang]}
                  </button>
                </>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <button
                    className={`${btn} border border-gray-300 bg-white text-gray-800 hover:bg-gray-50`}
                    disabled={busy !== null || blocks.length > 0 || modules.length === 0}
                    onClick={() => runPdf("preview")}
                  >
                    {busy === "preview" ? SALES_UI.generating[lang] : SALES_UI.preview[lang]}
                  </button>
                  <button
                    className={`${btn} bg-brand-amber-500 text-white hover:brightness-95`}
                    disabled={busy !== null || !elig.ok || !serverOk || !quote}
                    onClick={pay}
                    data-testid="p2-pay"
                  >
                    {busy === "pay" ? (freeUpgrade ? SALES_UI.loading : SALES_UI.redirecting)[lang] : freeUpgrade ? SALES_UI_P3.freeUpgrade[lang] : `${SALES_UI.pay[lang]}${quote ? ` · ${money(quote.amountCents, lang)}` : ""}`}
                  </button>
                </div>
              )}

              {busy === "checking" && <p className="text-xs text-gray-600">{SALES_UI.checking[lang]}</p>}
              {notice && <p className="text-xs text-amber-800" data-testid="p2-notice">{SALES_UI[notice][lang]}</p>}
              {!paid && blocks.length === 0 && softBlocks.map((r) => (
                <p key={r} className="text-xs text-gray-600">{blockText(r)}</p>
              ))}
              <p className="text-[11px] text-gray-500">{SALES_UI.testMode[lang]}</p>
              <p className="text-[11px] text-gray-500">{T.draftNote[lang]}</p>
            </section>}
          </>
        )}
        {q && !q.enabled && !forSale && <PackageLevelSoon level={level} lang={lang} reasons={hardBlocks} />}
      </main>
    </div>
  );
}
