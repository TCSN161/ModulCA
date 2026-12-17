/**
 * Admin view of this month's AI budgets (GET /api/admin/ai-budget, 17 Dec 2026).
 * Pure: turns `user_cost_month` rows + profiles into one line per user, highest share first.
 */
import { getEffectiveTier, type AccountTier } from "@/features/auth/types";
import { ALERT_SHARE, budgetLevel, getUserCostCapEur, type BudgetLevel } from "./costCap";
import { GEMINI_IMAGE_SUBJECT_PREFIX, paidImageQuota } from "./paidImageQuota";

export interface CostRow {
  subject: string;
  cost_micro_eur: number | string;
}

export interface ProfileLite {
  id: string;
  tier?: string | null;
  beta_invited_at?: string | null;
  bonus_premium_until?: string | null;
}

export interface BudgetLine {
  userId: string;
  tier: AccountTier;
  usedEur: number;
  capEur: number;
  /** 0–1+, share of the budget used */
  share: number;
  level: BudgetLevel;
  /** ≥ 80% of the budget */
  alert: boolean;
  paidImages: number;
  paidImageQuota: number;
}

export function buildBudgetReport(rows: CostRow[], profiles: ProfileLite[]): BudgetLine[] {
  const byUser = new Map<string, { micro: number; images: number }>();
  for (const r of rows) {
    const n = Number(r.cost_micro_eur) || 0;
    if (r.subject.startsWith(`${GEMINI_IMAGE_SUBJECT_PREFIX}user:`)) {
      const id = r.subject.slice(`${GEMINI_IMAGE_SUBJECT_PREFIX}user:`.length);
      const e = byUser.get(id) ?? { micro: 0, images: 0 };
      e.images += n;
      byUser.set(id, e);
    } else if (r.subject.startsWith("user:")) {
      const id = r.subject.slice("user:".length);
      const e = byUser.get(id) ?? { micro: 0, images: 0 };
      e.micro += n;
      byUser.set(id, e);
    }
  }
  const prof = new Map(profiles.map((p) => [p.id, p]));
  const lines: BudgetLine[] = [];
  for (const [userId, e] of byUser) {
    const p = prof.get(userId);
    const tier = getEffectiveTier((p?.tier as AccountTier) || "free", p?.beta_invited_at ?? null, p?.bonus_premium_until ?? null);
    const capEur = getUserCostCapEur(tier);
    const usedEur = e.micro / 1_000_000;
    const share = capEur > 0 ? usedEur / capEur : 0;
    lines.push({
      userId,
      tier,
      usedEur: Math.round(usedEur * 100) / 100,
      capEur,
      share: Math.round(share * 1000) / 1000,
      level: budgetLevel(usedEur, capEur),
      alert: capEur > 0 && share >= ALERT_SHARE,
      paidImages: e.images,
      paidImageQuota: paidImageQuota(tier),
    });
  }
  return lines.sort((a, b) => b.share - a.share || b.usedEur - a.usedEur);
}
