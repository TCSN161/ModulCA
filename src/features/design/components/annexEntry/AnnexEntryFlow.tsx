"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { uiLocale } from "../../rules/uiText";
import { SOON_TEXT, type AnnexKind } from "../../annex/annexTypes";
import { HEIGHT_ORDER, HEIGHT_TEXT, recommendTaller, recommendText, type HeightVariant } from "../../annex/moduleHeight";
import { getPresetsForType, presetText } from "../../layouts";
import {
  ANNEX_ENTRY_TYPES,
  allowedHeights,
  isAnnexStartable,
  placedModuleCount,
  startAnnexProject,
} from "../../annex/annexStart";
import { ANNEX_ENTRY_TEXT as T, fill } from "../../annex/annexEntryText";
import { CATALOG_TEXT, routeLine } from "../../annex/annexCatalogText";
import PresetPlanThumb from "./PresetPlanThumb";
import GuestEntryNote from "@/features/guest-project/components/GuestEntryNote";
import { GUEST_SCOPE } from "@/shared/lib/projectScope";

type Step = 1 | 2 | 3;

/**
 * 5.17 — "Vreau o anexă": annex type → module height → furnished preset,
 * then the module is placed automatically and the user lands in the normal
 * design flow (Design step). Shown from the Choose step (and /project/new).
 */
