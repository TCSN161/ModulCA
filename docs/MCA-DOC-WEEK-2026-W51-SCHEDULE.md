# W51 (Lun 14 – Dum 20 dec 2026): plan

Rescris de **1.07 MAIN** luni 14 dec, la închiderea W50. MAIN pentru W51: **1.08**.
Ciorna din 11 dec (în istoricul git) s-a făcut aproape toată înainte de termen; ce nu s-a făcut e mutat în §4.
Ritm: **max 2 sesiuni în paralel cât e Blender deschis, 3 fără**. MAIN verifică fiecare PR (și în browser) și unește PR-urile verzi. Întreabă înainte pe Costin pentru plăți, texte juridice, prețuri, migrații, securitate.

## 1. Obiectivele săptămânii

1. **Probele însoțite (V0)**, mutate pe **4–10 ian** (decis de Costin, 14 dec: nu a găsit încă oameni): 3–5 cunoscuți, pe rând, câte 45 min, față în față sau prin apel video, pe traseul de **anexă**. **Până atunci:** Costin pe telefonul lui săptămâna asta + 2–3 probe scurte de 15 min de sărbători (`MCA-DOC-PROBE-SCURTA-15MIN-2026-12-14.md`). Dacă până pe 10 ian nu sunt măcar 3 probe, propunerea MAIN e o beta cu puțini invitați urmăriți îndeaproape, nu deschisă tuturor (decide Costin). Țintă: 4 din 5 ajung la preț și la traseul legal fără ajutor, zero erori care blochează.
2. **Reparațiile din probe**, în aceeași zi când se poate.
3. **P2 gata de dat**: a doua citire a arhitectului, testul 4 pe un teren real. Plățile reale rămân oprite până răspunde contabilul.
4. **Grădina în randare și PDF** (5.38, partea a doua) și decizia despre configurator (5.37).

## 2. Zi cu zi

