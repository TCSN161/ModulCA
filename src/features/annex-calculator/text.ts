/**
 * Texts of the "Cât costă anexa mea" calculator, RO + EN + NL.
 * Route reasons / notes come from the shared `permitRoute` messages, and steps /
 * documents from permits/routeSteps: only the calculator's own words live here.
 * Status: draft, Romanian to be read by Costin before merge.
 */
import type { StepRouteKey } from "@/features/design/permits/routeSteps";
import type { PricedRoute } from "./projectPrices";

export type Lang = "ro" | "en" | "nl";
type T = Record<Lang, string>;
const t = (ro: string, en: string, nl: string): T => ({ ro, en, nl });

/** Fill "{name}" placeholders. */
export function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

export const CALC_TEXT = {
  metaTitle: t(
    "Cât costă anexa mea? Calculator fără cont",
    "How much does my annex cost? Calculator, no account",
    "Wat kost mijn bijgebouw? Calculator zonder account",
  ),
  metaDescription: t(
    "3 întrebări: ce construiești, unde și câte module. Afli prețul orientativ, ce acte îți trebuie după noul Cod (Legea 169/2026) și cât durează.",
    "3 questions: what you build, where and how many modules. See the indicative price, the paperwork under the new Code (Law 169/2026) and how long it takes.",
    "3 vragen: wat je bouwt, waar en hoeveel modules. Bekijk de indicatieve prijs, de papieren volgens de nieuwe wet (Wet 169/2026) en hoe lang het duurt.",
  ),
  title: t("Cât costă anexa mea?", "How much does my annex cost?", "Wat kost mijn bijgebouw?"),
  intro: t(
    "3 întrebări, fără cont. Afli prețul orientativ, ce acte îți trebuie și cât durează.",
    "3 questions, no account. See the indicative price, the paperwork you need and how long it takes.",
    "3 vragen, zonder account. Bekijk de indicatieve prijs, de papieren die je nodig hebt en hoe lang het duurt.",
  ),
  q1: t("1. Ce construiești?", "1. What are you building?", "1. Wat bouw je?"),
  q2: t("2. Unde?", "2. Where?", "2. Waar?"),
  county: t("Județul (opțional)", "County (optional)", "District (optioneel)"),
  countyNone: t("— alege —", "— choose —", "— kies —"),
  rural: t("Sat / comună", "Village / commune", "Dorp / landelijke gemeente"),
  urban: t("Oraș / municipiu", "Town / city", "Stad"),
  placeHint: t(
    "Contează pentru acte: la sat, o anexă mică poate fi fără autorizație.",
    "It matters for the paperwork: in a village, a small annex may need no permit.",
    "Dit telt voor de papieren: op het platteland kan een klein bijgebouw zonder vergunning.",
  ),
  q3: t("3. Câte module?", "3. How many modules?", "3. Hoeveel modules?"),
  moduleHint: t(
    "Un modul are 3 × 3 m la exterior: ≈ 6,3–7,3 m² utili, după grosimea pereților.",
    "One module is 3 × 3 m outside: ≈ 6.3–7.3 m² of clear floor, depending on wall thickness.",
    "Eén module is 3 × 3 m buitenmaat: ≈ 6,3–7,3 m² netto vloer, afhankelijk van de wanddikte.",
  ),
  modules: t("{n} module", "{n} modules", "{n} modules"),
  module1: t("1 modul", "1 module", "1 module"),
  area: t(
    "≈ {min}–{max} m² utili · {gross} m² construiți",
    "≈ {min}–{max} m² clear floor · {gross} m² built",
    "≈ {min}–{max} m² netto · {gross} m² bebouwd",
  ),

  priceTitle: t("Cât costă", "What it costs", "Wat het kost"),
  priceTypical: t(
    "Cu finisaj standard (cel mai ales): {x}",
    "With the standard finish (the usual choice): {x}",
    "Met standaard afwerking (de gebruikelijke keuze): {x}",
  ),
  projectTitle: t("1. Preț proiect", "1. Project price", "1. Projectprijs"),
  projectFrom: t("de la {x}", "from {x}", "vanaf {x}"),
  projectGets: t(
    "Primești: anexa în 3D, imagini, planșe, pașii de urmat și lista de documente.",
    "You get: the annex in 3D, images, drawings, the steps to follow and the list of documents.",
    "Je krijgt: het bijgebouw in 3D, afbeeldingen, tekeningen, de te volgen stappen en de documentenlijst.",
  ),
  projectFees: t(
    "Taxele la primărie, avizele și extrasul de carte funciară le plătești separat.",
    "You pay the town-hall fees, the approvals and the land registry extract separately.",
    "Gemeentelijke leges, adviezen en het uittreksel uit het kadaster betaal je apart.",
  ),
  projectInstallations: t(
    "Dacă anexa are instalații (apă, curent, încălzire), poate fi nevoie și de un inginer de instalații.",
    "If the annex has installations (water, power, heating), an installations engineer may also be needed.",
    "Heeft het bijgebouw installaties (water, stroom, verwarming), dan kan ook een installatie-ingenieur nodig zijn.",
  ),
  executionTitle: t("2. Preț execuție (orientativ / aproximativ)", "2. Execution price (indicative / approximate)", "2. Uitvoeringsprijs (indicatief / benaderend)"),
  executionText: t(
    "Prețul modulelor. Montajul, transportul și fundația se adaugă în oferta constructorului.",
    "The price of the modules. Assembly, transport and foundation are added in the builder's offer.",
    "De prijs van de modules. Montage, transport en fundering komen erbij in de offerte van de bouwer.",
  ),
  executionNote: t(
    "Intervalul merge de la finisajul de bază la cel premium. Prețul este orientativ: depinde de finisaje, de execuție, de teren și de alte detalii.",
    "The range goes from the basic to the premium finish. The price is indicative: it depends on the finishes, the execution, the land and other details.",
    "De bandbreedte loopt van de basis- tot de premiumafwerking. De prijs is indicatief: hij hangt af van de afwerking, de uitvoering, het terrein en andere details.",
  ),
  priceExcludes: t(
    "Nu include: pregătirea terenului, racordurile, mobilierul, TVA după caz.",
    "Not included: site preparation, connections, furniture, VAT where due.",
    "Niet inbegrepen: terreinvoorbereiding, aansluitingen, meubels, btw waar van toepassing.",
  ),

  routeTitle: t("Ce acte îți trebuie (probabil)", "What paperwork you need (likely)", "Welke papieren je nodig hebt (waarschijnlijk)"),
  assumed: t(
    "Am presupus cazul obișnuit: anexă separată de casă, demontabilă, fără fundație, în afara zonelor protejate și a zonelor metropolitane.",
    "We assumed the usual case: an annex apart from the house, demountable, no foundation, outside protected zones and metropolitan areas.",
    "We gingen uit van het gewone geval: een bijgebouw los van het huis, demontabel, zonder fundering, buiten beschermde zones en grootstedelijke gebieden.",
  ),
  heightLow: t(
    "Modul jos: {h} m înălțime totală, acoperiș plat.",
    "Low module: {h} m total height, flat roof.",
    "Lage module: {h} m totale hoogte, plat dak.",
  ),
  heightTall: t(
    "Această folosință cere modulul înalt ({h} m), deci nu intră la „fără formalități” (maximum 2,5 m).",
    "This use needs the tall module ({h} m), so it cannot go without formalities (2.5 m at most).",
    "Dit gebruik vraagt de hoge module ({h} m), dus zonder formaliteiten kan niet (hoogstens 2,5 m).",
  ),
  unnamedUse: t(
    "Legea numește magaziile printre anexele fără formalități, dar nu și atelierele. De aceea îți arătăm notificarea.",
    "The law names sheds among the annexes without formalities, but not workshops. That is why we show the notification.",
    "De wet noemt schuren bij de bijgebouwen zonder formaliteiten, maar werkplaatsen niet. Daarom tonen we de melding.",
  ),
  articles: t("Temei: {a}", "Legal basis: {a}", "Rechtsgrond: {a}"),

  durationTitle: t("Durată tipică pentru acte", "Typical time for the paperwork", "Gebruikelijke duur van de papieren"),
  buildTime: t(
    "Producția și montajul modulelor: termenul este în oferta constructorului.",
    "Making and placing the modules: the builder's offer states the time.",
    "Productie en plaatsing van de modules: de offerte van de bouwer vermeldt de termijn.",
  ),
  stepsTitle: t("Pașii tipici", "Typical steps", "Gebruikelijke stappen"),
  ifNeeded: t("dacă e cazul", "if needed", "indien nodig"),
  docsTitle: t("Documente", "Documents", "Documenten"),

  cta3d: t("Configurează în 3D", "Configure in 3D", "Configureer in 3D"),
  ctaOffer: t("Cere oferta", "Ask for an offer", "Vraag een offerte"),
  ctaNote: t(
    "La ofertă poți trece și numărul cadastral (opțional), ca să verificăm terenul.",
    "With the offer request you can add the cadastral number (optional), so we can check the plot.",
    "Bij de offerteaanvraag kun je het kadastraal nummer toevoegen (optioneel), zodat we het perceel kunnen nakijken.",
  ),
  offerAbout: t(
    "Anexă: {type}, {modules}, {place}{county}. Proiect: {project}. Execuție: {execution}. Nr. cadastral (opțional): ",
    "Annex: {type}, {modules}, {place}{county}. Project: {project}. Execution: {execution}. Cadastral no. (optional): ",
    "Bijgebouw: {type}, {modules}, {place}{county}. Project: {project}. Uitvoering: {execution}. Kadastraal nr. (optioneel): ",
  ),
  disclaimer: t(
    "Prețul de execuție este orientativ, din lista de prețuri ModulCA. Nu este o ofertă. Prețul final vine din oferta scrisă a constructorului, după vizita la teren.",
    "The execution price is indicative, from the ModulCA price list. It is not an offer. The final price comes from the builder's written offer, after a site visit.",
    "De uitvoeringsprijs is indicatief, uit de ModulCA-prijslijst. Het is geen offerte. De eindprijs volgt uit de schriftelijke offerte van de bouwer, na een bezoek ter plaatse.",
  ),
  linkIntro: t("Vrei să construiești o anexă nouă?", "Planning a new annex?", "Wil je een nieuw bijgebouw bouwen?"),
  linkLabel: t("Cât costă anexa mea? Calculează în 1 minut", "How much does my annex cost? Find out in 1 minute", "Wat kost mijn bijgebouw? Bereken het in 1 minuut"),
} satisfies Record<string, T>;

