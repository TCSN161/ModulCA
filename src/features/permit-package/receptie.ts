/**
 * After the works: model proces-verbal de recepție la terminarea lucrărilor
 * (art. 299 (5): beneficiar + constructor), the carte tehnică cover and
 * contents (art. 530 (1)–(2): proiectare, execuție, recepție, exploatare),
 * and the guide for the Registrul Național al Construcțiilor (art. 530 (9),
 * art. 299 (5); ISC copy until the registry works, by analogy with
 * art. 298 (6)). Romanian text, pure data. Draft, not legal advice.
 */
import { roNum } from "./conformity";
import { documentsFor } from "./documents";
import type { TextSection } from "./memoriu";
import { sheetsFor } from "./projectData";
import { sunkProject } from "./sunkText";
import { isNotification, isPermit } from "./levels";
import type { PackageInputs } from "./types";

// ── Proces-verbal de recepție ────────────────────────────────────────────

export interface PvCheck { text: string }

/** Points the parties check on site (each: da / nu / observații). */
export function pvChecks(inp: PackageInputs): PvCheck[] {
  const p = inp.project;
  return [
    { text: `Lucrarea este executată conform documentației (planșele A-01 … A-09 și memoriul tehnic).` },
    ...(sunkProject(p) ? [
      { text: "Modul jos îngropat: cuva are geotextil, piatră spartă și pietriș pe toată suprafața; drenul are ieșire (puț de infiltrare sau aer liber) și apa turnată de probă s-a scurs." },
      { text: "Sub casetă rămân ≈ 15 cm ventilați deasupra pietrișului; fusta perforată, șorțul cu lacrimar, tabla sub prag și grătarul de la ușă sunt montate." },
    ] : []),
    { text: `Amplasarea respectă distanțele din documentație față de limitele de proprietate și față de casă.` },
    { text: `Suprafața construită (${roNum(p.builtAreaM2)} m²) și înălțimea maximă de la teren (${roNum(p.totalHeightM)} m) corespund documentației.` },
    { text: p.foundation === "concrete" ? "Fundația este executată conform proiectului și procesului-verbal de lucrări ascunse." : "Reazemele sunt fără fundație turnată, iar construcția rămâne demontabilă (prinderi mecanice)." },
    { text: "Materialele puse în operă au marcaj CE și declarații de performanță, predate beneficiarului." },
    { text: "Acoperișul, jgheabul și burlanul sunt etanșe; apa se descarcă pe terenul propriu." },
    ...(p.electrical ? [{ text: "Instalația electrică are buletin de verificare de la un electrician autorizat ANRE." }] : []),
    { text: "Terenul din jur este curățat și readus la starea inițială." },
  ];
}

export function pvIntro(inp: PackageInputs): string[] {
  const { client, project } = inp;
  return [
    `Obiectivul: ${project.projectTitle} — ${project.useRo}, ${roNum(project.builtAreaM2)} m² construiți, proiect nr. ${project.projectNo}.`,
    `Amplasament: ${client.plotAddress}${client.cadastralNo ? `, nr. cadastral ${client.cadastralNo}` : ""}.`,
    `Beneficiar: ${client.fullName}.`,
    "Constructor / executant: ……………………………………………… (denumire, CUI, reprezentant).",
    "Contract nr. …………… din ……………… · Lucrările au început la ……………… și s-au terminat la ………………",
    isPermit(inp.level)
      ? "Lucrare executată pe baza autorizației de construire nr. ………… din ………………, emisă de ……………; înștiințările de terminare F_A_10 / F_A_11 nr. ………… din ……………… Recepția se face cu participarea reprezentantului emitentului autorizației (art. 280); taxa de autorizare și cota ISC se regularizează înainte (art. 352 alin. 2 lit. b)."
      : isNotification(inp.level)
      ? "Lucrare executată pe bază de notificare, conform CATUC art. 294 alin. (2) lit. a) pct. (i); notificarea nr. ………… din ………………, anunțul de finalizare F-NOT_07 nr. ………… din ……………… Recepția se face de executant, beneficiar și reprezentantul primăriei (art. 298 alin. 6)."
      : "Lucrare executată fără nicio formalitate, conform CATUC art. 299 alin. (2) lit. c); recepția la terminarea lucrărilor este obligatorie și se face potrivit contractului dintre beneficiar și constructor (art. 299 alin. 5).",
  ];
}

export const PV_CLOSING = [
  "Remedieri necesare (ce, cine, până când): …………………………………………………………………………………………………………",
  "Concluzia: recepția se ADMITE / se ADMITE CU OBIECȚII / se RESPINGE (se taie ce nu corespunde).",
  "Procesul-verbal se întocmește în două exemplare, câte unul pentru fiecare parte. Beneficiarul îl înscrie, împreună cu documentația, în cartea tehnică și în Registrul Național al Construcțiilor (art. 299 alin. 5).",
];

