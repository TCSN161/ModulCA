import { NextResponse, type NextRequest } from "next/server";
import { leadSchema } from "@/features/leads/schema";
import { allowRequest, fail, readBody, saveLead } from "@/features/leads/server";
import { getAuthenticatedUserId } from "@/shared/lib/api-auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/leads — 6.05. Contact, quote request, consultation and feedback messages, to ModulCA only.
 * Public (guests too). Guards: same origin, 20 KB, honeypot, 5 / 10 min and 20 / day per hashed IP.
 * 200 { ok } · 400 invalid · 429 rate_limited · 503 unavailable (neither stored nor emailed).
 */
export async function POST(req: NextRequest) {
  const read = await readBody(req);
  if ("error" in read) return read.error;
  const parsed = leadSchema.safeParse(read.body);
  if (!parsed.success) return fail("invalid", 400);
  const lead = parsed.data;
  if (lead.website) return NextResponse.json({ ok: true }); // bot: pretend
  if (!(await allowRequest(req))) return fail("rate_limited", 429);
  const userId = await getAuthenticatedUserId(req).catch(() => null);
  return (await saveLead(lead, userId)) ? NextResponse.json({ ok: true }) : fail("unavailable", 503);
}
