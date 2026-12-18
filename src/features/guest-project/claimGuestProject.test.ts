import { describe, it, expect, vi, beforeEach } from "vitest";

/** In-memory `projects` table with a primary key, as the database has. */
const db = vi.hoisted(() => ({
  rows: [] as { id: string; user_id: string; name: string; data: Record<string, unknown>; created_at: string; updated_at: string; deleted_at: string | null }[],
  insertError: null as null | { message: string; hint?: string },
  loseAnswer: false,
}));

vi.mock("@/features/auth/projectService", () => {
  const err = (message: string, code = "SUPABASE_ERROR", hint?: string) => ({ ok: false, error: { code, message, hint } });
  const own = (u: string, id: string) => db.rows.find((r) => r.id === id && r.user_id === u);
  return {
    listProjects: async (u: string) => db.rows.filter((r) => r.user_id === u && !r.deleted_at),
    loadProject: async (u: string, id: string) => {
      if (db.loseAnswer) return err("network");
      const r = own(u, id);
      return r ? { ok: true, value: structuredClone(r) } : err("none", "NOT_FOUND");
    },
    saveProject: vi.fn(async (u: string, p: { id?: string; name: string; data: Record<string, unknown> }) => {
      const r = own(u, p.id ?? "");
      if (!r) return err("none");
      Object.assign(r, { name: p.name, data: structuredClone(p.data) });
      return { ok: true, value: structuredClone(r) };
    }),
    createProjectWithId: async (u: string, id: string, p: { name: string; data: Record<string, unknown> }) => {
      if (db.insertError) return err(db.insertError.message, "SUPABASE_ERROR", db.insertError.hint);
      if (db.rows.some((r) => r.id === id)) return err('duplicate key value violates unique constraint "projects_pkey"');
      const row = { id, user_id: u, name: p.name, data: structuredClone(p.data), created_at: "t0", updated_at: "t0", deleted_at: null };
      db.rows.push(row);
      return db.loseAnswer ? err("network") : { ok: true, value: structuredClone(row) };
    },
  };
});
vi.mock("@/features/plan-limits/client", () => ({ fetchPlanProjects: async () => null, planUiActive: (p: unknown) => !!p }));

import { useAuthStore } from "@/features/auth/store";
import { startAnnexProject } from "@/features/design/annex/annexStart";
import { useDesignStore } from "@/features/design/store";
import { switchProjectScope } from "@/features/design/switchProject";
import { getActiveProject, saveActiveProject } from "@/features/design/projectSnapshot";
import { getProjectScope } from "@/shared/lib/projectScope";
import { claimGuestProject } from "./claimGuestProject";
import { hasGuestProject, readGuestMeta, rememberGuestIntent } from "./guestProject";

const signIn = (userId: string, userTier: "free" | "constructor" = "free") =>
  useAuthStore.setState({ isAuthenticated: true, userId, userTier, sessionChecked: true });
const existing = (id: string, user = "u1") =>
  ({ id, user_id: user, name: id, data: { modules: [{ old: true }] }, created_at: "t0", updated_at: "t5", deleted_at: null });

function visitorMakesAnnex() {
  switchProjectScope("guest");
  startAnnexProject({ roomType: "kitchen", height: "standard", presetId: "kitchen-linear" });
}
/** What a full page load does: empty stores, data only in localStorage */
function newPage() {
  switchProjectScope("demo");
}

beforeEach(() => {
  switchProjectScope("demo");
  localStorage.clear();
  db.rows = [];
  db.insertError = null;
  db.loseAnswer = false;
  useAuthStore.setState({ isAuthenticated: false, userId: null, userTier: "guest_free", sessionChecked: true });
});

