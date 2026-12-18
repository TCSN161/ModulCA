/**
 * 6.05 — emails of the lead forms. Every value typed by a visitor goes through esc():
 * these mails are opened by us and, for the confirmation, sent to an address anyone can type.
 */
import type { Locale } from "@/i18n/config";
import type { Lead, ProjectSummary } from "./schema";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.modulca.eu";
const TEAL = "#115e59";

export function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function layout(lang: Locale, body: string): string {
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:24px;background:#f9fafb;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.6;color:#374151;">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:28px;">
<p style="margin:0 0 20px;font-size:20px;font-weight:bold;color:${TEAL};">ModulCA</p>${body}</div></body></html>`;
}

const row = (k: string, v: unknown) =>
  v === undefined || v === null || v === "" ? "" : `<tr><td style="padding:4px 16px 4px 0;color:#6b7280;vertical-align:top;">${k}</td><td style="padding:4px 0;">${esc(v)}</td></tr>`;

/* ── To the team (always Romanian) ── */

const KIND_RO: Record<Lead["kind"], string> = {
  contact: "Mesaj de contact", quote: "Cerere de ofertă", consultation: "Cerere de discuție", feedback: "Feedback din platformă",
};
const TOPIC_RO: Record<string, string> = {
  annex: "Anexă în grădină", price: "Preț / ofertă", permit: "Autorizare", technical: "Problemă tehnică", partner: "Colaborare", other: "Altceva",
  regularization: "Anexă construită fără acte",
};
const ROUTE_RO: Record<ProjectSummary["route"], string> = {
  none: "fără formalități (probabil)", notification: "notificare (probabil)", ac: "autorizație de construire (probabil)", unknown: "nu sunt destule răspunsuri",
};
const LIKELY_RO: Record<string, string> = {
  F1: "fără formalități", F2: "fără formalități (terasă / pergolă demontabilă)", N1: "notificare", AC: "autorizație de construire",
};

export function teamLeadEmail(lead: Lead, opts: { stored: boolean }): { subject: string; html: string } {
  const p = "project" in lead ? lead.project : undefined;
  // No name or address in the subject: it is written to the server log.
  const detail = p ? `${p.type}, ${p.areaM2} m²` : lead.kind === "contact" ? TOPIC_RO[lead.topic] : lead.kind === "feedback" ? lead.page : "";
  // Telegram bot /oferta (features/telegram): sent as feedback from page "/telegram", name + phone in the message.
  const title = lead.kind === "feedback" && lead.page === "/telegram" ? "Cerere de ofertă din Telegram" : KIND_RO[lead.kind];
  const rows = [
    row("Nume", "name" in lead ? lead.name : undefined),
    row("E-mail", lead.email),
    row("Telefon", "phone" in lead ? lead.phone : undefined),
    row("Subiect", lead.kind === "contact" ? TOPIC_RO[lead.topic] : undefined),
    row("Pagina", lead.kind === "feedback" ? lead.page : undefined),
    row("Limba", lead.locale.toUpperCase()),
    row("Proiect", "projectId" in lead ? lead.projectId : undefined),
    p ? row("Tip", p.type) + row("Mărime", `${p.modules} module, ${p.areaM2} m²${p.heightM ? `, înălțime ${p.heightM} m` : ""}`)
      + row("Finisaj", p.finish) + row("Estimare în platformă", `${Math.round(p.estimateEur)} EUR`)
      + row("Ruta de autorizare", ROUTE_RO[p.route]) + (p.route === "unknown" && p.likelyRoute ? row("Ruta posibilă pentru acest tip", LIKELY_RO[p.likelyRoute]) : "") : "",
  ].join("");
  return {
    // /anexa-construita waiting list: the tag comes first, so the inbox can filter on it.
    subject: `${lead.kind === "contact" && lead.topic === "regularization" ? "[Regularizare] " : ""}${title}: ${detail}`.slice(0, 150),
    html: layout("ro", `<h2 style="margin:0 0 12px;font-size:18px;">${title}</h2><table>${rows}</table>
${lead.message ? `<p style="margin:16px 0 0;padding:12px;background:#f3f4f6;border-radius:8px;white-space:pre-wrap;">${esc(lead.message)}</p>` : ""}
<p style="margin:16px 0 0;font-size:12px;color:#6b7280;">${lead.email ? "Răspunde direct la acest e-mail: ajunge la vizitator. Termen promis pe site: 24 de ore lucrătoare." : "Fără adresă de răspuns."}${p ? " Datele proiectului vin din browser și nu sunt verificate." : ""}${opts.stored ? "" : " Nu s-a salvat în baza de date: acest e-mail este singura copie."}</p>`),
  };
}

/** Used only while migration 020 is missing: no list to write to, so the opt-in is finished by hand. */
export function teamSubscribeEmail(email: string, locale: Locale, consentVersion: string): { subject: string; html: string } {
  return {
    subject: "Abonare la noutăți: de confirmat manual",
    html: layout("ro", `<table>${row("E-mail", email)}${row("Limba", locale.toUpperCase())}${row("Text de acord", consentVersion)}${row("Data", new Date().toISOString())}</table>
<p>Lista de e-mail nu există încă în baza de date (migrarea 020). Nu trimite noutăți acestei adrese până nu răspunde că dorește abonarea.</p>`),
  };
}

/* ── To the subscriber: double opt-in ── */

const CONFIRM: Record<Locale, { subject: string; text: string; cta: string; ignore: string; unsub: string }> = {
  ro: {
    subject: "Confirmă abonarea la noutățile ModulCA",
    text: "Cineva, probabil tu, a cerut noutăți ModulCA la această adresă. Apasă butonul ca să confirmi. Linkul este valabil 7 zile.",
    cta: "Confirm abonarea",
    ignore: "Dacă nu ai cerut tu asta, ignoră mesajul: fără confirmare nu primești nimic.",
    unsub: "Șterge adresa mea din listă",
  },
  en: {
    subject: "Confirm your ModulCA news subscription",
    text: "Someone, probably you, asked for ModulCA news at this address. Press the button to confirm. The link is valid for 7 days.",
    cta: "Confirm subscription",
    ignore: "If this was not you, ignore this message: without a confirmation you receive nothing.",
    unsub: "Remove my address from the list",
  },
  nl: {
    subject: "Bevestig je aanmelding voor ModulCA-nieuws",
    text: "Iemand, waarschijnlijk jij, heeft ModulCA-nieuws aangevraagd op dit adres. Klik op de knop om te bevestigen. De link is 7 dagen geldig.",
    cta: "Aanmelding bevestigen",
    ignore: "Was jij dit niet? Negeer dit bericht: zonder bevestiging ontvang je niets.",
    unsub: "Verwijder mijn adres van de lijst",
  },
};

export function confirmSubscriptionEmail(locale: Locale, confirmToken: string, unsubscribeToken: string): { subject: string; html: string } {
  const t = CONFIRM[locale];
  return {
    subject: t.subject,
    html: layout(locale, `<p>${t.text}</p>
<p><a href="${APP_URL}/newsletter/confirm#${encodeURIComponent(confirmToken)}" style="display:inline-block;background:${TEAL};color:#fff;font-weight:600;padding:12px 24px;border-radius:8px;text-decoration:none;">${t.cta}</a></p>
<p style="font-size:12px;color:#6b7280;">${t.ignore}</p>
<p style="font-size:12px;"><a href="${APP_URL}/newsletter/unsubscribe#${encodeURIComponent(unsubscribeToken)}" style="color:#6b7280;">${t.unsub}</a></p>`),
  };
}
