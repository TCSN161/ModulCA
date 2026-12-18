"use client";

/**
 * 5.37: the choices. Phone: four tabs, one group open at a time (tap the open
 * tab to fold it and see more of the model); the drawer keeps one height, so
 * the tabs stay under the thumb. Desktop: all groups in a column.
 */
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import PresetPlanThumb from "@/features/design/components/annexEntry/PresetPlanThumb";
import { heightSpec, recommendTaller } from "@/features/design/annex/moduleHeight";
import { getPreset, getPresetsForType, presetText } from "@/features/design/layouts";
import { rowLength, builtAreaM2 } from "@/features/design/sharedWalls";
import { changeUse, layoutOptions, priceOf, type Choice } from "../build";
import { ASSUMED, FLAG, ROUTE_SHORT, SETTING, UI, euro, heightName, metres, simplerText, type Lang } from "../i18n";
import { SITE_FLAGS, routeOf, type Simpler, type Site } from "../route";
import { SETUPS, findSetup } from "../setups";

const GROUPS = ["use", "size", "height", "site"] as const;
type Group = (typeof GROUPS)[number];

interface Props {
  lang: Lang;
  choice: Choice;
  site: Site;
  /** Furniture preset of the first module. */
  layoutId: string;
  simpler: Simpler | null;
  onChoice: (c: Choice) => void;
  onSite: (s: Site) => void;
}

/** A native radio / checkbox inside its label: arrows, space and screen readers work without extra code. */
function Option({ type = "radio", name, checked, onChange, children, className = "" }: {
  type?: "radio" | "checkbox"; name: string; checked: boolean; onChange: (on: boolean) => void; children: ReactNode; className?: string;
}) {
  return (
    <label className={`relative flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border-2 bg-white px-3 py-2 text-left text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-olive-700 ${
      checked ? "border-brand-olive-700 bg-brand-olive-50" : "border-brand-bone-300 hover:border-brand-olive-400"
    } ${className}`}>
      <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      {children}
    </label>
  );
}