describe("copying the visitor's annex into the account", () => {
  it("copies it once, opens the same step, then clears the browser copy", async () => {
    visitorMakesAnnex();
    rememberGuestIntent("visualize");
    localStorage.setItem("modulca-permit-tracker-guest", '{"steps":{},"selectedCity":"Cluj"}');
    newPage();
    signIn("u1");
    const r = await claimGuestProject("Anexa mea");
    expect(r).toMatchObject({ status: "saved", step: "visualize" });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({ user_id: "u1", name: "Anexa mea" });
    expect((db.rows[0].data.modules as { moduleType: string }[])[0].moduleType).toBe("kitchen");
    const id = db.rows[0].id;
    expect(hasGuestProject()).toBe(false);
    expect(localStorage.getItem(`modulca-design:${id}`)).toContain("kitchen");
    expect(localStorage.getItem(`modulca-permit-tracker-${id}`)).toContain("Cluj");
    expect(getProjectScope()).toBe(id);
    expect(getActiveProject()).toEqual({ id, name: "Anexa mea" });
    expect(readGuestMeta()).toEqual({ claimedAs: id, claimedBy: "u1" });
  });

  it("twice gives one project (double call, then a later call)", async () => {
    visitorMakesAnnex();
    signIn("u1");
    const [a, b] = await Promise.all([claimGuestProject("A"), claimGuestProject("A")]);
    expect(a).toEqual(b);
    expect(await claimGuestProject("A")).toEqual({ status: "none" });
    expect(db.rows).toHaveLength(1);
  });

  it("a row saved without an answer is found again, not repeated", async () => {
    visitorMakesAnnex();
    signIn("u1");
    db.loseAnswer = true;
    expect(await claimGuestProject("A")).toEqual({ status: "failed" });
    expect(hasGuestProject()).toBe(true);
    db.loseAnswer = false;
    expect((await claimGuestProject("A")).status).toBe("saved");
    expect(db.rows).toHaveLength(1);
  });

  it("never touches the projects already in the account", async () => {
    db.rows = [existing("mine")];
    localStorage.setItem("modulca-active-project", JSON.stringify({ id: "mine", name: "mine" }));
    visitorMakesAnnex();
    signIn("u1");
    expect((await claimGuestProject("A")).status).toBe("saved");
    expect(db.rows).toHaveLength(2);
    expect(db.rows[0]).toEqual(existing("mine"));
  });

  it("limit reached: nothing is added and the annex stays in the browser", async () => {
    db.rows = [existing("p1"), existing("p2")]; // free plan: 2 projects
    visitorMakesAnnex();
    signIn("u1");
    expect(await claimGuestProject("A")).toEqual({ status: "limit", max: 2 });
    expect(db.rows).toHaveLength(2);
    expect(hasGuestProject()).toBe(true);
  });

  it("limit refused by the database: same answer, annex kept", async () => {
    db.insertError = { message: "project_limit: 2 active projects", hint: "project_limit" };
    visitorMakesAnnex();
    signIn("u1");
    expect((await claimGuestProject("A")).status).toBe("limit");
    expect(hasGuestProject()).toBe(true);
  });

  it("failed copy: the annex stays, and a second try saves it", async () => {
    db.insertError = { message: "fetch failed" };
    visitorMakesAnnex();
    signIn("u1");
    expect(await claimGuestProject("A")).toEqual({ status: "failed" });
    expect(hasGuestProject()).toBe(true);
    db.insertError = null;
    expect((await claimGuestProject("A")).status).toBe("saved");
    expect(db.rows).toHaveLength(1);
  });

  it("an id that belongs to someone else's account gets replaced", async () => {
    visitorMakesAnnex();
    signIn("u1");
    db.loseAnswer = true;
    await claimGuestProject("A");
    db.loseAnswer = false;
    signIn("u2");
    expect((await claimGuestProject("A")).status).toBe("saved");
    expect(db.rows.map((r) => r.user_id)).toEqual(["u1", "u2"]);
  });
});

describe("the visitor project is separate", () => {
  it("does not share data with the demo", () => {
    visitorMakesAnnex();
    switchProjectScope("demo");
    expect(useDesignStore.getState().modules).toHaveLength(0);
    switchProjectScope("guest");
    expect(useDesignStore.getState().modules).toHaveLength(1);
  });

  it("the normal save cannot write it over the last opened account project", async () => {
    db.rows = [existing("mine")];
    visitorMakesAnnex();
    localStorage.setItem("modulca-active-project", JSON.stringify({ id: "mine", name: "mine" }));
    expect(getActiveProject()).toEqual({});
    expect((await saveActiveProject("u1", "x", "mine")).ok).toBe(false);
    expect(db.rows[0]).toEqual(existing("mine"));
  });
});
