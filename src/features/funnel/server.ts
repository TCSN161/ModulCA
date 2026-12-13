/** 6.05 — reads the funnel: the anonymous counters plus the dates of rows in existing tables. */
import { getSupabaseServer } from "@/shared/lib/supabase-server";
import { buildReport, dayOf, lastWeeks, type FunnelEvent, type FunnelPoint, type FunnelReport } from "./steps";

const PAGE = 1000; // PostgREST returns at most 1000 rows per request
const MAX_PAGES = 50;

type Row = Record<string, unknown>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = any;

/** All rows of one query, or null when the table cannot be read or is too big to count this way. */
async function rows(make: () => Query): Promise<Row[] | null> {
  const out: Row[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await make().range(page * PAGE, (page + 1) * PAGE - 1);
    if (error || !data) return null;
    out.push(...data);
    if (data.length < PAGE) return out;
  }
  return null;
}

export async function readFunnel(weekCount: number, now = new Date()): Promise<FunnelReport | null> {
  const sb = getSupabaseServer() as Query;
  if (!sb) return null;
  const weeks = lastWeeks(weekCount, now);
  // One day earlier than the first Monday, so the time zone cannot cut rows off; extra days are ignored later.
  const since = new Date(new Date(`${weeks[0]}T00:00:00Z`).getTime() - 86_400_000).toISOString();

  /** Only dates are read, never names, emails or content. `id` keeps the paging order stable. */
  const dates = async (table: string, column: string, filter: (q: Query) => Query = (q) => q, extra = ""): Promise<FunnelPoint[] | null> => {
    const found = await rows(() => filter(sb.from(table).select(`${column}${extra}`)).gte(column, since).order(column).order("id"));
    return found && found.map((r) => ({ day: dayOf(String(r[column])), count: 1, ...(r.livemode === false ? { test: true } : {}) }));
  };

  const [counters, projects, renders, leads, subscribers, started, paid] = await Promise.all([
    rows(() => sb.from("funnel_daily").select("day, event, count").gte("day", weeks[0]).order("day").order("event")),
    dates("projects", "created_at"),
    dates("render_logs", "created_at", (q) => q.eq("status", "success")),
    dates("leads", "created_at", (q) => q.neq("kind", "feedback")),
    dates("newsletter_subscribers", "consent_at"),
    dates("package_orders", "created_at", undefined, ", livemode"),
    dates("package_orders", "paid_at", undefined, ", livemode"),
  ]);
  const event = (name: FunnelEvent): FunnelPoint[] | null =>
    counters && counters.filter((r) => r.event === name).map((r) => ({ day: String(r.day), count: Number(r.count) }));

  return buildReport(weeks, {
    visit: event("visit"),
    permit_checked: event("permit_checked"),
    project_saved: projects,
    render_made: renders,
    contact_left: leads && subscribers && [...leads, ...subscribers],
    checkout_started: started,
    paid,
  });
}
