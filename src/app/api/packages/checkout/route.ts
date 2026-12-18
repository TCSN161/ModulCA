import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { getSalesStripe, loadSaleContext, saleState, salesGate } from "@/features/permit-package/sales/server";
import { attachSession, createFreeUpgrade, createPendingOrder, PACKAGE_KIND } from "@/features/permit-package/sales/orders";
import { canInvoiceLive, isInvoicingEnabled } from "@/features/invoicing/config";
import { billingErrors, normalizeBilling } from "@/features/invoicing/buyer";
import { isMissing, saveBilling } from "@/features/invoicing/store";

export const dynamic = "force-dynamic";

const STRIPE_LOCALES = new Set(["ro", "en", "nl"]);

/**
 * POST /api/packages/checkout (5.24)
 * Body: { projectId, locale?, modules?, dossier?, projectName?, billing? } (modules / dossier: demo mode only;
 * billing: read only when INVOICING_ENABLED=1 — 4.10).
 * One-off Stripe Checkout (TEST key only) for the P2 package of one project.
 * 5.35: or the P3 package (PACKAGE_SALES_P3_ENABLED=1), level chosen by saleState, with the P2 upgrade credit.
 * Price, group and eligibility are computed here, never taken from the body.
 * Returns { url } of the hosted Checkout page, or { paid: true } for a free
 * P2 → P3 upgrade (remainder below Stripe's minimum: no Stripe, no invoice).
 */
export async function POST(req: NextRequest) {
  const gate = salesGate();
  if (gate) return NextResponse.json({ error: gate.error, code: gate.code }, { status: gate.status });
  const s = getSalesStripe();
  if (!s.ok) return NextResponse.json({ error: s.error, code: s.code }, { status: s.status });
  // 4.10 / R12 §9.4: never take a live payment we could not invoice.
  if (s.livemode && !canInvoiceLive()) {
    return NextResponse.json({ error: "Live payments need invoicing configured", code: "invoicing_required" }, { status: 503 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    // 4.10: billing data for the invoice, only when invoicing is on (otherwise ignored, as before).
    const billing = isInvoicingEnabled() ? normalizeBilling(body.billing) : null;
    const loaded = await loadSaleContext(req, body);
    if (!loaded.ok) return NextResponse.json({ error: loaded.error, code: loaded.code }, { status: loaded.status });
    const { ctx } = loaded;
    const st = await saleState(ctx);

    if (!st.ordersReady) {
      return NextResponse.json({ error: "Orders table missing (migration 018)", code: "orders_not_ready" }, { status: 503 });
    }
    if (st.paidOrder) return NextResponse.json({ error: "Already paid", code: "already_paid" }, { status: 409 });
    if (!st.eligibility.ok) {
      return NextResponse.json({ error: `Not eligible for ${st.level}`, code: "not_eligible", reasons: st.eligibility.reasons }, { status: 422 });
    }

    const q = st.quote;
    // 5.35: the P2 credit covers P3 → free upgrade, paid order of 0 (idempotent), download unlocked.
    if (q.amountCents === 0 && st.creditFrom && ctx.sb && ctx.user) {
      await createFreeUpgrade(ctx.sb, {
        userId: ctx.user.id,
        projectId: ctx.projectId,
        group: q.group,
        currency: q.currency,
        launch: q.launch,
        premium: q.premiumDiscount,
        livemode: s.livemode,
        modules: ctx.modules,
        upgradeFrom: st.creditFrom,
      });
      return NextResponse.json({ paid: true });
    }
    // Checked after the free upgrade, which has no invoice and needs no billing data.
    if (billing) {
      const fields = billingErrors(billing);
      if (fields.length) return NextResponse.json({ error: "Invalid billing data", code: "billing_invalid", fields }, { status: 422 });
    }
    const orderId = ctx.sb && ctx.user
      ? await createPendingOrder(ctx.sb, {
          userId: ctx.user.id,
          projectId: ctx.projectId,
          level: st.level,
          group: q.group,
          amountCents: q.amountCents,
          currency: q.currency,
          launch: q.launch,
          premium: q.premiumDiscount,
          livemode: s.livemode,
          modules: ctx.modules,
          ...(st.creditFrom ? { upgradeFrom: st.creditFrom } : {}),
        })
      : "demo";

    if (billing && ctx.sb && ctx.user && orderId !== "demo") {
      try {
        await saveBilling(ctx.sb, {
          orderId,
          userId: ctx.user.id,
          buyer: billing,
          email: ctx.user.email ?? "",
          consentAt: billing.buyerType === "person" ? new Date().toISOString() : null,
        });
      } catch (e) {
        if (!isMissing(e as { code?: string })) throw e;
        return NextResponse.json({ error: "Billing table missing (migration 019)", code: "invoicing_not_ready" }, { status: 503 });
      }
    }

    const metadata = {
      kind: PACKAGE_KIND,
      orderId,
      projectId: ctx.projectId,
      level: st.level,
      group: q.group,
      launch: q.launch ? "1" : "0",
      premium: q.premiumDiscount ? "1" : "0",
      ...(st.creditFrom ? { discount: "upgrade-credit", upgradeFrom: st.creditFrom } : {}),
      ...(ctx.user ? { userId: ctx.user.id } : {}),
    };
    const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_APP_URL || "https://www.modulca.eu";
    const back = `${origin}/project/${encodeURIComponent(ctx.projectId)}/package`;
    const locale = typeof body.locale === "string" && STRIPE_LOCALES.has(body.locale) ? body.locale : "auto";

    const session = await s.stripe.checkout.sessions.create(
      {
        mode: "payment",
        payment_method_types: ["card"],
        customer_email: ctx.user?.email || undefined,
        client_reference_id: ctx.user?.id,
        locale: locale as "ro" | "en" | "nl" | "auto",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: q.currency,
              unit_amount: q.amountCents,
              product_data: st.level === "P3"
                ? {
                    name: "ModulCA — pachet P3 „anexă prin notificare”",
                    description: `Documentație anexă ≤ 50 m² (art. 294 CATUC), de semnat de arhitect înainte de depunere · semnăturile arhitectului și inginerului nu sunt incluse, le facturează ei direct · grupa ${q.group}${q.launch ? " · preț de lansare" : ""}${q.premiumDiscount ? " · preț pentru abonați Premium" : ""}${q.creditCents ? " · credit P2 plătit" : ""}`,
                  }
                : {
                    name: "ModulCA — pachet P2 „anexă fără formalități”",
                    description: `Documentație anexă < 20 m² (art. 299 CATUC) · grupa ${q.group}${q.launch ? " · preț de lansare" : ""}${q.premiumDiscount ? " · preț pentru abonați Premium" : ""}`,
                  },
            },
          },
        ],
        success_url: `${back}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${back}?cancelled=1`,
        metadata,
        payment_intent_data: { metadata },
      },
      { idempotencyKey: orderId === "demo" ? undefined : `pkg-${orderId}` },
    );

    if (ctx.sb && orderId !== "demo") await attachSession(ctx.sb, orderId, session.id);
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[packages/checkout]", err);
    Sentry.captureException(err, { tags: { source: "packages-checkout" } });
    return NextResponse.json({ error: "Checkout failed" }, { status: 500 });
  }
}
