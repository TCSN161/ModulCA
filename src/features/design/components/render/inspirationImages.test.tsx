import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/i18n/messages/en.json";
import { pinImage } from "./inspirationImages";
import { STYLE_PINS } from "./renderConstants";
import RenderGallery from "./RenderGallery";

describe("Design Inspiration images (BUG-ST35)", () => {
  it("gives a photo only to pins whose file shows the thing", () => {
    const matched = Object.values(STYLE_PINS)
      .flat()
      .map((p) => [p.label, pinImage(p)?.url])
      .filter(([, url]) => url);
    expect(Object.fromEntries(matched)).toEqual({
      "Nordic Living Room": "/images/products/fur-01-sofa.jpg",
      "Fog Grey Sofa": "/images/products/fur-01-sofa.jpg",
      "Minimalist Kitchen": "/images/products/fin-12-countertop.jpg",
    });
  });

  it("shows the placeholder where the product file shows something else", () => {
    for (const label of ["Light Wood Flooring", "Ceramic Pendant", "Copper Faucet", "Concrete Countertop", "Wire Frame Mirror"]) {
      expect(pinImage({ label, cat: "Misc" })).toBeNull();
    }
  });

  it("renders a photo, or a placeholder with the pin name", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}><RenderGallery
        pins={[
          { label: "Fog Grey Sofa", h: 100, color: "#ccc", cat: "Furniture" },
          { label: "Abstract Thing", h: 100, color: "#ccc", cat: "Misc" },
        ]}
        styleLabel="Scandinavian"
        savedPins={new Set()}
        onTogglePin={() => {}}
      /></NextIntlClientProvider>,
    );
    expect(screen.getByAltText("Modular Sofa 3-Seat")).toBeTruthy();
    expect(screen.getAllByText("Abstract Thing")[0]).toBeTruthy();
  });
});
