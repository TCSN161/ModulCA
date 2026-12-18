"use client";

import { create } from "zustand";
import type { AccountTier } from "./types";
import { getTierConfig, getEffectiveTier, isBetaPromoActive, getBetaPromoDaysLeft } from "./types";
import { getSupabase } from "@/shared/lib/supabase";
import { setUser as setSentryUser } from "@/shared/lib/monitoring";
import { requestAccountEmail } from "@/shared/lib/accountEmail";
import { authHeaders } from "@/shared/lib/authHeaders";
import { INVITE_CODE_STORAGE_KEY } from "@/features/beta/claim";
import { REFERRAL_CODE_STORAGE_KEY, readStoredReferralCode, encodeStoredReferralCode } from "@/features/referral/client";
import { projectLimitText } from "@/shared/i18n/quotaText";
import type { Locale } from "@/i18n/config";

/**
 * Auth store — Supabase-backed with localStorage demo fallback.
 * When SUPABASE_URL is configured → real auth.
 * When not configured → demo mode with localStorage persistence.
 */

interface AuthStore {
  // State
  isAuthenticated: boolean;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  userTier: AccountTier;
  userAvatar: string | null;
  loading: boolean;
  error: string | null;
  /** True once loadSession() has finished at least once (signed in or not). Gates wait for it. */
  sessionChecked: boolean;

  // Usage tracking
  projectCount: number;
  storageUsedMb: number;
  aiCallsToday: number;
  monthlyRenderCount: number;
  totalCostUsd: number;

  // Stripe
  stripeCustomerId: string | null;

  // Beta promo
  userCreatedAt: string | null;
  /** Beta invite date = promo anchor (BUG-B2-02), from POST /api/beta/claim. null = not invited. */
  betaInvitedAt: string | null;
  betaPromoActive: boolean;
  betaPromoDaysLeft: number;
  /** 4.07: referral Premium end (friend trial / earned months), from POST /api/beta/claim. */
  bonusPremiumUntil: string | null;
  /** 4.07: projects locked by the plan limit (non-destructive downgrade), from POST /api/beta/claim. */
  lockedProjectCount: number;

  // Auth actions
  signUp: (email: string, password: string, name: string) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  setTier: (tier: AccountTier) => void;
  clearError: () => void;

  // Helpers
  getEffectiveTier: () => AccountTier;
  canAccess: (feature: string) => boolean;
  /** 5.34: reason in the given UI language (default en). */
  canCreateProject: (lang?: Locale) => { allowed: boolean; reason?: string };
  canUseAiCall: () => { allowed: boolean; reason?: string };
  canUseMonthlyRender: () => { allowed: boolean; reason?: string };
  incrementAiCalls: () => Promise<void>;
  incrementMonthlyRenders: (costUsd?: number) => Promise<void>;
  getTierLabel: () => string;

  // Hydration
  loadSession: () => Promise<void>;
}

const STORAGE_KEY = "modulca-auth";
/** Not a failure: the account exists and waits for the link in the email. AuthForm shows it translated. */
export const CONFIRM_EMAIL_NOTICE = "Check your email for a confirmation link, then sign in.";

/** Set auth cookie so middleware allows access to protected routes */
function setAuthCookie() {
  try {
    document.cookie = "modulca-auth-active=1; path=/; max-age=2592000; SameSite=Lax";
  } catch { /* */ }
}

/** Clear auth cookie on sign out */
function clearAuthCookie() {
  try {
    document.cookie = "modulca-auth-active=; path=/; max-age=0";
  } catch { /* */ }
}

/** Save to localStorage (demo fallback) + set cookie for middleware */
function saveLocal(data: { id?: string; name: string; email: string; tier: AccountTier }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    setAuthCookie();
  } catch { /* */ }
}

