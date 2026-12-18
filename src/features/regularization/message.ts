/**
 * The /anexa-construita answers, packed into one contact lead for /api/leads.
 * The structured fields go in the message, labelled in Romanian (the team reads Romanian).
 */
import type { Locale } from "@/i18n/config";
import type { LeadInput } from "@/features/leads/schema";
import { REGULARIZATION_TOPIC } from "@/features/leads/topics";
import { REGULARIZATION_UI as T, TEAM_LABELS_RO as L, type AnnexKind } from "./i18n";

export interface RegularizationAnswers {
  name: string;
  email: string;
  phone: string;
  county: string;
  areaM2: string;
  kind: AnnexKind;
  cadastral: string;
  notes: string;
  website: string;
}

/** Email, or a phone with at least 6 digits (same rule as the API). */
export const hasContact = (a: Pick<RegularizationAnswers, "email" | "phone">) =>
  a.email.trim() !== "" || a.phone.replace(/\D/g, "").length >= 6;

export function regularizationLead(a: RegularizationAnswers, locale: Locale): LeadInput {
  const area = Number(a.areaM2.replace(",", "."));
  const lines = [
    L.tag,
    `${L.county}: ${a.county || "-"}`,
    `${L.area}: ${Number.isFinite(area) && area > 0 ? `${Math.round(area)} m²` : "-"}`,
    `${L.kind}: ${T.kinds[a.kind].ro}`,
    a.cadastral.trim() && `${L.cadastral}: ${a.cadastral.trim()}`,
    a.notes.trim() && `\n${L.notes}:\n${a.notes.trim()}`,
  ].filter(Boolean);
  return {
    kind: "contact",
    locale,
    topic: REGULARIZATION_TOPIC,
    name: a.name,
    email: a.email.trim(),
    phone: a.phone.trim() || undefined,
    message: lines.join("\n"),
    website: a.website,
  };
}