export default function AnnexEntryFlow({ projectId, onBack }: { projectId: string; onBack: () => void }) {
  const router = useRouter();
  const lang = uiLocale(useLocale());
  const [step, setStep] = useState<Step>(1);
  const [kind, setKind] = useState<AnnexKind | null>(null);
  const [height, setHeight] = useState<HeightVariant>("standard");
  const [presetId, setPresetId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  // read once: the stores hold this project's data when the Choose step renders
  const [existing] = useState(() => placedModuleCount());

  // each step starts from its title (on a phone step 2 opened in the middle)
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }, [step]);

  const annex = ANNEX_ENTRY_TYPES.find((a) => a.kind === kind) ?? null;
  const presets = useMemo(() => (annex?.roomType ? getPresetsForType(annex.roomType) : []), [annex]);

  const pickType = (k: AnnexKind) => {
    setKind(k);
    setHeight("standard");
    setPresetId(null);
    setStep(2);
  };

  const create = () => {
    if (!annex?.roomType || !presetId) return;
    setStarting(true);
    startAnnexProject({ roomType: annex.roomType, height, presetId });
    router.push(`/project/${projectId}/design`);
  };

  const back = () => (step === 1 ? onBack() : setStep((step - 1) as Step));

  return (
    <div ref={scroller} className="flex-1 overflow-y-auto bg-brand-bone-100 p-6 md:p-8" data-testid="annex-entry">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <button type="button" onClick={back} className="text-sm text-brand-teal-800 hover:underline">
            ← {T.back[lang]}
          </button>
          <span className="label-caps">{fill(T.stepOf[lang], step)}</span>
        </div>

        {step === 1 && (
          <section>
            <h1 className="mb-1 text-2xl font-bold tracking-heading text-brand-charcoal">{T.typeTitle[lang]}</h1>
            <p className="mb-1 text-sm text-brand-gray">{T.typeSubtitle[lang]}</p>
            <p className="mb-6 text-xs text-brand-gray">{CATALOG_TEXT.assumption[lang]}</p>
            {projectId === GUEST_SCOPE && <GuestEntryNote started={existing > 0} />}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3" role="list">
              {ANNEX_ENTRY_TYPES.map((a) => {
                const ok = isAnnexStartable(a);
                return (
                  <button
                    key={a.kind}
                    type="button"
                    role="listitem"
                    disabled={!ok}
                    data-testid={`annex-type-${a.kind}`}
                    onClick={() => pickType(a.kind)}
                    className={`rounded-[12px] border bg-white p-4 text-left shadow-card transition-all ${
                      ok ? "border-brand-bone-300 hover:border-brand-olive-400 hover:shadow-subtle" : "cursor-not-allowed border-dashed border-brand-bone-300 opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-brand-charcoal">{a.label[lang]}</span>
                      {!ok && (
                        <span className="rounded bg-brand-bone-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-gray">
                          {SOON_TEXT[lang]}
                        </span>
                      )}
                    </div>
                    {ok && a.roomType && (
                      <div className="mt-1 text-[11px] text-brand-gray">
                        {fill(T.presetCount[lang], getPresetsForType(a.roomType).length)}
                      </div>
                    )}
                    {a.likelyRoute && (
                      <p className={`mt-1 text-[11px] font-medium ${a.likelyRoute.sure ? "text-brand-teal-800" : "text-amber-700"}`} data-testid={`annex-route-${a.kind}`}>
                        {routeLine(a, lang)}
                      </p>
                    )}
                    {a.note && <p className="mt-2 text-[11px] leading-snug text-brand-gray">{a.note[lang]}</p>}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 2 && annex && (
          <section>
            <h1 className="mb-1 text-2xl font-bold tracking-heading text-brand-charcoal">{T.heightTitle[lang]}</h1>
            <p className="mb-6 text-sm text-brand-gray">{annex.label[lang]}</p>
            <div className="space-y-2" role="radiogroup" aria-label={HEIGHT_TEXT.label[lang]}>
              {HEIGHT_ORDER.map((v) => {
                const ok = allowedHeights(annex).includes(v);
                const rec = recommendTaller(height, allowedHeights(annex)) === v;
                return (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={height === v}
                    disabled={!ok}
                    data-testid={`annex-height-${v}`}
                    onClick={() => setHeight(v)}
                    className={`flex w-full items-center justify-between rounded-[12px] border-2 bg-white px-4 py-3 text-left text-sm transition-all ${
                      height === v ? "border-brand-amber-500 bg-brand-amber-50 font-semibold text-brand-teal-800" : "border-brand-bone-300 text-brand-charcoal"
                    } ${ok ? "hover:border-brand-olive-400" : "cursor-not-allowed opacity-50"}`}
                  >
                    <span>
                      {HEIGHT_TEXT[v][lang]}
                      {!ok && <span className="mt-0.5 block text-[11px] font-normal text-amber-700">{T.lowNotAllowed[lang]}</span>}
                    </span>
                    {height === v && <span className="text-brand-amber-500">✓</span>}
                    {rec && <span className="ml-2 shrink-0 rounded bg-brand-teal-800 px-2 py-0.5 text-[11px] font-semibold text-white">{HEIGHT_TEXT.recommended[lang]}</span>}
                  </button>
                );
              })}
            </div>
            {(() => {
              const next = recommendTaller(height, allowedHeights(annex));
              return next ? <p className="mt-3 text-xs font-semibold text-brand-teal-800" data-testid="annex-entry-recommend">{recommendText(next)[lang]}</p> : null;
            })()}
            <p className="mt-3 text-xs leading-relaxed text-brand-gray" data-testid="annex-entry-low-note">{HEIGHT_TEXT.note[lang]}</p>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setStep(3)} className="btn-primary px-6 py-2.5 text-sm" data-testid="annex-height-next">
                {T.next[lang]} →
              </button>
            </div>
          </section>
        )}

        {step === 3 && annex && (
          <section>
            <h1 className="mb-1 text-2xl font-bold tracking-heading text-brand-charcoal">{T.presetTitle[lang]}</h1>
            <p className="mb-6 text-sm text-brand-gray">
              {annex.label[lang]} · {HEIGHT_TEXT[height][lang]}. {T.presetSubtitle[lang]}
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2" role="radiogroup" aria-label={T.presetTitle[lang]}>
              {presets.map((p) => {
                const txt = presetText(p, lang);
                const on = presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-testid={`annex-preset-${p.id}`}
                    onClick={() => setPresetId(p.id)}
                    className={`flex items-start gap-3 rounded-[12px] border-2 bg-white p-3 text-left transition-all ${
                      on ? "border-brand-amber-500 bg-brand-amber-50" : "border-brand-bone-300 hover:border-brand-olive-400"
                    }`}
                  >
                    <PresetPlanThumb preset={p} />
                    <span>
                      <span className="block text-sm font-bold text-brand-teal-800">
                        {txt.name}
                        {p.tier === "premium" && (
                          <span className="ml-2 rounded bg-brand-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-brand-amber-700">Premium</span>
                        )}
                      </span>
                      <span className="mt-1 block text-xs leading-snug text-brand-gray">{txt.about}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {existing > 0 && (
              <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800" role="note" data-testid="annex-replace-warn">
                {fill(T.replaceWarn[lang], existing)}
              </p>
            )}
            <p className="mt-4 text-xs text-brand-gray">{T.afterNote[lang]}</p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={create}
                disabled={!presetId || starting}
                className="btn-primary px-6 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                data-testid="annex-create"
              >
                {T.start[lang]} →
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
