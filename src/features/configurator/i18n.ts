/**
 * 5.37: own words of the one-screen configurator (RO / EN / NL). Names of uses,
 * views, height variants, route reasons and notes come from where they already
 * live (messages showcase / viewer3d / permitRoute, moduleHeight.ts).
 */
import type { LocalText } from "@/features/design/rules/types";
import { HEIGHT_TEXT, type HeightVariant } from "@/features/design/annex/moduleHeight";
import type { PermitRoute } from "@/features/design/permits/route";
import type { SITE_FLAGS, Simpler, Why } from "./route";

const t = (ro: string, en: string, nl: string): LocalText => ({ ro, en, nl });

export const UI = {
  title: t("Configurator de anexe", "Annex configurator", "Bijgebouw samenstellen"),
  description: t(
    "Alegi folosirea, mărimea și înălțimea. Vezi pe loc spațiul în 3D, prețul orientativ și traseul probabil de autorizare.",
    "Pick the use, size and height. See the space in 3D, the indicative price and the likely permit route at once.",
    "Kies gebruik, maat en hoogte. Zie meteen de ruimte in 3D, de richtprijs en de waarschijnlijke vergunningsroute.",
  ),
  draft: t("versiune de probă", "test version", "testversie"),
  groups: t("Alegerile tale", "Your choices", "Jouw keuzes"),
  use: t("Folosire", "Use", "Gebruik"),
  size: t("Mărime", "Size", "Maat"),
  height: t("Înălțime", "Height", "Hoogte"),
  site: t("Teren", "Plot", "Perceel"),
  layout: t("Schimbă mobilarea", "Change the furniture", "Andere inrichting"),
  oneModule: t("1 modul", "1 module", "1 module"),
  twoModules: t("2 module", "2 modules", "2 modules"),
  terrace: t("Terasă acoperită", "Covered terrace", "Overdekt terras"),
  terraceHint: t("un modul deschis, lângă", "one open module, alongside", "één open module, ernaast"),
  total: t("total", "total", "totaal"),
  clear: t("liber înăuntru", "clear inside", "vrij binnen"),
  recommended: HEIGHT_TEXT.recommended,
  siteMore: t("Mai multe despre teren", "More about the plot", "Meer over het perceel"),
  assume: t("Presupunem:", "We assume:", "We gaan uit van:"),
  price: t("Preț orientativ", "Indicative price", "Richtprijs"),
  route: t("Traseu probabil", "Likely route", "Waarschijnlijke route"),
  details: t("Detalii", "Details", "Details"),
  close: t("Închide", "Close", "Sluiten"),
  routeChanged: t("Alt traseu probabil", "New likely route", "Andere waarschijnlijke route"),
  simplerApply: t("Schimbă", "Change it", "Wijzig"),
  concept: t("Concept 3D, nu o construcție realizată", "3D concept, not a finished building", "3D-concept, geen gerealiseerd gebouw"),
  loading3d: t("Se încarcă modelul 3D…", "Loading the 3D model…", "3D-model wordt geladen…"),
  modelAlt: t("Model 3D", "3D model", "3D-model"),
  // price details
  modulesLine: t("Module, nivel standard", "Modules, standard level", "Modules, standaardniveau"),
  openings: t("Uși, geamuri, laturi deschise", "Doors, windows, open sides", "Deuren, ramen, open zijden"),
  shared: t("Reducere pentru laturi comune", "Discount for shared sides", "Korting voor gedeelde zijden"),
  fee: t("Onorariu de proiectare (8%)", "Design fee (8%)", "Ontwerpvergoeding (8%)"),
  sum: t("Total estimat", "Estimated total", "Geschat totaal"),
  covers: t("Ce acoperă", "What it covers", "Wat erin zit"),
  coversText: t(
    "Structura din lemn, izolația, acoperișul, ușile și geamurile din desen, finisajele de nivel standard și onorariul de proiectare.",
    "The timber structure, insulation, roof, the doors and windows drawn, standard-level finishes and the design fee.",
    "De houten constructie, isolatie, het dak, de getekende deuren en ramen, afwerking op standaardniveau en de ontwerpvergoeding.",
  ),
  notCovers: t("Se stabilesc separat", "Agreed separately", "Apart af te spreken"),
  notCoversText: t(
    "Mobilierul, pregătirea terenului, transportul și macaraua, montajul, racordurile, actele și taxele, TVA.",
    "Furniture, ground works, transport and crane, assembly on site, utility connections, paperwork and fees, VAT.",
    "Meubels, grondwerk, transport en kraan, montage, aansluitingen, papierwerk en leges, btw.",
  ),
  priceNote: t(
    "Estimare calculată de platformă, nu o ofertă. Prețul final îl dă producătorul. Înălțimea nu schimbă deocamdată estimarea.",
    "An estimate computed by the platform, not an offer. The manufacturer sets the final price. The height does not change the estimate for now.",
    "Een schatting van het platform, geen offerte. De fabrikant bepaalt de eindprijs. De hoogte verandert de schatting voorlopig niet.",
  ),
  wallNote: t(
    "Pereți izolați de 25 cm, U ≈ {u} W/(m²·K), valoare estimată.",
    "Insulated 25 cm walls, U ≈ {u} W/(m²·K), estimated value.",
    "Geïsoleerde wanden van 25 cm, U ≈ {u} W/(m²·K), geschatte waarde.",
  ),
  // route details
  whyTitle: t("De ce", "Why", "Waarom"),
  know: t("Bine de știut", "Good to know", "Goed om te weten"),
  routeNote: t(
    "Informație orientativă pentru România, nu consultanță juridică și nu o promisiune. Decide certificatul de urbanism.",
    "Orientation for Romania, not legal advice and not a promise. The urbanism certificate decides.",
    "Oriëntatie voor Roemenië, geen juridisch advies en geen belofte. Het stedenbouwkundig certificaat beslist.",
  ),
  sunkNote: t(
    "Modulul jos îngropat stă cu 15 cm sub teren, într-o cuvă de pietriș drenată. Terenul trebuie verificat înainte de comandă.",
    "The low sunk module sits 15 cm below ground in a drained gravel dish. The plot must be checked before ordering.",
    "De lage verzonken module ligt 15 cm onder het maaiveld in een gedraineerde grindbak. Het perceel moet vóór bestelling worden gecontroleerd.",
  ),
} satisfies Record<string, LocalText>;

