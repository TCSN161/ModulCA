import { describe, it, expect } from "vitest";
import { dataUrlBytes, FULL_RENDER_MAX_BYTES } from "./renderImage";

describe("full-size render copy (16 Dec 2026)", () => {
  it("counts the bytes of a base64 data URI", () => {
    expect(dataUrlBytes("data:image/jpeg;base64,AAAA")).toBe(3);
    expect(dataUrlBytes("data:image/jpeg;base64,AAA=")).toBe(2);
    expect(dataUrlBytes("data:image/jpeg;base64,AA==")).toBe(1);
  });

  it("stays under the 2 MB bucket limit of migration 015", () => {
    expect(FULL_RENDER_MAX_BYTES).toBeLessThan(2 * 1024 * 1024);
  });

});
