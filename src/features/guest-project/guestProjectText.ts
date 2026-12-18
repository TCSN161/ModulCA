/** Texts of the visitor project (RO / EN / NL). */
import type { LocalText } from "@/features/design/rules/types";

export const GUEST_TEXT = {
  title: { ro: "Păstrează anexa", en: "Keep your annex", nl: "Bewaar je bijgebouw" },
  ask: {
    ro: "Fă-ți un cont gratuit ca să păstrezi anexa și să o deschizi de pe orice telefon.",
    en: "Create a free account to keep your annex and open it on any phone.",
    nl: "Maak een gratis account om je bijgebouw te bewaren en op elke telefoon te openen.",
  },
  onlyHere: {
    ro: "Fără cont, anexa rămâne doar în acest browser. Dacă ștergi datele browserului, se pierde.",
    en: "Without an account, the annex stays only in this browser. If you clear the browser data, it is lost.",
    nl: "Zonder account blijft het bijgebouw alleen in deze browser. Als je de browsergegevens wist, is het weg.",
  },
  create: { ro: "Creează cont", en: "Create account", nl: "Account maken" },
  signIn: { ro: "Am deja cont", en: "I have an account", nl: "Ik heb al een account" },
  without: { ro: "Continuă fără cont", en: "Continue without an account", nl: "Verder zonder account" },
  savedHere: { ro: "Salvat doar în acest browser.", en: "Saved only in this browser.", nl: "Alleen in deze browser opgeslagen." },
  headerNote: { ro: "Doar în acest browser", en: "Only in this browser", nl: "Alleen in deze browser" },
  headerSave: { ro: "Salvează", en: "Save", nl: "Opslaan" },
  entryNote: {
    ro: "Nu ai nevoie de cont ca să începi. Fără cont, anexa rămâne doar în acest browser.",
    en: "You do not need an account to start. Without one, the annex stays only in this browser.",
    nl: "Je hebt geen account nodig om te beginnen. Zonder account blijft het bijgebouw alleen in deze browser.",
  },
  resume: { ro: "Continuă anexa începută", en: "Continue the annex you started", nl: "Ga verder met je bijgebouw" },
  close: { ro: "Închide", en: "Close", nl: "Sluiten" },

  found: {
    ro: "În acest browser e o anexă începută fără cont. O păstrezi în contul tău?",
    en: "This browser has an annex started without an account. Keep it in your account?",
    nl: "In deze browser staat een bijgebouw dat zonder account is begonnen. Wil je het in je account bewaren?",
  },
  keep: { ro: "Da, păstreaz-o", en: "Yes, keep it", nl: "Ja, bewaren" },
  notNow: { ro: "Nu acum", en: "Not now", nl: "Niet nu" },
  saving: { ro: "Îți salvăm anexa în cont…", en: "Saving your annex to your account…", nl: "Je bijgebouw wordt in je account opgeslagen…" },
  limit: {
    ro: "Contul tău are deja {n} proiecte active, cât permite planul. Anexa nu s-a pierdut: rămâne în acest browser. Șterge un proiect sau schimbă planul, apoi încearcă din nou.",
    en: "Your account already has {n} active projects, the most your plan allows. Your annex is not lost: it stays in this browser. Delete a project or change your plan, then try again.",
    nl: "Je account heeft al {n} actieve projecten, het maximum van je plan. Je bijgebouw is niet weg: het blijft in deze browser. Verwijder een project of wijzig je plan en probeer het opnieuw.",
  },
  failed: {
    ro: "Nu am putut salva anexa în cont. Nu s-a pierdut: rămâne în acest browser. Încearcă din nou.",
    en: "We could not save the annex to your account. It is not lost: it stays in this browser. Please try again.",
    nl: "We konden het bijgebouw niet in je account opslaan. Het is niet weg: het blijft in deze browser. Probeer het opnieuw.",
  },
  retry: { ro: "Încearcă din nou", en: "Try again", nl: "Opnieuw proberen" },
  myProjects: { ro: "Proiectele mele", en: "My projects", nl: "Mijn projecten" },
  backToAnnex: { ro: "Înapoi la anexă", en: "Back to the annex", nl: "Terug naar het bijgebouw" },

  checkEmail: {
    ro: "Ți-am trimis un email. Deschide linkul din el ca să confirmi contul.",
    en: "We sent you an email. Open the link in it to confirm your account.",
    nl: "We hebben je een e-mail gestuurd. Open de link om je account te bevestigen.",
  },
  checkEmailSameBrowser: {
    ro: "Deschide linkul pe acest dispozitiv, în același browser: anexa ta e aici. Dacă îl deschizi în altă parte, intră apoi în cont din acest browser.",
    en: "Open the link on this device, in the same browser: your annex is here. If you open it elsewhere, then sign in from this browser.",
    nl: "Open de link op dit apparaat, in dezelfde browser: je bijgebouw staat hier. Open je hem ergens anders, log dan daarna in via deze browser.",
  },
} satisfies Record<string, LocalText>;
