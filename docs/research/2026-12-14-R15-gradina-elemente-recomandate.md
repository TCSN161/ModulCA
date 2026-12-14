# R15 · Grădina ca valoare adăugată: elemente recomandate, plan, peisagist (14 dec 2026)

Cerut de Costin pe 14 dec. **Stare: aprobat de Costin pe 14 dec; etapa A făcută (5.39).** Fără prețuri și fără nume de firme (repo public); notele de preț sunt în folderul privat (`4-venituri/`).

## 1. Decizii propuse

1. **Da** la „Adaugă și elemente recomandate”, ca alegere a clientului: *Doar esențialul* (cum e azi) / *Cu elemente recomandate*. Fiecare element se poate scoate.
2. Elementele se adaugă **în schiță**, nu le inventează motorul AI. Numai așa 3D, imaginea AI, PDF-ul și lista arată aceeași grădină.
3. **Schița grădinii e inclusă gratuit** în proiect: plan cotat + lista de elemente. O numim „schiță orientativă”, nu „proiect”.
4. **Proiectul detaliat** (specii pe poziții, irigații, iluminat, cote de teren, deviz) îl face un **peisagist partener**, la cerere și contra cost. Noi nu îl generăm.
5. Export **DXF**, nu DWG: se deschide în programele CAD uzuale. Rămâne la Architect / Constructor (structura 4.08, `unlock-dwg-export`).

## 2. De ce

- Firmele de module de grădină văzute la căutare au configurator cu preț, unele și terase sau vizualizare în grădină. La niciuna nu am găsit un plan al grădinii inclus gratuit (căutare scurtă, nu inventar complet).
- Serviciile online de grădini vând exact ce putem genera parțial: plan, listă de plante, listă de materiale, 3D. Plata separată se justifică la partea făcută de un om.
- Efectul unei amenajări bune asupra valorii percepute a casei: aproximativ 5–13 % în sondaje universitare din SUA (Virginia Tech 426-087). Nu sunt prețuri de vânzare și nu sunt date din România: **nu îl folosim ca promisiune**.

## 3. Ce avem deja

- Schiță deterministă cu 3 stiluri (`src/features/site-layout/`), dimensiuni cu surse în `dims.ts`, în 3D, în Randare și pe planul de situație din prezentarea de pe ecran (`presentation/plan/sitePlan.ts`). În PDF-ul descărcat lipsea; adăugată la etapa A.
- Bibliotecă: 6 articole în `src/knowledge/11-landscape/` (grădină, garduri, drenaj, zone de plantare).
- Lipsesc: elementele opționale, lista cu cantități, speciile legate de poziții, exportul DXF (nu e construit).

## 4. Elementele recomandate

| Element | Când îl recomandăm | Verificat în schiță | Regula legală (R3, R9) |
|---|---|---|---|
| Terasă descoperită lângă modul | mereu, dacă încape | nu blochează uși, alei, limita | demontabilă: fără formalități, în afara zonelor protejate |
| Pergolă deschisă peste locul de stat | stil modern / natural, soare dinspre sud sau vest | distanță la pereți și hotar | la fel; **cu acoperiș fix** devine terasă acoperită și intră la cei 20 m² cumulați |
| Straturi înălțate pentru legume | stil de familie | acces din ambele părți | – |
| Paravan sau gard viu spre vecin | locul de stat e aproape de hotar | 0,5 m de hotar până la 2 m înălțime (Neufert p. 438) | regulamentul local |
| Arbore de umbră | spre vest sau sud-vest | 2 m de hotar (Cod civil, art. 613); 4–6 m de clădire (Neufert p. 382) | regulamentul local are prioritate |
| Lumini pe alee | mereu | lângă alei, la 4 m | instalația: electrician |
| Butoi pentru apa de ploaie | mereu | lângă modul | – |
| Oglindă de apă mică | stil natural, la cerere | 4–6 ore de soare (Neufert p. 442); **nu se recomandă lângă locul de joacă** | – |

Regulă: cel mult 3–4 elemente odată, după utilizarea modulului (birou: umbră și intimitate; saună: terasă și paravan; atelier: platformă de lucru). O grădină mai plină nu e mai bună.

**Neufert ed. 4** (pagini tipărite): principii p. 427, garduri p. 430–431, pergole p. 432–433, alei p. 435, apă de ploaie p. 436, vegetație și distanțe p. 437–438, iaz p. 442. Folosim doar cifre reformulate, cu sursa.

## 5. Etape

| Etapă | Ce | Când | Gata când |
|---|---|---|---|
| **A** | Alegerea „Cu elemente recomandate” + primele 4: terasă, pergolă, paravan, butoi de apă; în 3D, Randare, promptul AI și planul din PDF; RO / EN / NL | W51, cât permite restul planului | proiectele vechi nu se schimbă; teste că nimic nu se suprapune, în toate stilurile |
| **B** | Pagina „Grădina” în PDF: plan cotat, cantități (m² de pavaj, m de gard viu, număr de arbori), 15–20 de specii orientative pe zone din România | ianuarie, înainte de lansare | un peisagist a citit lista de specii |
| **C** | Butonul „Vreau un peisagist” = cerere prin formularul de contact, spre peisagiștii parteneri (Costin îi are deja; fără nume în repo) | odată cu B, în ianuarie | cererea ajunge, cu acordul clientului pentru datele trimise |
| **D** | Export DXF pe straturi | după lansare | fișierul se deschide corect în două programe CAD |
| **E** | Specii pe poziții, irigații, iluminat, teren în pantă, deviz | după primele cereri reale | decis după cerere |

Biblioteca: articole despre terase și pergole, plante pe regiuni și apă de ploaie, scrise odată cu A și B.

## 6. De lămurit

- Cine semnează un proiect de grădină privată fără lucrări autorizabile: **nu am găsit o regulă clară**. De întrebat un peisagist, RUR sau OAR.
- Modelul cu peisagistul (comision sau plată directă) și prețurile: decizia lui Costin, în folderul privat.
- „DWG/DXF” apare deja ca funcție la Architect / Constructor, dar nu există. De marcat „în curând” până la etapa D (text de ofertă, cu acordul lui Costin).

## 7. Surse

Codul civil art. 613 (codulcivil.ro) · Virginia Tech Extension 426-087 · Neufert, *Architects' Data*, ed. 4 · R3 și R9 din acest folder. Căutări web din 14 dec 2026, citite ca rezumate, nu pagină cu pagină.
