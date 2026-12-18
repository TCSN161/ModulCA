import { describe, it, expect, beforeEach } from "vitest";
import { afterSignIn, hasGuestIntent, noteGuestReturn, readGuestMeta, writeGuestMeta } from "./guestProject";
import { GUEST_TEXT } from "./guestProjectText";

const withAnnex = () => localStorage.setItem("modulca-design:guest", JSON.stringify({ modules: [{}] }));

describe("page after sign-in", () => {
  beforeEach(() => localStorage.clear());

  it("is unchanged without a visitor project", () => {
    expect(afterSignIn(null)).toBe("/dashboard");
    expect(afterSignIn("/project/new?use=sauna")).toBe("/project/new?use=sauna");
    expect(afterSignIn("/project/guest/choose")).toBe("/project/new?start=annex");
  });

  it("from the visitor project: saves without asking, back to the same step", () => {
    withAnnex();
    expect(afterSignIn("/project/guest/visualize")).toBe("/save-project");
    expect(hasGuestIntent()).toBe(true);
    expect(readGuestMeta().step).toBe("visualize");
  });

  it("after the confirmation email (new tab, no returnTo) the wish is still known", () => {
    withAnnex();
    noteGuestReturn("/project/guest/design");
    expect(afterSignIn(null)).toBe("/save-project");
    expect(hasGuestIntent()).toBe(true);
  });

  it("a plain sign-in asks first; another page the person was going to wins", () => {
    withAnnex();
    expect(afterSignIn(null)).toBe("/save-project");
    expect(hasGuestIntent()).toBe(false);
    expect(afterSignIn("/pricing")).toBe("/pricing");
  });

  it("an old wish is asked again", () => {
    writeGuestMeta({ intentAt: Date.now() - 25 * 3600_000 });
    expect(hasGuestIntent()).toBe(false);
  });

  it("texts exist in the three languages", () => {
    for (const [k, t] of Object.entries(GUEST_TEXT)) for (const l of ["ro", "en", "nl"] as const) expect(t[l], `${k}.${l}`).toBeTruthy();
  });
});
