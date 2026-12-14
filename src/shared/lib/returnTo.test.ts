// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { rememberReturnTo, safeReturnTo, takeReturnTo, withReturnTo } from "./returnTo";

describe("safeReturnTo", () => {
  it("keeps a path on this site, with its query", () => {
    expect(safeReturnTo("/project/new?start=annex&use=sauna")).toBe("/project/new?start=annex&use=sauna");
  });
  it("drops anything that can leave the site", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/.//evil.example", "/x/..//evil.example", "javascript:alert(1)", "evil", "", null, undefined]) {
      expect(safeReturnTo(bad), String(bad)).toBeNull();
    }
  });
  it("drops the auth pages (no loop)", () => {
    for (const p of ["/login", "/register?returnTo=/x", "/auth/callback", "/api/health"]) expect(safeReturnTo(p), p).toBeNull();
  });
});

describe("the path survives the Google round trip once", () => {
  beforeEach(() => sessionStorage.clear());
  it("is read once, then forgotten", () => {
    rememberReturnTo("/project/new?start=annex");
    expect(takeReturnTo()).toBe("/project/new?start=annex");
    expect(takeReturnTo()).toBeNull();
  });
  it("an earlier path does not leak into a later sign-in", () => {
    rememberReturnTo("/project/a/design");
    rememberReturnTo(null);
    expect(takeReturnTo()).toBeNull();
  });
  it("switch links keep it", () => {
    expect(withReturnTo("/login", "/project/new?start=annex")).toBe("/login?returnTo=%2Fproject%2Fnew%3Fstart%3Dannex");
    expect(withReturnTo("/login", null)).toBe("/login");
  });
});
