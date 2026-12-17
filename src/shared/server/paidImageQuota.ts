/**
 * Monthly quota of PAID images (Gemini "Nano Banana") per account, stored in Supabase
 * (17 Dec 2026, Costin: Architect 40, Constructor 150; ACCOUNT_TIERS.features.paidImagesPerMonth).
 *
 * No new migration: it reuses `user_cost_month` + `cost_cap_state` / `add_cost` (migration 014)
 * as a plain per-month counter under its own subject `img:gemini:<quotaSubject>`, adding 1 per
 * image (the column is named cost_micro_eur, but for these rows it holds an image COUNT).
 * Money for the same image is still recorded by costCap.recordUserCost under the user's subject.
 *
 * Fails CLOSED for the paid engine: if the counter cannot be read, the quota counts as used up
 * and the free engines run instead. Never throws.
 */
import { getTierConfig, type AccountTier } from "@/features/auth/types";
import { defaultCostCapDeps, monthKey, type CostCapDeps } from "./costCap";

export const GEMINI_IMAGE_SUBJECT_PREFIX = "img:gemini:";

export function paidImageQuota(tier: AccountTier | string | undefined): number {
  if (!tier) return 0;
  try {
    const n = getTierConfig(tier as AccountTier).features.paidImagesPerMonth;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function subjectFor(userId: string): string {
  return `${GEMINI_IMAGE_SUBJECT_PREFIX}user:${userId}`;
}

/** Images used this month, or null when the counter cannot be read. */
export async function paidImagesUsed(userId: string, deps: CostCapDeps = defaultCostCapDeps, now = new Date()): Promise<number | null> {
  try {
    const res = await deps.rpc("cost_cap_state", { p_subject: subjectFor(userId), p_month: monthKey(now) });
    if (!res || res.error) {
      if (res?.error) console.warn("[paidImageQuota] read failed:", res.error.message);
      return null;
    }
    const n = Number(Array.isArray(res.data) ? res.data[0] : res.data);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch (err) {
    console.warn("[paidImageQuota] read threw:", err);
    return null;
  }
}

export interface PaidImageCheck {
  allowed: boolean;
  quota: number;
  used: number | null;
}

/** Pre-call check: quota > 0 and used < quota (fails closed). */
export async function checkPaidImageQuota(
  userId: string | undefined,
  tier: AccountTier | string | undefined,
  deps: CostCapDeps = defaultCostCapDeps,
  now = new Date(),
): Promise<PaidImageCheck> {
  const quota = paidImageQuota(tier);
  if (!userId || quota <= 0) return { allowed: false, quota, used: null };
  const used = await paidImagesUsed(userId, deps, now);
  return { allowed: used !== null && used < quota, quota, used };
}

/** Count one successful paid image. Never throws. */
export async function recordPaidImage(userId: string | undefined, deps: CostCapDeps = defaultCostCapDeps, now = new Date()): Promise<void> {
  if (!userId) return;
  try {
    const res = await deps.rpc("add_cost", { p_subject: subjectFor(userId), p_month: monthKey(now), p_micro_eur: 1 });
    if (res?.error) console.warn("[paidImageQuota] add failed:", res.error.message);
  } catch (err) {
    console.warn("[paidImageQuota] add threw:", err);
  }
}
