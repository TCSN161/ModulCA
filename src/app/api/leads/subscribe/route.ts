import { NextResponse, type NextRequest } from "next/server";
import { subscribeSchema } from "@/features/leads/schema";
import { allowRequest, fail, readBody, subscribe } from "@/features/leads/server";

export const dynamic = "force-dynamic";

/** POST /api/leads/subscribe — 6.05. Email list, step 1 of the double opt-in: sends the confirmation link. */
export async function POST(req: NextRequest) {
  const read = await readBody(req);
  if ("error" in read) return read.error;
  const parsed = subscribeSchema.safeParse(read.body);
  if (!parsed.success) return fail("invalid", 400);
  const { email, locale, source, website } = parsed.data;
  if (website) return NextResponse.json({ ok: true, mode: "confirm_sent" });
  if (!(await allowRequest(req))) return fail("rate_limited", 429);
  const mode = await subscribe(email, locale, source);
  return mode === "unavailable" ? fail("unavailable", 503) : NextResponse.json({ ok: true, mode });
}
