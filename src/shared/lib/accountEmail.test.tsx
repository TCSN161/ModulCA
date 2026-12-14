import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/** Browser side: every page that calls a protected route sends the session token. */
const sb = vi.hoisted(() => {
  const session = { access_token: "tok", user: { id: "u1", email: "me@example.com" } };
  return {
    auth: {
      getSession: async () => ({ data: { session } }),
      signUp: async () => ({ data: { user: session.user, session }, error: null }),
      updateUser: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({
      upsert: async () => ({ error: null }),
      select: () => ({ eq: () => ({ single: async () => ({ data: null, error: null }) }) }),
    }),
  };
});
vi.mock("@/shared/lib/supabase", () => ({ getSupabase: () => sb, isDemoMode: false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response("{}", { status: 403 }));
const callTo = (url: string) => fetchMock.mock.calls.find(([u]) => String(u).startsWith(url))?.[1];

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("protected routes called from the browser", () => {
  it("sign-up asks for the welcome email", async () => {
    const { useAuthStore } = await import("@/features/auth/store");
    expect(await useAuthStore.getState().signUp("me@example.com", "pw-for-test", "Ana")).toBe(true);
    await waitFor(() => expect(callTo("/api/email/send")).toBeTruthy());
    const init = callTo("/api/email/send")!;
    expect(init.headers).toMatchObject({ Authorization: "Bearer tok" });
    expect(JSON.parse(init.body as string)).toEqual({ type: "welcome", displayName: "Ana" });
  });

  it("a password change asks for the confirmation email", async () => {
    const { default: Page } = await import("@/app/(auth)/update-password/page");
    render(<Page />);
    const button = screen.getByRole("button", { name: "Update Password" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "pw-for-test" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "pw-for-test" } });
    fireEvent.click(button);
    await waitFor(() => expect(callTo("/api/email/send")).toBeTruthy());
    const init = callTo("/api/email/send")!;
    expect(init.headers).toMatchObject({ Authorization: "Bearer tok" });
    expect(JSON.parse(init.body as string)).toEqual({ type: "password_reset_confirm" });
  });

  it("a failed request never reaches the caller", async () => {
    const { requestAccountEmail } = await import("./accountEmail");
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(requestAccountEmail("welcome")).resolves.toBeUndefined();
  });

  it("the admin pages send the token", async () => {
    const { default: Gallery } = await import("@/app/admin/gallery/page");
    render(<Gallery />);
    await waitFor(() => expect(callTo("/api/admin/gallery-stats")?.headers).toEqual({ Authorization: "Bearer tok" }));
    const { default: Analytics } = await import("@/app/admin/analytics/page");
    render(<Analytics />);
    fireEvent.click(screen.getByRole("button", { name: "Load Analytics" }));
    await waitFor(() => expect(callTo("/api/ai-render/analytics")?.headers).toEqual({ Authorization: "Bearer tok" }));
  });
});