/** Load from localStorage */
function loadLocal(): { id?: string; name: string; email: string; tier: AccountTier } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  isAuthenticated: false,
  userId: null,
  userName: null,
  userEmail: null,
  userTier: "guest_free", // Anonymous visitors start as guest — upgrade to "free" on signup
  userAvatar: null,
  loading: false,
  error: null,
  sessionChecked: false,
  projectCount: 0,
  storageUsedMb: 0,
  aiCallsToday: 0,
  monthlyRenderCount: 0,
  totalCostUsd: 0,
  stripeCustomerId: null,
  userCreatedAt: null,
  betaInvitedAt: null,
  betaPromoActive: false,
  betaPromoDaysLeft: 0,
  bonusPremiumUntil: null,
  lockedProjectCount: 0,

  /* ── Sign Up ── */
  signUp: async (email, password, name) => {
    set({ loading: true, error: null });
    const sb = getSupabase();

    if (!sb) {
      // Demo mode — just save locally
      const id = `demo-${Date.now()}`;
      set({ isAuthenticated: true, userId: id, userName: name, userEmail: email, userTier: "free", loading: false });
      saveLocal({ id, name, email, tier: "free" });
      return true;
    }

    const { data, error } = await sb.auth.signUp({
      email,
      password,
      // The confirmation link opens the same page as Google sign-in, which knows about a project started without an account
      options: { data: { display_name: name }, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });

    if (error) {
      console.error("[ModulCA] SignUp error:", error.message);
      set({ loading: false, error: error.message });
      return false;
    }

    // Supabase may return user but with no session if email confirmation is required
    if (data.user && !data.session) {
      console.warn("[ModulCA] SignUp: email confirmation may be required");
      set({ loading: false, error: CONFIRM_EMAIL_NOTICE });
      return false;
    }

    if (data.user) {
      // Create profile row
      await sb.from("profiles").upsert({
        id: data.user.id,
        email,
        display_name: name,
        tier: "free",
      });

      set({
        isAuthenticated: true,
        userId: data.user.id,
        userName: name,
        userEmail: email,
        userTier: "free",
        loading: false,
      });

      // Set cookie so middleware allows access to protected routes
      setAuthCookie();

      // Send welcome email (fire-and-forget)
      void requestAccountEmail("welcome", name);
    }
    return true;
  },

  /* ── Sign In ── */
  signIn: async (email, password) => {
    set({ loading: true, error: null });
    const sb = getSupabase();

    if (!sb) {
      // Demo mode
      const name = email.split("@")[0];
      const local = loadLocal();
      const tier = local?.tier ?? "free";
      const demoId = `demo-${Date.now()}`;
      set({ isAuthenticated: true, userId: demoId, userName: name, userEmail: email, userTier: tier, loading: false });
      saveLocal({ name, email, tier });
      setSentryUser({ id: demoId, email });
      return true;
    }

    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      console.error("[ModulCA] SignIn error:", error.message);
      set({ loading: false, error: error.message });
      return false;
    }

    if (data.user) {
      // Fetch profile for tier
      const { data: profile } = await sb.from("profiles").select("display_name, tier, avatar_url").eq("id", data.user.id).single();
      set({
        isAuthenticated: true,
        userId: data.user.id,
        userName: profile?.display_name ?? data.user.email?.split("@")[0] ?? null,
        userEmail: data.user.email ?? null,
        userTier: (profile?.tier as AccountTier) ?? "free",
        userAvatar: profile?.avatar_url ?? null,
        loading: false,
      });

      // Attach user context to error reports
      setSentryUser({ id: data.user.id, email: data.user.email ?? undefined });

      // Set cookie so middleware allows access to protected routes
      setAuthCookie();
    }
    return true;
  },

  /* ── Google OAuth ── */
  signInWithGoogle: async () => {
    const sb = getSupabase();
    if (!sb) {
      // Demo mode — simulate
      set({
        isAuthenticated: true,
        userId: "demo-google",
        userName: "Demo User",
        userEmail: "demo@modulca.eu",
        userTier: "free",
      });
      saveLocal({ name: "Demo User", email: "demo@modulca.eu", tier: "free" });
      return;
    }
    const { data, error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      console.error("[ModulCA] Google OAuth error:", error.message);
      set({ error: error.message });
    } else {
      // Google OAuth redirect
      // If signInWithOAuth returned a URL but didn't auto-redirect, do it manually
      if (data?.url) {
        window.location.href = data.url;
      }
    }
  },

  /* ── Sign Out ── */
  signOut: async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    try {
      localStorage.removeItem(STORAGE_KEY);
      clearAuthCookie();
    } catch { /* */ }
    set({
      isAuthenticated: false,
      userId: null,
      userName: null,
      userEmail: null,
      userTier: "guest_free",
      userAvatar: null,
      error: null,
      projectCount: 0,
      storageUsedMb: 0,
      aiCallsToday: 0,
      monthlyRenderCount: 0,
      totalCostUsd: 0,
      stripeCustomerId: null,
      userCreatedAt: null,
      betaInvitedAt: null,
      betaPromoActive: false,
      betaPromoDaysLeft: 0,
      bonusPremiumUntil: null,
      lockedProjectCount: 0,
    });
    // Clear Sentry user context
    setSentryUser(null);
  },

  /* ── Set Tier ── */
  setTier: (tier) => {
    const { userId } = get();
    set({ userTier: tier });
    const sb = getSupabase();
    if (sb && userId) {
      sb.from("profiles").update({ tier }).eq("id", userId).then(() => {});
    }
    // Also update local fallback
    const local = loadLocal();
    if (local) saveLocal({ ...local, tier });
  },

  clearError: () => set({ error: null }),

  /* ── Effective Tier (considers beta promo) ── */
  getEffectiveTier: () => {
    const { userTier, betaInvitedAt, bonusPremiumUntil } = get();
    return getEffectiveTier(userTier, betaInvitedAt, bonusPremiumUntil);
  },

  /* ── Feature Access (uses effective tier for beta promo) ── */
  canAccess: (feature) => {
    const { userTier, betaInvitedAt, bonusPremiumUntil } = get();
    const effectiveTier = getEffectiveTier(userTier, betaInvitedAt, bonusPremiumUntil);
    const config = getTierConfig(effectiveTier);
    const val = (config.features as unknown as Record<string, unknown>)[feature];
    if (typeof val === "boolean") return val;
    if (typeof val === "number") return val > 0 || val === -1;
    return true;
  },

  canCreateProject: (lang = "en") => {
    const { userTier, betaInvitedAt, bonusPremiumUntil, projectCount, lockedProjectCount } = get();
    const effectiveTier = getEffectiveTier(userTier, betaInvitedAt, bonusPremiumUntil);
    const config = getTierConfig(effectiveTier);
    const max = config.features.maxProjects;
    if (max === -1) return { allowed: true };
    // 4.07: only ACTIVE projects count; locked ones (over the plan limit) stay saved but read-only.
    const active = Math.max(0, projectCount - lockedProjectCount);
    if (active >= max) {
      return { allowed: false, reason: projectLimitText(max, config.label, lang) };
    }
    return { allowed: true };
  },

  canUseAiCall: () => {
    const { userTier, betaInvitedAt, bonusPremiumUntil, aiCallsToday } = get();
    const effectiveTier = getEffectiveTier(userTier, betaInvitedAt, bonusPremiumUntil);
    const config = getTierConfig(effectiveTier);
    const max = config.features.aiRendersPerMonth;
    if (max === -1) return { allowed: true };
    // Daily limit = monthly / 30, minimum 1
    const dailyLimit = Math.max(1, Math.ceil(max / 30));
    if (aiCallsToday >= dailyLimit) {
      return { allowed: false, reason: `Daily AI limit reached (${dailyLimit}/day on ${config.label} plan). Resets at midnight.` };
    }
    return { allowed: true };
  },

  incrementAiCalls: async () => {
    const { userId, aiCallsToday } = get();
    const newCount = aiCallsToday + 1;
    set({ aiCallsToday: newCount });
    const sb = getSupabase();
    if (sb && userId) {
      await sb.from("profiles").update({
        ai_calls_today: newCount,
        ai_calls_reset_at: new Date().toISOString().split("T")[0],
      }).eq("id", userId);
    }
  },

  canUseMonthlyRender: () => {
    const { userTier, betaInvitedAt, bonusPremiumUntil, monthlyRenderCount } = get();
    const effectiveTier = getEffectiveTier(userTier, betaInvitedAt, bonusPremiumUntil);
    const config = getTierConfig(effectiveTier);
    const max = config.features.aiRendersPerMonth;
    if (max === -1) return { allowed: true };
    if (monthlyRenderCount >= max) {
      return { allowed: false, reason: `Monthly render limit reached (${max} on ${config.label} plan). Upgrade for more.` };
    }
    return { allowed: true };
  },

  incrementMonthlyRenders: async (costUsd = 0) => {
    const { userId, monthlyRenderCount, totalCostUsd } = get();
    const newCount = monthlyRenderCount + 1;
    const newTotalCost = totalCostUsd + costUsd;
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    set({ monthlyRenderCount: newCount, totalCostUsd: newTotalCost });

    // Persist to localStorage (demo fallback)
    try {
      localStorage.setItem(`modulca-render-count-${currentMonth}`, String(newCount));
    } catch { /* */ }

    // Persist to Supabase
    const sb = getSupabase();
    if (sb && userId) {
      await sb.from("profiles").update({
        ai_renders_this_month: newCount,
        ai_renders_month: currentMonth,
        total_cost_usd: newTotalCost,
      }).eq("id", userId);
    }
  },

  getTierLabel: () => {
    const { userTier, betaInvitedAt, bonusPremiumUntil } = get();
    const effectiveTier = getEffectiveTier(userTier, betaInvitedAt, bonusPremiumUntil);
    const config = getTierConfig(effectiveTier);
    if (userTier === "free" && effectiveTier === "premium") {
      const daysLeft = getBetaPromoDaysLeft(userTier, betaInvitedAt);
      return `${config.label} (Beta — ${daysLeft}d left)`;
    }
    return config.label;
  },

  /* ── Load Session (on page load) ── */
  loadSession: async () => {
    try {
      await loadSessionInner(set);
    } finally {
      // ST09/ST11: tier-gated UI waits for this instead of deciding on the default guest tier.
      set({ sessionChecked: true });
    }
  },
}));

