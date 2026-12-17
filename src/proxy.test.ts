// @vitest-environment node
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";
import { USE_CASES } from "@/features/showcase/uses";

const visit = (path: string) => proxy(new NextRequest(new URL(path, "https://www.modulca.eu")));
const redirectedTo = (path: string) => visit(path).headers.get("location");

describe("proxy: what a visitor without an account can open", () => {
  it("every page the public site links to is open", () => {
    const publicPages = ["/", "/portfolio", "/pricing", "/faq", "/privacy", "/terms", "/cookies", "/blog", "/library", "/calculator-anexa"];
    for (const path of [...publicPages, ...USE_CASES.map((u) => `/uses/${u.slug}`)]) {
      expect(redirectedTo(path), path).toBeNull();
    }
  });

  it("the dashboard still asks for sign-in", () => {
    expect(redirectedTo("/dashboard")).toContain("/login?returnTo=%2Fdashboard");
  });

  it("starting a project leads a new visitor to sign-up and keeps the chosen annex", () => {
    expect(redirectedTo("/project/new?start=annex&use=sauna")).toContain(
      "/register?returnTo=%2Fproject%2Fnew%3Fstart%3Dannex%26use%3Dsauna",
    );
  });
});
