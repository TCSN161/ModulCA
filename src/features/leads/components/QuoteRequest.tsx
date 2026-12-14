"use client";

/**
 * 6.05 — "Vreau ofertă": sends the project id and a short summary to ModulCA only.
 * The visitor sees exactly what goes with the request. Mounted on the package page and on Finalize.
 */
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { useModuleText } from "@/i18n/useModuleText";
import { ROUTE_TEXT } from "@/features/design/annex/annexCatalogText";
import { parseTrackerState, permitStorageKey } from "@/features/design/permits/storage";
import type { RouteInputs } from "@/features/design/permits/route";
import { getSelectedProducts, subscribeSelectedProducts, type SelectedProduct } from "@/features/design/productSelection";
import { getActiveProject } from "@/features/design/projectSnapshot";
import { useDesignStore } from "@/features/design/store";
import { useProjectId } from "@/shared/hooks/useProjectId";
import { sendLead, sendSubscribe, type SendOutcome } from "../client";
import { LEADS_UI as T, ROUTE_UI } from "../i18n";
import { buildProjectSummary } from "../summary";
import { Field, Honeypot, NewsConsent, NewsResult, PrivacyNote, SendError, TextField } from "./fields";
import { useMoney } from "@/i18n/useMoney";

export default function QuoteRequest({ kind = "quote" }: { kind?: "quote" | "consultation" }) {
  const { eur } = useMoney();
  const lang = useLocale() as Locale;
  const projectId = useProjectId();
  const { typeName } = useModuleText();
  const modules = useDesignStore((s) => s.modules);
  const finishLevel = useDesignStore((s) => s.finishLevel);
  const [selectedProducts, setSelectedProducts] = useState<SelectedProduct[]>([]);
  const [routeInputs, setRouteInputs] = useState<Partial<RouteInputs>>({});
  const [f, setF] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [news, setNews] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);
  const [newsOutcome, setNewsOutcome] = useState<SendOutcome | null>(null);
  const set = (patch: Partial<typeof f>) => setF((p) => ({ ...p, ...patch }));

  // localStorage only after mount (ST20 hydration rule)
  useEffect(() => {
    setSelectedProducts(getSelectedProducts());
    const id = getActiveProject().id ?? (projectId !== "demo" ? projectId : undefined);
    setRouteInputs(parseTrackerState(localStorage.getItem(permitStorageKey(id)))?.routeInputs ?? {});
    return subscribeSelectedProducts(() => setSelectedProducts(getSelectedProducts()));
  }, [projectId]);

  const project = useMemo(
    () => buildProjectSummary({ modules, finishLevel, selectedProducts, routeInputs, typeName, lang }),
    [modules, finishLevel, selectedProducts, routeInputs, typeName, lang],
  );
  const quote = kind === "quote";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !project) return;
    setBusy(true);
    const r = await sendLead({ kind, locale: lang, projectId, project, ...f });
    if (r === "ok" && news) setNewsOutcome(await sendSubscribe({ email: f.email, consent: true, locale: lang, source: "quote", website: f.website }));
    setOutcome(r);
    setBusy(false);
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5" data-testid={`${kind}-request`}>
      <h2 className="text-base font-bold text-brand-teal-800">{(quote ? T.quoteTitle : T.consultTitle)[lang]}</h2>
      {outcome === "ok" ? (
        <div role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4" data-testid={`${kind}-sent`}>
          <p className="text-sm font-semibold text-emerald-900">{(quote ? T.quoteSent : T.consultSent)[lang]}</p>
          <p className="mt-1 text-sm text-emerald-900">{T.replyTime[lang]}</p>
          <NewsResult outcome={newsOutcome} lang={lang} />
        </div>
      ) : !project ? (
        <p className="mt-2 text-sm text-gray-600">{T.noProject[lang]}</p>
      ) : (
        <form onSubmit={submit} className="relative mt-1 space-y-4">
          <p className="text-sm text-gray-600">{(quote ? T.quoteText : T.consultText)[lang]}</p>
          <Honeypot value={f.website} onChange={(website) => set({ website })} />
          <div className="rounded-lg bg-gray-50 p-3 text-sm" data-testid="quote-summary">
            <p className="mb-1.5 text-xs font-semibold text-gray-600">{T.included[lang]}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-gray-800">
              <dt className="text-gray-500">{T.sumType[lang]}</dt>
              <dd>{project.type}</dd>
              <dt className="text-gray-500">{T.sumSize[lang]}</dt>
              <dd>{project.modules} {(project.modules === 1 ? T.module : T.modules)[lang]}, {project.areaM2} m²</dd>
              <dt className="text-gray-500">{T.sumPrice[lang]}</dt>
              <dd>{eur(project.estimateEur)}</dd>
              <dt className="text-gray-500">{T.sumRoute[lang]}</dt>
              <dd>{project.likelyRoute ? ROUTE_TEXT[project.likelyRoute][lang] : ROUTE_UI[project.route][lang]}</dd>
            </dl>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={T.name[lang]} value={f.name} onChange={(e) => set({ name: e.target.value })} required maxLength={120} autoComplete="name" />
            <Field label={T.email[lang]} type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} required maxLength={254} autoComplete="email" />
          </div>
          <Field label={T.phone[lang]} type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={40} autoComplete="tel" />
          <TextField label={(quote ? T.quoteMessage : T.consultMessage)[lang]} value={f.message} onChange={(e) => set({ message: e.target.value })} rows={3} />
          <NewsConsent checked={news} onChange={setNews} lang={lang} />
          <PrivacyNote lang={lang} />
          <SendError outcome={outcome} lang={lang} />
          <button type="submit" disabled={busy} className="min-h-[44px] w-full rounded-lg bg-brand-teal-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-teal-700 disabled:opacity-50 sm:w-auto">
            {busy ? T.sending[lang] : T.quoteSend[lang]}
          </button>
        </form>
      )}
    </section>
  );
}
