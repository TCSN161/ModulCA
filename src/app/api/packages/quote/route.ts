import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { loadSaleContext, saleState, salesGate } from "@/features/permit-package/sales/server";
import { isInvoicingEnabled } from "@/features/invoicing/config";

export const dynamic = "force-dynamic";

/**
 * POST /api/packages/quote (5.24)
 * Body: { projectId, modules?, dossier?, projectName? } (modules / dossier used only in demo mode).
 * Returns the P2 price (server-side), eligibility and whether this project is paid.
 * 5.35: with PACKAGE_SALES_P3_ENABLED=1 a project that needs P3 gets the P3 quote (quote.level = "P3").
 * quote = ModulCA's part (one discount, the largest; P2 credit for P3). A P3 quote also carries
 * signaturesCents: an estimate, billed directly by the partner, shown on the page, never charged here.
 * 404 { enabled: false } while PACKAGE_SALES_ENABLED is off (the UI then shows nothing).
 */
export async function POST(req: NextRequest) {
  const gate = salesGate();
  if (gate) return NextResponse.json({ enabled: false }, { status: 404 });
  try {
    const body = await req.json().catch(() => ({}));
    const loaded = await loadSaleContext(req, body);
    if (!loaded.ok) return NextResponse.json({ enabled: true, error: loaded.error, code: loaded.code }, { status: loaded.status });
    const { ctx } = loaded;
    const st = await saleState(ctx);
    return NextResponse.json({
      enabled: true,
      mode: ctx.mode,
      quote: st.quote,
      eligibility: st.eligibility,
      paid: !!st.paidOrder,
      ordersReady: st.ordersReady,
      // 4.10: the page shows the billing form only when invoicing is on (field absent otherwise).
      ...(isInvoicingEnabled() ? { invoicing: true } : {}),
      // Cloud: what the PDF is built from (the paid snapshot, else the saved project).
      ...(ctx.mode === "cloud"
        ? { projectName: ctx.projectName, modules: st.paidOrder?.snapshot?.modules ?? ctx.modules, dossier: ctx.dossier }
        : {}),
    });
  } catch (err) {
    console.error("[packages/quote]", err);
    Sentry.captureException(err, { tags: { source: "packages-quote" } });
    return NextResponse.json({ enabled: true, error: "Quote failed" }, { status: 500 });
  }
}
