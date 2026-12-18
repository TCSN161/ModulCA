/** 5.24 — package sales UI labels, RO + EN + NL. Client-safe (no prices here: they come from the server quote). */
import type { LocalText } from "../types";

export const SALES_UI = {
  pageTitle: { ro: "Pachetul P2 — anexă fără formalități", en: "Package P2 — annex with no formalities", nl: "Pakket P2 — bijgebouw zonder formaliteiten" },
  pageIntro: {
    ro: "Documentația pentru o anexă sub 20 m² în mediul rural (art. 299 CATUC): memoriu, fișa de conformitate, planșe cu cartuș, listă de materiale, instrucțiuni, PV de recepție, cartea tehnică.",
    en: "The documentation for an annex under 20 m² in a rural area (art. 299 CATUC): technical report, compliance sheet, drawings with title block, materials list, instructions, handover record, building logbook.",
    nl: "De documentatie voor een bijgebouw onder 20 m² in landelijk gebied (art. 299 CATUC): technische nota, conformiteitsblad, tekeningen met titelblok, materiaallijst, instructies, opleveringsverslag, bouwdossier.",
  },
  notAvailable: {
    ro: "Vânzarea pachetelor nu este încă deschisă.",
    en: "Package sales are not open yet.",
    nl: "De verkoop van pakketten is nog niet geopend.",
  },
  loading: { ro: "Se încarcă…", en: "Loading…", nl: "Bezig met laden…" },
  price: { ro: "Preț", en: "Price", nl: "Prijs" },
  group: { ro: "Grupa anexei", en: "Annex group", nl: "Groep bijgebouw" },
  // 18 Dec 2026: no struck-through price, no percentage (the full price was never charged). {…} filled by PackagePrice.
  launchNote: {
    ro: "Preț de lansare pentru primii {n} de clienți: {price}. După ei: {full}.",
    en: "Launch price for the first {n} customers: {price}. After them: {full}.",
    nl: "Introductieprijs voor de eerste {n} klanten: {price}. Daarna: {full}.",
  },
  launchLeft: {
    ro: "Locuri rămase la prețul de lansare: {n}.",
    en: "Places left at the launch price: {n}.",
    nl: "Plaatsen over tegen de introductieprijs: {n}.",
  },
  premiumNote: {
    ro: "Preț pentru abonații Premium: {price}. Fără abonament: {full}.",
    en: "Price for Premium subscribers: {price}. Without a subscription: {full}.",
    nl: "Prijs voor Premium-abonnees: {price}. Zonder abonnement: {full}.",
  },
  preview: { ro: "Previzualizare PDF (neplătit)", en: "Preview PDF (unpaid)", nl: "Voorbeeld-PDF (onbetaald)" },
  pay: { ro: "Plătește și descarcă", en: "Pay and download", nl: "Betalen en downloaden" },
  redirecting: { ro: "Se deschide plata…", en: "Opening the payment…", nl: "Betaling wordt geopend…" },
  download: { ro: "Descarcă pachetul P2 (PDF)", en: "Download the P2 package (PDF)", nl: "P2-pakket downloaden (PDF)" },
  generating: { ro: "Se generează…", en: "Generating…", nl: "Bezig met genereren…" },
  paid: { ro: "Plătit — mulțumim! Pachetul se poate descărca oricând de aici.", en: "Paid — thank you! You can download the package here at any time.", nl: "Betaald — bedankt! Je kunt het pakket hier altijd downloaden." },
  checking: { ro: "Verificăm plata…", en: "Checking the payment…", nl: "Betaling wordt gecontroleerd…" },
  notConfirmed: {
    ro: "Plata nu este confirmată încă. Reîncarcă pagina peste un minut.",
    en: "The payment is not confirmed yet. Reload the page in a minute.",
    nl: "De betaling is nog niet bevestigd. Laad de pagina over een minuut opnieuw.",
  },
  cancelled: { ro: "Plata a fost anulată. Nu s-a încasat nimic.", en: "The payment was cancelled. Nothing was charged.", nl: "De betaling is geannuleerd. Er is niets afgeschreven." },
  blockedTitle: { ro: "Proiectul nu se încadrează (încă) la P2", en: "The project does not fit P2 (yet)", nl: "Het project past (nog) niet bij P2" },
  error: { ro: "Ceva n-a mers. Încearcă din nou.", en: "Something went wrong. Please try again.", nl: "Er ging iets mis. Probeer het opnieuw." },
  signIn: { ro: "Autentifică-te pentru a cumpăra pachetul.", en: "Sign in to buy the package.", nl: "Log in om het pakket te kopen." },
  saveProject: {
    ro: "Salvează mai întâi proiectul în cont (pasul Finalizare), apoi revino.",
    en: "Save the project to your account first (Finalize step), then come back.",
    nl: "Sla het project eerst op in je account (stap Afronden) en kom dan terug.",
  },
  ordersNotReady: {
    ro: "Plata nu este încă activă pe server (baza de date în pregătire).",
    en: "Payment is not active on the server yet (database being prepared).",
    nl: "Betalen is nog niet actief op de server (database in voorbereiding).",
  },
  testMode: {
    ro: "Mod de test Stripe: nu se încasează bani reali.",
    en: "Stripe test mode: no real money is charged.",
    nl: "Stripe-testmodus: er wordt geen echt geld afgeschreven.",
  },
  draftNote: {
    ro: "Ciornă generată automat — de verificat de arhitect. Documentele sunt în limba română (se depun la autorități românești).",
    en: "Automatically generated draft — to be checked by an architect. The documents are in Romanian (for Romanian authorities).",
    nl: "Automatisch gegenereerd concept — door een architect na te kijken. De documenten zijn in het Roemeens (voor Roemeense overheden).",
  },
  entryTitle: { ro: "Documentația P2 pentru anexă", en: "P2 documentation for the annex", nl: "P2-documentatie voor het bijgebouw" },
  entryText: {
    ro: "Dosarul clientului, previzualizare gratuită, plată și descărcare.",
    en: "Client dossier, free preview, payment and download.",
    nl: "Klantdossier, gratis voorbeeld, betaling en download.",
  },
  entryCta: { ro: "Deschide pachetul P2", en: "Open the P2 package", nl: "P2-pakket openen" },
  back: { ro: "Înapoi la Finalizare", en: "Back to Finalize", nl: "Terug naar Afronden" },
} satisfies Record<string, LocalText>;

