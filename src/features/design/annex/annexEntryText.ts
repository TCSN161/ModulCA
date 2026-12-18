/**
 * 5.17 — UI text of the "Vreau o anexă" entry (RO / EN / NL).
 * Annex type names, height options and notes come from annexTypes.ts and
 * moduleHeight.ts; only the entry's own words live here.
 */
import type { LocalText } from "../rules/types";

export const ANNEX_ENTRY_TEXT = {
  cardTitle: { ro: "Vreau o anexă", en: "I want an annex", nl: "Ik wil een bijgebouw" },
  cardText: {
    ro: "Bucătărie de vară, foișor, saună, atelier sau birou de grădină, sub 20 m². Alegi tipul, înălțimea și amenajarea; nu trebuie să desenezi pe hartă.",
    en: "Summer kitchen, gazebo, sauna, workshop or garden office, under 20 m². Pick the type, height and layout; no map drawing needed.",
    nl: "Zomerkeuken, prieel, sauna, werkplaats of tuinkantoor, onder 20 m². Kies het type, de hoogte en de inrichting; tekenen op de kaart is niet nodig.",
  },
  cardCta: { ro: "Începe o anexă", en: "Start an annex", nl: "Start een bijgebouw" },
  badge: { ro: "Nou · < 20 m²", en: "New · < 20 m²", nl: "Nieuw · < 20 m²" },
  back: { ro: "Înapoi", en: "Back", nl: "Terug" },
  next: { ro: "Continuă", en: "Continue", nl: "Verder" },
  stepOf: { ro: "Pasul {n} din 3", en: "Step {n} of 3", nl: "Stap {n} van 3" },
  typeTitle: { ro: "Ce fel de anexă vrei?", en: "What kind of annex do you want?", nl: "Wat voor bijgebouw wil je?" },
  typeSubtitle: {
    ro: "Un modul de 3 × 3 m (9 m² construiți), sub pragul de 20 m² al anexelor.",
    en: "One 3 × 3 m module (9 m² built area), below the 20 m² annex threshold.",
    nl: "Eén module van 3 × 3 m (9 m² bebouwd), onder de grens van 20 m² voor bijgebouwen.",
  },
  heightTitle: { ro: "Ce înălțime are modulul?", en: "How tall is the module?", nl: "Hoe hoog is de module?" },
  lowNotAllowed: {
    ro: "Modulul jos nu se potrivește acestui tip (înălțime prea mică înăuntru).",
    en: "The low module does not suit this type (too little height inside).",
    nl: "De lage module past niet bij dit type (te weinig hoogte binnen).",
  },
  presetCount: { ro: "{n} amenajări mobilate", en: "{n} furnished layouts", nl: "{n} ingerichte indelingen" },
  presetTitle: { ro: "Alege amenajarea", en: "Choose the layout", nl: "Kies de inrichting" },
  presetSubtitle: {
    ro: "Mobilier la dimensiuni reale. O poți schimba oricând la pasul Configurează.",
    en: "Furniture at real sizes. You can change it any time in the Configure step.",
    nl: "Meubels op ware grootte. Je kunt het altijd wijzigen in de stap Configureren.",
  },
  replaceWarn: {
    ro: "Proiectul are deja {n} module. Anexa le înlocuiește (terenul desenat rămâne).",
    en: "This project already has {n} modules. The annex replaces them (a drawn plot stays).",
    nl: "Dit project heeft al {n} modules. Het bijgebouw vervangt ze (een getekend perceel blijft).",
  },
  start: { ro: "Creează anexa", en: "Create the annex", nl: "Maak het bijgebouw" },
  afterNote: {
    ro: "Urmează: planul, traseul de autorizare (pasul Tehnic), randarea și prezentarea. Terenul îl poți adăuga oricând la pasul Teren.",
    en: "Next: the plan, the permit route (Technical step), the render and the presentation. You can add your plot any time in the Land step.",
    nl: "Daarna: het plan, de vergunningsroute (stap Technisch), de render en de presentatie. Je perceel kun je altijd toevoegen in de stap Terrein.",
  },
  newProjectText: {
    ro: "Dă-i un nume. Apoi alegi tipul, înălțimea și amenajarea.",
    en: "Give it a name. Then you pick the type, height and layout.",
    nl: "Geef het een naam. Daarna kies je het type, de hoogte en de inrichting.",
  },
  newProjectPlaceholder: { ro: "Anexa mea", en: "My annex", nl: "Mijn bijgebouw" },
  newProjectOption: {
    ro: "Vreau o anexă (< 20 m², fără desen pe hartă)",
    en: "I want an annex (< 20 m², no map drawing)",
    nl: "Ik wil een bijgebouw (< 20 m², zonder kaarttekening)",
  },
} satisfies Record<string, LocalText>;

export const fill = (s: string, n: number | string) => s.replace("{n}", String(n));
