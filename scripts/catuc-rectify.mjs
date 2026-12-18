/**
 * Applies the official rectification of Legea 169/2026 (M.Of. 862/14.10.2026)
 * to our CATUC copies. Usage: node scripts/catuc-rectify.mjs [--write]
 *
 * Rules: the "în loc de" text must match exactly and only once inside the cited
 * article (and lie in the cited alineat / literă). Anything else is listed and
 * left untouched. Only the characters that differ are changed. Re-running is safe.
 */
import { readFileSync, writeFileSync } from "node:fs";

const DIR = "docs/references/catuc/";
const MD = DIR + "catuc-169-2026-text.md";
const JSON_FILE = DIR + "catuc-169-2026-articole.json";
const write = process.argv.includes("--write");

/** Plain view of the text (no markdown asterisks, no NBSP) + map back to raw offsets. */
function plainView(raw) {
  let text = "";
  const map = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === "*") continue;
    text += raw[i] === "\u00a0" ? " " : raw[i];
    map.push(i);
  }
  return { text, map };
}

const trimDots = (s) => s.replace(/^\s*\.\.\.\s*/, "").replace(/\s*\.\.\.\s*$/, "").trim();
/** Drops the elision dots at the ends and splits on the ones in the middle. */
const segments = (quoted) => trimDots(quoted).split(/ \.\.\. /).map(trimDots);

function parseCorrections() {
  return readFileSync(DIR + "catuc-rectificare-mof-862-2026.md", "utf8")
    .split("\n")
    .filter((l) => l.startsWith("– la "))
    .map((line) => {
      const m = line.match(/^– la (.*?), în loc de: „(.*)“ se va citi: „(.*)“[;.]$/);
      if (!m) throw new Error("Unparsed line: " + line);
      const [, where, oldQ, newQ] = m;
      const num = (re) => where.match(re)?.[1];
      const oldS = segments(oldQ);
      const newS = segments(newQ);
      if (oldS.length !== newS.length) throw new Error("Segment mismatch: " + line);
      return {
        where,
        art: num(/art\. (\d+)/) && Number(num(/art\. (\d+)/)),
        alin: num(/alin\. \((\d+)\)/),
        lit: num(/lit\. ([a-z]+)\)/),
        pairs: oldS.map((o, i) => [o, newS[i]]),
      };
    });
}

function allIndexes(text, needle, from, to) {
  const out = [];
  for (let i = text.indexOf(needle, from); i !== -1 && i + needle.length <= to; i = text.indexOf(needle, i + 1)) out.push(i);
  return out;
}

/** The last "(n)" / "x)" list marker at or before `pos` — where a match really sits. */
function locate(text, start, pos, len) {
  const isMarker = (i) => i === 0 || /[.;:”"a-zăâîșțA-Z0-9)]/.test(text[i - 1]);
  let alin, lit;
  const re = /\((\d+)\)|([a-z]{1,2})\)/g;
  re.lastIndex = start;
  for (let m = re.exec(text); m && m.index < pos + Math.min(len, 5); m = re.exec(text)) {
    if (m[1]) {
      // a paragraph marker follows the previous sentence directly; references follow a space
      if (text[m.index - 1] !== " " && text[m.index - 1] !== "-" && isMarker(m.index)) { alin = m[1]; lit = undefined; }
    } else if (/[;:.,]/.test(text[m.index - 1] ?? "")) lit = m[2];
  }
  return { alin, lit };
}

/** Finds the article's range in the plain markdown text. */
function mdArticleRange(text, art) {
  const heads = allIndexes(text, `Articolul ${art}`, 0, text.length).filter((i) => !/\d/.test(text[i + `Articolul ${art}`.length]));
  if (heads.length !== 1) return { error: `${heads.length} headings for art. ${art}` };
  const next = text.indexOf(`Articolul ${art + 1}`, heads[0]);
  return { start: heads[0], end: next === -1 ? text.length : next };
}

