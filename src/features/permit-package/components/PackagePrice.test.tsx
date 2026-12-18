/** Price block: texts per case, RO + EN + NL; never a struck-through price or a percentage. */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LAUNCH_BUYERS } from "../sales/config";
import { quoteP2, quoteP3 } from "../sales/pricing";
import PackagePrice from "./PackagePrice";

const GROUPS = ["A", "B", "C"] as const;
const LANGS = ["ro", "en", "nl"] as const;
const over = LAUNCH_BUYERS;
const note = () => (screen.queryByTestId("price-note")?.textContent ?? "").replace(/\u00a0/g, " ");

describe("PackagePrice", () => {
  it.each([
    ["ro", "Preț de lansare pentru primii 20 de clienți: 99 €. După ei: 149 €. Locuri rămase la prețul de lansare: 17."],
    ["en", "Launch price for the first 20 customers: €99. After them: €149. Places left at the launch price: 17."],
    ["nl", "Introductieprijs voor de eerste 20 klanten: € 99. Daarna: € 149. Plaatsen over tegen de introductieprijs: 17."],
  ] as const)("P2 launch text (%s), also for a Premium subscriber", (lang, expected) => {
    render(<PackagePrice quote={quoteP2({ group: "A", paidOrders: 3, premium: true }, {})} lang={lang} />);
    expect(note()).toBe(expected);
    expect(screen.queryByTestId("p3-breakdown")).toBeNull();
  });

  it("P2 after launch: Premium price text, or just the price", () => {
    const { unmount } = render(<PackagePrice quote={quoteP2({ group: "A", paidOrders: over, premium: true }, {})} lang="ro" />);
    expect(note()).toBe("Preț pentru abonații Premium: 104,30 €. Fără abonament: 149 €.");
    unmount();
    render(<PackagePrice quote={quoteP2({ group: "A", paidOrders: over, premium: false }, {})} lang="ro" />);
    expect(screen.queryByTestId("price-note")).toBeNull();
  });

  it("no struck-through price and no percentage in any case", () => {
    for (const lang of LANGS) for (const group of GROUPS) for (const paidOrders of [0, over]) for (const premium of [false, true]) {
      for (const quote of [quoteP2({ group, paidOrders, premium }, {}), quoteP3({ group, paidOrders, premium, creditCents: 9900 }, {})]) {
        const { container, unmount } = render(<PackagePrice quote={quote} lang={lang} />);
        expect(container.querySelector(".line-through, s, del")).toBeNull();
        expect(container.textContent).not.toMatch(/%|\{/);
        unmount();
      }
    }
  });
});
