import { describe, expect, it } from "vitest";
import { eurText } from "./useMoney";

const plain = (s: string) => s.replace(/ /g, " ");

describe("eurText", () => {
  it("writes the amount the way each language does", () => {
    expect(plain(eurText(12420, "ro"))).toBe("12.420 €");
    expect(plain(eurText(9300, "ro"))).toBe("9.300 €");
    expect(plain(eurText(12420, "nl"))).toBe("€ 12.420");
    expect(plain(eurText(12420, "en"))).toBe("€12,420");
  });
  it("keeps cents only when there are any, and survives a missing number", () => {
    expect(plain(eurText(4.5, "ro"))).toBe("4,50 €");
    expect(plain(eurText(0.1 + 0.2, "ro"))).toBe("0,30 €");
    expect(plain(eurText(NaN, "ro"))).toBe("0 €");
  });
});