async function loadSessionInner(set: (partial: Partial<AuthStore>) => void): Promise<void> {
    const sb = getSupabase();

    if (!sb) {
      // Demo mode — load from localStorage
      const local = loadLocal();
      if (local) {
        // Hydrate monthly render count from localStorage
        const currentMonth = new Date().toISOString().slice(0, 7);
        let monthlyRenders = 0;
        try {
          monthlyRenders = parseInt(localStorage.getItem(`modulca-render-count-${currentMonth}`) || "0", 10);
        } catch { /* */ }
        set({
          isAuthenticated: true,
          userId: local.id ?? "demo",
          userName: local.name,
          userEmail: local.email,
          userTier: local.tier ?? "free",
          monthlyRenderCount: monthlyRenders,
        });
      }
      return;
    }

    // Supabase mode — check session
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user) {
      clearAuthCookie();
      return;
    }

    // Set cookie so middleware allows access
    setAuthCookie();

    // Ensure profile exists (Google OAuth may not trigger signUp flow)
    await sb.from("profiles").upsert({
      id: session.user.id,
      email: session.user.email,
      display_name: session.user.user_metadata?.full_name ?? session.user.user_metadata?.display_name ?? session.user.email?.split("@")[0],
      avatar_url: session.user.user_metadata?.avatar_url ?? null,
    }, { onConflict: "id", ignoreDuplicates: true });

    // Query profile — use basic columns first, extended columns may not exist yet
    let profile: Record<string, unknown> | null = null;
    const { data: p, error: profileErr } = await sb.from("profiles")
      .select("display_name, tier, avatar_url, project_count, storage_used_mb, ai_calls_today, ai_calls_reset_at, ai_renders_this_month, ai_renders_month, total_cost_usd, stripe_customer_id, created_at")
      .eq("id", session.user.id)
      .single();

    if (profileErr) {
      // Fallback: query only base columns if extended columns don't exist
      console.warn("[ModulCA] Extended profile query failed, using base columns:", profileErr.message);
      const { data: pBase } = await sb.from("profiles")
        .select("display_name, tier, avatar_url")
        .eq("id", session.user.id)
        .single();
      profile = pBase as Record<string, unknown> | null;
    } else {
      profile = p as Record<string, unknown> | null;
    }

    // Reset AI calls if it's a new day
    const today = new Date().toISOString().split("T")[0];
    const aiCalls: number = profile?.ai_calls_reset_at === today ? Number(profile?.ai_calls_today ?? 0) : 0;

    // Reset monthly renders if it's a new month
    const currentMonth = new Date().toISOString().slice(0, 7);
    const monthlyRenders: number = profile?.ai_renders_month === currentMonth ? Number(profile?.ai_renders_this_month ?? 0) : 0;

    set({
      isAuthenticated: true,
      userId: session.user.id,
      userName: (profile?.display_name as string) ?? session.user.email?.split("@")[0] ?? null,
      userEmail: session.user.email ?? null,
      userTier: ((profile?.tier as string) ?? "free") as AccountTier,
      userAvatar: (profile?.avatar_url as string) ?? null,
      projectCount: (profile?.project_count as number) ?? 0,
      storageUsedMb: (profile?.storage_used_mb as number) ?? 0,
      aiCallsToday: aiCalls,
      monthlyRenderCount: monthlyRenders,
      totalCostUsd: (profile?.total_cost_usd as number) ?? 0,
      stripeCustomerId: (profile?.stripe_customer_id as string) ?? null,
      userCreatedAt: (profile?.created_at as string) ?? session.user.created_at ?? null,
    });

    // BUG-B2-03/B2-02: the server checks the beta allowlist / invite code and returns the
    // promo anchor (beta_invited_at). Runs after sign-up (SIGNED_IN) and at every login.
    const claim = await claimBetaInvite();
    const invitedAt = claim.invitedAt;
    const tierNow = ((profile?.tier as string) ?? "free") as AccountTier;
    set({
      betaInvitedAt: invitedAt,
      bonusPremiumUntil: claim.bonusPremiumUntil,
      lockedProjectCount: claim.lockedProjectCount,
      betaPromoActive: isBetaPromoActive(tierNow, invitedAt),
      betaPromoDaysLeft: getBetaPromoDaysLeft(tierNow, invitedAt),
    });

    // Attach user context to error reports (persists across reloads via session)
    setSentryUser({ id: session.user.id, email: session.user.email ?? undefined });
}

