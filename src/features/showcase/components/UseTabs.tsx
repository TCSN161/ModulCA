"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface UseTab {
  id: string;
  label: string;
  count: string;
  panel: ReactNode;
}

/**
 * Examples by number of modules. Every panel is in the HTML (search engines
 * read them all), only the chosen one shows. Arrow keys, Home and End move.
 * Texts come from the server: the browser gets no `showcase` messages.
 */
export default function UseTabs({ tabs, label }: { tabs: UseTab[]; label: string }) {
  const [open, setOpen] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next = { ArrowRight: open === last ? 0 : open + 1, ArrowLeft: open === 0 ? last : open - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setOpen(next);
    refs.current[next]?.focus();
  };

  return (
    <>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="mb-6 grid grid-cols-4 gap-2 sm:flex sm:gap-3">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`uses-tab-${tab.id}`}
            aria-selected={i === open}
            aria-controls={`uses-panel-${tab.id}`}
            tabIndex={i === open ? 0 : -1}
            onClick={() => setOpen(i)}
            className={`min-h-[52px] rounded-[12px] border px-1 py-2 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-olive-700 sm:px-6 ${
              i === open
                ? "border-brand-olive-700 bg-brand-olive-700 text-white"
                : "border-brand-bone-400 bg-white text-brand-charcoal hover:border-brand-olive-700"
            }`}
          >
            <span className="block text-sm font-bold sm:text-base">{tab.label}</span>
            <span className={`block text-[11px] sm:text-xs ${i === open ? "text-white" : "text-brand-gray"}`}>{tab.count}</span>
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div key={tab.id} role="tabpanel" id={`uses-panel-${tab.id}`} aria-labelledby={`uses-tab-${tab.id}`} hidden={i !== open}>
          {tab.panel}
        </div>
      ))}
    </>
  );
}