| Zi | MAIN + sesiuni | Costin |
|---|---|---|
| **Lun 14** | ✅ reparații V0 (#74), securitate (#73), Premium gratuit (#75), Termeni (#76), predare W50 → W51 | login Google ca administrator; alege 3–5 oameni; trimite mesajele către arhitect și contabil |
| **Mar 15** | ✅ scenariul probelor (`MCA-DOC-PROBE-V0-SCENARIU-2026-12-16.md`, #79, făcut luni); verificarea finală a traseului de anexă pe prod. **Fără teste 16:15–17:15** (mentenanță Supabase); după, `/api/health` | un mesaj și o abonare de probă de pe `/contact` |
| **Mie 16** | reparațiile mici din §4.2 (prețuri în format românesc, texte rămase în engleză) | verificarea pe telefonul lui (20 min) |
| **Joi 17** | 5.38 partea 2 (grădina în randare, Express, PDF); testul 4 | poza unui teren real + anexa dorită |
| **Vin 18** | 9.05 Radar; 3.x exporturile ArchiCAD comparate cu modelul Blender; închidere W51 + plan W52; resurse PC | exporturile ArchiCAD pe module (jos întâi) |
| **Sâm–Dum** | R14 prioritatea 2 (2.24), dacă probele sunt curate | — |

## 3. Lista lui Costin

| # | Ce | Termen |
|---|---|---|
| 1 | Login cu Google pe `/login` cu contul de administrator, apoi `/admin/analytics` și `/admin/gallery` | Lun 14 |
| 2 | Verificarea pe telefonul lui; 2–3 probe scurte de sărbători; 3–5 oameni pentru probele complete (numele nu intră în repo) | W51 · până pe 3 ian · 4–10 ian |
| 3 | Mesajele către arhitect și contabil (ciorne private, `5-parteneri`) | Lun 14 – Mar 15 |
| 4 | Un mesaj și o abonare reale de pe `/contact` | Mar 15 |
| 5 | Părerea despre configurator (PR #67, vezi §4.2) și despre cele 3 schițe de grădină | Joi 17 |
| 6 | Pagina de presă: „1 mai 2026” → „ianuarie 2027”? | oricând |
| 7 | Poza unui teren real + anexa dorită (testul 4) | Joi 17, cel târziu 20 dec |
| 8 | Deciziile B2 (izolația acoperișului) / B4 (reazemul din mijloc) / atica, după arhitect sau inginer | când vin răspunsurile |
| 9 | Exporturile ArchiCAD pe module | Vin 18 |
| 10 | OK pentru curățenie pe disc (§4.4) | când ai timp |
| 11 | `SENTRY_AUTH_TOKEN`; conturi Profitshare / 2Performant | când ai timp |

## 4. Mutate din W50 (nimic pierdut)

### 4.1 Poarta W50
- ✅ Anexa cap-coadă fără pictat pe hartă (testul 3, 11 dec) · ✅ Termeni + Confidențialitate, `REFERRAL_ENABLED=1`, `PLAN_LIMITS_ENFORCE=1` · ✅ specificații lemn / R7 / 2,5 m · ✅ copie a 5 tabele Supabase (12 dec, privat) · ❓ bugetul lunar sub 50 €: de verificat vineri.

### 4.2 Deschise, pe domenii
- **5.37 configurator (PR #67, deschis, ascuns)**: partea 2 (clic pe perete, finisaje, opțiuni) și partea 3 (salvare, distribuire, cerere de ofertă, PDF) doar după părerea lui Costin. Întrebări: prețul nu depinde de înălțime; foișorul deschis (9.180 €) și terasa acoperită (+7.776 €) par mari față de modulul izolat (10.692 €); estimarea include transport / montaj / TVA? (textele din aplicație și de pe paginile publice diferă); 5 utilizări fără tip de anexă lipsesc.
- **5.38 grădina, partea 2**: elementele schiței în promptul de randare, grădina în `RenderHouseScene` și imaginile Express, planul de situație cu grădină în PDF.
- **Terasa „cu acoperiș” sau „fără acoperiș”** (OK de la Costin, 14 dec; după seria de imagini): pentru Costin, terasa este un modul fără pereți, cu podea, stâlpi și acoperiș. Azi tipul „terasă” e doar podea, iar „foișorul” e modulul deschis complet. De făcut: alegerea la terasă în 3D, prețul, planșele (structură și acoperiș), grătarul mutat în afara acoperișului, regula „o terasă gratis la 3 camere”. Textul din Randare să spună „terasă acoperită”, nu „Gazebo”, iar camera din grădină să prefere partea cu terasa.
- **2.24 R14 prioritatea 2**: §11 din R14; dormitorul din 2 module; ferestrele sunt mereu centrate (nu există încă poziție).
- **Premium gratuit (#75)**: înainte de 1 feb un e-mail care anunță sfârșitul lunii gratuite (azi există doar pentru cele 3 luni).
- **Verificări nefăcute încă**: login Google pe prod, contul de administrator pe paginile de admin, un mesaj și o abonare reale, o casă nouă și o randare cu grădină pe prod, limba olandeză pe ecran, un telefon real.
- **Mărunte**: textul din interiorul planșelor tehnice e în engleză; pe telefon butonul AI acoperă butonul „mai departe”; pagina biroului de grădină spune 17,25 m² față de 9 m²; paginile de utilizare nu au preț; butoanele de pe pereți acoperă mobila în Configure; ~~pagina de prețuri folosește încă linkuri mailto~~ ✅; pagina de prețuri nu explică regula terasei; ~~în plimbare se poate trece prin partea plină a unui perete cu ușă~~ ✅; `visualize/CombinedScene3D.tsx` și `render/RenderScene3D.tsx` nu mai sunt folosite; planșele de autorizare arată mobila din amenajare, nu cea mutată de om; bannerul cookie acoperă bara de jos din configurator la prima vizită.
- **Din parcursul 1.08 (14 dec), nu blochează, de urmărit la probe**: ~~prețurile „€12,420”; notațiile F1 / N1 și P2 / P3 în pași; butonul gri „Creează proiectul”; textele în engleză din consultantul AI și Randare; lista de motoare AI~~ ✅ reparate pe 14 dec; ✅ și Previzualizarea arată casa adevărată, nu cuburi; rămân: turul virtual pornește cu fața spre gol; turul anunță că „pereții nu te opresc”.
- **De verificat, din 2.23**: mutarea ușii și plimbarea în demo, pe prod.
- **E4** (unirea pașilor): doar plan, după MVP.

### 4.3 Așteaptă pe alții
- Arhitect / inginer: a doua citire P2, P3, P4; B2, B4, atica, L-shape 2,5 cm (`MCA-DOC-INTREBARI-INGINER-2026-12-10.md`). Acord + DPA: 15 ian 2027.
- Arhitect: o terasă acoperită, fără pereți, lipită de casă sau de anexă, intră la suprafața construită și la pragul de 20 m²? Până la răspuns nu se schimbă regulile de suprafață.
- Contabil: factura pentru plata unică, TVA, e-Factura B2C (R12 §8) → migrația 019 + `INVOICING_ENABLED`, apoi vânzarea P2 / P3 și Stripe live.

### 4.4 Curățenie (numai cu OK-ul lui Costin)
- C: 5,9 GB liberi pe 14 dec. `node_modules` + `.next` din worktree-ul `shared-walls-533-67e3cb` (≈ 2,1 GB): se pot șterge, PR #73 e unit. Nu se golește niciodată `node_modules` printr-o legătură junction.
- Worktree-uri verificate pe 14 dec: `gifted-cray`, `p4-permit-532`, `shared-walls-533` nu au nimic nesalvat. `p3-sales-535` are doar 3 fișiere de test în `public/zz/`. `engines-318` are 85 imagini de lucru necomise (54 MB; 11 fișiere din 3.18 sunt pe master): de ales înainte de ștergere. `lucid-hodgkin`: repararea CRLF există deja pe master.
- **De păstrat**: `angry-chatelet-fc62db` are 4 fișiere de cod din aprilie necomise (ecran „Ai teren / Doar încerc”, mesaje la randare, PDF și Prezentare). Codul s-a schimbat mult de atunci; de citit ca idee pentru intrarea în aplicație, nu de unit.
- Ramurile locale `hungry-mayer` și `tech-specs-518`: conținutul e deja pe master.
- `docs/research/blender-3d/3.15/annex-kit-3.15.blend` din checkout-ul principal: modificat, necomis (salvat pe 9 dec). Nu se atinge până nu decide o sesiune Blender.
- Sesiunile vechi din noiembrie încă nearhivate: de arhivat cu OK-ul lui Costin.

### 4.5 Înainte de beta (11 ian)
Copii automate ale bazei · verificare completă · invitațiile · ciorne de conținut pe ianuarie (privat) · lista scurtă de 10 producători (până pe 22 dec) · banana-claude + WSL (ianuarie).

## 5. Ce e pornit pe prod (14 dec)

`REFERRAL_ENABLED=1` (recompensele oprite) · `PLAN_LIMITS_ENFORCE=1` · Express pornit, fără linkuri publice · vânzarea P2 / P3, facturarea și Stripe live oprite · motoarele AI plătite oprite pentru Premium gratuit · migrațiile 013–018 și 020–022 aplicate, **019 nu** · configuratorul ascuns.

**Premium gratuit (decis de Costin, 14 dec):** cont creat până la 31 ian 2027 → 3 luni; de la 1 feb → 1 lună; cine e pe listă → 3 luni oricând. Regula e în `src/features/beta/offer.ts`; datele apar și în texte (înscriere, Prețuri, FAQ, Termeni §5).

## 6. Jurnal

| Când | Eveniment |
|---|---|
| Lun 14 | **1.07 MAIN.** Parcurs complet al traseului de anexă; cinci reparații urgente unite (#74: pași în română, traseul legal probabil, înscriere înainte de proiect) și securitatea rutelor de e-mail și admin (#73). Cont de probă făcut de Costin pe prod: înscrierea și e-mailul de bun venit merg. Găsit: site-ul promitea 3 luni Premium tuturor, dar le primeau doar cei de pe listă → regula nouă (#75), cu panoul de proiecte în RO / EN / NL și limitele corecte; Termenii §5 (#76, text aprobat de Costin). Verificat pe prod: contul de probă are Premium 90 de zile, 10 proiecte, 50 imagini. Formularul de contact și abonarea nu au încă nicio înregistrare. **W50 închis**; restul mutat în §4. |
| Lun 14 (seara) | **1.08 MAIN preia.** Scenariul probelor, o pagină (#79). Traseul de anexă parcurs pe prod cu contul de probă, pe desktop și la lățime de telefon: se ajunge până la prezentare, dar opt lucruri puteau opri un om, reparate în #78: lacătul „Treci la Premium” rămânea după reîncărcarea paginii la un cont Premium; pe telefon butoanele rotunde acopereau „mai departe”, prețul și traseul legal; „Ce acte îmi trebuie?” era ascuns jos (acum e sus, în pasul Tehnic); „Înainte: desenează terenul” scotea omul din alegerea anexei; pasul 2 se deschidea la mijloc pe telefon; randarea AI desena altă clădire dacă apăsai întâi „Creează imaginea” (motorul primea o poză goală); Configurare arăta două prețuri pentru același modul; la Randare și Produse rândurile nu dădeau totalul (lipseau pereții). Niciun preț schimbat. |
| Lun 14 (noaptea) | **Probele complete mutate pe 4–10 ian**, cu acordul lui Costin. Varianta scurtă, 15 min pe telefon, prin proiectul demo fără cont: verificat local ca vizitator, la lățime de telefon, că se ajunge la preț și la „Probabil: Notificare”. De urmărit: pe telefon, în pasul Plan, prețul stă în spatele unui buton rotund fără text. |
| Lun 14 (noaptea) | **Reparațiile mici**, cerute de Costin: prețurile în formatul limbii (12.420 € / € 12.420 / €12,420) în toți pașii; pe telefon, în Plan, totalul e mereu în bara de jos; traseul legal fără coduri în alegerea anexei și în panoul de acte; consultantul AI și butoanele din Randare traduse; lista de motoare AI închisă sub „avansat”; explicație sub butonul gri „Creează proiectul”. Nicio sumă schimbată. Paginile de abonamente și instrumentele arhitectului au rămas cu formatul vechi. |
| Lun 14 (noaptea) | **Previzualizarea**, cerută de Costin: în loc de cuburi colorate se vede casa din lemn, cu uși, ferestre, acoperiș și terasă (aceeași scenă ca la varianta cu grădină); la mai multe module, numele camerei deasupra, cu culoarea din plan. Costul din fereastra modulului e acum cel din Configurare (era fără pereți). Colțurile fațadei închise în toate vederile 3D. Costin face verificarea pe telefonul lui miercuri sau joi. |
| Lun 14 (noaptea) | **Grădina în Randare** (5.38 partea 2, prima jumătate), cerută de Costin: cameră nouă „Cu grădina”, toată casa în schița de grădină, văzută de sus, dinspre intrare; cele trei stiluri se schimbă pe loc; AI-ul primește imaginea și lista elementelor desenate (alee, terasă, straturi, arbori). Rămân: grădina în imaginile Express și în planul de situație din PDF. |
| Lun 14 (noaptea) | **Randare, seara și noaptea**: vederea 3D era prea maronie, respectiv prea întunecată; acum ferestrele sunt luminate și lămpile aleii aprinse. Prima imagine AI „Cu grădina” făcută pe site (păstrează casa, aleea, terasa). Celelalte 10 cerute de Costin: ✅ făcute tot luni. De făcut: limita zilnică scrisă lângă cea lunară. |
| Lun 14 (noaptea) | **5.39 Grădina, elemente recomandate** (R15, etapa A): clientul alege „Doar esențialul” sau „Cu elemente recomandate” (terasă, pergolă, paravan, butoi pentru ploaie), fiecare cu comutator; apar la fel în 3D, în cererea către AI și pe planul de situație, acum și în PDF-ul descărcat. Fără alegere, grădina rămâne cea de dinainte. Urmează etapa B + C în ianuarie (pagina „Grădina” în PDF, cererea către peisagist). |
| Lun 14 (noaptea) | **Pagini mai ușoare și mărunte**: `/quiz` încarcă biblioteca de PDF doar la descărcare, `/contact` nu mai încarcă biblioteca de validare; textele citite doar pe server nu se mai trimit cu fiecare pagină (`src/i18n/clientMessages.ts`, cu test de pază); în turul virtual oprește și partea plină a peretelui cu ușă; butoanele „Contactează-ne” din Prețuri duc la formular. |
| Lun 14 (noaptea) | **Testul de stil, camera și planșele**: `/quiz` e în română și olandeză, cu tot cu PDF (#90). În Randare: cursor „Înălțimea camerei” (pornește de la 1,60 m) și vederea „Din grădină, la nivelul ochilor” (#91). Pachetul de documente, cerut de Costin: straturile se întorc la colțuri, planul și secțiunea arată structura reală (stâlpi 10 × 10, cadre, montanții panourilor, grinzi), plus două planșe noi la 1:5: A-08 (colț, margine gol, îmbinare între module) și A-09 (bază, acoperiș, planul grinzilor). Cotele vin din deciziile din 8–11 dec; rămân de confirmat de inginer. |
| Lun 14 (noaptea) | **Vederea din grădină ca o fotografie de arhitectură**: camera stă dreaptă la 1,60 m (pereții rămân verticali), obiectiv de 35 mm, ceva mai departe, două fațade în cadru, casa ușor lateral. Rezoluția „Înaltă” dă acum cu adevărat 1536 × 864 la planurile plătite (dădea 768 × 432). La #92, cadrele și stâlpii sunt în linie la colțul casei în L. Măsurat pe site: `/quiz` 581 → 453 KB, `/contact` 471 → 438 KB de cod. |
| Lun 14 (noaptea) | **Viață și nori în randările AI**: „Adaugă oameni” alege o scenă potrivită cu grădina, lumina sau camera (copii cu baloane, prieteni la masă, câine, pisică), cu butonul „Altă scenă”. Pornită de la început la grădină, exterior și interior; oprită la vederea de sus și la poza proprie; baia și sauna rămân fără oameni. Cerul are nori potriviți cu ora, fără cost în plus. La #94, camera din grădină stă cu adevărat la 1,60 m (o limită o ținea la 2 m). |
