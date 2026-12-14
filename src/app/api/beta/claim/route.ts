import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getAuthenticatedUser } from "@/shared/lib/api-auth";
import { getSupabaseServer } from "@/shared/lib/supabase-server";
import { decideClaim, normalizeEmail } from "@/features/beta/claim";
import { decideSignupOffer } from "@/features/beta/offer";
import { computeBillingStatus, type BillingProfile } from "../../stripe/billing";
import { handleReferralAtClaim, type ClaimReferralResult } from "@/features/referral/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/beta/claim — BUG-B2-03 invite gate (4.05).
 * Called by the auth store after sign-up and at every login (idempotent).
 * Body (optional): { code?: string } — the shared invite code (env BETA_INVITE_CODE).
 * Auth: `Authorization: Bearer` (authHeaders()).
 *
 * Looks the verified email up in `beta_invites` (service role), and if the user is invited
 * stores the invite date in `profiles.beta_invited_at` (the promo anchor, BUG-B2-02).
 * Returns the server BillingStatus plus { invited, source, codeRejected }.
 *
 * 4.07 (migration 017, all no-ops before it): body.ref = referral code from /register?ref=CODE. With
 * REFERRAL_ENABLED=1 the friend is attached to the referrer; once the email is verified the friend gets a beta
 * invite (beta period) or 30 days Premium (bonus_premium_until). Response adds { referral: { reason, consumed,
 * friendGrant }, lockedProjectCount }. Also stamps profiles.last_active_at (inactivity rule, 24 months).
 * 1.07: an account that is not on the list gets the sign-up offer (features/beta/offer.ts).
 * Before migration 013 is applied the table/column are missing: the route then answers
 * "not invited" (no promo) instead of failing.
 */
export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const sb = getSupabaseServer();
  if (!sb) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  let code: string | null = null;
  let ref: string | null = null;
  try {
    const body = (await req.json()) as { code?: unknown; ref?: unknown };
    if (typeof body?.code === "string") code = body.code.slice(0, 64);
    if (typeof body?.ref === "string") ref = body.ref.slice(0, 32);
  } catch {
    /* empty body is fine */
  }

  const { data: profileRow, error: profileErr } = await sb
    .from("profiles")
    .select("*") // "*" so a missing beta_invited_at column (pre-013) is not an error
    .eq("id", user.id)
    .maybeSingle();
  if (profileErr) {
    Sentry.captureException(profileErr, { tags: { source: "beta-claim" } });
    return NextResponse.json({ error: "Profile lookup failed" }, { status: 500 });
  }
  const profile = (profileRow as BillingProfile | null) ?? null;

  const email = normalizeEmail(user.email);
  let allowlistInvitedAt: string | null = null;
  if (email && !profile?.beta_invited_at) {
    const { data: invite, error: inviteErr } = await sb
      .from("beta_invites")
      .select("invited_at")
      .eq("email", email)
      .maybeSingle();
    if (inviteErr) {
      // 42P01 = table missing (migration 013 not applied yet) → treat as not invited.
      if (inviteErr.code !== "42P01") Sentry.captureException(inviteErr, { tags: { source: "beta-claim" } });
    } else {
      allowlistInvitedAt = (invite as { invited_at: string } | null)?.invited_at ?? null;
    }
  }

  const decision = decideClaim({
    currentInvitedAt: profile?.beta_invited_at ?? null,
    allowlistInvitedAt,
    createdAt: user.createdAt,
    code,
    envCode: process.env.BETA_INVITE_CODE,
  });

  let invitedAt = decision.invitedAt;
  let bonusUntil = (profile as { bonus_premium_until?: string | null } | null)?.bonus_premium_until ?? null;
  if (decision.writeAllowlist && email) {
    const { error } = await sb
      .from("beta_invites")
      .upsert({ email, invited_at: invitedAt, invited_by: "code", note: "invite code" } as never, { onConflict: "email", ignoreDuplicates: true });
    if (error) Sentry.captureException(error, { tags: { source: "beta-claim" } });
  }
  if (decision.writeProfile && profile) {
    const { error } = await sb
      .from("profiles")
      .update({ beta_invited_at: invitedAt } as never)
      .eq("id", user.id)
      .is("beta_invited_at", null);
    if (error) {
      Sentry.captureException(error, { tags: { source: "beta-claim" } });
      invitedAt = null; // not stored → do not report a promo the server will not honour
    }
  }

  // 4.07: referral + activity stamp (one service-role update; columns from migration 017).
  let referral: ClaimReferralResult = { refConsumed: false, reason: null, friendGrant: "none", profilePatch: {} };
  let lockedProjectCount = 0;
  if (profile && "last_active_at" in (profile as object)) {
    try {
      referral = await handleReferralAtClaim(sb, {
        userId: user.id,
        email: user.email,
        emailVerified: !!user.emailConfirmedAt,
        profile: { ...(profile as BillingProfile & { id: string }), beta_invited_at: invitedAt, id: user.id },
        ref,
        ip: req.headers.get("x-forwarded-for"),
      });
    } catch (e) {
      Sentry.captureException(e, { tags: { source: "beta-claim", action: "referral" } });
    }
    const patch: Record<string, string | null> = { ...referral.profilePatch, last_active_at: new Date().toISOString() };
    if (patch.beta_invited_at && invitedAt) delete patch.beta_invited_at; // never move an existing promo anchor
    const { error } = await sb.from("profiles").update(patch as never).eq("id", user.id);
    if (error) {
      Sentry.captureException(error, { tags: { source: "beta-claim", action: "referral-patch" } });
    } else {
      if (patch.beta_invited_at) invitedAt = patch.beta_invited_at;
      if (patch.bonus_premium_until) bonusUntil = patch.bonus_premium_until;
    }
    const { count } = await sb
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .not("locked_at", "is", null);
    lockedProjectCount = count ?? 0;
  }

  // 1.07: every new account gets free Premium once (3 months in beta, 1 month after). Both writes
  // apply only while the column is still empty, so parallel claims cannot restart or extend it.
  let fromSignup = false;
  const offer = profile && decideSignupOffer({
    createdAt: user.createdAt,
    emailVerified: !!user.emailConfirmedAt,
    storedTier: profile.tier,
    betaInvitedAt: invitedAt,
    bonusPremiumUntil: bonusUntil,
  });
  if (offer) {
    const column = offer.kind === "beta" ? "beta_invited_at" : "bonus_premium_until";
    const value = offer.kind === "beta" ? offer.anchor : offer.until;
    const { error } = await sb.from("profiles").update({ [column]: value } as never).eq("id", user.id).is(column, null);
    if (error) {
      Sentry.captureException(error, { tags: { source: "beta-claim", action: "signup-offer" } });
    } else {
      fromSignup = true;
      if (offer.kind === "beta") invitedAt = value;
      else bonusUntil = value;
    }
  }

  const status = computeBillingStatus(profile ? { ...profile, beta_invited_at: invitedAt, bonus_premium_until: bonusUntil } : null);
  return NextResponse.json(
    {
      ...status,
      invited: !!invitedAt,
      source: invitedAt ? (referral.friendGrant === "beta_invite" && !decision.invitedAt ? "referral" : fromSignup ? "signup" : decision.source) : "none",
      codeRejected: decision.codeRejected,
      referral: { reason: referral.reason, consumed: referral.refConsumed, friendGrant: referral.friendGrant },
      lockedProjectCount,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
