/**
 * The questions of the style quiz (RO + EN + NL). `value` goes into the scoring
 * (profile.ts) and never changes with the language.
 */
import type { Locale } from "@/i18n/config";

export type Text = Record<Locale, string>;

export interface QuizOption {
  value: string;
  label: Text;
  /** Image URL for visual questions */
  image?: string;
}
export interface QuizQuestion { id: string; text: Text; options: QuizOption[] }
export interface QuizSection { id: string; icon: string; title: Text; subtitle: Text; questions: QuizQuestion[] }

const t = (ro: string, en: string, nl: string): Text => ({ ro, en, nl });
const o = (value: string, ro: string, en: string, nl: string, photo?: string): QuizOption => ({
  value, label: t(ro, en, nl),
  ...(photo ? { image: `https://images.unsplash.com/photo-${photo}?w=400&h=300&fit=crop` } : {}),
});

export const SECTIONS: QuizSection[] = [
  {
    id: "lifestyle", icon: "🏠",
    title: t("Stil de viață", "Lifestyle", "Leefstijl"),
    subtitle: t("Programul zilnic și cine locuiește în casă", "Daily routines & household composition", "Dagelijks ritme en wie er woont"),
    questions: [
      { id: "household-size", text: t("Câți oameni vor locui în casă?", "How many people will live in this home?", "Hoeveel mensen gaan er in dit huis wonen?"), options: [
        o("1", "1 persoană", "1 person (solo living)", "1 persoon"),
        o("2", "2 persoane (cuplu)", "2 people (couple)", "2 personen (stel)"),
        o("3-4", "3–4 persoane (familie mică)", "3-4 people (small family)", "3–4 personen (klein gezin)"),
        o("5+", "5 sau mai multe (familie mare)", "5+ people (large family)", "5 of meer (groot gezin)"),
      ] },
      { id: "work-from-home", text: t("Cât de des lucrezi de acasă?", "How often do you work from home?", "Hoe vaak werk je thuis?"), options: [
        o("never", "Niciodată", "Never", "Nooit"),
        o("occasional", "Uneori (1–2 zile pe săptămână)", "Occasionally (1-2 days/week)", "Soms (1–2 dagen per week)"),
        o("frequent", "Des (3–4 zile pe săptămână)", "Frequently (3-4 days/week)", "Vaak (3–4 dagen per week)"),
        o("fulltime", "Mereu", "Full-time remote", "Altijd"),
      ] },
      { id: "cooking-habits", text: t("Cum gătești de obicei?", "How would you describe your cooking habits?", "Hoe kook je meestal?"), options: [
        o("minimal", "Puțin: mese rapide sau comandate", "Minimal — quick meals & takeout", "Weinig: snelle maaltijden of afhalen"),
        o("regular", "Obișnuit: gătesc acasă în fiecare zi", "Regular — daily home cooking", "Gewoon: elke dag zelf koken"),
        o("enthusiast", "Cu pasiune: mese elaborate, prăjituri", "Enthusiast — elaborate meals & baking", "Met passie: uitgebreid koken en bakken"),
        o("professional", "Ca un profesionist: pentru mulți oameni", "Professional-level — large-scale cooking", "Professioneel: koken voor grote groepen"),
      ] },
      { id: "entertainment", text: t("Cum îți place să petreci timpul acasă?", "How do you prefer to entertain at home?", "Hoe ontspan je het liefst thuis?"), options: [
        o("quiet", "Liniștit: citit, muzică", "Quiet activities — reading, music", "Rustig: lezen, muziek"),
        o("media", "Filme, jocuri, seriale", "Media — movies, gaming, streaming", "Films, games, series"),
        o("social", "Cu prietenii: mese și petreceri", "Social gatherings — dinners & parties", "Met vrienden: etentjes en feestjes"),
        o("mixed", "Câte puțin din toate", "Mixed — a combination", "Van alles wat"),
      ] },
      { id: "outdoor-time", text: t("Cât timp stai afară când ești acasă?", "How much time do you spend outdoors at home?", "Hoeveel tijd breng je thuis buiten door?"), options: [
        o("minimal", "Puțin: prefer să stau înăuntru", "Minimal — I prefer being inside", "Weinig: ik ben liever binnen"),
        o("moderate", "Moderat: cafeaua de dimineață pe terasă", "Moderate — morning coffee on the terrace", "Gemiddeld: ochtendkoffie op het terras"),
        o("significant", "Mult: grădinărit, mese afară", "Significant — gardening, outdoor dining", "Veel: tuinieren, buiten eten"),
        o("extensive", "Foarte mult: viața afară e esențială", "Extensive — outdoor living is central", "Heel veel: het leven speelt zich buiten af"),
      ] },
      { id: "pets", text: t("Ai sau vrei animale?", "Do you have or plan to have pets?", "Heb je huisdieren of wil je die?"), options: [
        o("none", "Fără animale", "No pets", "Geen huisdieren"),
        o("small", "Animale mici (pisici, câini mici)", "Small pets (cats, small dogs)", "Kleine huisdieren (katten, kleine honden)"),
        o("large", "Câini mari sau mai multe animale", "Large dogs or multiple pets", "Grote honden of meerdere dieren"),
        o("hobby", "Animale de curte (găini, iepuri)", "Hobby animals (chickens, rabbits)", "Hobbydieren (kippen, konijnen)"),
      ] },
    ],
  },
  {
    id: "space", icon: "📐",
    title: t("Spațiul", "Space Priorities", "Ruimte"),
    subtitle: t("Ce contează cel mai mult în casa ta", "What matters most in your home", "Wat het belangrijkst is in je huis"),
    questions: [
      { id: "most-important", text: t("Ce e cel mai important în casa ta?", "What is most important in your home?", "Wat is het belangrijkst in je huis?"), options: [
        o("storage", "Cât mai mult loc de depozitare", "Maximum storage", "Zo veel mogelijk bergruimte"),
        o("open", "Spații deschise", "Open, flowing spaces", "Open ruimtes"),
        o("privacy", "Intimitate pentru fiecare", "Privacy for each family member", "Privacy voor ieder gezinslid"),
        o("light", "Lumină naturală peste tot", "Natural light everywhere", "Overal daglicht"),
      ] },
      { id: "morning-routine", text: t("Cum arată dimineața ta ideală acasă?", "Describe your ideal morning routine at home:", "Hoe ziet je ideale ochtend thuis eruit?"), options: [
        o("quick", "Duș rapid, cafea și am plecat", "Quick shower, grab coffee, out the door", "Snel douchen, koffie en weg"),
        o("relaxed", "Baie relaxată și mic dejun pe îndelete", "Relaxed bath, leisurely breakfast", "Rustig in bad en uitgebreid ontbijten"),
        o("active", "Întâi sport, apoi un mic dejun bun", "Exercise first, then proper breakfast", "Eerst sporten, dan goed ontbijten"),
        o("slow", "Încet: citesc, meditez, apoi mă pregătesc", "Slow start — read, meditate, then prepare", "Rustig: lezen, mediteren, dan klaarmaken"),
      ] },
      { id: "office-needs", text: t("Ai nevoie de un birou acasă?", "Do you need a dedicated home office?", "Heb je een werkkamer nodig?"), options: [
        o("none", "Nu, nu lucrez de acasă", "No — I don't work from home", "Nee, ik werk niet thuis"),
        o("desk", "Ajunge un colț cu birou", "A small desk area is enough", "Een hoekje met een bureau is genoeg"),
        o("room", "Da, o cameră separată și liniștită", "Yes — a separate, quiet room", "Ja, een aparte, stille kamer"),
        o("professional", "Da, cu loc pentru apeluri video și depozitare", "Yes — with video call setup & storage", "Ja, met plek voor videogesprekken en opbergruimte"),
      ] },
      { id: "guest-frequency", text: t("Cât de des dorm musafiri la tine?", "How often do you have overnight guests?", "Hoe vaak heb je logés?"), options: [
        o("rare", "Rar sau niciodată", "Rarely or never", "Zelden of nooit"),
        o("occasional", "De câteva ori pe an", "A few times per year", "Een paar keer per jaar"),
        o("frequent", "Lunar sau mai des", "Monthly or more", "Maandelijks of vaker"),
        o("permanent", "Vrem o cameră de oaspeți permanentă", "We need a permanent guest room", "We willen een vaste logeerkamer"),
      ] },
      { id: "hobby-space", text: t("Îți trebuie loc pentru hobby sau atelier?", "Do you need space for hobbies or workshops?", "Heb je ruimte nodig voor hobby's of een werkplaats?"), options: [
        o("none", "Nu", "No special space needed", "Nee"),
        o("small", "Un colț mic pentru hobby", "Small craft/hobby area", "Een kleine hobbyhoek"),
        o("workshop", "Un atelier separat", "Dedicated workshop or studio", "Een aparte werkplaats of studio"),
        o("gym", "Loc de sport", "Gym or fitness area", "Een sportruimte"),
      ] },
      { id: "storage-priority", text: t("Cât de importante sunt dulapurile încastrate?", "How important is built-in storage?", "Hoe belangrijk zijn inbouwkasten?"), options: [
        o("minimal", "Puțin: am lucruri puține", "Minimal — I keep things simple", "Weinig: ik heb niet veel spullen"),
        o("average", "Mediu: ajung dulapuri obișnuite", "Average — standard closets are fine", "Gemiddeld: gewone kasten zijn genoeg"),
        o("important", "Important: vreau dressing și cămară", "Important — I need walk-in closets & pantry", "Belangrijk: ik wil een inloopkast en een voorraadkast"),
        o("critical", "Esențial: depozitare peste tot", "Critical — maximum storage everywhere", "Essentieel: overal bergruimte"),
      ] },
    ],
  },
  {
    id: "aesthetic", icon: "🎨",
    title: t("Stil și aspect", "Style & Aesthetics", "Stijl en uitstraling"),
    subtitle: t("Ce îți place să vezi și ce materiale preferi", "Visual and material preferences", "Wat je mooi vindt en welke materialen je kiest"),
    questions: [
      { id: "style-overall", text: t("Ce stil de casă ți se potrivește?", "Which architectural style resonates with you most?", "Welke bouwstijl past het best bij jou?"), options: [
        o("modern-minimalist", "Modern: linii curate, acoperiș plat, sticlă", "Modern — clean geometry, flat roof, glass", "Modern: strakke lijnen, plat dak, glas", "1600585154340-be6161a56a0c"),
        o("traditional-romanian", "Tradițional: acoperiș înclinat, materiale calde", "Traditional — pitched roof, warm materials", "Traditioneel: hellend dak, warme materialen", "1518780664697-55e3ad937233"),
        o("warm-organic", "Organic: forme line, aproape de natură", "Organic — flowing shapes, natural integration", "Organisch: vloeiende vormen, één met de natuur", "1600596542815-ffad4c1539a9"),
        o("industrial-loft", "Industrial: structură la vedere, materiale brute", "Industrial — exposed structure, raw materials", "Industrieel: zichtbare constructie, ruwe materialen", "1600607687939-ce8a6c25118c"),
        o("scandinavian-functional", "Scandinav: lemn deschis, simplu și practic", "Scandinavian — light wood, functional beauty", "Scandinavisch: licht hout, mooi en praktisch", "1600210492486-724fe5c67fb0"),
      ] },
      { id: "material-preference", text: t("Ce material îți place cel mai mult?", "Which building material do you find most appealing?", "Welk bouwmateriaal spreekt je het meest aan?"), options: [
        o("wood", "Lemn: cald, natural, versatil", "Wood — warm, natural, versatile", "Hout: warm, natuurlijk, veelzijdig", "1581783898377-1c85bf937427"),
        o("concrete", "Beton: îndrăzneț, modern", "Concrete — bold, sculptural, modern", "Beton: gedurfd, modern", "1481277542470-605612bd2d61"),
        o("glass", "Sticlă: transparent, plin de lumină", "Glass — transparent, light-filled", "Glas: open en vol licht", "1497366216548-37526070297c"),
        o("stone", "Piatră: solid, peste mode", "Stone — solid, timeless, grounded", "Steen: stevig en tijdloos", "1600585152220-90363fe7e115"),
        o("mixed", "Amestec, după loc", "Mixed — combination depending on context", "Een mix, afhankelijk van de plek", "1600566753190-17f0baa2a6c3"),
      ] },
      { id: "color-palette", text: t("Ce culori preferi în interior?", "What color palette do you prefer for interiors?", "Welke kleuren wil je binnen?"), options: [
        o("warm", "Calde: pământii, chihlimbar, teracotă", "Warm — earth tones, amber, terracotta", "Warm: aardetinten, amber, terracotta", "1616486338812-3dadae4b4ace"),
        o("cool", "Reci: albastru, verde, gri", "Cool — blues, greens, greys", "Koel: blauw, groen, grijs", "1600121848594-d8644e57abab"),
        o("neutral", "Neutre: alb, bej, lemn deschis", "Neutral — whites, beiges, light wood", "Neutraal: wit, beige, licht hout", "1600210491892-03d54c0aaf87"),
        o("bold", "Puternice: contrast mare", "Bold — strong colors, high contrast", "Krachtig: sterke kleuren, veel contrast", "1586023492125-27b2c045efd7"),
      ] },
      { id: "minimalist-scale", text: t("Cât de plină îți place casa?", "On the minimalist-maximalist spectrum, where are you?", "Hoe vol mag je huis zijn?"), options: [
        o("minimalist", "Minimalist: puține lucruri, suprafețe libere", "Minimalist — less is more, empty surfaces", "Minimalistisch: weinig spullen, lege vlakken"),
        o("restrained", "Reținut: obiecte puține, alese cu grijă", "Restrained — curated, intentional objects", "Ingetogen: weinig, zorgvuldig gekozen dingen"),
        o("moderate", "Echilibrat: un amestec plăcut", "Moderate — comfortable mix of items", "Gemiddeld: een prettige mix"),
        o("maximalist", "Maximalist: îmi plac spațiile pline, cu povești", "Maximalist — I love collected, layered spaces", "Maximalistisch: graag vol, met verhalen"),
      ] },
      { id: "indoor-outdoor", text: t("Cât de importantă e legătura cu exteriorul?", "How important is the indoor-outdoor connection?", "Hoe belangrijk is het contact met buiten?"), options: [
        o("low", "Puțin: prefer spații închise", "Not very — I prefer enclosed spaces", "Weinig: ik houd van besloten ruimtes"),
        o("moderate", "Moderat: ajung câteva ferestre", "Moderate — some windows are enough", "Gemiddeld: een paar ramen is genoeg"),
        o("important", "Important: ferestre mari, vedere spre natură", "Important — large glazing, views of nature", "Belangrijk: grote ramen, uitzicht op de natuur"),
        o("essential", "Esențial: vreau să mă simt în natură", "Essential — I want to feel immersed in nature", "Essentieel: ik wil me midden in de natuur voelen"),
      ] },
    ],
  },
  {
    id: "environment", icon: "🌿",
    title: t("Mediu și valori", "Environment & Values", "Milieu en waarden"),
    subtitle: t("Energie, materiale și natură", "Sustainability and nature preferences", "Duurzaamheid en natuur"),
    questions: [
      { id: "energy-importance", text: t("Cât de important e consumul mic de energie?", "How important is energy efficiency to you?", "Hoe belangrijk is energiezuinigheid voor je?"), options: [
        o("standard", "Standard: cât cere legea", "Standard — just meet building code", "Standaard: wat de wet vraagt"),
        o("above", "Peste medie: izolație bună, încălzire eficientă", "Above average — good insulation, efficient heating", "Bovengemiddeld: goede isolatie, zuinige verwarming"),
        o("high", "Ridicat: aproape de casa pasivă", "High — near-passive house performance", "Hoog: bijna passiefhuis"),
        o("maximum", "Maxim: casă pasivă sau cu consum net zero", "Maximum — I want net-zero or passive house", "Maximaal: passiefhuis of energieneutraal"),
      ] },
      { id: "natural-materials", text: t("Cât contează materialele naturale, netoxice?", "How much do you value natural / non-toxic materials?", "Hoe belangrijk zijn natuurlijke, gifvrije materialen?"), options: [
        o("low", "Nu e o prioritate", "Not a priority", "Geen prioriteit"),
        o("moderate", "Ar fi bine, dar nu decisiv", "Nice to have but not a dealbreaker", "Fijn, maar niet doorslaggevend"),
        o("important", "Important: naturale unde se poate", "Important — I prefer natural where possible", "Belangrijk: natuurlijk waar het kan"),
        o("essential", "Esențial: doar naturale și netoxice", "Essential — only natural, non-toxic materials", "Essentieel: alleen natuurlijk en gifvrij"),
      ] },
      { id: "green-systems", text: t("Ce sisteme verzi te interesează?", "Which green systems interest you?", "Welke groene systemen interesseren je?"), options: [
        o("solar", "Panouri solare", "Solar panels (PV)", "Zonnepanelen"),
        o("green-roof", "Acoperiș verde", "Green roof / living roof", "Groen dak"),
        o("rainwater", "Colectarea apei de ploaie", "Rainwater harvesting", "Regenwateropvang"),
        o("all", "Toate", "All of the above", "Allemaal"),
      ] },
      { id: "garden-type", text: t("Ce fel de grădină îți dorești?", "What kind of garden do you envision?", "Wat voor tuin wil je?"), options: [
        o("minimal", "Simplă, ușor de întreținut", "Minimal / low-maintenance", "Eenvoudig en onderhoudsarm"),
        o("ornamental", "Decorativă: flori, amenajare", "Ornamental — flowers, landscaping", "Siertuin: bloemen en aanleg"),
        o("edible", "Cu roade: legume, ierburi, pomi", "Edible — vegetables, herbs, fruit trees", "Eetbaar: groente, kruiden, fruitbomen"),
        o("wild", "Naturală: pajiște, multe specii", "Wild / naturalistic — meadow, biodiversity", "Natuurlijk: bloemenweide, biodiversiteit"),
      ] },
      { id: "nature-connection", text: t("Cât de aproape de natură vrei să fii acasă?", "Rate your desire to feel connected to nature at home:", "Hoe dicht bij de natuur wil je thuis zijn?"), options: [
        o("urban", "E bine și la oraș, fără verde la fereastră", "Urban is fine — I don't need green views", "De stad is prima, groen uitzicht hoeft niet"),
        o("some", "Ajung câteva plante și lumina naturală", "Some plants and natural light is enough", "Wat planten en daglicht is genoeg"),
        o("significant", "Vreau multă natură în jur", "I want significant nature around me", "Ik wil veel natuur om me heen"),
        o("immersed", "Natura e prioritatea mea", "Nature immersion is my top priority", "Midden in de natuur is mijn topprioriteit"),
      ] },
    ],
  },
  {
    id: "practical", icon: "🔧",
    title: t("Partea practică", "Practical Constraints", "Praktisch"),
    subtitle: t("Buget, termen și teren", "Budget, timeline, and site", "Budget, planning en kavel"),
    questions: [
      { id: "budget-range", text: t("Ce buget ai, aproximativ, pe m²?", "What is your approximate budget per m²?", "Wat is ongeveer je budget per m²?"), options: [
        o("economy", "Economic: 800–1.200 €/m²", "Economy: €800-1,200/m²", "Voordelig: € 800–1.200/m²"),
        o("standard", "Standard: 1.200–1.600 €/m²", "Standard: €1,200-1,600/m²", "Standaard: € 1.200–1.600/m²"),
        o("premium", "Premium: 1.600–2.000 €/m²", "Premium: €1,600-2,000/m²", "Premium: € 1.600–2.000/m²"),
        o("luxury", "Lux: peste 2.000 €/m²", "Luxury: €2,000+/m²", "Luxe: vanaf € 2.000/m²"),
      ] },
      { id: "timeline", text: t("Când vrei să te muți?", "When do you want to move in?", "Wanneer wil je erin?"), options: [
        o("asap", "Cât mai repede (3–6 luni)", "As soon as possible (3-6 months)", "Zo snel mogelijk (3–6 maanden)"),
        o("year", "Într-un an", "Within a year", "Binnen een jaar"),
        o("planning", "În 1–2 ani, încă planific", "1-2 years — still planning", "Over 1–2 jaar, ik ben nog aan het plannen"),
        o("flexible", "Nu mă grăbesc", "Flexible — no rush", "Geen haast"),
      ] },
      { id: "land-situation", text: t("Ai teren?", "What is your land/plot situation?", "Heb je een kavel?"), options: [
        o("own-rural", "Da, la sat sau la marginea orașului", "I own rural/suburban land", "Ja, op het platteland of aan de stadsrand"),
        o("own-urban", "Da, în oraș", "I own urban land", "Ja, in de stad"),
        o("looking", "Caut teren", "I'm looking for land", "Ik zoek een kavel"),
        o("extension", "Vreau să adaug pe lângă o casă existentă", "I want to add to an existing property", "Ik wil iets toevoegen bij een bestaand huis"),
      ] },
      { id: "floors", text: t("Câte niveluri preferi?", "How many floors do you prefer?", "Hoeveel verdiepingen wil je?"), options: [
        o("1", "Doar parter", "Single story — everything on one level", "Alles gelijkvloers"),
        o("1.5", "Parter cu supantă", "1.5 stories — loft or mezzanine", "Met een vide of tussenverdieping"),
        o("2", "Două niveluri, cu dormitoarele sus", "Two stories — bedrooms upstairs", "Twee verdiepingen, slaapkamers boven"),
      ] },
      { id: "accessibility", text: t("Ai nevoie de acces ușor, fără trepte?", "Do you have accessibility requirements?", "Moet het huis goed toegankelijk zijn?"), options: [
        o("none", "Nu, în prezent", "No current needs", "Nu niet"),
        o("future", "Pentru mai târziu, la bătrânețe", "Future-proofing — plan for aging in place", "Voor later, om er oud te worden"),
        o("current", "Da, acum, pentru scaun rulant", "Yes — wheelchair accessibility needed now", "Ja, nu al, voor een rolstoel"),
      ] },
    ],
  },
];

export const TOTAL_QUESTIONS = SECTIONS.reduce((sum, s) => sum + s.questions.length, 0);
