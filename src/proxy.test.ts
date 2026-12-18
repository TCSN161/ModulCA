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

  it("'Vreau o anexă' opens the annex entry without an account", () => {
    expect(redirectedTo("/project/new?start=annex")).toBe("https://www.modulca.eu/project/guest/choose?start=annex");
    expect(redirectedTo("/project/guest/choose?start=annex")).toBeNull();
    expect(redirectedTo("/project/guest/design")).toBeNull();
  });

  it("any other new project leads a new visitor to sign-up and keeps the choice", () => {
    expect(redirectedTo("/project/new?use=sauna")).toContain("/register?returnTo=%2Fproject%2Fnew%3Fuse%3Dsauna");
  });

  it("saved projects and the save page still ask for sign-in", () => {
    expect(redirectedTo("/project/0b1c/design")).toContain("/login?returnTo=");
    expect(redirectedTo("/save-project")).toContain("/login?returnTo=%2Fsave-project");
  });

  it("with a session, 'Vreau o anexă' is unchanged", () => {
    const req = new NextRequest(new URL("/project/new?start=annex", "https://www.modulca.eu"), { headers: { cookie: "modulca-auth-active=1" } });
    expect(proxy(req).headers.get("location")).toBeNull();
  });
});
