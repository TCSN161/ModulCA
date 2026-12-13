/** 6.05 — funnel steps and the weekly table. Pure: no browser, no database. */

/** Sent by the browser, after analytics consent. Everything else is counted from existing tables. */
export const FUNNEL_EVENTS = ["visit", "permit_checked"] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

export const FUNNEL_STEPS = [...FUNNEL_EVENTS, "project_saved", "render_made", "contact_left", "checkout_started", "paid"] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

/** One dated count; `test` = Stripe test mode. */
export interface FunnelPoint { day: string; count: number; test?: boolean }

export interface FunnelCell { count: number; test: number }
export interface FunnelReport {
  /** Mondays (YYYY-MM-DD), oldest first; the last one is the current week. */
  weeks: string[];
  /** null = the source could not be read (for example the migration is not applied). */
  steps: { step: FunnelStep; cells: FunnelCell[] | null }[];
}

const bucharest = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" });

/** Calendar day in Romania, YYYY-MM-DD. */
export const dayOf = (t: Date | string): string => bucharest.format(typeof t === "string" ? new Date(t) : t);

const shift = (day: string, days: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Monday of that day's week. */
export const weekOf = (day: string): string => shift(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export function lastWeeks(n: number, now = new Date()): string[] {
  const current = weekOf(dayOf(now));
  return Array.from({ length: n }, (_, i) => shift(current, (i - n + 1) * 7));
}

export function buildReport(weeks: string[], points: Record<FunnelStep, FunnelPoint[] | null>): FunnelReport {
  return {
    weeks,
    steps: FUNNEL_STEPS.map((step) => {
      const list = points[step];
      if (!list) return { step, cells: null };
      const cells = weeks.map(() => ({ count: 0, test: 0 }));
      for (const p of list) {
        const cell = cells[weeks.indexOf(weekOf(p.day))];
        if (cell) cell[p.test ? "test" : "count"] += p.count;
      }
      return { step, cells };
    }),
  };
}
