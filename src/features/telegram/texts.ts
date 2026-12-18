/**
 * Telegram pilot bot (17 Dec 2026) — every text the bot sends itself, in RO + EN + NL.
 * The AI answers are written by the consultant in the language of the user's message.
 */
import type { Locale } from "@/i18n/config";

export interface BotTexts {
  welcome: string;
  help: string;
  offerAsk: string;
  offerNeedPhone: string;
  offerThanks: string;
  offerFailed: string;
  offerLimit: string;
  limitChat: string;
  limitAll: string;
  textOnly: string;
  busy: string;
}

const SITE = "https://www.modulca.eu";
const MAIL = "contact@modulca.eu";

export const BOT_TEXTS: Record<Locale, BotTexts> = {
  ro: {
    welcome:
      "Bună! Sunt asistentul ModulCA pentru case și anexe modulare din lemn (module de 3 × 3 m).\n\n" +
      "Scrie-mi o întrebare: dimensiuni, autorizare, prețuri orientative, materiale.\n" +
      "Vrei o ofertă? Trimite /oferta și te sună un om din echipă.\n\n" +
      `Proiectezi singur pe ${SITE}`,
    help: "Scrie o întrebare despre casa sau anexa ta. /oferta: lași numele și telefonul și te sunăm.",
    offerAsk:
      "Ca să te sunăm, răspunde la acest mesaj cu numele și telefonul tău (de ex.: Ion Popescu, 0722 123 456). " +
      "Le folosim doar ca să te contactăm pentru ofertă.",
    offerNeedPhone: "Nu am găsit un număr de telefon. Răspunde la acest mesaj cu numele și telefonul (de ex.: Ion Popescu, 0722 123 456).",
    offerThanks: "Mulțumim! Am primit cererea. Te sunăm în cel mult 24 de ore lucrătoare.",
    offerFailed: `Nu am putut trimite cererea acum. Scrie-ne la ${MAIL} sau încearcă mai târziu.`,
    offerLimit: "Ai trimis deja cererea azi. Te sunăm noi.",
    limitChat: `Ai ajuns la limita de mesaje pentru azi. Revino mâine sau continuă pe ${SITE}`,
    limitAll: `Asistentul este foarte ocupat azi. Încearcă mâine sau scrie-ne la ${MAIL}.`,
    textOnly: "Deocamdată înțeleg doar mesaje scrise. Scrie-mi întrebarea ta.",
    busy: `Nu pot răspunde acum. Încearcă din nou peste câteva minute sau scrie-ne la ${MAIL}.`,
  },
  en: {
    welcome:
      "Hi! I'm the ModulCA assistant for modular timber homes and garden annexes (3 × 3 m modules).\n\n" +
      "Ask me anything: sizes, permits, rough prices, materials.\n" +
      "Want a quote? Send /oferta and someone from our team will call you.\n\n" +
      `Design it yourself at ${SITE}`,
    help: "Ask a question about your home or annex. /oferta: leave your name and phone and we call you.",
    offerAsk:
      "So we can call you, reply to this message with your name and phone number (e.g. John Smith, +40 722 123 456). " +
      "We use them only to contact you about the quote.",
    offerNeedPhone: "I couldn't find a phone number. Reply to this message with your name and phone (e.g. John Smith, +40 722 123 456).",
    offerThanks: "Thank you! We got your request and will call you within 24 working hours.",
    offerFailed: `We couldn't send your request right now. Write to us at ${MAIL} or try again later.`,
    offerLimit: "You already sent a request today. We will call you.",
    limitChat: `You reached today's message limit. Come back tomorrow or continue at ${SITE}`,
    limitAll: `The assistant is very busy today. Try tomorrow or write to us at ${MAIL}.`,
    textOnly: "For now I only understand text messages. Please type your question.",
    busy: `I can't answer right now. Try again in a few minutes or write to us at ${MAIL}.`,
  },
  nl: {
    welcome:
      "Hallo! Ik ben de ModulCA-assistent voor modulaire houten woningen en tuinbijgebouwen (modules van 3 × 3 m).\n\n" +
      "Stel je vraag: afmetingen, vergunningen, richtprijzen, materialen.\n" +
      "Een offerte? Stuur /oferta en iemand van ons team belt je.\n\n" +
      `Zelf ontwerpen op ${SITE}`,
    help: "Stel een vraag over je woning of bijgebouw. /oferta: laat je naam en telefoon achter en wij bellen je.",
    offerAsk:
      "Zodat we je kunnen bellen: beantwoord dit bericht met je naam en telefoonnummer (bijv. Jan Jansen, +31 6 12345678). " +
      "We gebruiken ze alleen om je over de offerte te bellen.",
    offerNeedPhone: "Ik vond geen telefoonnummer. Beantwoord dit bericht met je naam en telefoon (bijv. Jan Jansen, +31 6 12345678).",
    offerThanks: "Bedankt! We hebben je aanvraag ontvangen en bellen je binnen 24 werkuren.",
    offerFailed: `We konden je aanvraag nu niet versturen. Mail ons op ${MAIL} of probeer het later.`,
    offerLimit: "Je hebt vandaag al een aanvraag gestuurd. Wij bellen je.",
    limitChat: `Je hebt de berichtenlimiet van vandaag bereikt. Kom morgen terug of ga verder op ${SITE}`,
    limitAll: `De assistent is vandaag erg druk. Probeer het morgen of mail ons op ${MAIL}.`,
    textOnly: "Voorlopig begrijp ik alleen tekstberichten. Typ je vraag.",
    busy: `Ik kan nu niet antwoorden. Probeer het over een paar minuten opnieuw of mail ons op ${MAIL}.`,
  },
};

/** The /oferta prompts in every language: a reply to one of them is the name + phone. */
export const OFFER_PROMPTS = Object.values(BOT_TEXTS).flatMap((t) => [t.offerAsk, t.offerNeedPhone]);

const RO_HINT = /[ăâîșşțţ]|\b(și|sau|cât|cum|ce|este|pentru|vreau|casă|casa|anexă|anexa|autorizați[ae]|preț|pret|bună|buna|salut)\b/i;
const NL_HINT = /\b(ik|een|het|wat|hoe|kost|woning|vergunning|tuin|bijgebouw|hallo|goedendag|graag|zijn|niet|ook)\b/i;

/** Language of the message (RO / NL hints), else the Telegram app language, else RO. */
export function detectLocale(text: string, languageCode?: string): Locale {
  if (text && RO_HINT.test(text)) return "ro";
  if (text && NL_HINT.test(text)) return "nl";
  const code = (languageCode || "").slice(0, 2).toLowerCase();
  if (code === "ro" || code === "nl" || code === "en") return code;
  return "ro";
}
