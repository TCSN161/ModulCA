"use client";

/**
 * A1 (5.10): layout-rule warnings for the active module, in the furnishing
 * step. Warn only, never blocks. Runs on the module's real walls and on the
 * user's moves (furniture overrides). Hovering a row highlights its items.
 */
import { useDeferredValue, useMemo } from "react";
import { useLocale } from "next-intl";
import type { ModuleConfig } from "../../store";
import { checkLayout } from "../../rules/check";
import { moduleCheckInput } from "../../rules/adapt";
import { withHouseDoors } from "../../houseDoors";
import { missingDiningPlace } from "../../furnish";
import { houseRoomCheckInput } from "../../rules/houseRoom";
import { LAYOUT_RULES } from "../../rules/rules";
import { DIR_TEXT, RULE_UI, SEVERITY_TEXT, uiLocale } from "../../rules/uiText";
import { useDesignStore, type WallSide } from "../../store";
import { neighbourKey } from "../../houseWalls";
import type { Severity, Violation } from "../../rules/types";

const SEVERITY_STYLE: Record<Severity, { dot: string; text: string }> = {
  block: { dot: "bg-red-500", text: "text-red-700" },
  warn: { dot: "bg-amber-500", text: "text-amber-700" },
  recommend: { dot: "bg-sky-500", text: "text-sky-700" },
};
const ORDER: Severity[] = ["block", "warn", "recommend"];

/** Module side index (moduleRoom: 0 N, 1 E, 2 S, 3 W) → direction. */
const SIDE_DIR: WallSide[] = ["north", "east", "south", "west"];
/** A2 (c): rules whose fix can be "this wall solid" (window / opening behind a piece). */
const WALL_FIX_RULES = ["GEN-07", "GEN-13"];

/** The wall a GEN-07 / GEN-13 finding points at, for a one-module room. */
export function wallToFix(v: Violation): WallSide | null {
  if (!WALL_FIX_RULES.includes(v.ruleId)) return null;
  const m = /on side ([0-3])/.exec(v.detail);
  return m ? SIDE_DIR[Number(m[1])] ?? null : null;
}

/**
 * Violations of the module's room, one row per rule + items (two windows = one
 * row). A2: with the house given, a room of 2+ modules joined by open walls is
 * checked as one room (items of every module; others' ids are "row,col:id").
 */
export function moduleViolations(mod: ModuleConfig, house?: ModuleConfig[]): Violation[] {
  return roomViolations(mod, house).violations;
}

