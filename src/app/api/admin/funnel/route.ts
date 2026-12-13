import { NextResponse, type NextRequest } from "next/server";
import { readFunnel } from "@/features/funnel/server";
import { isAdminRequest } from "@/shared/server/admin";

export const dynamic = "force-dynamic";

const WEEKS = 8;

/** GET /api/admin/funnel — 6.05. Counts per step per week, admins only. */
export async function GET(req: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Admin account required" }, { status: 403, headers });
  const report = await readFunnel(WEEKS);
  if (!report) return NextResponse.json({ error: "Supabase not configured" }, { status: 503, headers });
  return NextResponse.json(report, { headers });
}
