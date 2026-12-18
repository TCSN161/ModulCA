import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import ro from "@/i18n/messages/ro.json";

const nav = vi.hoisted(() => ({ path: "/project/guest/design", push: vi.fn(), replace: vi.fn() }));
const router = vi.hoisted(() => ({ push: (p: string) => nav.push(p), replace: (p: string) => nav.replace(p) }));
const claim = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: () => nav.path, useRouter: () => router, useParams: () => ({ id: "guest" }) }));
vi.mock("../claimGuestProject", () => ({ claimGuestProject: claim }));

import { useAuthStore } from "@/features/auth/store";
import { startAnnexProject } from "@/features/design/annex/annexStart";
import { switchProjectScope } from "@/features/design/switchProject";
import CloudSaveButton from "@/features/design/components/shared/CloudSaveButton";
import { rememberGuestIntent, writeGuestMeta } from "../guestProject";
import { useGuestPrompt } from "../promptStore";
import GuestProjectLayer from "./GuestProjectLayer";
import SaveGuestProjectPage from "./SaveGuestProjectPage";

const wrap = (ui: ReactElement) => <NextIntlClientProvider locale="ro" messages={ro}>{ui}</NextIntlClientProvider>;
const Project = () => wrap(<><CloudSaveButton /><GuestProjectLayer /></>);
const annex = () => startAnnexProject({ roomType: "kitchen", height: "standard", presetId: "kitchen-linear" });

beforeEach(() => {
  switchProjectScope("demo");
  localStorage.clear();
  switchProjectScope("guest");
  nav.path = "/project/guest/design";
  nav.push.mockReset();
  nav.replace.mockReset();
  claim.mockReset();
  useGuestPrompt.setState({ prompt: null });
  useAuthStore.setState({ isAuthenticated: false, userId: null, sessionChecked: true });
});

describe("the account prompt", () => {
  it("opens on Save with the three choices and says where the annex is kept", () => {
    annex();
    render(<Project />);
    expect(screen.queryByTestId("guest-prompt")).toBeNull();
    fireEvent.click(screen.getByTestId("guest-save"));
    const box = screen.getByTestId("guest-prompt");
    expect(box.textContent).toContain("Fă-ți un cont gratuit ca să păstrezi anexa și să o deschizi de pe orice telefon.");
    expect(box.textContent).toContain("rămâne doar în acest browser");
    expect(screen.getByTestId("guest-create").getAttribute("href")).toBe("/register?returnTo=%2Fproject%2Fguest%2Fdesign");
    expect(screen.getByTestId("guest-signin").getAttribute("href")).toBe("/login?returnTo=%2Fproject%2Fguest%2Fdesign");
    fireEvent.click(screen.getByText("Continuă fără cont"));
    expect(screen.queryByTestId("guest-prompt")).toBeNull();
  });

  it("after 'Continuă fără cont', Save only confirms in one line", () => {
    annex();
    render(<Project />);
    act(() => useGuestPrompt.getState().askSave());
    fireEvent.click(screen.getByTestId("guest-without"));
    act(() => useGuestPrompt.getState().askSave());
    expect(screen.queryByTestId("guest-prompt")).toBeNull();
    expect(screen.getByTestId("guest-note").textContent).toContain("Salvat doar în acest browser.");
  });

  it("shows by itself once, after the 3D view, without covering the page", () => {
    annex();
    const { rerender } = render(<Project />);
    const go = (step: string) => {
      nav.path = `/project/guest/${step}`;
      rerender(<Project />);
    };
    go("output");
    expect(screen.queryByTestId("guest-prompt-auto")).toBeNull();
    go("style");
    expect(screen.getByTestId("guest-prompt-auto")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByTestId("guest-without"));
    go("output");
    go("style");
    expect(screen.queryByTestId("guest-prompt-auto")).toBeNull();
  });
});

describe("signed in, on the visitor project", () => {
  beforeEach(() => useAuthStore.setState({ isAuthenticated: true, userId: "u1" }));

  it("Save goes to the copy page", () => {
    annex();
    render(<Project />);
    fireEvent.click(screen.getByTestId("guest-save"));
    expect(nav.push).toHaveBeenCalledWith("/save-project");
  });

  it("with nothing kept here it leads to today's start, or to the project already copied", () => {
    const { unmount } = render(<Project />);
    expect(nav.replace).toHaveBeenCalledWith("/project/new?start=annex");
    unmount();
    writeGuestMeta({ claimedAs: "p7", claimedBy: "u1" });
    render(<Project />);
    expect(nav.replace).toHaveBeenLastCalledWith("/project/p7/design");
  });
});

describe("/save-project", () => {
  const open = async () => act(async () => void render(wrap(<SaveGuestProjectPage />)));
  beforeEach(() => {
    annex();
    useAuthStore.setState({ isAuthenticated: true, userId: "u1" });
  });

  it("saves at once when the person asked for it", async () => {
    rememberGuestIntent("design");
    claim.mockResolvedValue({ status: "saved", id: "p1", step: "design" });
    await open();
    expect(nav.replace).toHaveBeenCalledWith("/project/p1/design");
  });

  it("asks first after a plain sign-in", async () => {
    await open();
    expect(claim).not.toHaveBeenCalled();
    expect(screen.getByTestId("save-yes")).toBeTruthy();
  });

  it("explains a full account and a failure, and keeps a way back to the annex", async () => {
    rememberGuestIntent("design");
    claim.mockResolvedValueOnce({ status: "limit", max: 2 }).mockResolvedValueOnce({ status: "failed" });
    await open();
    expect(screen.getByTestId("save-limit").textContent).toContain("2 proiecte active");
    expect(screen.getByText("Înapoi la anexă").getAttribute("href")).toBe("/project/guest/design");
    await act(async () => void fireEvent.click(screen.getByTestId("save-retry")));
    expect(screen.getByTestId("save-failed").textContent).toContain("Nu s-a pierdut");
  });

  it("waits for the plan, and sends a signed-out visitor to sign-in", async () => {
    useAuthStore.setState({ sessionChecked: false });
    await open();
    expect(claim).not.toHaveBeenCalled();
    await act(async () => useAuthStore.setState({ sessionChecked: true, isAuthenticated: false, userId: null }));
    expect(nav.replace).toHaveBeenCalledWith("/login?returnTo=%2Fsave-project");
  });
});
