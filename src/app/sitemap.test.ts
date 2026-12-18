// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import sitemap from "./sitemap";

describe("sitemap", () => {
  const urls = sitemap().map((p) => p.url);

  it("lists the annex and office pages", () => {
    for (const path of ["/calculator-anexa", "/anexa-construita", "/design-offices"]) {
      expect(urls).toContain(`https://www.modulca.eu${path}`);
    }
  });

  it("lists only pages a visitor without an account can open, once each", () => {
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) expect(proxy(new NextRequest(url)).headers.get("location"), url).toBeNull();
  });
});
