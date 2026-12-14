/** Texts of the style quiz, its result and its PDF (RO + EN + NL). The saved profile keeps ids and English names. */
import type { Locale } from "@/i18n/config";
import type { StyleId } from "@/knowledge/14-quiz/scoring/style-mapping";
import type { LayoutShape } from "@/knowledge/14-quiz/scoring/module-estimator";
import type { Text } from "./questions";

const t = (ro: string, en: string, nl: string): Text => ({ ro, en, nl });

export const QUIZ_UI = {
  metaTitle: t("Testul de stil pentru casa ta", "Architectural Profile Quiz", "Stijltest voor je huis"),
  metaDescription: t(
    "Află ce stil ți se potrivește, câte module ți-ar trebui și ce materiale să alegi. Un test în 5 părți, cu recomandări pentru casa ta modulară.",
    "Discover your architectural style, optimal home layout, and material preferences. Take the 5-section quiz to get a personalized modular home recommendation.",
    "Ontdek welke stijl bij je past, hoeveel modules je nodig hebt en welke materialen je kiest. Een test in 5 delen met advies voor je modulaire huis.",
  ),
  title: t("Testul de stil", "Architectural Profile Quiz", "Stijltest"),
  question: t("Întrebarea", "Question", "Vraag"),
  answered: t("răspunsuri", "answered", "beantwoord"),
  back: t("Înapoi", "Back", "Terug"),
  skip: t("Vezi rezultatul", "Skip to results", "Naar het resultaat"),
  keyHint: t("Poți răspunde și cu tastele 1–{n}. Săgeata stânga te duce înapoi.", "Tip: press 1-{n} to answer quickly, left arrow to go back.", "Tip: antwoord met de toetsen 1–{n}. Pijl naar links gaat terug."),

  resultTitle: t("Profilul tău", "Your Architectural Profile", "Jouw profiel"),
  basedOn: t("După cele {n} răspunsuri ale tale", "Based on your {n} answers", "Op basis van je {n} antwoorden"),
  primaryStyle: t("Stilul principal", "Primary Style", "Hoofdstijl"),
  influences: t("cu influențe:", "with influences from", "met invloeden van"),
  modules: t("Module", "Modules", "Modules"),
  gross: t("construiți", "gross", "bruto"),
  usable: t("utili", "usable", "bruikbaar"),
  layout: t("Forma", "Layout", "Vorm"),
  sustainability: t("Energie", "Sustainability", "Duurzaamheid"),
  passive: t("Spre casă pasivă", "Passive-level", "Richting passiefhuis"),
  standardPlus: t("Standard sau peste", "Standard+", "Standaard of beter"),
  nature: t("Natură", "Nature", "Natuur"),
  immersed: t("Foarte aproape", "Immersed", "Heel dichtbij"),
  balanced: t("Echilibrat", "Balanced", "In balans"),
  materials: t("Materiale recomandate", "Recommended Materials", "Aanbevolen materialen"),
  affinity: t("Cât ți se potrivește fiecare stil", "Style Affinity", "Hoe goed elke stijl past"),
  start: t("Începe proiectul", "Start Designing Your Home", "Begin met ontwerpen"),
  articles: t("Vezi articolele recomandate ({n})", "Explore {n} Recommended Articles", "Bekijk {n} aanbevolen artikelen"),
  retake: t("Refă testul", "Retake quiz", "Test opnieuw doen"),

  pdf: t("Descarcă PDF", "Download PDF", "PDF downloaden"),
  pdfBusy: t("Se pregătește PDF-ul…", "Preparing PDF…", "PDF wordt gemaakt…"),
  pdfFailed: t("Nu a mers. Încearcă din nou", "Download failed. Try again", "Mislukt. Probeer opnieuw"),
  generated: t("Făcut pe", "Generated", "Gemaakt op"),
  keyFigures: t("Pe scurt", "Key Metrics", "In het kort"),
  household: t("Persoane", "Household", "Personen"),
  budget: t("Nivel de buget", "Budget level", "Budgetniveau"),
  moduleEstimate: t("Câte module", "Module estimate", "Aantal modules"),
  moduleNote: t(
    "Un modul: 3,00 × 3,00 m (9 m² construiți, circa 7 m² utili)",
    "Each module: 3.00 × 3.00 m (9 m² gross, about 7 m² usable)",
    "Eén module: 3,00 × 3,00 m (9 m² bruto, circa 7 m² bruikbaar)",
  ),
  estimate: t(
    "Aceasta este o estimare. Pentru proiect, cere sfatul unui arhitect.",
    "This is an estimate. Consult a licensed architect for your project.",
    "Dit is een schatting. Vraag voor je project advies aan een architect.",
  ),
} satisfies Record<string, Text>;