/** 5.31: P3 — three parties (art. 298 (6)), register entry or the ISC copy. */
export const PV_CLOSING_P3 = [
  PV_CLOSING[0],
  PV_CLOSING[1],
  "Procesul-verbal se întocmește în trei exemplare (executant, beneficiar, primărie). Beneficiarul îl înscrie, împreună cu proiectul, în cartea tehnică și în Registrul Național al Construcțiilor; până la funcționarea registrului, o copie se transmite la ISC (art. 298 alin. 6).",
];

/** 5.32: P4 — the permit issuer's representative attends (art. 280); register entry or the ISC copy. */
export const PV_CLOSING_P4 = [
  PV_CLOSING[0],
  PV_CLOSING[1],
  "Procesul-verbal se întocmește în trei exemplare (executant, beneficiar, emitentul autorizației). Beneficiarul îl înscrie, împreună cu proiectul, în cartea tehnică și în Registrul Național al Construcțiilor; până la funcționarea registrului, o copie se transmite la ISC.",
];

export const pvClosing = (inp: Pick<PackageInputs, "level">) => (isPermit(inp.level) ? PV_CLOSING_P4 : isNotification(inp.level) ? PV_CLOSING_P3 : PV_CLOSING);

// ── Cartea tehnică ───────────────────────────────────────────────────────

/** Who adds the piece: this package, the constructor, or the beneficiary. */
export type CtSource = "pachet" | "constructor" | "beneficiar" | "proiectant";
export const CT_SOURCE_RO: Record<CtSource, string> = {
  pachet: "inclus în acest pachet",
  constructor: "se adaugă de constructor",
  beneficiar: "se adaugă de beneficiar",
  proiectant: "se adaugă de proiectant",
};
export interface CtItem { title: string; source: CtSource }
export interface CtChapter { title: string; items: CtItem[] }

export function carteTehnica(inp: PackageInputs): CtChapter[] {
  const ready = (id: string) => documentsFor(inp.level, inp.project.foundation).some((d) => d.id === id && d.status === "ready");
  const pk = (title: string): CtItem => ({ title, source: "pachet" });
  const proiectare: CtItem[] = [
    pk("Borderou"),
    ...(isPermit(inp.level)
      ? [pk("Cererea de certificat de urbanism F_CU_04 (machetă) și memoriul pentru CU"), { title: "Certificatul de urbanism emis", source: "beneficiar" as const }, { title: "Avizele și acordurile cerute prin CU", source: "beneficiar" as const }, pk("Memoriu tehnic general — arhitectură (D.T.A.C.)"), { title: "Memoriile pe specialități completate și semnate (structură, instalații)", source: "proiectant" as const }, { title: "Documentația geotehnică verificată și ridicarea topo vizată OCPI", source: "beneficiar" as const }, pk("Cererea de autorizare F_A_01 (machetă)"), { title: "Autorizația de construire emisă și proiectul tehnic de execuție verificat", source: "proiectant" as const }]
      : isNotification(inp.level)
      ? [pk("Memoriu-sinteză arhitectură (semnat de proiectanți)"), pk("Fișa de încadrare art. 294"), { title: "Memoriu de structură (inginer)", source: "proiectant" as const }, pk("Notificarea F-NOT_01 (machetă precompletată)"), { title: "Notificarea înregistrată și confirmarea F-NOT_02 / extrasul F-NOT_06", source: "beneficiar" as const }]
      : [pk("Memoriu tehnic simplificat"), pk("Fișa de conformitate art. 299 (semnată de beneficiar)")]),
    ...sheetsFor(inp.level, 50, { sunk: sunkProject(inp.project), electrical: inp.project.electrical }).map((s) => pk(`Planșa ${s.number} — ${s.titleRo}`)),
    ...(ready("cerere-art295-9") ? [pk("Cererea de încadrare art. 295 alin. (9)"), { title: "Răspunsul scris al primăriei la cererea de încadrare", source: "beneficiar" as const }] : []),
  ];
  return [
    { title: "A. Documentația privind proiectarea (art. 530 alin. 2 lit. a)", items: proiectare },
    {
      title: "B. Documentația privind execuția",
      items: [
        pk("Listă de materiale"),
        { title: "Declarațiile de performanță și fișele tehnice ale materialelor puse în operă", source: "constructor" },
        pk("Instrucțiuni de montaj"),
        { title: "Fotografii pe etape și procese-verbale de lucrări ascunse (reazeme, prinderi)", source: "constructor" },
        ...(inp.project.electrical ? [{ title: "Buletinul de verificare a instalației electrice (electrician ANRE)", source: "constructor" as const }] : []),
      ],
    },
    {
      title: "C. Documentația privind recepția",
      items: [
        pk("Model proces-verbal de recepție la terminarea lucrărilor"),
        ...(isPermit(inp.level)
          ? [{ title: "Înștiințările de începere și terminare F_A_08 – F_A_11 înregistrate (primărie, ISC)", source: "beneficiar" as const }, { title: "Procesul-verbal de recepție semnat (executant, beneficiar, reprezentantul emitentului autorizației)", source: "beneficiar" as const }]
          : isNotification(inp.level)
          ? [{ title: "Anunțul de finalizare F-NOT_07 înregistrat la primărie", source: "beneficiar" as const }, { title: "Procesul-verbal de recepție semnat (executant, beneficiar, reprezentantul primăriei)", source: "beneficiar" as const }]
          : [{ title: "Procesul-verbal de recepție semnat (beneficiar + constructor)", source: "beneficiar" as const }]),
        { title: "Dovada înscrierii în Registrul Național al Construcțiilor / a transmiterii copiei la ISC", source: "beneficiar" },
      ],
    },
    {
      title: "D. Exploatare, întreținere, urmărire în timp, postutilizare (art. 530 alin. 2 lit. b)",
      items: [
        pk("Instrucțiuni de exploatare și întreținere (manualul de utilizare)"),
        { title: "Jurnalul de urmărire a comportării în exploatare și al intervențiilor", source: "beneficiar" },
        pk("Ghid: înscrierea în Registrul Național al Construcțiilor"),
      ],
    },
  ];
}