/** Short route names for the bottom bar and the height buttons. */
export const ROUTE_SHORT: Record<PermitRoute, LocalText> = {
  none: t("Fără formalități", "No formalities", "Zonder formaliteiten"),
  notification: t("Notificare", "Notification", "Melding"),
  ac: t("Autorizație de construire", "Building permit", "Bouwvergunning"),
  unknown: t("De verificat", "To be checked", "Te controleren"),
};

/** {h} = height, {a} = built area (already formatted). */
export const WHY: Record<Why, LocalText> = {
  ok: t("sub 20 m², cel mult 2,50 m, fără fundație", "under 20 m², at most 2.50 m, no foundation", "onder 20 m², hoogstens 2,50 m, zonder fundering"),
  height: t("înălțimea {h} m trece de 2,50 m", "the height, {h} m, is over 2.50 m", "de hoogte, {h} m, is meer dan 2,50 m"),
  area: t("suprafața {a} m² trece de 20 m²", "the area, {a} m², is over 20 m²", "de oppervlakte, {a} m², is meer dan 20 m²"),
  foundation: t("are fundație", "it has a foundation", "er is een fundering"),
  notRural: t("terenul nu e în intravilanul unui sat", "the plot is not inside a village", "het perceel ligt niet binnen een dorp"),
  attached: t("lipită de casă, e o extindere", "joined to the house, it is an extension", "vast aan het huis is het een uitbreiding"),
  commercialUse: t("folosire comercială, nu anexă a casei", "commercial use, not an annex of the house", "commercieel gebruik, geen bijgebouw bij het huis"),
  protectedZone: t("zonă protejată", "protected zone", "beschermde zone"),
  metropolitanZone: t("sat dintr-o zonă metropolitană", "village in a metropolitan zone", "dorp in een grootstedelijk gebied"),
};