/**
 * POST /api/beta/claim with the stored invite code (if any). Returns the invite date or null.
 * Never throws: on any failure the user is treated as not invited (no promo).
 */
async function claimBetaInvite(): Promise<{ invitedAt: string | null; bonusPremiumUntil: string | null; lockedProjectCount: number }> {
  const none = { invitedAt: null, bonusPremiumUntil: null, lockedProjectCount: 0 };
  try {
    const code = typeof localStorage !== "undefined" ? localStorage.getItem(INVITE_CODE_STORAGE_KEY) : null;
    const ref = typeof localStorage !== "undefined" ? readStoredReferralCode(localStorage.getItem(REFERRAL_CODE_STORAGE_KEY)) : null;
    const res = await fetch("/api/beta/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ ...(code ? { code } : {}), ...(ref ? { ref } : {}) }),
    });
    if (!res.ok) return none;
    const data = (await res.json()) as {
      betaInvitedAt?: string | null; invited?: boolean; codeRejected?: boolean;
      bonusPremiumUntil?: string | null; lockedProjectCount?: number; referral?: { consumed?: boolean };
    };
    if (code && (data.invited || data.codeRejected)) localStorage.removeItem(INVITE_CODE_STORAGE_KEY);
    if (data.referral?.consumed) localStorage.removeItem(REFERRAL_CODE_STORAGE_KEY);
    return {
      invitedAt: data.betaInvitedAt ?? null,
      bonusPremiumUntil: data.bonusPremiumUntil ?? null,
      lockedProjectCount: Number(data.lockedProjectCount ?? 0) || 0,
    };
  } catch {
    return none;
  }
}

/** `?invite=CODE` on any page → keep the code until the next claim (sign-up or login). */
function captureInviteCodeFromUrl() {
  try {
    const code = new URLSearchParams(window.location.search).get("invite");
    if (code && code.trim()) localStorage.setItem(INVITE_CODE_STORAGE_KEY, code.trim().slice(0, 64));
    // 4.07: `?ref=CODE` (referral link /register?ref=CODE) → kept 30 days, sent with the next claim.
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && ref.trim()) localStorage.setItem(REFERRAL_CODE_STORAGE_KEY, encodeStoredReferralCode(ref));
  } catch {
    /* ignore */
  }
}

// Auto-hydrate on client + listen for auth changes (OAuth callbacks, token refresh)
if (typeof window !== "undefined") {
  captureInviteCodeFromUrl();
  queueMicrotask(() => {
    useAuthStore.getState().loadSession();
  });

  const sb = getSupabase();
  if (sb) {
    sb.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        useAuthStore.getState().loadSession();
      }
      if (event === "SIGNED_OUT") {
        useAuthStore.getState().signOut();
      }
    });
  }
}
