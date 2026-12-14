#!/usr/bin/env node
/**
 * 9.x Radar: reads the public feeds in docs/radar/sources.json plus the private
 * list (Costin's YouTube playlist) and writes what is new since the last run.
 * Free: no key, no account, no AI. One broken source never stops the others.
 *
 *   node scripts/radar/collect.mjs            # writes noutati-<date>.md and remembers what was seen
 *   node scripts/radar/collect.mjs --dry   # prints only, remembers nothing
 *
 * Private folder (never in the repo): RADAR_DIR or
 * ~/Documents/modulca-private/1-inputuri/01-site-uri/radar
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FEED_MAX, feedUrl, pageText, parseDatedMarkdown, parseFeed, pickNew, playlistId, report } from "./lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dir = process.env.RADAR_DIR || path.join(homedir(), "Documents", "modulca-private", "1-inputuri", "01-site-uri", "radar");
const dry = process.argv.includes("--dry");
const today = new Date().toISOString().slice(0, 10);
const json = (file, empty) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : empty);

const SEEN_MAX = 400;
const stateFile = path.join(dir, "stare.json");
const state = json(stateFile, {});
const sources = [...json(path.join(dir, "surse-private.json"), { sources: [] }).sources, ...json(path.join(root, "docs/radar/sources.json"), { sources: [] }).sources];

async function get(url) {
  let last;
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25_000), headers: { "user-agent": "Mozilla/5.0 (compatible; feed-reader)" } });
      if (res.ok) return await res.text();
      last = new Error(`HTTP ${res.status}`);
    } catch (e) { last = e; }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw last;
}

async function read(source) {
  const before = state[source.id];
  try {
    if (!URL.canParse(feedUrl(source)) || !feedUrl(source).startsWith("https://")) throw new Error("adresă greșită");
    if (source.kind === "youtube-playlist" && !playlistId(source.ref)) throw new Error("link de listă greșit");
    const body = await get(feedUrl(source));
    if (source.kind === "page") {
      const hash = createHash("sha256").update(pageText(body)).digest("hex");
      const changed = before && before.hash !== hash;
      return { source, fresh: changed ? [{ key: hash, title: "Pagina s-a schimbat, de citit", url: source.ref, date: today }] : [], next: { hash } };
    }
    const items = source.kind === "dated-markdown" ? parseDatedMarkdown(body, source.ref.replace(/\.md$/, "")) : parseFeed(body);
    const own = source.kind === "youtube-playlist";
    if (!items.length && !own) throw new Error("a răspuns, dar lista e goală (s-a schimbat formatul?)");
    const fresh = pickNew(items, before?.seen ?? [], { firstRun: !before, today, always: own });
    const keys = items.map((i) => i.key);
    return { source, fresh, full: own && items.length >= FEED_MAX, next: { seen: [...new Set([...keys, ...(before?.seen ?? [])])].slice(0, Math.max(SEEN_MAX, keys.length)) } };
  } catch (e) {
    return { source, fresh: [], error: e instanceof Error ? e.message : String(e) };
  }
}

const results = await Promise.all(sources.map(read));
const text = report({ today, results });
const fresh = results.reduce((n, r) => n + r.fresh.length, 0);

if (dry) console.log(text);
else {
  mkdirSync(dir, { recursive: true });
  // a second run on the same day must not replace the first list
  let file = path.join(dir, `noutati-${today}.md`);
  for (let n = 2; existsSync(file); n++) file = path.join(dir, `noutati-${today}-${n}.md`);
  writeFileSync(file, text);
  // the list is safe on disk first; only then is it "seen"
  for (const r of results) if (r.next) state[r.source.id] = r.next;
  writeFileSync(`${stateFile}.tmp`, JSON.stringify(state, null, 1));
  renameSync(`${stateFile}.tmp`, stateFile);
  console.log(file);
}
console.log(`${fresh} noutăți, ${results.filter((r) => !r.error).length}/${results.length} surse au răspuns.`);
for (const r of results) if (r.error) console.log(`⚠️ ${r.source.name}: ${r.error}`);
if (results.length && results.every((r) => r.error)) process.exitCode = 1;
