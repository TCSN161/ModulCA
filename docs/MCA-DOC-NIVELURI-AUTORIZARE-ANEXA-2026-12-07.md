# Nivelurile de autorizare pentru anexe și ce oferă ModulCA pe fiecare

**Scris**: 7 dec 2026, 1.07 MAIN, la cererea lui Costin · **Stare**: ciornă, **nu e aviz juridic, necitit de arhitect** · prețurile sunt în folderul privat (`3-livrabile/anexe/R3c-…`).
**Sursă**: textul CATUC din repo (`docs/references/catuc/catuc-169-2026-text.md`), art. 295, 296, 299; R3, R3b, R9 din `docs/research/`.
Semne: ✅ = citit în text · ❓ = neclar sau de confirmat cu arhitectul partener.

## 1. Răspunsul scurt

**Da, există un nivel fără semnătura arhitectului**: anexa „fără nicio formalitate” (art. 299 alin. 2 lit. c). Legea nu cere depunere și nu cere semnătură ✅. Cere însă trei lucruri ✅:
- respectarea PUG / regulamentului local, a normelor de calitate și a Codului civil (alin. 3);
- **recepție obligatorie** la final, înscrisă **împreună cu proiectul de execuție** în cartea tehnică și în Registrul Național al Construcțiilor (alin. 5);
- răspunderea e a beneficiarului **în solidar cu proiectanții și executanții** (alin. 4) → dacă documentația e a noastră, răspundem și noi ❓ (asigurare + Termeni).

**De la notificare în sus, semnătura e obligatorie**: art. 295 alin. 4 ✅ cere „proiect tehnic de execuție cu conținut simplificat realizat de … arhitecți cu drept de semnătură, ingineri constructori …”.

## 2. Scara, de la simplu la complex

| Pachet | Traseu | Când se aplică (pe scurt) | Depunere la primărie | Semnătură | Ce livrează ModulCA |
|---|---|---|---|---|---|
| **P0 Concept** | — (nu se construiește încă) | oricine vrea să vadă și să-și facă o idee | nu | nu | design 3D, amenajare, randări, cost estimat, traseul probabil |
| **P1 Fără formalități — terasă / pergolă** | F2, art. 299 (2) b) 4 ✅ | terase exterioare **demontabile** și pergole, în proprietate, în afara zonelor protejate; textul nu pune limită de suprafață și nici condiția „rural” ❓ | nu | nu cere ✅ | pachet de execuție + montaj + fișă de conformitate + model proces-verbal de recepție |
| **P2 Fără formalități — anexă** | F1, art. 299 (2) c) ✅ | **doar mediul rural**, lângă o locuință unifamilială, **≤ 20 m² cumulat**, **înălțime 2,5 m**, **fără fundație**, provizorie, demontabilă, lemn sau metal, cu PUG/RLU respectate | nu | nu cere ✅ (răspundere solidară cu proiectantul) | ca P1 + verificarea condițiilor pe teren + carte tehnică (schelet) + ghid pentru Registrul Național al Construcțiilor ❓ |
| **P3 Notificare** | art. 294 (2) a) (i) ✅: anexe **≤ 50 m² cumulat**, inclusiv cele sub 20 m² **cu fundație, permanente, nedemontabile**; doar rural intravilan, în afara zonelor protejate, **nu în localitățile rurale din zonele metropolitane** (N2 = baie/spațiu tehnic ≤ 25 m² în clădire existentă) | anexe care trec de condițiile F1 (de ex. modul standard ~3 m, fundație) | **da**: F-NOT_01 + proiect simplificat + taxă (½ din cota de autorizare) | **da**: arhitect cu drept de semnătură + inginer ✅ | F-NOT_01 precompletat + proiect simplificat **gata de semnat** + lista actelor; semnătura prin arhitectul partener (din 2027) |
| **P4 Autorizație de construire** | art. 259 + Anexa (PAC simplificat pentru P+M ≤ 150 m²) ✅ | **orașul**, zone protejate, tot ce nu intră mai sus | **da**: CU (F_CU_04) → avize → PAC → F_A_01; apoi anunțuri de început/sfârșit (F_A_08–11) | **da**: arhitect + ingineri; dirigintele de șantier ❓ | cerere CU precompletată, schelet PAC, lista avizelor din CU, coordonare; semnături prin parteneri |
| **P5 Mai mult de o anexă** | autorizație | case, 2+ module, spații comerciale | da | da | straturi adăugate peste P4 (structură, instalații, energie, avize complete) — 2027 |

