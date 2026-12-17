/** 17 Dec 2026: the 4-step process on the landing page, in every language, ends in the permit tracker. */
import { describe, it, expect } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ro from "@/i18n/messages/ro.json";
import en from "@/i18n/messages/en.json";
import nl from "@/i18n/messages/nl.json";
import ProcessSteps, { TRACKER_HREF } from "./ProcessSteps";

describe("ProcessSteps", () => {
  it.each([["ro", ro], ["en", en], ["nl", nl]] as const)("%s: four steps and the tracker link", (locale, messages) => {
    render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <ProcessSteps />
      </NextIntlClientProvider>,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByTestId("landing-tracker-link").getAttribute("href")).toBe(TRACKER_HREF);
    // no missing keys: next-intl prints the key path when a text is missing
    expect(document.body.textContent).not.toMatch(/showcase\.process/);
    cleanup();
  });

  it("links to the tracker that opens on ?permit=1", () => {
    expect(TRACKER_HREF).toBe("/project/demo/technical?permit=1");
  });
});
