"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PERMIT_STEPS } from "../../permits/steps";
import { CITY_CONTACTS } from "../../permits/cityContacts";
import {
  EMPTY_STEP,
  loadTrackerState,
  saveTrackerState,
  type PermitStepState,
} from "../../permits/storage";
import {
  ROUTE_STEPS,
  ROUTE_STEPS_DISCLAIMER,
  stepRouteKey,
  type StepLang,
  type StepRouteKey,
} from "../../permits/routeSteps";
import { TRACKER_UI, fill, stepLang } from "../../permits/trackerText";
import { getActiveProject } from "../../projectSnapshot";
import { useProjectId } from "@/shared/hooks/useProjectId";
import PermitCityContact from "./PermitCityContact";
import PermitRouteCard, { useRouteResult } from "./PermitRouteCard";
import type { RouteInputs } from "../../permits/route";

/**
 * Building Permit Tracker — project management zone for tracking
 * the Romanian building permit process (CATUC, Law 169/2026).
 * Data: features/design/permits/* (steps, route step texts, city contacts,
 * per-project storage).
 *
 * PT-2 (5.13): once the route card knows the route, the list shows
 * `ROUTE_STEPS[stepRouteKey(result)]` (Chat 2 texts, draft); while the route
 * is unknown it shows the generic `PERMIT_STEPS`. Step ids are shared, so
 * ticks and notes saved under an id survive a route change. In N1 / N2 / NH
 * the ids `dtac`, `avize`, `ac` mean project, filing, town hall decision:
 * titles always come from the route data, never from `PERMIT_STEPS`.
 */

/** One row of the list, whichever source it comes from. */
interface StepView {
  id: string;
  title: string;
  subtitle?: string;
  text: string;
  required: boolean;
  documents: string[];
  who?: string;
  deadline?: string;
  fee?: string;
  articles: string[];
}

export function stepViews(key: StepRouteKey | null, lang: StepLang): StepView[] {
  if (key === null) {
    return PERMIT_STEPS.map((s) => ({
      id: s.id,
      title: lang === "ro" ? s.labelRo : s.label,
      subtitle: lang === "ro" ? undefined : s.labelRo,
      text: s.description,
      required: s.required,
      documents: [],
      articles: [],
    }));
  }
  return ROUTE_STEPS[key].map((s) => ({
    id: s.id,
    title: s.title[lang],
    text: s.text[lang],
    required: s.required,
    documents: s.documents.map((d) => d[lang]),
    who: s.who[lang],
    deadline: s.deadline?.[lang],
    fee: s.fee?.[lang],
    articles: s.articles,
  }));
}

