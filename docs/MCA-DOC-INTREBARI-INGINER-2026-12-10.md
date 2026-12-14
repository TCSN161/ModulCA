# Întrebări pentru inginerul de structuri / arhitectul partener (10 dec 2026)

**Adunat de**: 1.07 MAIN, ca să fie trimis o singură dată. **Ce e de verificat**: modulul de lemn 3,00 × 3,00 m (perete sandviș 25 cm, casetă de pardoseală 25 cm, acoperiș plat EPDM), în 4 înălțimi: jos 2,50 · jos îngropat 2,50 (≈ 2,20 m liber) · mediu 3,00 · înalt 3,30.

**Documente de atașat:**
- PDF-ul P2 complet: `docs/research/permit-package/5.30-sample-MCA-2026-0002-P2-ingropat.pdf`, cu planșele A-00…A-07 și IE-01;
- straturile: R10, `docs/research/2026-12-09-R10-real-build-ups-suppliers.md`;
- baza îngropată: R11, `docs/research/2026-12-09-R11-modul-ingropat-baza.md`;
- deciziile despre sistem: `docs/MCA-DOC-SISTEM-MODUL-DECIZII-2026-12-09.md`;
- modelul 3D al structurii: `scripts/blender/module_structure.py`.

## A. Structură (prioritare: de ele depind desenele P2)

1. **Grinzile acoperișului plat**: 5 × 12 cm la 62,5 cm, deschidere ≈ 2,60 m. Calculul nostru orientativ: ≈ 75 % din rezistență și săgeată ≈ 12 mm la zăpadă ≈ 2 kN/m². Ajung pentru zonele obișnuite? De la ce zonă de zăpadă trecem la 5 × 16 sau 10 × 15?
2. **Caseta de pardoseală**: grinzi 5 × 20 la 62,5 cm, rame 10 × 20, deschidere ≈ 2,80 m. Săgeata e acceptabilă pentru birou sau saună?
3. **Reazemele**: 9 reazeme reglabile (3 × 3, la 1,30 m). **Reazemul din mijloc e necesar** sau ajung două rânduri, pe laturi? Care e încărcarea concentrată la ridicarea cu macaraua?
4. **Contravântuirea**: OSB 12 mm pe cadru ajunge (vânt, transport, ridicare) sau trebuie 15 / 18 mm? Dacă trebuie mai gros, cum păstrăm 5 cm spre interior?
5. **Ancorarea la vânt fără fundație**: smulgere și alunecare pentru un modul de 3 × 3 m. Câte ancore înșurubate și unde (zona de vânt după CR 1-1-4)?
6. **Stâlpii de 10 × 10 la colțuri**: prinderea cadrelor de stâlpi și a modulelor între ele (două cadre alăturate).
6a. **Planșele A-08 și A-09** (detalii 1:5, 14 dec): sunt corecte secțiunile și ordinea straturilor la colț, la bază și la marginea acoperișului? Fibra de lemn de 55 mm stă **între** montanții panoului exterior (cum e desenat) sau **continuă peste ei** (rupe puntea termică, dar schimbă grosimea)? Grinzile de acoperiș: 5 × 12 sau 8 × 12 cm?
6b. **Casa în L, colțul interior**: cadrul fațadei stă la 10 cm de fața exterioară, cel al peretelui comun pe ax (2,5 cm diferență). Am desenat tot rândul pe linia fațadei, ca stâlpul și laturile cadrelor să fie în linie; panoul subțire al peretelui comun rămâne de 5 cm pe o parte și 10 cm pe cealaltă. E bine așa?

## B. Baza îngropată (R11)

7. Capacitatea portantă și tasarea pe patul de pietriș, fără fundație sub adâncimea de îngheț. Cum readucem modulul la nivel?
8. Cazul în care se inundă cuva: plutește modulul? Se strică caseta?
9. Marginile cuvei lângă alei sau vecini: trebuie bordură de sprijin?
10. Clasa de utilizare 3.1 ajunge pentru casetă sau talpa de jos trebuie tratată pentru clasa 3.2?
11. Cum se măsoară „înălțimea de la teren” (natural sau amenajat; CATUC / Legea 50/1991)?

## C. Anvelopă și fizica clădirii

12. **Izolația acoperișului** (decizia B2): pe acoperiș vrem 15–20 cm, nu PIR 60 mm. Ce alcătuire recomandați fără să depășim 2,50 m la P2? Acoperișul se îngroașă cu 4–10 cm.
12a. **Acoperiș cald cu PIR 100 (jos / jos îngropat) și PIR 120 (mediu / înalt)**, barieră de vapori pe platelaj: sunteți de acord ca alcătuire de bază? Golul de 120 între grinzi rămâne gol sau îl umplem cu vată? (R13: [2026-12-11-R13-izolatie-acoperis-variante.md](research/2026-12-11-R13-izolatie-acoperis-variante.md))
12b. **Hibrid** (vată 120 între grinzi + PIR 60 deasupra, aceeași grosime de 199 mm, U ≈ 0,19): faceți calculul higrotermic (EN ISO 13788 / EN 15026) la −15 și −21 °C, UR 50–60 %? Peste 1/3 din rezistență e sub platelaj.
12c. **Unde se măsoară 2,50 m**: la cel mai înalt punct al hidroizolației, cu panta 1:80 (≈ 3,5 cm) și cu atic? Panta se face din grinzi înclinate sau din pene de PIR?
12d. Cu PIR 100 modulul jos pierde 4 cm de liber (1,90 → 1,86). Putem lua din altă parte: podea 25 → 20 cm (grinzi ≈ 150) sau spațiu sub modul 0,15 → 0,10 m?
12e. Grinzi 80×120 pe ≈ 2,75 m, cu PIR 100–120 și zăpadă: ajung? Grinzi mai înalte consumă și mai mult din înălțime.
12f. Prinderea PIR 100–120 în OSB 18: lipit sau mecanic (șuruburi, smulgere)?
12g. La mediu / înalt: păstrăm totalul 3,00 / 3,30 (liber −6 cm) sau creștem cu 6 cm? Există limită de transport?
13. Calcul higrotermic (EN ISO 13788) pentru peretele de 25 cm și pentru acoperiș; sd-ul real al OSB-ului și al membranei.
14. Baie și saună: bariera de vapori și hidroizolația (la saună, folie de aluminiu).
15. Foc:
    - clasa fațadei din lemn, cu membrană și fibră de lemn în spatele ei;
    - distanțele față de casă și față de limita de proprietate (P118);
    - Broof pentru terasa cu EPDM.
16. Rostul dintre două module: izolație, etanșare, continuitatea hidroizolației.
17. Punțile termice la colțuri (stâlpii de 10 × 10) și la talpă.
18. Ventilația unui spațiu etanș de 6–9 m²: grile controlate sau un recuperator de cameră?
19. Distanța montanților de 62,5 cm, față de ≤ 600 mm cerut de unele plăci de fibră de lemn.

## D. Arhitectură (de la feedback-ul din 9 dec)

20. **Atica de jur împrejur**: ascunde panta, dar cum iese apa (guri prin atic sau jgheab ascuns)? Încape în 2,50 m?
21. **Tablă pe acoperiș** în loc de EPDM: de la ce pantă? Doar la acoperișul într-o apă?
22. Acoperișul într-o apă la modulul jos: unde se măsoară 2,50 m (la cornișă sau la coamă)?

Răspunsurile se trec în `MCA-DOC-SISTEM-MODUL-DECIZII-2026-12-09.md` și în generatorul P2. Până atunci, toate valorile din documente rămân marcate „orientativ, de confirmat de inginer”.
