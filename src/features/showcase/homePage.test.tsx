/** 18 Dec 2026: the hero has one button; the first three uses are the first package. */
import { describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ro from "@/i18n/messages/ro.json";
import en from "@/i18n/messages/en.json";
import nl from "@/i18n/messages/nl.json";
import Hero from "./components/Hero";
import { ANNEX_START_HREF } from "./links";
import { FEATURED_USES, OTHER_USES, USE_CASES, findUse, saleStatus } from "./uses";

describe("home page entries", () => {
  it.each([["ro", ro], ["en", en], ["nl", nl]] as const)("%s: one main button to the annex entry, then the calculator and the demo", (locale, messages) => {
    render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <Hero />
      </NextIntlClientProvider>,
    );
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([ANNEX_START_HREF, "/calculator-anexa", "/project/demo/choose"]);
    expect(screen.getByTestId("hero-cta").textContent).toBe(messages.showcase.hero.cta);
    cleanup();
  });

  it("leads with gazebo, shed and summer kitchen, and keeps the rest", () => {
    expect(FEATURED_USES.map((u) => u.slug)).toEqual(["gazebo", "garden-storage", "summer-kitchen"]);
    expect(FEATURED_USES.every((u) => saleStatus(u) === "first" && u.render)).toBe(true);
    expect(FEATURED_USES.length + OTHER_USES.length).toBe(USE_CASES.length);
  });

  it("never calls office, studio, workshop, sauna or guest room the first package", () => {
    for (const s of ["garden-office", "art-studio", "craft-workshop", "sauna"]) expect(saleStatus(findUse(s)!), s).toBe("soon");
    expect(saleStatus(findUse("guest-room")!)).toBe("request");
    expect(saleStatus(findUse("home-gym")!)).toBe("request");
    // "first" only where the research says the no-formalities route is possible
    for (const u of USE_CASES.filter((x) => saleStatus(x) === "first")) expect(u.route, u.slug).toBe("possible");
  });
});
