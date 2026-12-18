/** 5.35 — package page: P3 on sale (server quote level P3) vs flag off ("În curând" as before). */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ModuleConfig } from "@/features/design/store";
import { normalizeDossier } from "../dossier/types";
import { SAMPLE_MODULES } from "../sample";
import type { QuoteResponse } from "../sales/client";

const MEDIUM = [{ ...SAMPLE_MODULES[0], heightVariant: "medium" }] as ModuleConfig[];
const DOSSIER = normalizeDossier({
  fullName: "Ana Exemplu", siteAddress: "Str. Livezii nr. 12", locality: "com. Exemplu", county: "Ilfov",
  cadastralNo: "654321", rural: "yes", outsideProtected: "yes", otherAnnexesM2: 0,
  p3: { intravilan: "yes", metropolitan: "no" },
});

const quote = vi.fn<() => Promise<QuoteResponse>>();
const checkout = vi.fn();

vi.mock("next-intl", () => ({ useLocale: () => "ro" }));
vi.mock("@/features/design/store", () => ({ useDesignStore: (sel: (s: unknown) => unknown) => sel({ modules: MEDIUM }) }));
vi.mock("@/features/design/hooks/useLandDesignSync", () => ({ useLandDesignSync: () => {} }));
vi.mock("@/features/design/components/shared/DesignHeader", () => ({ default: () => null }));
vi.mock("@/shared/hooks/useProjectId", () => ({ useProjectId: () => "p1" }));
vi.mock("../dossier/DossierForm", () => ({ default: () => <div data-testid="dossier" /> }));
vi.mock("../dossier/storage", () => ({ loadDossier: async () => ({ dossier: DOSSIER }) }));
vi.mock("../sales/client", () => ({
  fetchQuote: () => quote(),
  confirmPayment: vi.fn(),
  downloadPackagePdf: vi.fn(),
  rememberedSession: () => null,
  rememberSession: vi.fn(),
  startCheckout: (b: unknown) => checkout(b),
}));

import P2PackagePage from "./P2PackagePage";

/** Text of an element with normal spaces (Intl uses no-break spaces). */
const text = (id: string) => (screen.getByTestId(id).textContent ?? "").replace(/\u00a0/g, " ");

describe("P2PackagePage — P3", () => {
  beforeEach(() => quote.mockReset());

  it("P3 on sale: P3 title, signature note, price with the P2 credit, pay enabled", async () => {
    quote.mockResolvedValue({
      enabled: true,
      mode: "demo",
      quote: { level: "P3", group: "B", currency: "eur", fullCents: 39000, partCents: 27300, launch: true, launchBuyers: 20, launchLeft: 20, premiumDiscount: false, signaturesCents: 40000, creditCents: 13900, amountCents: 13400 },
      eligibility: { ok: true, reasons: [] },
      paid: false,
      ordersReady: true,
    });
    render(<P2PackagePage />);
    await waitFor(() => expect(screen.getByTestId("p3-sign-note")).toBeTruthy());
    expect(screen.getByTestId("package-title").getAttribute("data-level")).toBe("P3");
    expect(screen.getByTestId("p3-sign-note").textContent).toMatch(/se semnează de arhitect înainte de depunere/);
    expect(screen.getByTestId("p3-credit").textContent).toMatch(/Credit pachet P2 plătit/);
    expect(text("p2-price")).toBe("134 €");
    expect(text("p3-breakdown")).toContain("Partea ModulCA (se plătește aici)273 €");
    expect(text("price-note")).toBe("Preț de lansare pentru primii 20 de clienți: 273 €. După ei: 390 €. Locuri rămase la prețul de lansare: 20.");
    expect(text("p3-credit")).toContain("−139 €");
    expect(text("p3-signatures")).toBe("Semnături arhitect și inginer, facturate direct de eiaproximativ 400 €");
    expect(text("p3-total")).toBe("Total estimataproximativ 534 €");
    expect(text("p2-pay")).toContain("134 €");
    expect(screen.queryByTestId("package-soon")).toBeNull();
    await waitFor(() => expect((screen.getByTestId("p2-pay") as HTMLButtonElement).disabled).toBe(false));
  });

  it("free upgrade: one click, no billing form, then the P3 download", async () => {
    quote.mockResolvedValue({
      enabled: true,
      mode: "demo",
      invoicing: true,
      quote: { level: "P3", group: "A", currency: "eur", fullCents: 29000, partCents: 20300, launch: true, launchBuyers: 20, launchLeft: 20, premiumDiscount: false, signaturesCents: 40000, creditCents: 20300, amountCents: 0 },
      eligibility: { ok: true, reasons: [] },
      paid: false,
      ordersReady: true,
    });
    checkout.mockResolvedValue({ paid: true });
    render(<P2PackagePage />);
    const btn = await screen.findByTestId("p2-pay");
    await waitFor(() => expect((btn as HTMLButtonElement).disabled).toBe(false));
    expect(btn.textContent).toBe("Treci la P3 gratuit");
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByTestId("p2-paid")).toBeTruthy());
    expect(checkout).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Descarcă pachetul P3 (PDF)")).toBeTruthy();
  });

  it("flag off (server sells P2 only): a P3 project still shows \"În curând\", no checkout", async () => {
    quote.mockResolvedValue({
      enabled: true,
      mode: "demo",
      quote: { level: "P2", group: "B", currency: "eur", fullCents: 19900, partCents: 13900, launch: true, launchBuyers: 20, launchLeft: 20, premiumDiscount: false, amountCents: 13900 },
      eligibility: { ok: false, reasons: ["not-low"] },
      paid: false,
      ordersReady: true,
    });
    render(<P2PackagePage />);
    await waitFor(() => expect(screen.getByTestId("package-soon")).toBeTruthy());
    expect(screen.getByTestId("package-title").getAttribute("data-level")).toBe("P3");
    expect(screen.queryByTestId("p3-sign-note")).toBeNull();
    expect(screen.queryByTestId("p2-buy")).toBeNull();
  });
});