/** 5.35 — P3 (annex by notification) labels on the package page, RO + EN + NL. */
export const SALES_UI_P3 = {
  pageIntro: {
    ro: "Documentația pentru o anexă prin notificare (art. 294 CATUC, până la 50 m² cumulat, intravilan rural): F-NOT_01 precompletat, proiect cu conținut simplificat, fișa de conformitate, planșe cu cartuș, listă de materiale, instrucțiuni, PV de recepție, cartea tehnică.",
    en: "The documentation for an annex by notification (art. 294 CATUC, up to 50 m² in total, rural built-up area): pre-filled F-NOT_01, simplified project, compliance sheet, drawings with title block, materials list, instructions, handover record, building logbook.",
    nl: "De documentatie voor een bijgebouw met melding (art. 294 CATUC, tot 50 m² in totaal, bebouwde kom op het platteland): vooraf ingevulde F-NOT_01, vereenvoudigd project, conformiteitsblad, tekeningen met titelblok, materiaallijst, instructies, opleveringsverslag, bouwdossier.",
  },
  signNote: {
    ro: "Documentația se semnează de arhitect înainte de depunere. Pachetul este proiectul gata de semnat; semnăturile arhitectului și inginerului nu sunt incluse în suma plătită aici.",
    en: "The documentation is signed by an architect before it is filed. The package is the project ready to sign; the architect's and engineer's signatures are not included in the amount paid here.",
    nl: "De documentatie wordt door een architect ondertekend voordat ze wordt ingediend. Het pakket is het project klaar om te ondertekenen; de handtekeningen van architect en ingenieur zijn niet inbegrepen in het bedrag dat je hier betaalt.",
  },
  entryTitle: { ro: "Documentația P3 pentru anexă (notificare)", en: "P3 documentation for the annex (notification)", nl: "P3-documentatie voor het bijgebouw (melding)" },
  entryCta: { ro: "Deschide pachetul P3", en: "Open the P3 package", nl: "P3-pakket openen" },
  download: { ro: "Descarcă pachetul P3 (PDF)", en: "Download the P3 package (PDF)", nl: "P3-pakket downloaden (PDF)" },
  blockedTitle: { ro: "Proiectul nu se încadrează (încă) la P3", en: "The project does not fit P3 (yet)", nl: "Het project past (nog) niet bij P3" },
  ourPart: { ro: "Partea ModulCA (se plătește aici)", en: "ModulCA's part (paid here)", nl: "Deel van ModulCA (hier te betalen)" },
  signatures: {
    ro: "Semnături arhitect și inginer, facturate direct de ei",
    en: "Architect's and engineer's signatures, billed directly by them",
    nl: "Handtekeningen van architect en ingenieur, rechtstreeks door hen gefactureerd",
  },
  approx: { ro: "aproximativ", en: "approximately", nl: "ongeveer" },
  total: { ro: "Total estimat", en: "Estimated total", nl: "Geschat totaal" },
  payNow: { ro: "De plată aici", en: "To pay here", nl: "Hier te betalen" },
  credit: { ro: "Credit pachet P2 plătit", en: "Credit for the paid P2 package", nl: "Tegoed voor het betaalde P2-pakket" },
  freeUpgrade: { ro: "Treci la P3 gratuit", en: "Upgrade to P3 for free", nl: "Gratis naar P3" },
  draftNote: {
    ro: "Ciornă generată automat, de verificat și semnat de arhitect. Documentele sunt în limba română (se depun la autorități românești).",
    en: "Automatically generated draft, to be checked and signed by an architect. The documents are in Romanian (for Romanian authorities).",
    nl: "Automatisch gegenereerd concept, door een architect na te kijken en te ondertekenen. De documenten zijn in het Roemeens (voor Roemeense overheden).",
  },
} satisfies Record<string, LocalText>;
