/** 6.05 — texts of the contact, quote, newsletter and feedback forms (RO + EN + NL). */
import type { Locale } from "@/i18n/config";
import type { LeadTopic } from "./schema";

type T = Record<Locale, string>;

export const LEADS_UI = {
  metaTitle: { ro: "Contact", en: "Contact", nl: "Contact" },
  metaDescription: {
    ro: "Scrie echipei ModulCA despre anexa ta, preț sau autorizare. Răspundem în 24 de ore lucrătoare.",
    en: "Write to the ModulCA team about your garden building, price or permit. We reply within 24 working hours.",
    nl: "Schrijf het ModulCA-team over je bijgebouw, prijs of vergunning. We antwoorden binnen 24 werkuren.",
  },
  title: { ro: "Scrie-ne", en: "Write to us", nl: "Schrijf ons" },
  intro: {
    ro: "Spune-ne ce vrei să construiești, unde și ce nu îți este clar.",
    en: "Tell us what you want to build, where, and what is not clear to you.",
    nl: "Vertel ons wat je wilt bouwen, waar, en wat nog niet duidelijk is.",
  },
  replyTime: {
    ro: "Răspundem în 24 de ore lucrătoare (luni–vineri).",
    en: "We reply within 24 working hours (Monday–Friday).",
    nl: "We antwoorden binnen 24 werkuren (maandag–vrijdag).",
  },
  directEmail: { ro: "Sau direct pe e-mail:", en: "Or directly by email:", nl: "Of rechtstreeks per e-mail:" },

  name: { ro: "Nume", en: "Name", nl: "Naam" },
  email: { ro: "E-mail", en: "Email", nl: "E-mail" },
  phone: { ro: "Telefon (opțional)", en: "Phone (optional)", nl: "Telefoon (optioneel)" },
  topic: { ro: "Subiect", en: "Topic", nl: "Onderwerp" },
  message: { ro: "Mesaj", en: "Message", nl: "Bericht" },
  send: { ro: "Trimite mesajul", en: "Send message", nl: "Bericht versturen" },
  sending: { ro: "Se trimite…", en: "Sending…", nl: "Versturen…" },
  sentTitle: { ro: "Am primit mesajul.", en: "We received your message.", nl: "We hebben je bericht ontvangen." },
  privacyNote: {
    ro: "Folosim datele doar ca să îți răspundem. Nu le dăm producătorilor. Detalii în",
    en: "We use your details only to reply to you. We do not pass them to producers. Details in the",
    nl: "We gebruiken je gegevens alleen om je te antwoorden. We geven ze niet door aan producenten. Meer in het",
  },
  privacyLink: { ro: "Politica de confidențialitate", en: "Privacy Policy", nl: "privacybeleid" },

  errInvalid: {
    ro: "Verifică adresa de e-mail și câmpurile obligatorii.",
    en: "Check the email address and the required fields.",
    nl: "Controleer het e-mailadres en de verplichte velden.",
  },
  errLimit: {
    ro: "Prea multe mesaje într-un timp scurt. Încearcă mai târziu sau scrie-ne la",
    en: "Too many messages in a short time. Try later or write to us at",
    nl: "Te veel berichten in korte tijd. Probeer het later of mail ons op",
  },
  errSend: {
    ro: "Mesajul nu a putut fi trimis. Textul tău a rămas aici. Scrie-ne la",
    en: "The message could not be sent. Your text is still here. Write to us at",
    nl: "Het bericht kon niet worden verstuurd. Je tekst staat hier nog. Mail ons op",
  },

  quoteTitle: { ro: "Vreau ofertă", en: "Request a quote", nl: "Offerte aanvragen" },
  quoteText: {
    ro: "Trimite-ne proiectul tău și revenim cu o ofertă sau cu întrebări.",
    en: "Send us your project and we come back with a quote or with questions.",
    nl: "Stuur ons je project en we komen terug met een offerte of met vragen.",
  },
  quoteMessage: {
    ro: "Localitatea, când vrei să începi, întrebări (opțional)",
    en: "Place, when you want to start, questions (optional)",
    nl: "Plaats, wanneer je wilt beginnen, vragen (optioneel)",
  },
  quoteSend: { ro: "Trimite cererea", en: "Send request", nl: "Aanvraag versturen" },
  quoteSent: { ro: "Am primit cererea de ofertă.", en: "We received your quote request.", nl: "We hebben je offerteaanvraag ontvangen." },
  consultTitle: { ro: "Vreau să discutăm", en: "Ask for a call", nl: "Een gesprek aanvragen" },
  consultText: {
    ro: "Spune-ne când te putem contacta și ce vrei să lămurim.",
    en: "Tell us when we can reach you and what you want to clear up.",
    nl: "Vertel ons wanneer we je kunnen bereiken en wat je wilt bespreken.",
  },
  consultMessage: { ro: "Când și despre ce (opțional)", en: "When and about what (optional)", nl: "Wanneer en waarover (optioneel)" },
  consultSent: { ro: "Am primit cererea.", en: "We received your request.", nl: "We hebben je aanvraag ontvangen." },
  noProject: {
    ro: "Adaugă cel puțin un modul în proiect ca să ne trimiți cererea.",
    en: "Add at least one module to the project to send us a request.",
    nl: "Voeg minstens één module toe aan het project om ons een aanvraag te sturen.",
  },
  included: { ro: "Trimitem împreună cu cererea:", en: "Sent with your request:", nl: "Wordt met je aanvraag meegestuurd:" },
  sumType: { ro: "Tip", en: "Type", nl: "Type" },
  sumSize: { ro: "Mărime", en: "Size", nl: "Grootte" },
  sumPrice: { ro: "Estimare în platformă", en: "Estimate in the platform", nl: "Schatting in het platform" },
  sumRoute: { ro: "Ruta probabilă de autorizare", en: "Probable permit route", nl: "Waarschijnlijke vergunningsroute" },
  modules: { ro: "module", en: "modules", nl: "modules" },
  module: { ro: "modul", en: "module", nl: "module" },
  close: { ro: "Închide", en: "Close", nl: "Sluiten" },

  newsTitle: { ro: "Noutăți pe e-mail", en: "News by email", nl: "Nieuws per e-mail" },
  newsText: {
    ro: "Cel mult două mesaje pe lună: modele noi, reguli de autorizare, lansarea.",
    en: "At most two messages a month: new models, permit rules, the launch.",
    nl: "Hooguit twee berichten per maand: nieuwe modellen, vergunningsregels, de lancering.",
  },
  /** The consent itself. Changing it → bump CONSENT_VERSION in schema.ts. */
  newsConsent: {
    ro: "Sunt de acord să primesc noutăți ModulCA pe e-mail, cel mult de două ori pe lună. Mă pot dezabona oricând.",
    en: "I agree to receive ModulCA news by email, at most twice a month. I can unsubscribe at any time.",
    nl: "Ik ga akkoord met ModulCA-nieuws per e-mail, hooguit twee keer per maand. Ik kan me altijd afmelden.",
  },
  newsSend: { ro: "Mă abonez", en: "Subscribe", nl: "Aanmelden" },
  newsSent: {
    ro: "Verifică e-mailul: dacă adresa nu este deja abonată, ai primit un link de confirmare.",
    en: "Check your email: if the address is not subscribed yet, you received a confirmation link.",
    nl: "Controleer je e-mail: als het adres nog niet is aangemeld, heb je een bevestigingslink ontvangen.",
  },
  newsManual: {
    ro: "Am notat cererea. Îți scriem ca să confirmi abonarea.",
    en: "We noted your request. We will write to you to confirm the subscription.",
    nl: "We hebben je aanvraag genoteerd. We mailen je om de aanmelding te bevestigen.",
  },
  newsNotSent: {
    ro: "Abonarea la noutăți nu a reușit. Încearcă din nou pe pagina Contact.",
    en: "The news subscription did not work. Try again on the Contact page.",
    nl: "De aanmelding voor nieuws is niet gelukt. Probeer het opnieuw op de contactpagina.",
  },
  confirmTitle: { ro: "Confirmă abonarea", en: "Confirm your subscription", nl: "Bevestig je aanmelding" },
  confirmCta: { ro: "Confirm abonarea", en: "Confirm subscription", nl: "Aanmelding bevestigen" },
  confirmed: { ro: "Gata, abonarea este confirmată.", en: "Done, your subscription is confirmed.", nl: "Klaar, je aanmelding is bevestigd." },
  unsubTitle: { ro: "Dezabonare", en: "Unsubscribe", nl: "Afmelden" },
  unsubText: {
    ro: "Apasă butonul și îți ștergem adresa din lista de noutăți.",
    en: "Press the button and we will delete your address from the news list.",
    nl: "Druk op de knop en we verwijderen je adres van de nieuwslijst.",
  },
  unsubCta: { ro: "Mă dezabonez", en: "Unsubscribe", nl: "Afmelden" },
  unsubscribed: { ro: "Gata, adresa ta a fost ștearsă din listă.", en: "Done, your address was deleted from the list.", nl: "Klaar, je adres is van de lijst verwijderd." },
  linkExpired: {
    ro: "Linkul nu mai este valabil. Abonează-te din nou pe pagina",
    en: "The link is no longer valid. Subscribe again on the page",
    nl: "De link is niet meer geldig. Meld je opnieuw aan op de pagina",
  },
  tokenError: { ro: "Nu a mers acum. Încearcă din nou sau scrie-ne la", en: "It did not work now. Try again or write to us at", nl: "Het lukte nu niet. Probeer het opnieuw of mail ons op" },

  fbOpen: { ro: "Spune-ne ce nu merge", en: "Tell us what went wrong", nl: "Vertel ons wat er misging" },
  fbShort: { ro: "Feedback", en: "Feedback", nl: "Feedback" },
  fbMessage: { ro: "Ce nu a mers sau ce nu a fost clar?", en: "What went wrong or was not clear?", nl: "Wat ging er mis of was niet duidelijk?" },
  fbEmail: { ro: "E-mail, dacă vrei răspuns (opțional)", en: "Email, if you want a reply (optional)", nl: "E-mail, als je antwoord wilt (optioneel)" },
  fbPage: { ro: "Trimitem și pagina:", en: "We also send the page:", nl: "We sturen ook de pagina mee:" },
  fbSend: { ro: "Trimite", en: "Send", nl: "Versturen" },
  fbSent: { ro: "Mulțumim, am primit.", en: "Thank you, we received it.", nl: "Bedankt, we hebben het ontvangen." },
} satisfies Record<string, T>;

export const TOPIC_UI: Record<LeadTopic, T> = {
  annex: { ro: "O anexă în grădină", en: "A garden building", nl: "Een bijgebouw in de tuin" },
  price: { ro: "Preț sau ofertă", en: "Price or quote", nl: "Prijs of offerte" },
  permit: { ro: "Autorizare", en: "Permits", nl: "Vergunningen" },
  technical: { ro: "O problemă în platformă", en: "A problem in the platform", nl: "Een probleem in het platform" },
  partner: { ro: "Colaborare", en: "Working together", nl: "Samenwerken" },
  other: { ro: "Altceva", en: "Something else", nl: "Iets anders" },
};

export const ROUTE_UI: Record<"ac" | "notification" | "none" | "unknown", T> = {
  none: { ro: "Fără formalități", en: "No formalities", nl: "Geen formaliteiten" },
  notification: { ro: "Notificare", en: "Notification", nl: "Melding" },
  ac: { ro: "Autorizație de construire", en: "Building permit", nl: "Bouwvergunning" },
  unknown: { ro: "Încă nestabilită", en: "Not settled yet", nl: "Nog niet bepaald" },
};