/** Annex corrections: after art. 584; for a defined term, only its own table row. */
function annexRange(text, c, from) {
  const term = c.where.match(/termenului „(.+?)“/)?.[1];
  if (!term) return { start: from, end: text.length };
  const rows = allIndexes(text, `| ${term} |`, from, text.length);
  if (rows.length !== 1) return { error: `${rows.length} rows for ${term}` };
  return { start: rows[0], end: text.indexOf("\n", rows[0]) };
}

function applyAll(getRaw, setRaw, getRange, corrections) {
  const report = [];
  for (const c of corrections) {
    for (const [oldT, newT] of c.pairs) {
      const raw = getRaw(c);
      if (raw === undefined) { report.push({ c, status: "NOT IN FILE" }); continue; }
      const { text, map } = plainView(raw);
      const r = getRange(text, c);
      if (r.error) { report.push({ c, status: "NO MATCH", detail: r.error }); continue; }
      let hits = allIndexes(text, oldT, r.start, r.end);
      let done = allIndexes(text, newT, r.start, r.end);
      const inScope = (i, len) => {
        if (!c.art || (!c.alin && !c.lit)) return true;
        const at = locate(text, r.start, i, len);
        return (!c.alin || at.alin === c.alin) && (!c.lit || at.lit === c.lit);
      };
      if (hits.length > 1) hits = hits.filter((i) => inScope(i, oldT.length));
      done = done.filter((i) => !hits.some((h) => i >= h && i < h + oldT.length));
      if (hits.length === 0) {
        report.push({ c, status: done.length ? "ALREADY APPLIED" : "NO MATCH", detail: oldT });
        continue;
      }
      if (hits.length > 1) { report.push({ c, status: "NOT UNIQUE", detail: `${hits.length}× ${oldT}` }); continue; }
      const pos = hits[0];
      if (!inScope(pos, oldT.length)) {
        report.push({ c, status: "WRONG PLACE", detail: JSON.stringify(locate(text, r.start, pos, oldT.length)) });
        continue;
      }
      // change only the differing middle part
      let a = 0;
      while (a < oldT.length && a < newT.length && oldT[a] === newT[a]) a++;
      let b = 0;
      while (b < oldT.length - a && b < newT.length - a && oldT.at(-1 - b) === newT.at(-1 - b)) b++;
      const from = map[pos + a];
      const to = oldT.length - b === a ? from : map[pos + oldT.length - b - 1] + 1;
      if (raw.slice(from, to).includes("*")) { report.push({ c, status: "MARKUP INSIDE", detail: raw.slice(from, to) }); continue; }
      setRaw(c, raw.slice(0, from) + newT.slice(a, newT.length - b) + raw.slice(to));
      report.push({ c, status: "APPLIED" });
    }
  }
  return report;
}

function print(name, report) {
  const count = {};
  for (const r of report) count[r.status] = (count[r.status] ?? 0) + 1;
  console.log(`\n${name}:`, count);
  for (const r of report) if (!["APPLIED", "ALREADY APPLIED"].includes(r.status)) console.log(`  ${r.status} — ${r.c.where} — ${r.detail ?? ""}`);
}

const corrections = parseCorrections();
console.log(`${corrections.length} corrections`);

let md = readFileSync(MD, "utf8");
print(MD, applyAll(
  () => md,
  (_c, v) => { md = v; },
  (text, c) => {
    if (c.art) return mdArticleRange(text, c.art);
    return annexRange(text, c, mdArticleRange(text, 584).start);
  },
  corrections,
));

const jsonRaw = readFileSync(JSON_FILE, "utf8");
const law = JSON.parse(jsonRaw);
// the JSON keeps the annexes inside the last article (584)
const article = (c) => law.articles.find((a) => a.article === (c.art ?? 584));
print(JSON_FILE, applyAll(
  (c) => article(c)?.text,
  (c, v) => { article(c).text = v; },
  (text, c) => (c.art ? { start: 0, end: text.length } : annexRange(text, c, 0)),
  corrections,
));

if (write) {
  writeFileSync(MD, md);
  const eol = jsonRaw.includes("\r\n") ? "\r\n" : "\n";
  writeFileSync(JSON_FILE, JSON.stringify(law, null, 1).replace(/\n/g, eol));
  console.log("\nWritten.");
} else console.log("\nDry run. Add --write to save.");