export default function ChoicePanel({ lang, choice, site, layoutId, simpler, onChoice, onSite }: Props) {
  const tUse = useTranslations("showcase.uses");
  const [open, setOpen] = useState<Group | null>("use");
  const [showLayouts, setShowLayouts] = useState(false);
  const setup = findSetup(choice.use);
  // the sizes show the closed modules alone; the terrace shows what it adds
  const terracePrice = priceOf({ ...choice, terrace: true }).grandTotal - priceOf({ ...choice, terrace: false }).grandTotal;

  const section = (g: Group, body: ReactNode) => (
    <section key={g} id={`cfg-${g}`} aria-labelledby={`cfg-${g}-title`} className={`${open === g ? "block" : "hidden"} px-4 pb-3 pt-3 lg:block lg:border-b lg:border-brand-bone-300 lg:py-4`}>
      <h2 id={`cfg-${g}-title`} className="sr-only mb-2 text-sm font-bold text-brand-charcoal lg:not-sr-only lg:mb-2 lg:block">{UI[g][lang]}</h2>
      {body}
    </section>
  );

  return (
    <div className="flex min-h-0 flex-col lg:h-full">
      <nav className="grid shrink-0 grid-cols-4 border-y border-brand-bone-300 bg-white lg:hidden" aria-label={UI.groups[lang]}>
        {GROUPS.map((g) => (
          <button
            key={g} type="button" aria-expanded={open === g} aria-controls={`cfg-${g}`}
            onClick={() => setOpen(open === g ? null : g)}
            className={`min-h-[44px] border-b-2 px-1 text-sm font-semibold ${open === g ? "border-brand-olive-700 text-brand-olive-700" : "border-transparent text-brand-gray"}`}
          >
            {UI[g][lang]}
          </button>
        ))}
      </nav>

      <div className={`min-h-0 overflow-y-auto lg:h-auto lg:flex-1 ${open ? "h-[36dvh]" : "h-0"}`}>
        {section("use", (
          <>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={UI.use[lang]}>
              {SETUPS.map((s) => {
                const plan = getPreset(s.roomType, s.preset);
                return (
                  <Option key={s.slug} name="use" checked={choice.use === s.slug} onChange={() => onChoice(changeUse(choice, s.slug))} className="!px-2">
                    {plan && <PresetPlanThumb preset={plan} size={38} />}
                    <span className="min-w-0 text-[13px] font-semibold leading-tight text-brand-charcoal">{tUse(`${s.slug}.name`)}</span>
                  </Option>
                );
              })}
            </div>
            {getPresetsForType(setup.roomType).length > 1 && (
              <details className="mt-2" onToggle={(e) => setShowLayouts(e.currentTarget.open)}>
                <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-brand-olive-700">{UI.layout[lang]}</summary>
                <div className="space-y-2" role="radiogroup" aria-label={UI.layout[lang]}>
                  {/* checked against the rules only when asked for: up to 6 presets × 16 turns */}
                  {showLayouts && layoutOptions(choice).map((p) => {
                    const txt = presetText(p, lang);
                    return (
                      <Option key={p.id} name="layout" checked={layoutId === p.id} onChange={() => onChoice({ ...choice, preset: p.id })}>
                        <PresetPlanThumb preset={p} size={52} />
                        <span className="min-w-0">
                          <span className="block font-semibold text-brand-charcoal">{txt.name}</span>
                          <span className="block text-xs leading-snug text-brand-gray">{txt.about}</span>
                        </span>
                      </Option>
                    );
                  })}
                </div>
              </details>
            )}
          </>
        ))}

        {section("size", (
          <>
            <div className="space-y-2" role="radiogroup" aria-label={UI.size[lang]}>
              {([1, 2] as const).map((size) => {
                const area = builtAreaM2(Array.from({ length: size }, (_, col) => ({ row: 0, col })));
                return (
                  <Option key={size} name="size" checked={choice.size === size} onChange={() => onChoice({ ...choice, size })}>
                    <span className="flex-1">
                      <span className="block font-semibold text-brand-charcoal">{(size === 1 ? UI.oneModule : UI.twoModules)[lang]}</span>
                      <span className="block text-xs text-brand-gray">{metres(rowLength(size), lang, 0)} × {metres(rowLength(1), lang, 0)} m · {metres(area, lang, 0)} m²</span>
                    </span>
                    <span className="shrink-0 font-semibold text-brand-charcoal">{euro(priceOf({ ...choice, size, terrace: false }).grandTotal, lang)}</span>
                  </Option>
                );
              })}
            </div>
            {setup.terrace && (
              <Option type="checkbox" name="terrace" checked={choice.terrace} onChange={(terrace) => onChoice({ ...choice, terrace })} className="mt-2">
                <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 text-xs ${choice.terrace ? "border-brand-olive-700 bg-brand-olive-700 text-white" : "border-brand-bone-400"}`}>{choice.terrace ? "✓" : ""}</span>
                <span className="flex-1">
                  <span className="block font-semibold text-brand-charcoal">{UI.terrace[lang]}</span>
                  <span className="block text-xs text-brand-gray">{UI.terraceHint[lang]}</span>
                </span>
                <span className="shrink-0 font-semibold text-brand-charcoal">
                  + {euro(terracePrice, lang)}
                </span>
              </Option>
            )}
          </>
        ))}

        {section("height", (
          <>
            <div className="space-y-2" role="radiogroup" aria-label={UI.height[lang]}>
              {setup.heights.map((height) => {
                const h = heightSpec(height);
                const { route } = routeOf({ ...choice, height }, site);
                const better = recommendTaller(choice.height, setup.heights) === height;
                return (
                  <Option key={height} name="height" checked={choice.height === height} onChange={() => onChoice({ ...choice, height })}>
                    <span className="flex-1">
                      <span className="block font-semibold text-brand-charcoal">
                        {heightName(height, lang)}
                        {better && <span className="ml-2 rounded bg-brand-olive-100 px-1.5 py-0.5 text-[11px] font-semibold text-brand-olive-800">{UI.recommended[lang]}</span>}
                      </span>
                      <span className="block text-xs text-brand-gray">{metres(h.totalM, lang)} m {UI.total[lang]} · ~{metres(h.clearM, lang)} m {UI.clear[lang]}</span>
                    </span>
                    <span className={`max-w-[40%] shrink-0 text-right text-xs font-semibold ${route === "none" ? "text-brand-olive-700" : "text-brand-gray"}`}>{ROUTE_SHORT[route][lang]}</span>
                  </Option>
                );
              })}
            </div>
            {simpler && (
              <p className="mt-2 text-xs leading-relaxed text-brand-charcoal">
                {simplerText(simpler, lang)}{" "}
                <button type="button" onClick={() => onChoice(simpler.choice)} className="inline-flex min-h-[32px] items-center font-semibold text-brand-olive-700 underline">{UI.simplerApply[lang]}</button>
              </p>
            )}
          </>
        ))}

        {section("site", (
          <>
            <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label={UI.site[lang]}>
              {(Object.keys(SETTING) as Site["setting"][]).map((s) => (
                <Option key={s} name="setting" checked={site.setting === s} onChange={() => onSite({ ...site, setting: s })}>
                  <span className="font-semibold text-brand-charcoal">{SETTING[s][lang]}</span>
                </Option>
              ))}
            </div>
            <details className="mt-1">
              <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-brand-olive-700">{UI.siteMore[lang]}</summary>
              {SITE_FLAGS.map((f) => (
                <label key={f} className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm text-brand-charcoal">
                  <input type="checkbox" checked={site[f]} onChange={(e) => onSite({ ...site, [f]: e.target.checked })} className="h-5 w-5 accent-brand-olive-700" />
                  {FLAG[f][lang]}
                </label>
              ))}
            </details>
            <p className="mt-1 text-xs leading-relaxed text-brand-gray">{UI.assume[lang]} {ASSUMED[lang]}</p>
          </>
        ))}
      </div>
    </div>
  );
}
