/** 18 Dec 2026: /pricing sells nothing it does not have. Packages first, not on sale; only working features in the plans. */
import { describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ro from "@/i18n/messages/ro.json";
import en from "@/i18n/messages/en.json";
import nl from "@/i18n/messages/nl.json";
import PackagesSection from "./components/PackagesSection";
import { FEATURE_COUNT, HIDDEN_ROWS, PLAN_ROWS } from "./planFeatures";

const LOCALES = [["ro", ro], ["en", en], ["nl", nl]] as const;

describe("packages", () => {
  it.each(LOCALES)("%s: shows the prices, says they are not on sale, links only to contact", (locale, messages) => {
    render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <PackagesSection />
      </NextIntlClientProvider>,
    );
    const section = screen.getByTestId("packages-section");
    const nums = (id: string) => (within(screen.getByTestId(id)).getAllByRole("definition")).map((d) => d.textContent!.replace(/\D/g, ""));
    expect(nums("package-none")).toEqual(["149", "199", "249"]);
    expect(nums("package-notification")).toEqual(["690", "790", "890"]);
    expect(screen.getByTestId("package-permit").textContent).toContain("990");
    expect(section.textContent).toContain(messages.pricing.packages.notOnSale);
    expect(section.textContent).not.toMatch(/pricing\.packages/);
    expect(section.querySelectorAll("button, s, del")).toHaveLength(0);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([expect.stringMatching(/^\/contact\?/)]);
    cleanup();
  });
});

describe("plan texts", () => {
  it.each(LOCALES)("%s: one text per listed feature and no promise without code behind it", (_locale, messages) => {
    const features = messages.pricing.features as Record<string, Record<string, string>>;
    for (const [tier, count] of Object.entries(FEATURE_COUNT)) expect(Object.keys(features[tier]), tier).toHaveLength(count);
    expect(JSON.stringify(messages.pricing)).not.toMatch(/dwg|dxf|white-label|\bAPI\b|cadast|kadast|4K|analytics|dashboard/i);
  });

  it.each(LOCALES)("%s: every row of the comparison has a label", (_locale, messages) => {
    const rows = messages.pricing.compare.row as Record<string, string>;
    const keys = PLAN_ROWS.flatMap((g) => g.features.map((f) => f.key));
    expect(Object.keys(rows).sort()).toEqual([...keys].sort());
    for (const k of keys) expect(HIDDEN_ROWS.has(k)).toBe(false);
  });
});
