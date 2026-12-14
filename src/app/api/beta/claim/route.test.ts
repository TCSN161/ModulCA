// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ profile: {} as Record<string, unknown>, confirmed: true, createdAt: "", listedAt: null as string | null }));

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/shared/lib/api-auth", () => ({
  getAuthenticatedUser: async () => ({ id: "u1", email: "ana@example.test", emailConfirmedAt: db.confirmed ? "2026-12-20T10:00:00Z" : null, createdAt: db.createdAt }),
}));
vi.mock("@/shared/lib/supabase-server", () => ({
  getSupabaseServer: () => ({
    from: (table: string) => {
      let patch: Row | null = null;
      let onlyIfNull: string | null = null;
      const q = {
        select: () => q,
        eq: () => q,
        is: (col: string) => { onlyIfNull = col; return q; },
        update: (p: Row) => { patch = p; return q; },
        maybeSingle: async () => ({ data: table === "profiles" ? { ...db.profile } : db.listedAt ? { invited_at: db.listedAt } : null, error: null }),
        then: (done: (r: { error: null }) => void) => {
          if (patch && (!onlyIfNull || db.profile[onlyIfNull] == null)) Object.assign(db.profile, patch);
          done({ error: null });
        },
      };
      return q;
    },
  }),
}));

import { POST } from "./route";
const claim = async () => (await POST(new NextRequest("http://localhost/api/beta/claim", { method: "POST", body: "{}" }))).json();

describe("POST /api/beta/claim: free Premium for new accounts (1.07)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-20T12:00:00Z"), toFake: ["Date"] });
    db.confirmed = true;
    db.listedAt = null;
    db.createdAt = "2026-12-20T10:00:00.000Z";
    db.profile = { id: "u1", tier: "free", created_at: "2020-01-01T00:00:00.000Z", beta_invited_at: null, bonus_premium_until: null };
  });

  it("a new account gets 3 months, stored once and not moved by the next login", async () => {
    const first = await claim();
    expect(first).toMatchObject({ effectiveTier: "premium", betaPromoActive: true, betaPromoDaysLeft: 90, source: "signup" });
    expect(db.profile.beta_invited_at).toBe("2026-12-20T10:00:00.000Z");
    vi.setSystemTime(new Date("2027-01-20T12:00:00Z"));
    expect(await claim()).toMatchObject({ source: "existing", betaPromoDaysLeft: 59 });
    vi.setSystemTime(new Date("2027-03-21T12:00:00Z"));
    expect(await claim()).toMatchObject({ effectiveTier: "free", betaPromoActive: false });
  });

  it("from 1 February: one month, then Explorer, with no second month", async () => {
    vi.setSystemTime(new Date("2027-02-10T12:00:00Z"));
    db.createdAt = "2027-02-10T10:00:00.000Z";
    expect(await claim()).toMatchObject({ effectiveTier: "premium", bonusPremiumActive: true, betaPromoActive: false });
    vi.setSystemTime(new Date("2027-03-12T12:00:00Z"));
    expect(await claim()).toMatchObject({ effectiveTier: "free", bonusPremiumActive: false });
  });

  it("someone on the list who signs up in February gets the full 3 months", async () => {
    vi.setSystemTime(new Date("2027-02-10T12:00:00Z"));
    db.createdAt = "2027-02-10T10:00:00.000Z";
    db.listedAt = "2026-12-10T00:00:00.000Z";
    expect(await claim()).toMatchObject({ source: "allowlist", betaInvitedAt: "2027-02-10T10:00:00.000Z", betaPromoActive: true });
    expect(db.profile.bonus_premium_until).toBeNull();
  });

  it("an unconfirmed email gets nothing yet", async () => {
    db.confirmed = false;
    expect(await claim()).toMatchObject({ effectiveTier: "free", source: "none" });
    expect(db.profile.beta_invited_at).toBeNull();
  });
});