export function roomViolations(mod: ModuleConfig, house?: ModuleConfig[]): { violations: Violation[]; labels: Record<string, string>; modules: number } {
  const input = house ? houseRoomCheckInput(withHouseDoors(house), mod.row, mod.col) : null;
  const { room, items } = input ?? moduleCheckInput(mod);
  const seen = new Set<string>();
  const violations = checkLayout(room, items)
    .filter((v) => {
      const key = `${v.ruleId}|${v.items.join(",")}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));
  return { violations, labels: input?.labels ?? {}, modules: input?.modules.length ?? 1 };
}

interface Props {
  module: ModuleConfig;
  /** A2: every module of the house, so a room of 2+ modules is checked as one. */
  house?: ModuleConfig[];
  /** Item id → label shown to the user. */
  labels: Record<string, string>;
  onHover: (ids: string[] | null) => void;
}

export default function RuleWarningsPanel({ module, house, labels, onHover }: Props) {
  const lang = uiLocale(useLocale());
  // Dragging updates overrides on every pointer move: let the check lag a frame.
  const deferred = useDeferredValue(module);
  const deferredHouse = useDeferredValue(house);
  const result = useMemo(() => roomViolations(deferred, deferredHouse), [deferred, deferredHouse]);
  const { violations } = result;
  // PRG-03: told in the rooms where the table can stand
  const dayRoom = module.moduleType === "kitchen" || module.moduleType === "living";
  const noTable = useMemo(() => dayRoom && !!deferredHouse && missingDiningPlace(deferredHouse), [dayRoom, deferredHouse]);
  const allLabels = { ...result.labels, ...labels };
  const updateWallConfig = useDesignStore((s) => s.updateWallConfig);
  const setInteriorWall = useDesignStore((s) => s.setInteriorWall);
  // (c) warn only: the user decides; a wall toward a neighbour is set on both modules
  const makeSolid = (side: WallSide) => {
    const interior = house?.some((m) => `${m.row},${m.col}` === neighbourKey(module.row, module.col, side));
    (interior ? setInteriorWall : updateWallConfig)(module.row, module.col, side, "solid");
  };
  const fixable = (v: Violation) => {
    if (result.modules > 1) return null; // side indices are the room outline's, not the module's
    const side = wallToFix(v);
    return side && module.wallConfigs?.[side] !== "solid" && module.wallConfigs?.[side] !== "door" ? side : null;
  };

  return (
    <section className="border-t border-gray-200 p-4" data-testid="rule-warnings">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">{RULE_UI.title[lang]}</h3>
        <span
          className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-gray-500"
          title={RULE_UI.draftHint[lang]}
        >
          {RULE_UI.draft[lang]}
        </span>
        {result.modules > 1 && (
          <span className="rounded bg-brand-teal-50 px-1.5 py-0.5 text-[9px] font-bold text-brand-teal-700" data-testid="room-modules">
            {RULE_UI.roomOf[lang].replace("{n}", String(result.modules))}
          </span>
        )}
      </div>
      {noTable && (
        <p className="mb-1 flex items-start gap-2 px-2 py-1.5 text-[11px] leading-snug text-gray-700" data-testid="no-dining-table">
          <span className={`mt-1 h-2 w-2 flex-shrink-0 rounded-full ${SEVERITY_STYLE.warn.dot}`} aria-hidden />
          <span><span className={`font-semibold ${SEVERITY_STYLE.warn.text}`}>{SEVERITY_TEXT.warn[lang]}:</span> {RULE_UI.noTable[lang]}</span>
        </p>
      )}
      {violations.length === 0 && !noTable ? (
        <p className="text-[11px] text-gray-500">{RULE_UI.clean[lang]}</p>
      ) : (
        <ul className="space-y-1" onMouseLeave={() => onHover(null)}>
          {violations.map((v, i) => {
            const rule = LAYOUT_RULES.find((r) => r.id === v.ruleId);
            const st = SEVERITY_STYLE[v.severity];
            return (
              <li
                key={`${v.ruleId}-${v.items.join(",")}-${i}`}
                onMouseEnter={() => onHover(v.items.length ? v.items : null)}
                className="cursor-default rounded-md px-2 py-1.5 hover:bg-gray-50"
                data-severity={v.severity}
              >
                <div className="flex items-start gap-2">
                  <span className={`mt-1 h-2 w-2 flex-shrink-0 rounded-full ${st.dot}`} aria-hidden />
                  <div className="min-w-0">
                    <div className="text-[11px] leading-snug text-gray-700">
                      <span className={`font-semibold ${st.text}`}>{SEVERITY_TEXT[v.severity][lang]}:</span>{" "}
                      {rule?.text[lang] ?? v.ruleId}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {v.ruleId}
                      {v.items.length > 0 && <> · {v.items.map((id) => allLabels[id] ?? id).join(", ")}</>}
                      {v.measured !== undefined && v.required !== undefined && rule?.check.type !== "windowHeight" && (
                        <> · {RULE_UI.measured[lang]} {v.measured} cm, {RULE_UI.needed[lang]} {v.required} cm</>
                      )}
                    </div>
                    {fixable(v) && (
                      <button
                        onClick={() => makeSolid(fixable(v)!)}
                        className="mt-0.5 text-[10px] font-semibold text-brand-teal-700 underline hover:text-brand-teal-900"
                        data-testid="make-wall-solid"
                      >
                        {RULE_UI.makeSolid[lang].replace("{side}", DIR_TEXT[fixable(v)!][lang])}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-2 text-[9px] leading-snug text-gray-400">{RULE_UI.draftHint[lang]}</p>
    </section>
  );
}
