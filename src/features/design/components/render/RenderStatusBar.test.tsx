// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import en from "@/i18n/messages/en.json";
import RenderStatusBar from "./RenderStatusBar";

const wrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="en" messages={en}>{children}</NextIntlClientProvider>
);

const base = {
  aiMode: true, loading: false, error: null, showPreviewHint: true,
  engineLabel: "AI", elapsed: 0, quotaError: false, retryWait: 0, onRetry: () => {},
};

describe("RenderStatusBar", () => {
  afterEach(cleanup);

  it("shows the loading state with elapsed time", () => {
    render(<RenderStatusBar {...base} loading elapsed={12} />, { wrapper });
    expect(screen.getByRole("status").textContent).toContain("12s elapsed");
  });

  it("shows the error with a working retry button", () => {
    const onRetry = vi.fn();
    render(<RenderStatusBar {...base} error="Engine down" onRetry={onRetry} />, { wrapper });
    expect(screen.getByRole("alert").textContent).toContain("Engine down");
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("offers Upgrade instead of retry on a quota error", () => {
    render(<RenderStatusBar {...base} error="Limit reached" quotaError />, { wrapper });
    expect(screen.getByRole("link", { name: "Upgrade" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing once an image is shown", () => {
    const { container } = render(<RenderStatusBar {...base} showPreviewHint={false} />, { wrapper });
    expect(container.innerHTML).toBe("");
  });
});
