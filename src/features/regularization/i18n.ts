/**
 * Texts of /anexa-construita, the waiting list for annexes built without papers (RO + EN + NL).
 *
 * What the law says is only what the knowledge library supports (src/knowledge/06-regulations/RO/catuc-169-2026.new.md):
 * the regularization permit for works done without a permit (art. 301) and the doubled building tax until
 * regularization (art. 301 alin. (11)). The 25 Aug 2027 deadline is NOT in the library: written cautiously,
 * "details when you sign up". No prices, no dates of the service: it is a list, not a service yet.
 */
import type { Locale } from "@/i18n/config";

type T = Record<Locale, string>;

export const ANNEX_KINDS = ["kitchen", "storage", "garage", "gazebo", "workshop", "room", "other"] as const;
export type AnnexKind = (typeof ANNEX_KINDS)[number];

export const REGULARIZATION_UI = {
  metaTitle: {
    ro: "Anexă construită fără acte? Intră pe lista de regularizare",
    en: "Annex built without papers? Join the regularization list",
    nl: "Bijgebouw zonder vergunning gebouwd? Schrijf je in voor de regularisatielijst",
  },
  metaDescription: {
    ro: "Ai o bucătărie de vară, o magazie sau un garaj făcute fără autorizație? Noul Cod al construcțiilor permite regularizarea. Lasă-ne datele și te contactăm când serviciul e disponibil în zona ta.",
    en: "Do you have a summer kitchen, shed or garage built without a permit? Romania's new Construction Code allows regularization. Leave your details and we will contact you when the service is available in your area.",
    nl: "Heb je een zomerkeuken, schuur of garage zonder vergunning gebouwd? Het nieuwe Roemeense bouwwetboek maakt regularisatie mogelijk. Laat je gegevens achter en we nemen contact op zodra de dienst in jouw regio beschikbaar is.",
  },
  kicker: { ro: "Regularizare anexe", en: "Annex regularization", nl: "Regularisatie van bijgebouwen" },
  title: {
    ro: "Ai o anexă construită fără acte?",
    en: "Is your annex built without papers?",
    nl: "Is je bijgebouw zonder papieren gebouwd?",
  },
  intro: {
    ro: "Bucătărie de vară, magazie, garaj sau foișor, ridicate fără autorizație. Noul Cod al construcțiilor permite regularizarea lor. Lasă-ne datele și te contactăm când serviciul e disponibil în zona ta.",
    en: "A summer kitchen, shed, garage or gazebo built without a permit. Romania's new Construction Code allows them to be regularized. Leave your details and we will contact you when the service is available in your area.",
    nl: "Een zomerkeuken, schuur, garage of prieel zonder vergunning gebouwd. Het nieuwe Roemeense bouwwetboek maakt regularisatie mogelijk. Laat je gegevens achter en we nemen contact op zodra de dienst in jouw regio beschikbaar is.",
  },
  ctaForm: { ro: "Intră pe listă", en: "Join the list", nl: "Schrijf je in" },

  lawTitle: { ro: "Ce spune noul Cod", en: "What the new Code says", nl: "Wat het nieuwe wetboek zegt" },
  law: [
    {
      ro: "Lucrările făcute fără autorizație pot primi o autorizație de regularizare (Legea 169/2026, art. 301).",
      en: "Works carried out without a permit can receive a regularization permit (Law 169/2026, art. 301).",
      nl: "Werken die zonder vergunning zijn uitgevoerd, kunnen een regularisatievergunning krijgen (Wet 169/2026, art. 301).",
    },
    {
      ro: "Regularizarea are un termen: conform noului Cod, 25 august 2027. Detalii la înscriere.",
      en: "Regularization has a deadline: under the new Code, 25 August 2027. Details when you sign up.",
      nl: "Regularisatie heeft een termijn: volgens het nieuwe wetboek 25 augustus 2027. Details bij inschrijving.",
    },
    {
      ro: "Până la regularizare, impozitul pe o clădire neautorizată se dublează (art. 301 alin. 11).",
      en: "Until it is regularized, the building tax on an unauthorized building is doubled (art. 301(11)).",
      nl: "Tot de regularisatie wordt de gebouwenbelasting op een gebouw zonder vergunning verdubbeld (art. 301 lid 11).",
    },
  ],
  lawNote: {
    ro: "Fiecare caz e diferit. Nu e consultanță juridică: verificăm situația ta când te contactăm.",
    en: "Every case is different. This is not legal advice: we look at your situation when we contact you.",
    nl: "Elk geval is anders. Dit is geen juridisch advies: we bekijken jouw situatie wanneer we contact opnemen.",
  },

  stepsTitle: { ro: "Cum funcționează", en: "How it works", nl: "Hoe het werkt" },
  steps: [
    {
      ro: "Te înscrii pe listă. Durează două minute.",
      en: "You join the list. It takes two minutes.",
      nl: "Je schrijft je in. Dat duurt twee minuten.",
    },
    {
      ro: "Te contactăm când serviciul e disponibil în zona ta.",
      en: "We contact you when the service is available in your area.",
      nl: "We nemen contact op zodra de dienst in jouw regio beschikbaar is.",
    },
    {
      ro: "Discutăm ce acte îi trebuie anexei tale.",
      en: "We talk through which papers your annex needs.",
      nl: "We bespreken welke papieren je bijgebouw nodig heeft.",
    },
  ],

  honestTitle: { ro: "Deocamdată e o listă de așteptare", en: "For now this is a waiting list", nl: "Voorlopig is dit een wachtlijst" },
  honestText: {
    ro: "Pregătim serviciul împreună cu arhitecți. Nu îți cerem bani și nu îți promitem termene. Te contactăm când serviciul e disponibil în zona ta.",
    en: "We are preparing the service together with architects. We do not ask you for money and we do not promise dates. We will contact you when the service is available in your area.",
    nl: "We bereiden de dienst voor samen met architecten. We vragen je geen geld en beloven geen termijnen. We nemen contact op zodra de dienst in jouw regio beschikbaar is.",
  },

  formTitle: { ro: "Intră pe lista de așteptare", en: "Join the waiting list", nl: "Schrijf je in op de wachtlijst" },
  formText: {
    ro: "Câteva date despre anexă ne ajută să te sunăm pregătiți.",
    en: "A few details about the annex help us call you prepared.",
    nl: "Een paar gegevens over het bijgebouw helpen ons goed voorbereid te bellen.",
  },
  email: { ro: "E-mail", en: "Email", nl: "E-mail" },
  phone: { ro: "Telefon", en: "Phone", nl: "Telefoon" },
  contactHint: {
    ro: "Completează cel puțin unul: e-mail sau telefon.",
    en: "Fill in at least one: email or phone.",
    nl: "Vul er minstens één in: e-mail of telefoon.",
  },
  contactMissing: {
    ro: "Lasă-ne un e-mail sau un număr de telefon, ca să te putem contacta.",
    en: "Leave us an email or a phone number so we can contact you.",
    nl: "Laat een e-mailadres of telefoonnummer achter, zodat we contact kunnen opnemen.",
  },
  county: { ro: "Județ", en: "County", nl: "District (județ)" },
  countyPick: { ro: "Alege județul", en: "Choose the county", nl: "Kies het district" },
  area: { ro: "Suprafață aproximativă (m²)", en: "Approximate area (m²)", nl: "Geschatte oppervlakte (m²)" },
  kind: { ro: "Ce este anexa", en: "What the annex is", nl: "Wat het bijgebouw is" },
  kinds: {
    kitchen: { ro: "Bucătărie de vară", en: "Summer kitchen", nl: "Zomerkeuken" },
    storage: { ro: "Magazie", en: "Storage shed", nl: "Schuur / berging" },
    garage: { ro: "Garaj", en: "Garage", nl: "Garage" },
    gazebo: { ro: "Foișor", en: "Gazebo", nl: "Prieel" },
    workshop: { ro: "Atelier", en: "Workshop", nl: "Werkplaats" },
    room: { ro: "Cameră de oaspeți", en: "Guest room", nl: "Logeerkamer" },
    other: { ro: "Altceva", en: "Something else", nl: "Iets anders" },
  } satisfies Record<AnnexKind, T>,
  cadastral: { ro: "Număr cadastral (opțional)", en: "Cadastral number (optional)", nl: "Kadastraal nummer (optioneel)" },
  cadastralHint: {
    ro: "Îl găsești în extrasul de carte funciară. Dacă nu îl ai la îndemână, lasă gol.",
    en: "You find it in the land register extract. Leave it empty if you do not have it at hand.",
    nl: "Je vindt het in het uittreksel uit het kadaster. Laat leeg als je het niet bij de hand hebt.",
  },
  notes: { ro: "Altceva ce vrei să știm (opțional)", en: "Anything else we should know (optional)", nl: "Nog iets wat we moeten weten (optioneel)" },
  send: { ro: "Intră pe listă", en: "Join the list", nl: "Schrijf je in" },
  sentTitle: { ro: "Ești pe listă.", en: "You are on the list.", nl: "Je staat op de lijst." },
  sentText: {
    ro: "Mulțumim. Te contactăm când serviciul e disponibil în zona ta.",
    en: "Thank you. We will contact you when the service is available in your area.",
    nl: "Bedankt. We nemen contact op zodra de dienst in jouw regio beschikbaar is.",
  },

  /** Link from the annex calculator (and anywhere else annexes are discussed). */
  linkText: {
    ro: "Anexa e deja construită, fără acte? Intră pe lista de regularizare",
    en: "Annex already built, without papers? Join the regularization list",
    nl: "Bijgebouw al gebouwd, zonder papieren? Schrijf je in voor de regularisatielijst",
  },
} as const;

/** Labels of the message the team reads: always Romanian, whatever the visitor's language. */
export const TEAM_LABELS_RO = {
  tag: "[Regularizare]",
  county: "Județ",
  area: "Suprafață aprox.",
  kind: "Anexa",
  cadastral: "Nr. cadastral",
  notes: "Mesaj",
} as const;