**Atenție la promisiuni**: P1 și P2 nu înseamnă „fără reguli”. Amenzi fără notificare: 5.000–50.000 lei; fără autorizație: 50.000–1.000.000 lei (art. 357 (4)). Aplicația spune mereu „traseu probabil; certificatul de urbanism decide”.

## 3. Ce e modular (același nucleu, straturi peste)

```
Nucleu (toate nivelurile)    date proiect · desene 1:50 · 3D/randări · listă materiale · cost
 + strat P1/P2               fișă conformitate art. 299 · montaj · PV recepție · carte tehnică
 + strat P3                  F-NOT_01 · proiect simplificat (cartuș F_01, semnături) · taxe
 + strat P4                  F_CU_04 · schelet PAC · avize · F_A_01 · F_A_08–11
 + strat P5                  multi-modul · structură · instalații · energie
```

În cod: `src/features/permit-package/` (propus), un fișier per strat; fiecare strat declară ce cere (date, semnături) și ce produce (PDF-uri). Traseul din PermitTracker alege straturile.

## 4. Ordinea pentru MVP (până la 31 dec)

1. **P0 + P2** primele: se pot vinde fără arhitect, cu modulul jos (≤ 2,5 m, acoperiș plat) deja în aplicație.
2. **P1** (terasă / pergolă) din același strat.
3. **P3** „gata de semnat”: totul generat, semnătura vine cu arhitectul partener după 15 ian 2027.
4. **P4** după MVP (W1–W2 2027).

## 5. Întrebările deschise: ce am găsit (8 dec 2026)

Căutare în textul CATUC din repo + web (8 dec). Sursele web sunt bloguri și pagini de asigurători, nu texte oficiale: le folosim doar ca semnal.

### 5.1 „Fără fundație”: contează șuruburile de fundare? — **rămâne ❓**

