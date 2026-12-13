import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { FUNNEL_EVENTS } from "@/features/funnel/steps";
import { fail, memoryAllow, readBody } from "@/features/leads/server";
import { getSupabaseServer } from "@/shared/lib/supabase-server";
import { getGuestSubject } from "@/shared/server/serverTier";

export const dynamic = "force-dynamic";

/** strict: anything besides the event name is refused, so no personal data can slip in. */
const schema = z.strictObject({ event: z.enum(FUNNEL_EVENTS) });

/**
 * POST /api/funnel { event } — 6.05. Adds 1 to today's counter (migration 022).
 * The hashed IP is used only for the in-memory rate limit and is not stored.
 * Always 204 for a valid event: the browser does not need to know whether the counter exists yet.
 */
export async function POST(req: NextRequest) {
  const read = await readBody(req);
  if ("error" in read) return read.error;
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) return fail("invalid", 400);
  if (!memoryAllow(`funnel|${getGuestSubject(req)}`, 30, 10 * 60_000)) return fail("rate_limited", 429);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (getSupabaseServer() as any)?.rpc("track_funnel", { p_event: parsed.data.event });
  return new NextResponse(null, { status: 204 });
}