export const CT_NOTES = [
  "Cartea tehnică cuprinde documentația privind proiectarea, execuția, recepția și exploatarea, întreținerea, urmărirea comportării în exploatare, intervențiile în timp și postutilizarea (art. 530 alin. 1). Se întocmește prin grija dezvoltatorului și se predă beneficiarului (art. 530 alin. 2).",
  "Proprietarul o păstrează și o completează la zi (art. 530 alin. 4); la înstrăinare se predă noului proprietar, în format fizic și digital (art. 530 alin. 8). Formatul digital se înregistrează în Registrul Național al Construcțiilor prin grija beneficiarului (art. 530 alin. 9).",
];

// ── Ghid Registrul Național al Construcțiilor ────────────────────────────

export function ghidRnc(inp: PackageInputs): TextSection[] {
  const county = inp.client.county ? `județul ${inp.client.county}` : "județul ……………";
  const p3 = isNotification(inp.level);
  const p4 = isPermit(inp.level);
  return [
    {
      title: "Ce trebuie făcut și de cine",
      paragraphs: [
        `După recepție, beneficiarul înscrie în Registrul Național al Construcțiilor procesul-verbal de recepție împreună cu proiectul de execuție (${p4 ? "art. 280, art. 530" : p3 ? "art. 298 alin. 6" : "art. 299 alin. 5"}) și cartea tehnică în format digital (art. 530 alin. 9). Obligația este a beneficiarului; constructorul și ModulCA pot ajuta cu documentele.`,
      ],
    },
    {
      title: "Pașii",
      paragraphs: [],
      bullets: [
        p4
          ? "1. Depuneți înștiințările de terminare F_A_10 (primărie) și F_A_11 (ISC); la data stabilită semnați procesul-verbal de recepție cu executantul și reprezentantul emitentului autorizației (trei exemplare)."
          : p3
          ? "1. Depuneți la primărie anunțul F-NOT_07; la data stabilită semnați procesul-verbal de recepție cu executantul și reprezentantul primăriei (trei exemplare)."
          : "1. Semnați procesul-verbal de recepție cu constructorul (două exemplare).",
        "2. Completați cartea tehnică după cuprinsul din pachet: adăugați declarațiile de performanță, fotografiile, buletinul electric și procesul-verbal semnat.",
        "3. Scanați tot în format PDF (un fișier pe capitol: A proiectare, B execuție, C recepție, D exploatare).",
        "4. Încărcați documentele în Registrul Național al Construcțiilor, în sistemul informatic al ministerului de resort (procedura de acces se confirmă când registrul funcționează).",
        "5. Păstrați confirmarea înregistrării în capitolul C al cărții tehnice.",
      ],
    },
    {
      title: "Până când registrul funcționează",
      paragraphs: [
        `Legea prevede, la lucrările făcute pe bază de notificare, că până la operaționalizarea registrului o copie a procesului-verbal de recepție se transmite fizic sau prin e-mail la ISC (art. 298 alin. 6).${p3 ? " Pentru această lucrare obligația vă revine:" : p4 ? " Pentru lucrarea autorizată recomandăm același lucru, ca dovadă:" : " Pentru anexa fără formalități recomandăm același lucru, ca dovadă:"} trimiteți copia procesului-verbal la Inspectoratul Județean în Construcții din ${county} și păstrați confirmarea de primire.`,
      ],
    },
    {
      title: "Model de adresă către ISC",
      paragraphs: [
        `Către: Inspectoratul Județean în Construcții ${county}`,
        `Subsemnatul(a) ${inp.client.fullName}, în calitate de beneficiar, vă transmit alăturat copia procesului-verbal de recepție la terminarea lucrărilor nr. …… din ……………, pentru ${inp.project.useRo} (${p4 ? "anexă executată pe baza autorizației de construire nr. …… din ……………" : p3 ? "anexă gospodărească executată pe bază de notificare, CATUC art. 294 alin. 2 lit. a pct. i, notificarea nr. …… din ……………" : "anexă gospodărească executată fără formalități, CATUC art. 299 alin. 2 lit. c"}), amplasată în ${inp.client.plotAddress}, până la operaționalizarea Registrului Național al Construcțiilor.`,
        "Data: ……………… · Semnătura: ………………………… · Telefon / e-mail: …………………………",
      ],
    },
  ];
}
