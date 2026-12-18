/** 18 Dec 2026: the hero has one button; every example shows its likely package. */
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ro from "@/i18n/messages/ro.json";
import en from "@/i18n/messages/en.json";
import nl from "@/i18n/messages/nl.json";
import Hero from "./components/Hero";
import { ANNEX_START_HREF } from "./links";
import UseGroups from "./components/UseGroups";
import { annexGroup } from "@/features/permit-package/sales/pricing";
import { likelyPackage, likelyRoute } from "./packageLine";
import { USE_CASES, USE_GROUPS, findUse, imagePath, sizeOf } from "./uses";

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

  it("shows every example once, by number of modules, gazebo, shed and summer kitchen first", () => {
    expect(USE_GROUPS.map((g) => [g.modules, g.uses.length])).toEqual([[1, 7], [2, 6], [3, 2], [4, 2]]);
    expect(USE_GROUPS.flatMap((g) => g.uses)).toHaveLength(USE_CASES.length);
    expect(USE_GROUPS[0].uses.slice(0, 3).map((u) => u.slug)).toEqual(["gazebo", "garden-storage", "summer-kitchen"]);
    expect(USE_CASES.every((u) => u.render && existsSync(`public${imagePath(u.slug)}`))).toBe(true);
  });

  it("sizes the compositions with shared walls, 2 × 2 included", () => {
    const size = (slug: string) => { const s = sizeOf(findUse(slug)!); return [s.widthM, s.depthM, s.areaM2]; };
    expect(size("gazebo")).toEqual([3, 3, 9]);
    expect(size("lounge")).toEqual([5.75, 3, 17.25]);
    expect(size("kitchen-dining-storage")).toEqual([8.5, 3, 25.5]);
    expect(size("lounge-kitchen-terrace")).toEqual([5.75, 5.75, 33.06]);
    expect(size("office-gym-bath")).toEqual([11.25, 3, 33.75]);
  });
});

describe("likely package per example", () => {
  it("village plot: route and price", () => {
    const line = (slug: string) => { const p = likelyPackage(findUse(slug)!); return `${p.route} ${p.eur}`; };
    expect(Object.fromEntries(USE_CASES.map((u) => [u.slug, line(u.slug)]))).toEqual({
      gazebo: "none 149", "garden-storage": "none 149", "summer-kitchen": "none 199",
      "craft-workshop": "notification 790", "music-room": "notification 790", library: "notification 790", playroom: "notification 790",
      "garden-office": "notification 790", sauna: "notification 790", lounge: "notification 790",
      "art-studio": "notification 790", "home-gym": "notification 790", "guest-room": "ac 990",
      "kitchen-dining-storage": "notification 790", "office-bath-terrace": "notification 890",
      "lounge-kitchen-terrace": "notification 790", "office-gym-bath": "notification 890",
    });
  });

  it("is never 'no formalities' for a use the law does not name, or over 20 m²", () => {
    for (const u of USE_CASES.filter((x) => likelyRoute(x) === "none")) {
      expect(u.route, u.slug).toBe("possible");
      expect(sizeOf(u).areaM2, u.slug).toBeLessThanOrEqual(20);
    }
  });

  it("uses the same price group as the checkout", () => {
    for (const u of USE_CASES) {
      expect(likelyPackage(u).group, u.slug).toBe(annexGroup(u.modules.map((m) => ({ moduleType: m.type, layoutPreset: m.preset }))));
    }
  });
});

describe("examples section", () => {
  it.each([["ro", ro], ["en", en], ["nl", nl]] as const)("%s: all groups in the HTML, tabs work with the keyboard", (locale, messages) => {
    const { container } = render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <UseGroups />
      </NextIntlClientProvider>,
    );
    expect(container.querySelectorAll("a[href^='/uses/']")).toHaveLength(USE_CASES.length);
    expect(container.textContent).not.toMatch(/showcase\.|pricing\./);
    const tabs = screen.getAllByRole("tab");
    const shown = () => [...container.querySelectorAll("[role=tabpanel]")].map((p) => !p.hasAttribute("hidden"));
    expect(shown()).toEqual([true, false, false, false]);
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(shown()).toEqual([false, true, false, false]);
    expect(document.activeElement).toBe(tabs[1]);
    fireEvent.keyDown(tabs[1], { key: "End" });
    expect(shown()).toEqual([false, false, false, true]);
    fireEvent.keyDown(tabs[3], { key: "ArrowRight" });
    expect(shown()).toEqual([true, false, false, false]);
    fireEvent.click(tabs[2]);
    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    cleanup();
  });
});
