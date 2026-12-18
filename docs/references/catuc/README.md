# CATUC 169/2026 — Reference Files

**Law**: Legea nr. 169/2026 — Codul Amenajării Teritoriului, Urbanismului și Construcțiilor  
**Published**: Monitorul Oficial nr. 661/10.08.2026  
**Effective**: 25.08.2026  
**Rectified**: Monitorul Oficial nr. 862/14.10.2026 (74 corrections; 73 applied here on 18.12.2026, see below)  
**Abrogates**: Legea 50/1991 (autorizare construcții) + Legea 350/2001 (amenajarea teritoriului și urbanismul)  
**Source URL**: https://legislatie.just.ro/Public/DetaliiDocumentAfis/313329

---

## Files in this folder

| File | Size | Type | Purpose |
|---|---|---|---|
| `catuc-169-2026-text.md` | 1.25 MB | Markdown | Cleaned legal text for RAG/search/NeufertAI knowledge base. ⚠️ Formatting partially broken — needs cleanup pass (cuvinte lipite "urbanismPARTEA", bold-uri sparte) |
| `catuc-169-2026-articole.json` | 1.25 MB | Structured JSON | Parsed per-article data. Used by the CATUC checker and notification profile engine. Articles 415 and 524 headings may need manual detection fix |
| `CATUC copiat de pe site copy paste 169.2026.docx` | 599 KB | Microsoft Word | **ORIGINAL SOURCE** — copy/paste from legislatie.just.ro. Keep as audit trail: if `.md` has cleanup errors, we recover from here |
| `CATUC _ Clarificari privind 169.2026.pdf` | 646 KB | PDF | **DIFFERENT CONTENT!** Ministry of Development clarifications — 15 items answering common application questions. NOT the law text; a separate official document. Integrate into knowledge base as its own chapter |
| `catuc-clarificari-ocr.md` | 36 KB | Markdown | Transcription of the first Ministry clarifications (15 items) |
| `catuc-clarificari-set2-2026-10-20.md` | 11 KB | Markdown | Transcription of the second Ministry clarifications, 20.10.2026 (6 items). Ministry guidance, not law |
| `catuc-rectificare-mof-862-2026.md` | 13 KB | Markdown | Official text of the rectification; input of `scripts/catuc-rectify.mjs` |

---

## Rectification applied on 18.12.2026

- **Source**: Rectificare, Monitorul Oficial nr. 862 din 14.10.2026 — https://legislatie.just.ro/Public/DetaliiDocumentAfis/315198 (74 corrections).
- **How**: `node scripts/catuc-rectify.mjs --write`. A correction is applied only if the official "în loc de" text matches exactly and once, inside the cited article, alineat and literă. A second run changes nothing.
- **Applied**: 73 of 74, identically in `catuc-169-2026-text.md` and `catuc-169-2026-articole.json` (art. 506 alin. (4) has two replacements).
- **NOT applied — 1**: **art. 150 alin. (14)**. The rectification quotes "conform art. 161 alin. (1) **lit. a)**"; our copy has "lit a)", without the dot, so there is no exact match. Official reading: **art. 160 alin. (1) lit. a)** instead of art. 161. Until someone fixes it by hand, our copy still says 161 there.
- The `.docx` is untouched: it is the text **before** the rectification.
- Most corrections are wrong cross-references and typing errors. Examples that change the meaning: art. 92 alin. (10) (45 working days from publication, not 60 from entry into force), art. 89 alin. (9) lit. a) ("aviz de inițiere", not "aviz de oportunitate"), art. 570 alin. (1) lit. z) ("**ne**angajarea", not "angajarea"), annex 1 "SNAOPSN" (adds Serviciul de Telecomunicații Speciale).

## Bills that would change CATUC — NOT law (checked 18.12.2026)

Both were adopted by the Senate on 25.11.2026 and sent to the Chamber of Deputies. Do not merge them into the files above before publication in Monitorul Oficial.

- **L597/2026** — https://www.senat.ro/legis/lista.aspx?nr_cls=L597&an_cls=2026 — rewrites art. 301 (regularization); also **repeals art. 357 and 144** and moves the fines to a new art. 570. If it passes, re-check every "art. 357" citation in our code.
- **L638/2026** — https://www.senat.ro/legis/lista.aspx?nr_cls=L638&an_cls=2026 — adds art. 582¹ (proof of the completion date) and a new definition of POT.

---

## Provenance

- **Date copied**: October 2026 (user's own action, before this session)
- **Who cleaned MD**: User (manual markdown cleanup pass)
- **Status of JSON**: Auto-parsed from text, with known gaps (articles 415, 524 headings)
- **Where tracked in code**: Will be referenced by `src/knowledge/06-regulations/RO/CATUC-169-2026.md` (NEW doc to write) and `src/features/design/components/technical/PermitTracker.tsx` logic

---

## Key articles relevant to modular construction

| Article | Topic | Impact |
|---|---|---|
| Art. 294(2)(a)(ii) | Notification for P / D+P houses up to 150m² | Allows modular up to 16 modules × 9m² = 144m² under NOTIFICATION, not full building permit |
| Art. 295-298 | Notification procedure | Tacit approval 15 working days after receipt (art. 296 alin. (1) lit. a)) |
| Art. 299(2)(c) | No-formalities for annexes ≤ 20m² rural | Studio preset (2 modules × 9m²) DOES NOT qualify — modules are 3m tall vs annex threshold |
| Art. 415 | TBD — needs heading fix in JSON | Impact on construction authorization |
| Art. 524 | TBD — needs heading fix in JSON | Impact on compliance |

---

## Transition rules (CATUC vs old laws)

The law entered force 25.08.2026. All project documentation after this date MUST reference CATUC, not Legea 50/1991 or 350/2001.

**Project state ModulCA (2026-11-19)**: 11 code/doc files STILL reference repealed laws. Fix pending in Phase 2 (see [[MCA-DOC-AUDIT-2026-11-19]] CHECK-A8).

---

## DO NOT DELETE

The original 4 files are needed:
- `.md` for runtime (code reads this for AI context)
- `.json` for structured lookups (checker engine reads this)
- `.docx` for audit trail (if `.md` has error, recover from here)
- `.pdf` for Ministry Clarifications (separate legal document from the law itself)

---

## Related docs

- [[../../MCA-DOC-STATUS-2026-11-19]]
- [[../../MCA-DOC-AUDIT-2026-11-19]]
- [[../../MCA-STRAT-2026-11-19-reboot]]
- `docs/sessions/active/2026-04-20-captain-handoff.md` (original Captain plan, now obsolete for launch dates)

---

*Last updated: 2026-12-18 (rectification + second clarifications). Next review when NotebookLM synthesis completes.*