/** What the project price covers, per route. */
export const PROJECT_LABEL: Record<PricedRoute, T> = {
  none: t("Proiect și dosar.", "Project and file.", "Project en dossier."),
  notification: t(
    "Proiect și dosar, cu semnăturile arhitectului și inginerului de structuri incluse.",
    "Project and file, with the architect's and structural engineer's signatures included.",
    "Project en dossier, inclusief de handtekeningen van de architect en de constructeur.",
  ),
  ac: t(
    "Plus semnăturile. Prețul final se stabilește după certificatul de urbanism.",
    "Plus the signatures. The final price is set after the urbanism certificate.",
    "Plus de handtekeningen. De eindprijs volgt na het stedenbouwkundig attest.",
  ),
};

/** Paperwork time per route, orientativ: from the legal terms in routeSteps (15 working days, 30 days). */
export const DURATION: Record<StepRouteKey, T> = {
  F1: t(
    "Fără autorizație. Rămân proiectul de execuție și declarația la primărie: câteva zile.",
    "No permit. Only the execution drawings and the declaration at the town hall: a few days.",
    "Geen vergunning. Alleen het uitvoeringsontwerp en de aangifte bij de gemeente: enkele dagen.",
  ),
  F2: t(
    "Fără autorizație. Rămâne proiectul de execuție: câteva zile.",
    "No permit. Only the execution drawings: a few days.",
    "Geen vergunning. Alleen het uitvoeringsontwerp: enkele dagen.",
  ),
  N1: t(
    "Aprox. 1–2 luni: proiectul simplificat, apoi primăria răspunde în 15 zile lucrătoare.",
    "About 1–2 months: the simplified project, then the town hall answers within 15 working days.",
    "Ongeveer 1–2 maanden: het vereenvoudigde ontwerp, daarna antwoordt de gemeente binnen 15 werkdagen.",
  ),
  N2: t(
    "Aprox. 1–2 luni: proiectul simplificat, apoi primăria răspunde în 15 zile lucrătoare.",
    "About 1–2 months: the simplified project, then the town hall answers within 15 working days.",
    "Ongeveer 1–2 maanden: het vereenvoudigde ontwerp, daarna antwoordt de gemeente binnen 15 werkdagen.",
  ),
  NH: t(
    "Aprox. 1–2 luni: proiectul simplificat, apoi primăria răspunde în 15 zile lucrătoare.",
    "About 1–2 months: the simplified project, then the town hall answers within 15 working days.",
    "Ongeveer 1–2 maanden: het vereenvoudigde ontwerp, daarna antwoordt de gemeente binnen 15 werkdagen.",
  ),
  AC: t(
    "Aprox. 3–6 luni: certificatul de urbanism (până la 15 zile lucrătoare), studii și avize, apoi autorizația (30 de zile).",
    "About 3–6 months: the urbanism certificate (up to 15 working days), studies and approvals, then the permit (30 days).",
    "Ongeveer 3–6 maanden: het stedenbouwkundig attest (tot 15 werkdagen), studies en adviezen, daarna de vergunning (30 dagen).",
  ),
};
