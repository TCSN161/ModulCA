/**
 * 10.xx — texts of /design-offices, the offer for small design offices (RO + EN + NL).
 * Public text: only features that exist in the app. Prices and limits come from ACCOUNT_TIERS, never from here.
 */
import type { Locale } from "@/i18n/config";

type T = Record<Locale, string>;

export const OFFICES_UI = {
  metaTitle: {
    ro: "Pentru birouri de proiectare",
    en: "For design offices",
    nl: "Voor ontwerpbureaus",
  },
  metaDescription: {
    ro: "Configurare 3D, imagini AI și planșe de lucru pentru clienții biroului tău, pe planurile Arhitect și Constructor.",
    en: "3D configuration, AI images and working drawings for your office's clients, on the Architect and Constructor plans.",
    nl: "3D-configuratie, AI-beelden en werktekeningen voor de klanten van je bureau, met de abonnementen Architect en Constructor.",
  },
  kicker: { ro: "Pentru profesioniști", en: "For professionals", nl: "Voor professionals" },
  title: {
    ro: "ModulCA pentru birouri de proiectare",
    en: "ModulCA for design offices",
    nl: "ModulCA voor ontwerpbureaus",
  },
  intro: {
    ro: "Ești inginer sau ai un birou mic de arhitectură? Lucrează cu ModulCA pentru clienții tăi: configurare 3D, imagini AI și planșe de lucru pentru dosar, într-un singur loc.",
    en: "Are you an engineer or a small architecture office? Use ModulCA for your clients: 3D configuration, AI images and working drawings for the permit file, in one place.",
    nl: "Ben je ingenieur of heb je een klein architectenbureau? Gebruik ModulCA voor je klanten: 3D-configuratie, AI-beelden en werktekeningen voor het vergunningsdossier, op één plek.",
  },
  ctaForm: { ro: "Scrie-ne", en: "Write to us", nl: "Schrijf ons" },
  ctaPricing: { ro: "Vezi prețurile", en: "See the prices", nl: "Bekijk de prijzen" },

  whatTitle: { ro: "Ce primești", en: "What you get", nl: "Wat je krijgt" },
  what: [
    {
      title: { ro: "Configurare 3D", en: "3D configuration", nl: "3D-configuratie" },
      text: {
        ro: "Așezi modulele pe teren, alegi materiale și mobilier. Clientul vede casa în 3D, cu structura din lemn, și o poate parcurge.",
        en: "Place the modules on the plot, choose materials and furniture. Your client sees the house in 3D, with its timber structure, and can walk through it.",
        nl: "Plaats de modules op het perceel, kies materialen en meubels. Je klant ziet het huis in 3D, met de houten draagstructuur, en kan erdoor wandelen.",
      },
    },
    {
      title: { ro: "Imagini AI", en: "AI images", nl: "AI-beelden" },
      text: {
        ro: "Imagini ale casei, pornind de la modelul 3D, în rezoluție mare. Le salvezi și le descarci la mărime completă.",
        en: "Images of the house, made from the 3D model, in high resolution. Save them and download them at full size.",
        nl: "Beelden van het huis, gemaakt vanuit het 3D-model, in hoge resolutie. Bewaar ze en download ze op volle grootte.",
      },
    },
    {
      title: { ro: "Planșe de lucru", en: "Working drawings", nl: "Werktekeningen" },
      text: {
        ro: "Plan, secțiuni, fațade, detaliu de perete, fundație și instalații. Le exporți în PDF și le folosești la dosar.",
        en: "Floor plan, sections, elevations, wall detail, foundation and services. Export them as PDF and use them for the permit file.",
        nl: "Plattegrond, doorsneden, gevels, wanddetail, fundering en installaties. Exporteer ze als pdf en gebruik ze voor het dossier.",
      },
    },
    {
      title: { ro: "Prezentare pentru client", en: "Client presentation", nl: "Presentatie voor de klant" },
      text: {
        ro: "O prezentare PDF a proiectului și un link pe care îl trimiți clientului.",
        en: "A PDF presentation of the project and a link you send to your client.",
        nl: "Een pdf-presentatie van het project en een link die je naar je klant stuurt.",
      },
    },
    {
      title: { ro: "Spațiu de lucru pe proiect", en: "Project workspace", nl: "Werkruimte per project" },
      text: {
        ro: "Cerințele clientului, etape, onorarii, modificări și note, pentru fiecare proiect.",
        en: "Client brief, phases, fees, change orders and notes, for every project.",
        nl: "Wensen van de klant, fasen, honoraria, wijzigingen en notities, per project.",
      },
    },
  ] satisfies { title: T; text: T }[],

  signTitle: { ro: "Semnătura rămâne a ta", en: "The signature stays yours", nl: "De handtekening blijft van jou" },
  signText: {
    ro: "ModulCA nu înlocuiește proiectantul. Te ajută cu munca de pregătire: model 3D, imagini și planșe de lucru. Verificarea, proiectul tehnic și semnătura rămân ale tale.",
    en: "ModulCA does not replace the designer. It helps with the preparation work: 3D model, images and working drawings. Checking, the technical design and the signature stay yours.",
    nl: "ModulCA vervangt de ontwerper niet. Het helpt bij het voorbereidende werk: 3D-model, beelden en werktekeningen. Controle, het technisch ontwerp en de handtekening blijven van jou.",
  },

  plansTitle: { ro: "Planurile potrivite", en: "The right plans", nl: "De juiste abonnementen" },
  perMonth: { ro: "/lună", en: "/month", nl: "/maand" },
  architectFor: {
    ro: "Pentru un birou cu câțiva clienți pe lună.",
    en: "For an office with a few clients a month.",
    nl: "Voor een bureau met een paar klanten per maand.",
  },
  constructorFor: {
    ro: "Pentru un birou cu mulți clienți și proiecte mari.",
    en: "For an office with many clients and large projects.",
    nl: "Voor een bureau met veel klanten en grote projecten.",
  },
  modules: { ro: "module pe proiect", en: "modules per project", nl: "modules per project" },
  images: { ro: "imagini AI pe lună", en: "AI images a month", nl: "AI-beelden per maand" },
  unlimited: { ro: "nelimitat", en: "unlimited", nl: "onbeperkt" },
  projectsUnlimited: { ro: "Proiecte nelimitate", en: "Unlimited projects", nl: "Onbeperkt projecten" },
  plansMore: {
    ro: "Toate detaliile sunt pe pagina de prețuri.",
    en: "All details are on the pricing page.",
    nl: "Alle details staan op de prijspagina.",
  },

  formTitle: { ro: "Hai să vorbim", en: "Let's talk", nl: "Laten we praten" },
  formText: {
    ro: "Spune-ne pe scurt ce proiecte faci. Îți răspundem în 24 de ore lucrătoare.",
    en: "Tell us briefly what projects you do. We reply within 24 working hours.",
    nl: "Vertel ons kort welke projecten je doet. We antwoorden binnen 24 werkuren.",
  },
  office: { ro: "Biroul (opțional)", en: "Office (optional)", nl: "Bureau (optioneel)" },
  plan: { ro: "Planul care te interesează", en: "Plan you are interested in", nl: "Abonnement dat je interesseert" },
  planUnsure: { ro: "Încă nu știu", en: "Not sure yet", nl: "Weet ik nog niet" },
  messagePlaceholder: {
    ro: "De exemplu: facem 3–4 case pe an și vrem imagini și planșe mai repede.",
    en: "For example: we do 3–4 houses a year and want images and drawings faster.",
    nl: "Bijvoorbeeld: we doen 3–4 huizen per jaar en willen sneller beelden en tekeningen.",
  },
  /** First line of the message the team receives: tells it apart from other "Working together" mails. */
  leadTag: { ro: "[Birouri de proiectare]", en: "[Design offices]", nl: "[Ontwerpbureaus]" },
} as const;