export const SETTING: Record<"rural-intravilan" | "urban" | "extravilan", LocalText> = {
  "rural-intravilan": t("Sat sau comună", "Village", "Dorp"),
  urban: t("Oraș", "Town or city", "Stad"),
  extravilan: t("În afara localității", "Outside the village limits", "Buiten de bebouwde kom"),
};

export const FLAG: Record<(typeof SITE_FLAGS)[number], LocalText> = {
  attached: t("Lipită de casă", "Joined to the house", "Vast aan het huis"),
  foundation: t("Cu fundație", "With a foundation", "Met fundering"),
  commercialUse: t("Folosire comercială sau închiriere", "Commercial use or rental", "Commercieel gebruik of verhuur"),
  protectedZone: t("Zonă protejată sau lângă un monument", "Protected zone or near a monument", "Beschermde zone of bij een monument"),
  metropolitanZone: t("Sat dintr-o zonă metropolitană", "Village in a metropolitan zone", "Dorp in een grootstedelijk gebied"),
};

/** What the start answers mean, in one line. */
export const ASSUMED: LocalText = t(
  "anexă lângă o casă, separată de ea, fără fundație, fără altă anexă pe teren.",
  "an annex next to a house, detached, without a foundation, no other annex on the plot.",
  "een bijgebouw bij een huis, los ervan, zonder fundering, zonder ander bijgebouw op het perceel.",
);

const CHANGE: Record<Simpler["changes"][number], LocalText> = {
  height: t("cu modulul „{h}”", "with the “{h}” module", "met de module “{h}”"),
  terrace: t("fără terasă", "without the terrace", "zonder terras"),
  size: t("cu un singur modul", "with one module", "met één module"),
};
const PROBABLY = t("probabil", "probably", "waarschijnlijk");

export type Lang = keyof LocalText;

/** "Jos îngropat", "Mediu" …: the name part of the one height text in moduleHeight.ts. */
export const heightName = (v: HeightVariant, lang: Lang) => HEIGHT_TEXT[v][lang].split(" (")[0];

/** "Cu modulul „Jos îngropat”, fără terasă: probabil fără formalități." */
export function simplerText(s: Simpler, lang: Lang): string {
  const what = s.changes.map((c) => CHANGE[c][lang].replace("{h}", heightName(s.choice.height, lang))).join(", ");
  return `${what[0].toUpperCase()}${what.slice(1)}: ${PROBABLY[lang]} ${ROUTE_SHORT[s.route][lang].toLowerCase()}.`;
}

const LOCALE: Record<Lang, string> = { ro: "ro-RO", en: "en-GB", nl: "nl-NL" };
/** 9072 → "9.072 €" (ro / nl), "€9,072" (en). Fixed locale: same text on server and client. */
export function euro(n: number, lang: Lang): string {
  const v = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 0, useGrouping: "always" }).format(Math.round(Math.abs(n)));
  const sign = n < 0 ? "−" : "";
  return lang === "en" ? `${sign}€${v}` : `${sign}${v} €`;
}
export const metres = (n: number, lang: Lang, digits = 2) =>
  new Intl.NumberFormat(LOCALE[lang], { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(n);

export function whyText(why: Why[], vars: { h: number; a: number }, lang: Lang): string {
  return why.map((w) => WHY[w][lang].replace("{h}", metres(vars.h, lang)).replace("{a}", metres(vars.a, lang, 0))).join("; ");
}
