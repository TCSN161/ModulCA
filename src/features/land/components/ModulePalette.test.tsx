/** 8.05: the palette's counter explains the free terrace (plan limit). */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useAuthStore } from "@/features/auth/store";
import { useLandStore } from "../store";
import ModulePalette from "./ModulePalette";
import ro from "@/i18n/messages/ro.json";
import en from "@/i18n/messages/en.json";
import nl from "@/i18n/messages/nl.json";

const MESSAGES = { ro, en, nl };

function text(locale: keyof typeof MESSAGES, rooms: number, terraces: number): string {
  useAuthStore.setState({ userTier: "free" }); // 6 modules
  useLandStore.setState({
    gridCells: [...Array(rooms).fill("bedroom"), ...Array(terraces).fill("terrace")].map((moduleType: string, col) => ({ row: 0, col, moduleType })),
  });
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="Europe/Bucharest">
      <ModulePalette />
    </NextIntlClientProvider>,
  ).container.textContent ?? "";
}

describe("module counter on the free plan", () => {
  afterEach(cleanup);

  it("6 rooms + 2 terraces: full, terraces shown as included", () => {
    expect(text("ro", 6, 2)).toContain("6/6 module + 2 terase incluse — limită atinsă");
    cleanup();
    expect(text("en", 6, 2)).toContain("6/6 modules + 2 terraces included — limit reached");
    cleanup();
    expect(text("nl", 6, 2)).toContain("6/6 modules + 2 terrassen inbegrepen — limiet bereikt");
  });
  it("6 rooms: says a terrace still fits", () => {
    expect(text("ro", 6, 0)).toContain("Mai poți adăuga o terasă");
  });
  it("2 rooms + 1 terrace: the terrace counts, the rule is explained", () => {
    const s = text("ro", 2, 1);
    expect(s).toContain("3/6 module");
    expect(s).not.toContain("inclusă —");
    expect(s).toContain("La fiecare 3 module închise");
  });
});