export const STYLE_NAMES: Record<StyleId, Text> = {
  "modern-minimalist": t("Modern minimalist", "Modern Minimalist", "Modern minimalistisch"),
  "warm-organic": t("Cald și organic", "Warm Organic", "Warm organisch"),
  "scandinavian-functional": t("Scandinav funcțional", "Scandinavian Functional", "Scandinavisch functioneel"),
  "industrial-loft": t("Industrial loft", "Industrial Loft", "Industriële loft"),
  "traditional-romanian": t("Tradițional românesc", "Traditional Romanian", "Traditioneel Roemeens"),
  "biophilic-nature": t("Aproape de natură", "Biophilic Nature", "Dicht bij de natuur"),
  "eclectic-mixed": t("Eclectic", "Eclectic Mixed", "Eclectisch"),
};

export const LAYOUT_NAMES: Record<LayoutShape, Text> = {
  line: t("în linie", "line", "in lijn"),
  "L-shape": t("în L", "L-shape", "L-vorm"),
  "T-shape": t("în T", "T-shape", "T-vorm"),
  "U-shape": t("în U", "U-shape", "U-vorm"),
  courtyard: t("cu curte", "courtyard", "met binnenplaats"),
  compact: t("compactă", "compact", "compact"),
};

export const BUDGET_NAMES: Record<string, Text> = {
  economy: t("economic", "economy", "voordelig"),
  standard: t("standard", "standard", "standaard"),
  premium: t("premium", "premium", "premium"),
  luxury: t("lux", "luxury", "luxe"),
};

const MATERIALS: [en: string, ro: string, nl: string][] = [
  ["White-washed CLT", "CLT albit", "Witgekalkt CLT"], ["Concrete effect", "Efect de beton", "Betonlook"], ["Glass", "Sticlă", "Glas"],
  ["Matte metal", "Metal mat", "Mat metaal"], ["Light oak", "Stejar deschis", "Licht eiken"],
  ["Natural oak", "Stejar natural", "Naturel eiken"], ["Terracotta", "Teracotă", "Terracotta"], ["Linen", "In", "Linnen"],
  ["Rattan", "Ratan", "Rotan"], ["Stone", "Piatră", "Steen"],
  ["Birch plywood", "Placaj de mesteacăn", "Berkenmultiplex"], ["White paint", "Vopsea albă", "Witte verf"], ["Wool", "Lână", "Wol"],
  ["Light ash", "Frasin deschis", "Licht essen"], ["Ceramic", "Ceramică", "Keramiek"],
  ["Raw steel", "Oțel brut", "Ruw staal"], ["Exposed CLT", "CLT la vedere", "CLT in het zicht"], ["Concrete", "Beton", "Beton"],
  ["Brick effect", "Efect de cărămidă", "Baksteenlook"], ["Dark metal", "Metal închis", "Donker metaal"],
  ["Walnut wood", "Nuc", "Notenhout"], ["Painted wood", "Lemn vopsit", "Geschilderd hout"], ["Ceramic tile", "Plăci ceramice", "Keramische tegels"],
  ["Wrought iron", "Fier forjat", "Smeedijzer"], ["Wool textile", "Țesături de lână", "Wollen stoffen"],
  ["Living walls", "Pereți verzi", "Groene wanden"], ["Reclaimed wood", "Lemn recuperat", "Hergebruikt hout"], ["Cork", "Plută", "Kurk"],
  ["Bamboo", "Bambus", "Bamboe"], ["Natural stone", "Piatră naturală", "Natuursteen"],
  ["Mixed woods", "Mai multe esențe de lemn", "Verschillende houtsoorten"], ["Bold tiles", "Plăci în culori puternice", "Opvallende tegels"],
  ["Brass accents", "Accente de alamă", "Messing accenten"], ["Textured walls", "Pereți cu textură", "Wanden met structuur"],
  ["Colorful textiles", "Textile colorate", "Kleurrijke stoffen"],
];
/** Keyed by the English name in STYLE_MATERIALS. */
export const MATERIAL_NAMES: Record<string, Text> = Object.fromEntries(MATERIALS.map(([en, ro, nl]) => [en, t(ro, en, nl)]));

/** Name in the reader's language, or the saved value when it is not in the list. */
export const nameIn = (names: Record<string, Text>, key: string, lang: Locale): string => names[key]?.[lang] ?? key;
export const fill = (text: string, n: number): string => text.replace("{n}", String(n));
