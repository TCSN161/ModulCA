/**
 * PT-2 (5.13): UI strings of the permit tracker, RO / EN / NL.
 * Kept next to the permit data (like `rules/uiText.ts`) instead of the
 * high-traffic locale JSONs. Step texts themselves live in `routeSteps/`.
 */
import type { StepLang, StepText } from "./routeSteps";

export type { StepLang };
export const stepLang = (l: string): StepLang => (l === "ro" || l === "nl" ? l : "en");

const t = (ro: string, en: string, nl: string): StepText => ({ ro, en, nl });

export const TRACKER_UI = {
  title: t("Urmărire autorizare", "Building permit tracker", "Bouwvergunning volgen"),
  subtitle: t(
    "Pașii pentru construire în România (CATUC, Legea 169/2026)",
    "Steps to build in Romania (CATUC, Law 169/2026)",
    "Stappen om te bouwen in Roemenië (CATUC, Wet 169/2026)",
  ),
  city: t("Orașul / comuna", "Your city / municipality", "Uw stad / gemeente"),
  cityPlaceholder: t("Alegeți localitatea...", "Select your city...", "Kies uw gemeente..."),
  /** {done} of {total} */
  progress: t("{done} din {total} pași făcuți", "{done} of {total} steps completed", "{done} van {total} stappen klaar"),
  stepsFor: t("Pașii pentru acest traseu", "Steps for this route", "Stappen voor deze route"),
  stepsForLikely: t("Pașii pentru traseul probabil", "Steps for the likely route", "Stappen voor de waarschijnlijke route"),
  genericSteps: t(
    "Ruta nu e încă stabilită: lista generală de pași. Răspundeți la întrebările de mai sus ca să vedeți pașii rutei voastre.",
    "Route not settled yet: general step list. Answer the questions above to see the steps of your route.",
    "Route nog niet bepaald: algemene stappenlijst. Beantwoord de vragen hierboven om de stappen van uw route te zien.",
  ),
  required: t("OBLIGATORIU", "REQUIRED", "VERPLICHT"),
  ifAsked: t("dacă se cere", "if asked", "indien gevraagd"),
  documents: t("Documente", "Documents", "Documenten"),
  who: t("Cine", "Who", "Wie"),
  deadline: t("Termen", "Deadline", "Termijn"),
  fee: t("Taxe", "Fees", "Kosten"),
  articles: t("Articole", "Articles", "Artikelen"),
  completedOn: t("Bifat la {date}", "Completed on {date}", "Afgevinkt op {date}"),
  docRef: t("Referință document", "Document reference", "Documentreferentie"),
  docPlaceholder: t("ex. CU_Nr_123_2026.pdf", "e.g. CU_Nr_123_2026.pdf", "bv. CU_Nr_123_2026.pdf"),
  notes: t("Note", "Notes", "Notities"),
  notesPlaceholder: t("Note despre acest pas...", "Any notes about this step...", "Notities over deze stap..."),
  footer: t(
    "Pe baza CATUC (Legea 169/2026, M.Of. 661/10.08.2026, în vigoare din 25.08.2026). Cerințele exacte le dă primăria.",
    "Based on CATUC (Law 169/2026, Official Gazette 661/10.08.2026, in force from 25.08.2026). The town hall sets the exact requirements.",
    "Gebaseerd op CATUC (Wet 169/2026, Staatsblad 661/10.08.2026, van kracht sinds 25.08.2026). Het gemeentehuis bepaalt de precieze eisen.",
  ),
} satisfies Record<string, StepText>;

export function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
