/** 5.35 — checkout: a P3 fully covered by the P2 credit is completed without Stripe; a normal P3 goes to Stripe. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  create: vi.fn(), state: vi.fn(), free: vi.fn(), pending: vi.fn(), attach: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/features/permit-package/sales/server", () => ({
  salesGate: () => null,
  getSalesStripe: () => ({ ok: true, livemode: false, stripe: { checkout: { sessions: { create: h.create } } } }),
  loadSaleContext: async () => ({ ok: true, ctx: { mode: "cloud", user: { id: "u1", email: "" }, sb: {}, projectId: "p1", modules: [] } }),
  saleState: h.state,
}));
vi.mock("@/features/permit-package/sales/orders", () => ({
  PACKAGE_KIND: "doc-package", createFreeUpgrade: h.free, createPendingOrder: h.pending, attachSession: h.attach,
}));

import { POST } from "./route";

const call = () => POST(new NextRequest("http://localhost/api/packages/checkout", { method: "POST", body: JSON.stringify({ projectId: "p1" }) }));
const state = (amountCents: number) => ({
  level: "P3", ordersReady: true, paidOrder: null, creditFrom: "a", eligibility: { ok: true, reasons: [] },
  quote: { level: "P3", group: "A", currency: "eur", fullCents: 29000, partCents: 20300, launch: true, launchBuyers: 20, launchLeft: 20, premiumDiscount: false, signaturesCents: 40000, creditCents: 20300 - amountCents, amountCents },
});

describe("POST /api/packages/checkout — P3 upgrade", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    h.free.mockResolvedValue("o-free");
    h.pending.mockResolvedValue("o1");
    h.create.mockResolvedValue({ id: "cs_1", url: "https://stripe.test/cs_1" });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("free: paid at once, no Stripe session, no billing data asked", async () => {
    vi.stubEnv("INVOICING_ENABLED", "1");
    h.state.mockResolvedValue(state(0));
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ paid: true });
    expect(h.free).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ userId: "u1", projectId: "p1", upgradeFrom: "a" }));
    expect(h.create).not.toHaveBeenCalled();
    expect(h.pending).not.toHaveBeenCalled();
  });

  it("€0.50 or more: normal Stripe Checkout with the credit in the metadata", async () => {
    h.state.mockResolvedValue(state(5000));
    expect(await (await call()).json()).toEqual({ url: "https://stripe.test/cs_1" });
    expect(h.free).not.toHaveBeenCalled();
    expect(h.create.mock.calls[0][0]).toMatchObject({ metadata: { level: "P3", upgradeFrom: "a" }, line_items: [{ price_data: { unit_amount: 5000 } }] });
    // The signatures are billed by the partner: one line, ours only, and the buyer is told so.
    expect(h.create.mock.calls[0][0].line_items).toHaveLength(1);
    expect(h.create.mock.calls[0][0].line_items[0].price_data.product_data.description).toMatch(/semnăturile arhitectului și inginerului nu sunt incluse/);
  });

  it("invoicing on: billing data is still required for a charged order", async () => {
    vi.stubEnv("INVOICING_ENABLED", "1");
    h.state.mockResolvedValue(state(5000));
    const res = await call();
    expect(res.status).toBe(422);
    expect((await res.json()).code).toBe("billing_invalid");
    expect(h.pending).not.toHaveBeenCalled();
  });
});
