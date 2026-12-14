/** BUG-ST38: no "Log in" / "Guest" / "--/1" flash before the session is known. */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render as rtlRender, screen, act } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/i18n/messages/en.json";
import ro from "@/i18n/messages/ro.json";
import type { ReactElement } from "react";

const render = (ui: ReactElement) =>
  rtlRender(<NextIntlClientProvider locale="en" messages={en}>{ui}</NextIntlClientProvider>);

vi.mock("@/features/auth/projectService", () => ({
  listProjectsSettled: vi.fn().mockResolvedValue([]),
  deleteProject: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/dashboard",
}));

import DashboardPage from "./page";
import { useAuthStore } from "@/features/auth/store";

describe("Dashboard header before the session loads (BUG-ST38)", () => {
  beforeEach(() => {
    useAuthStore.setState({ isAuthenticated: false, sessionChecked: false, userTier: "guest_free", userId: null });
  });

  it("shows a neutral skeleton, not Log in / Guest / a project limit", async () => {
    await act(async () => {
      render(<DashboardPage />);
    });
    expect(screen.getByTestId("dashboard-auth-skeleton")).toBeTruthy();
    expect(screen.queryByText("Log in")).toBeNull();
    expect(screen.queryByText("/1")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Guest/);
  });

  it("shows the real header once the session is checked", async () => {
    useAuthStore.setState({ isAuthenticated: false, sessionChecked: true });
    await act(async () => {
      render(<DashboardPage />);
    });
    expect(screen.queryByTestId("dashboard-auth-skeleton")).toBeNull();
    expect(screen.getByText("Log in")).toBeTruthy();
  });
});

describe("Dashboard locked projects (5.14)", () => {
  const rec = (id: string, name: string) => ({
    id, name, data: { modules: [{}, {}] }, thumbnail: null, deleted_at: null,
    created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-02T00:00:00Z",
  });
  const planItem = (id: string, locked: boolean) => ({
    id, name: id, thumbnail: null, createdAt: null, updatedAt: "2026-11-02T00:00:00Z",
    locked, lockedAt: locked ? "2026-12-01T00:00:00Z" : null, chosen: false, lockedOnExplorer: locked,
  });
  const mock = (enforced: boolean) => ({
    enforced, schemaReady: true, effectiveTier: "free", maxProjects: 1, explorerMaxProjects: 1,
    activeCount: 1, lockedCount: 1, canCreate: false,
    swap: { cooldownDays: 30, lastSwapAt: null, nextSwapAt: null, available: true },
    paymentGraceUntil: null,
    projects: [planItem("p1", false), planItem("p2", true)],
  });

  beforeEach(async () => {
    const svc = await import("@/features/auth/projectService");
    (svc.listProjectsSettled as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([rec("p1", "Casa A"), rec("p2", "Casa B")]);
    useAuthStore.setState({ isAuthenticated: true, sessionChecked: true, userTier: "free", userId: "u1" });
  });

  it("shows a Locked card for a locked project when enforcement is on", async () => {
    localStorage.setItem("mca_plan_mock", JSON.stringify(mock(true)));
    await act(async () => {
      render(<DashboardPage />);
    });
    await act(async () => {});
    const cards = screen.getAllByTestId("locked-project-card");
    expect(cards).toHaveLength(1);
    expect(cards[0].textContent).toContain("Casa B");
    expect(cards[0].textContent).toContain("Locked");
    expect(screen.getByTestId("plan-create-blocked")).toBeTruthy();
    localStorage.removeItem("mca_plan_mock");
  });

  it("shows no locks while enforcement is off", async () => {
    localStorage.setItem("mca_plan_mock", JSON.stringify(mock(false)));
    await act(async () => {
      render(<DashboardPage />);
    });
    await act(async () => {});
    expect(screen.queryByTestId("locked-project-card")).toBeNull();
    expect(screen.getByText("Casa B")).toBeTruthy();
    localStorage.removeItem("mca_plan_mock");
  });
});

describe("Dashboard in Romanian with free Premium (1.07)", () => {
  it("shows the plan and limits the person really has", async () => {
    useAuthStore.setState({
      isAuthenticated: true, sessionChecked: true, userTier: "free", userId: "u1", userName: "Ana",
      betaInvitedAt: new Date().toISOString(), bonusPremiumUntil: null,
    });
    await act(async () => {
      rtlRender(<NextIntlClientProvider locale="ro" messages={ro}><DashboardPage /></NextIntlClientProvider>);
    });
    const text = document.body.textContent ?? "";
    expect(text).toContain("Premium");
    expect(text).not.toContain("Explorer/");
    expect(screen.getByTestId("dashboard-free-premium").textContent).toMatch(/gratuit încă (89|9\d) zile/);
    for (const old of ["Welcome", "Recent Projects", "Start from", "Subscription", "Sign out", "modules"]) expect(text).not.toContain(old);
    useAuthStore.setState({ betaInvitedAt: null });
  });
});