- CATUC **nu definește „fundație”** (nici în Anexa 1, definiții) ✅. Art. 367 (2) vorbește de construcții temporare „cu sau fără fundație” ✅, deci legea face diferența, dar nu spune unde e granița.
- Bloguri de specialitate: fundația de beton turnată scoate anexa din „fără acte” (la sat → notificare, la oraș → autorizație). Nicio sursă nu clasifică piloții înșurubați ([kapal.ro](https://kapal.ro/articole/773-anexe-gospodaresti-ce-poti-construi-fara-autorizatie), [construieste.info](https://www.construieste.info/?p=22740), [artevis.ro](https://www.artevis.ro/cand-nu-ai-nevoie-de-autorizatie-de-construire/)).
- **Ce facem până se lămurește**: P2 implicit **pe tălpi / plăci de beton așezate, fără excavare și fără beton turnat** (se scot la demontare). Piloții înșurubați apar ca opțiune marcată „de confirmat la primărie”.
- **Drum legal pentru client**: art. 295 alin. 9 ✅ spune că o cerere către primărie „de încadrare a lucrărilor într-un anumit regim de autorizare” nu e notificare și se rezolvă ca petiție → clientul poate întreba primăria în scris. Putem genera această cerere în pachetul P2.

### 5.2 Cine întocmește și cine înscrie în Registrul Național al Construcțiilor — **lămurit în mare ✅**

- Cartea tehnică (care include proiectul de execuție) **se întocmește prin grija dezvoltatorului** și se predă beneficiarului: art. 530 alin. 2 ✅.
- **Beneficiarul o înscrie** în Registrul Național al Construcțiilor, în format digital: art. 530 alin. 9 ✅. La notificare, tot beneficiarul înscrie procesul-verbal de recepție (art. 298 alin. 6 ✅).
- **Până funcționează registrul**, copia procesului-verbal de recepție merge la ISC, fizic sau pe e-mail: art. 298 alin. 6 ✅ (scris pentru notificare; pentru P2 aplicăm la fel, prudent ❓). Nu am găsit o dată oficială de pornire a registrului.
- **Pentru ModulCA**: pachetul P2 dă clientului **cartea tehnică gata făcută** (proiect de execuție, PV recepție, instrucțiuni de exploatare) + pașii de înscriere + modelul de e-mail către ISC. Clientul (beneficiarul) înscrie.
- Semnătura pe proiectul de execuție P2: legea nu o cere la art. 299 ✅; rămâne ❓ dacă un proiect nesemnat e acceptat în carte tehnică → întrebare pentru arhitectul partener.

### 5.3 Ce asigurare ne trebuie — **lămurit ✅, costul ❓**

- **Art. 556 alin. 1** ✅: **proiectanții și consultanții** au obligația unei asigurări de răspundere civilă profesională pe durata contractului. Dacă ModulCA vinde pachetul P2 ca documentație de execuție, e proiectant / consultant → **ne trebuie poliță de RC profesională** înainte de vânzări reale.
- Alin. 5 și 7 ✅: cine **construiește** pentru alții (executant, dezvoltator) are nevoie și de asigurare pe 10 ani pentru vicii. **Nu ne privește cât vindem doar documentația**; ne privește dacă vom fabrica sau monta module.
- Produse existente: Allianz-Țiriac, Signal Iduna, UNIQA au poliță pentru arhitecți / proiectanți ([Allianz IPID](https://www.allianztiriac.ro/content/dam/onemarketing/cee/azro/documente/ipid/IPID_Raspundere_civila_Arhitecti_si_ingineri.pdf), [Signal Iduna PID](https://www.signal-iduna.ro/storage/2025/7/703/PID-Asigurarea-de-răspundere-civilă-profesională-a-arhitecților,-proiectanților-și-inginerilor-constructori.pdf)). Cost: o singură sursă nesusținută spune 0,5–2% din cifra de afaceri ❓ → **cerem oferte** (decizie Costin: cheltuială).

### 5.4 Agrement tehnic pentru modulul de lemn — **depinde ce vindem ✅/❓**

- Art. 557 ✅: „produs pentru construcții” = produs fabricat și pus pe piață ca să fie încorporat **permanent** în construcții. Art. 559 ✅: produsele cu standard armonizat merg pe marcaj CE + declarație de performanță (Reg. UE 305/2011); celelalte, pe **agrement tehnic**.
- **Dacă vindem doar documentația** (P0–P3) și clientul construiește cu un tâmplar din materiale cu marcaj CE (lemn C24, OSB, izolație): **nu e nevoie de agrement pentru modul**; contează declarațiile de performanță ale materialelor, puse în cartea tehnică.
- **Dacă vom fabrica și vinde module gata făcute**: modulul devine probabil „produs” → agrement tehnic (național) sau evaluare tehnică europeană ❓. Exemplu din piață: un producător de case modulare are agrement pe panourile de perete ([bucovinasip.ro](https://bucovinasip.ro/blog/case-modulare)). Regulamentul de agrement: [mdlpl.ro](https://www.mdlpl.ro/_documente/constructii/punct_info/Regulament_agrement_tehnic.pdf). Nu e nevoie pentru MVP.

### 5.5 Rămân pentru arhitectul partener (15 ian 2027)

1. Piloții înșurubați = „fundație” în sensul art. 299? (5.1)
2. Proiect de execuție P2 nesemnat acceptat în cartea tehnică? (5.2)
3. P1: chiar nu există limită de suprafață pentru terase demontabile și pergole?
4. Distanțele față de vecini din Codul civil (art. 612 și următoarele) pentru anexele fără acte.
5. Cât ar costa semnătura pe proiectul simplificat P3? Estimare din 18 dec: aprox. €400 (arhitect + inginer), facturate direct clientului de ei, în afara prețului nostru.
6. **„Înălțime 2,5 m” la art. 299 (2) c)**: înălțimea maximă totală sau la cornișă / streașină? Textul spune doar „înălțime 2,5 m” ✅ fără precizare. Contează pentru opțiunea de mai jos (5.7).

### 5.7 Opțiune pe listă (cerută de Costin, 8 dec): modul jos cu acoperiș în pantă

Variantă de rezervă: **2,5 m la cornișă / streașină / baza acoperișului** și **acoperiș în pantă** (de ex. într-o apă) peste, ca înălțimea interioară să crească (spații mai confortabile, alte funcțiuni). **Nu acum** — după MVP. Condiția: să fie admisă pe traseul fără formalități (întrebarea 6 din 5.5); dacă nu, merge pe notificare (P3). Captura ArchiCAD 8 (acoperiș într-o apă) e un punct de plecare.

### 5.6 Găsit pe drum (pentru mai târziu)

- **Art. 294 (2) a) (ii)** ✅: **o casă unifamilială parter, ≤ 150 m², în intravilanul rural, poate merge pe notificare**, dacă e făcută pe un **proiect-tip** pus la dispoziție de autorități (concurs cu OAR) sau pe proiect individual semnat, cu Ghidul OAR pentru specificul rural și aviz de la arhitectul-șef de județ. Pentru P5 (case modulare) e un traseu mult mai rapid decât autorizația → de studiat în 2027.
