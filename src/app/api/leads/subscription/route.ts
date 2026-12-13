import { NextResponse, type NextRequest } from "next/server";
import { subscriptionSchema } from "@/features/leads/schema";
import { changeSubscription, fail, readBody } from "@/features/leads/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/leads/subscription { token, action } — 6.05. Confirm or leave the email list.
 * POST from a button, not a GET link: mail scanners open every link and would confirm for the visitor.
 */
export async function POST(req: NextRequest) {
  const read = await readBody(req);
  if ("error" in read) return read.error;
  const parsed = subscriptionSchema.safeParse(read.body);
  if (!parsed.success) return fail("expired", 400);
  const result = await changeSubscription(parsed.data.token, parsed.data.action);
  if (result === "unavailable") return fail(result, 503);
  if (result === "expired") return fail(result, 410);
  return NextResponse.json({ ok: true, result });
}