export default function PermitTracker({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("permits");
  const lang = stepLang(useLocale());
  const ui = (k: keyof typeof TRACKER_UI) => TRACKER_UI[k][lang];
  const routeProjectId = useProjectId();
  // undefined = not loaded yet, null = no saved project (draft tracker)
  const [projectId, setProjectId] = useState<string | null | undefined>(undefined);
  const [steps, setSteps] = useState<Record<string, PermitStepState>>({});
  const [selectedCity, setSelectedCity] = useState("");
  const [routeInputs, setRouteInputs] = useState<Partial<RouteInputs>>({});
  const [expandedStep, setExpandedStep] = useState<string | null>(null);
  const { result, likely } = useRouteResult(routeInputs);
  const routeKey = stepRouteKey(likely ?? result);
  const list = useMemo(() => stepViews(routeKey, lang), [routeKey, lang]);

  useEffect(() => {
    if (open) {
      // client-only, after mount: localStorage is never read during render
      // the saved project the design store holds; else the URL id ("demo" = no project)
      const id = getActiveProject().id ?? (routeProjectId !== "demo" ? routeProjectId : undefined);
      const state = loadTrackerState(id);
      setProjectId(id ?? null);
      setSteps(state.steps);
      setSelectedCity(state.selectedCity);
      setRouteInputs(state.routeInputs ?? {});
    }
  }, [open, routeProjectId]);

  const updateStep = useCallback((id: string, update: Partial<PermitStepState>) => {
    setSteps((prev) => {
      const next = {
        ...prev,
        [id]: { ...EMPTY_STEP, ...prev[id], ...update },
      };
      saveTrackerState(projectId, { steps: next, selectedCity, routeInputs });
      return next;
    });
  }, [projectId, selectedCity, routeInputs]);

  const handleCityChange = (city: string) => {
    setSelectedCity(city);
    saveTrackerState(projectId, { steps, selectedCity: city, routeInputs });
  };

  const handleRouteChange = (next: Partial<RouteInputs>) => {
    setRouteInputs(next);
    saveTrackerState(projectId, { steps, selectedCity, routeInputs: next });
  };
  const cityContact = CITY_CONTACTS.find((c) => c.city === selectedCity);
  const completedCount = list.filter((s) => steps[s.id]?.completed).length;
  const progress = list.length ? Math.round((completedCount / list.length) * 100) : 0;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-end">
      <div className="absolute inset-0 bg-black/20" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white shadow-xl flex flex-col">
        {/* Header */}
        <div className="border-b border-gray-200 px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-gray-900">{ui("title")}</h2>
              <p className="text-[11px] text-gray-500 mt-0.5">{ui("subtitle")}</p>
            </div>
            <button onClick={onClose} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* City Selector */}
          <div className="mt-3">
            <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">{ui("city")}</label>
            <select
              value={selectedCity}
              onChange={(e) => handleCityChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs focus:border-brand-amber-500 focus:outline-none bg-white"
            >
              <option value="">{ui("cityPlaceholder")}</option>
              {CITY_CONTACTS.map((c) => (
                <option key={c.city} value={c.city}>
                  {c.city} ({c.county})
                </option>
              ))}
            </select>
          </div>

          {/* City Contact Card (PT-1: unverified contacts show only a check-with-the-city-hall note) */}
          {cityContact && <PermitCityContact contact={cityContact} />}
          {projectId === null && (
            <p className="mt-2 text-[10px] text-gray-500">{t("draftNote")}</p>
          )}

          {/* Progress bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[10px] text-gray-500 mb-1">
              <span data-testid="permit-progress">{fill(ui("progress"), { done: completedCount, total: list.length })}</span>
              <span className="font-bold text-brand-teal-800">{progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-teal-800 to-emerald-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Steps */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {/* PT-3: probable route (AC / notification / none), first thing in the list */}
          <div className="-mt-3 mb-1">
            <PermitRouteCard inputs={routeInputs} onChange={handleRouteChange} />
          </div>
          {/* PT-2: which list follows + the draft disclaimer, always */}
          <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-[10px] text-amber-900 space-y-1">
            <p data-testid="permit-steps-source" data-route={routeKey ?? undefined}>
              {routeKey ? <><span className="font-bold">{likely ? ui("stepsForLikely") : ui("stepsFor")}</span></> : ui("genericSteps")}
            </p>
            <p data-testid="permit-steps-disclaimer">{ROUTE_STEPS_DISCLAIMER[lang]}</p>
          </div>
          {list.map((step, i) => {
            const state = steps[step.id] || EMPTY_STEP;
            const isExpanded = expandedStep === step.id;

            return (
              <div
                key={step.id}
                data-testid={`permit-step-${step.id}`}
                className={`rounded-lg border transition-colors ${
                  state.completed
                    ? "border-emerald-200 bg-emerald-50/50"
                    : "border-gray-200 bg-white"
                }`}
              >
                {/* Main row */}
                <div className="flex items-center gap-3 px-3 py-2.5">
                  {/* Checkbox */}
                  <button
                    aria-label={step.title}
                    aria-pressed={state.completed}
                    onClick={() => updateStep(step.id, {
                      completed: !state.completed,
                      completedDate: !state.completed ? new Date().toISOString().slice(0, 10) : null,
                    })}
                    className={`h-5 w-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                      state.completed
                        ? "bg-emerald-500 border-emerald-500"
                        : "border-gray-300 hover:border-brand-amber-500"
                    }`}
                  >
                    {state.completed && (
                      <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>

                  {/* Step info */}
                  <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpandedStep(isExpanded ? null : step.id)}>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-gray-400 font-bold">{i + 1}</span>
                      <span className={`text-xs font-semibold ${state.completed ? "text-emerald-700 line-through" : "text-gray-800"}`}>
                        {step.title}
                      </span>
                      {step.required && !state.completed && (
                        <span className="text-[9px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-bold">{ui("required")}</span>
                      )}
                      {!step.required && !state.completed && (
                        <span className="text-[9px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">{ui("ifAsked")}</span>
                      )}
                    </div>
                    {step.subtitle && <span className="text-[10px] text-gray-400">{step.subtitle}</span>}
                  </div>

                  {/* Document indicator */}
                  {state.docName && (
                    <div className="flex-shrink-0">
                      <span className="text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-medium">DOC</span>
                    </div>
                  )}

                  {/* Expand arrow */}
                  <button onClick={() => setExpandedStep(isExpanded ? null : step.id)} className="flex-shrink-0 text-gray-400">
                    <svg className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>

                {/* Expanded details */}
                {isExpanded && (
                  <div className="px-3 pb-3 pt-1 border-t border-gray-100 space-y-3">
                    <p className="text-[11px] text-gray-500 leading-relaxed">{step.text}</p>

                    {(step.documents.length > 0 || step.who || step.deadline || step.fee || step.articles.length > 0) && (
                      <dl className="space-y-1.5 text-[10px] text-gray-600">
                        {step.documents.length > 0 && (
                          <div>
                            <dt className="font-bold text-gray-400 uppercase">{ui("documents")}</dt>
                            <dd>
                              <ul className="list-disc pl-4">
                                {step.documents.map((d) => <li key={d}>{d}</li>)}
                              </ul>
                            </dd>
                          </div>
                        )}
                        {step.who && <div><dt className="inline font-bold">{ui("who")}: </dt><dd className="inline">{step.who}</dd></div>}
                        {step.deadline && <div><dt className="inline font-bold">{ui("deadline")}: </dt><dd className="inline">{step.deadline}</dd></div>}
                        {step.fee && <div><dt className="inline font-bold">{ui("fee")}: </dt><dd className="inline">{step.fee}</dd></div>}
                        {step.articles.length > 0 && (
                          <div className="text-gray-400"><dt className="inline font-bold">{ui("articles")}: </dt><dd className="inline">{step.articles.join(" · ")}</dd></div>
                        )}
                      </dl>
                    )}

                    {/* Completion date */}
                    {state.completed && state.completedDate && (
                      <div className="text-[10px] text-emerald-600">
                        {fill(ui("completedOn"), { date: state.completedDate })}
                      </div>
                    )}

                    {/* Document upload placeholder */}
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">{ui("docRef")}</label>
                      <input
                        type="text"
                        value={state.docName || ""}
                        onChange={(e) => updateStep(step.id, { docName: e.target.value || null })}
                        placeholder={ui("docPlaceholder")}
                        className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs focus:border-brand-amber-500 focus:outline-none"
                      />
                    </div>

                    {/* Notes */}
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">{ui("notes")}</label>
                      <textarea
                        value={state.notes}
                        onChange={(e) => updateStep(step.id, { notes: e.target.value })}
                        rows={2}
                        placeholder={ui("notesPlaceholder")}
                        className="w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs focus:border-brand-amber-500 focus:outline-none resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-100 px-5 py-3 text-center">
          <p className="text-[10px] text-gray-400">{ui("footer")}</p>
        </div>
      </div>
    </div>
  );
}
