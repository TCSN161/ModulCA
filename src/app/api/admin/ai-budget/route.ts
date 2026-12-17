/**
 * GET /api/admin/ai-budget — this month's AI budget per account (17 Dec 2026).
 *
 * One line per user who spent on paid AI this month: € used of the monthly budget
 * (10% of the plan price), level (ok / over / hard = 2× budget), the 80% alert flag and
 * paid Gemini images used of the plan quota. Highest share first.
 * Admins only (Bearer, see shared/server/admin.ts). Read-only.
 */
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdminRequest } from "@/shared/server/admin";
import { monthKey } from "@/shared/server/costCap";
import { buildBudgetReport, type CostRow, type ProfileLite } from "@/shared/server/budgetReport";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Admin account required" }, { status: 403, headers: NO_STORE });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) return NextResponse.json({ error: "Supabase not configured" }, { status: 503, headers: NO_STORE });

  const month = req.nextUrl.searchParams.get("month") || monthKey();
  if (!/^\d{4}-\d{2}$/.test(month)) return NextResponse.json({ error: "month must be YYYY-MM" }, { status: 400, headers: NO_STORE });

  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data: rows, error } = await sb
    .from("user_cost_month")
    .select("subject, cost_micro_eur")
    .eq("month", month)
    .limit(5000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE });

  const ids = [...new Set((rows ?? []).map((r) => String(r.subject).split("user:")[1]).filter(Boolean))];
  let profiles: ProfileLite[] = [];
  if (ids.length) {
    const res = await sb.from("profiles").select("*").in("id", ids);
    if (res.error) return NextResponse.json({ error: res.error.message }, { status: 500, headers: NO_STORE });
    profiles = (res.data ?? []) as ProfileLite[];
  }

  const lines = buildBudgetReport((rows ?? []) as CostRow[], profiles);
  return NextResponse.json(
    { month, users: lines.length, alerts: lines.filter((l) => l.alert).length, lines },
    { headers: NO_STORE },
  );
}
