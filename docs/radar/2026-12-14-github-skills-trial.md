# Trei skilluri de pe GitHub: verificare și prima probă (14 dec 2026, 1.08)

## Verificare (`radar:audit` + citire)

| Skill | Versiune | Ce conține | Rezultat |
|---|---|---|---|
| `vercel-labs/agent-skills` · react-best-practices (MIT) | `18e8440f8e9eebe072fe1617bf19af957e942a97` | 76 de fișiere, doar text | **OPRIT** de instrument, 2 rânduri ⛔: ambele sunt `dangerouslySetInnerHTML`, cod React obișnuit. Citite: SKILL.md și o parte din reguli, **nu toate cele 70** |
| `anthropics/skills` · frontend-design (Apache 2.0) | `c82f95bc9d46711013adb11f692bcd915f559ce0` | 2 fișiere text | curat; instrucțiunile citite întreg |
| `anthropics/claude-plugins-official` · claude-md-management (Apache 2.0) | `c976f697a0dd0ea98e9836908c6954f490674239` | text + 2 poze | curat; citit, fără `templates.md`; poate scrie în CLAUDE.md, cu aprobare |

**Niciunul nu e instalat.**

## Proba 1: regulile Vercel pe site

Bun deja: `optimizePackageImports`, scenele 3D încărcate doar la nevoie.

Găsit, măsurat pe modulca.eu (14 dec):

1. **Fiecare pagină trimite toate textele site-ului** (`src/app/layout.tsx`: `messages` întreg). Fișierul românesc are aprox. 180 KB. Grupurile `faq`, `press` și `legal` (15 KB) par folosite doar pe server; `showcase` (31 KB), în mare parte. Prima pagină: 274 KB HTML, 52 KB comprimat.
2. **JavaScript pe paginile publice**, comprimat: 391 KB pe prima pagină, 581 KB pe `/quiz`, 471 KB pe `/contact`. De aflat ce trage în plus `/quiz`.

Verdict: **util ca listă de control**. Se instalează doar dacă reparațiile de mai sus aduc un câștig măsurat și după ce sunt citite toate regulile.

## Proba 3: CLAUDE.md, după criteriile oficiale (doar propuneri)

De corectat, cu acordul lui Costin:

- „`git push origin master`” la sfârșitul sesiunii nu mai e valabil: GitHub cere PR și verificarea Quality Gate.
- „Build: `npx next build` (Turbopack)”: `npm run build` folosește webpack. De ales una.

## Urmează

Proba 2 (frontend-design) pe o singură pagină, după ce se încheie proba 1. Superpowers: nu se instalează, are propria metodă de lucru, care s-ar suprapune cu a noastră.
