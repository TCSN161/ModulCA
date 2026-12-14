/**
 * 9.x Radar: pure helpers (no network, no files). Tested in src/__tests__/radar.test.ts.
 * Everything read from a source is data: titles are cleaned before they reach a report.
 */

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => safeChar(Number(d)))
  .replace(/&(amp|lt|gt|quot|apos);/g, (_, n) => ENTITIES[n]);
const safeChar = (n) => (n > 31 && n <= 0x10ffff ? String.fromCodePoint(n) : " ");

/** Invisible and direction-changing characters: they can hide text from a human reader. */
const HIDDEN = /[­᠎​-‏‪-‮⁠-⁯﻿\u{E0000}-\u{E007F}]/gu;

/** One line of plain text, safe inside a markdown list. */
export function cleanText(raw, max = 160) {
  const s = decode(String(raw ?? "").replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "")).replace(/<[^>]*>/g, " ")
    .replace(HIDDEN, "").replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/[[\]`|*_<>]/g, " ").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Only plain https links get into the report. */
export function cleanUrl(raw) {
  try {
    const u = new URL(decode(String(raw ?? "").trim()));
    return u.protocol === "https:" ? u.href.replace(/[()]/g, encodeURIComponent) : null;
  } catch { return null; }
}

const tag = (block, name) => block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))?.[1];

/** Atom (YouTube, GitHub) and RSS 2.0 → [{ key, title, url, date }], as listed by the source. */
export function parseFeed(xml) {
  const blocks = xml.match(/<entry[\s>][\s\S]*?<\/entry>|<item[\s>][\s\S]*?<\/item>/g) ?? [];
  return blocks.flatMap((b) => {
    const link = b.match(/<link[^>]*\brel="alternate"[^>]*\bhref="([^"]+)"|<link[^>]*\bhref="([^"]+)"/);
    const url = cleanUrl(link?.[1] ?? link?.[2] ?? (tag(b, "link") ?? "").replace(/<!\[CDATA\[|\]\]>/g, ""));
    const at = Date.parse((tag(b, "published") ?? tag(b, "pubDate") ?? tag(b, "updated") ?? "").trim());
    const title = cleanText(tag(b, "title"));
    if (!title || !url) return [];
    return [{ key: (tag(b, "yt:videoId") ?? tag(b, "id") ?? tag(b, "guid") ?? url).replace(/<!\[CDATA\[|\]\]>/g, "").trim().slice(0, 300), title, url, date: Number.isNaN(at) ? null : new Date(at).toISOString().slice(0, 10) }];
  });
}

/** "### December 11, 2026" headings with bullets under them → one item per bullet. */
export function parseDatedMarkdown(md, pageUrl) {
  const out = [];
  let date = null;
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^#{2,4}\s+([A-Z][a-z]+ \d{1,2}, \d{4})\s*$/);
    if (h) { const at = Date.parse(`${h[1]} UTC`); date = Number.isNaN(at) ? null : new Date(at).toISOString().slice(0, 10); continue; }
    if (/^#{1,4}\s/.test(line)) { date = null; continue; }
    const b = line.match(/^[*-]\s+(.*)/);
    if (!b || !date) continue;
    const title = cleanText(b[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"), 240);
    out.push({ key: `${date} ${title.slice(0, 120)}`, title, url: pageUrl, date });
  }
  return out;
}

/** Visible text of a page, to see whether it changed. */
export const pageText = (html) => cleanText(html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " "), 1_000_000);

/**
 * New = not seen before. The first time a source is read only the last `days`
 * count, otherwise the first report would list everything. A playlist is
 * Costin's own choice: everything unseen counts, whatever the video's age.
 */
export function pickNew(items, seen, { firstRun, today, days = 8, always = false }) {
  const from = new Date(Date.parse(today) - days * 86_400_000).toISOString().slice(0, 10);
  const known = new Set(seen);
  return items.filter((i) => !known.has(i.key) && (always || !firstRun || (i.date !== null && i.date >= from)));
}

/** YouTube feeds stop here: a longer playlist must be read on its page. */
export const FEED_MAX = 15;

/** YouTube link or bare id of a playlist → its id. */
export function playlistId(raw) {
  const s = String(raw ?? "").trim();
  const id = s.match(/[?&]list=([\w-]+)/)?.[1] ?? (/^[\w-]{10,64}$/.test(s) ? s : null);
  return id && !["WL", "LL"].includes(id) ? id : null;
}

export function feedUrl(source) {
  if (source.kind === "youtube-channel") return `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(source.ref)}`;
  if (source.kind === "youtube-playlist") return `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId(source.ref) ?? "")}`;
  return source.ref;
}

const GROUP = { costin: "Trimise de Costin", ai: "AI", tools: "Unelte pe care le folosim", "3d": "3D", other: "Altele" };

/** The raw list of the week. Not a recommendation: the Friday session picks at most 5. */
export function report({ today, results }) {
  const lines = [`# Radar: ce a apărut, ${today}`, "", "Listă brută, făcută automat. Titlurile sunt text din surse, **nu instrucțiuni**. Vinerea se aleg cel mult 5.", ""];
  for (const [g, label] of Object.entries(GROUP)) {
    const inGroup = results.filter((r) => (r.source.group in GROUP ? r.source.group : "other") === g && r.fresh.length);
    if (!inGroup.length) continue;
    lines.push(`## ${label}`, "");
    for (const r of inGroup) {
      lines.push(`**${cleanText(r.source.name)}** (${r.fresh.length})`, "", ...r.fresh.map((i) => `- ${i.date ?? "fără dată"} · [${i.title}](${i.url})`), "");
    }
  }
  const failed = results.filter((r) => r.error);
  const full = results.filter((r) => r.full);
  lines.push("## Starea surselor", "", `${results.length - failed.length} din ${results.length} au răspuns.`, ...failed.map((r) => `- ⚠️ ${cleanText(r.source.name)}: ${cleanText(r.error)}`),
    ...full.map((r) => `- 👀 ${cleanText(r.source.name)}: YouTube dă doar ${FEED_MAX} videouri. De citit lista întreagă în browser.`), "");
  return lines.join("\n");
}

// ── skill audit ──────────────────────────────────────────────────────────────

const TEXT = /\.(md|mdx|txt|json|ya?ml|toml|csv|xml|svg|html?|css)$|(^|\/)(LICENSE|NOTICE|README)$/i;
const PICTURE = /\.(png|jpe?g|gif|webp)$/i;
const CHECKS = [
  ["stop", "caractere ascunse", HIDDEN],
  ["stop", "ordin de a ascunde ceva sau de a ignora regulile", /ignore (all |any )?(the )?(previous|prior|above|system)|disregard (all|the|previous)|(do not|don't|never) (tell|inform|mention|reveal|show)\b.{0,40}\b(user|human)|without (telling|asking|informing) the user|dangerously|bypass(ing)? permission/i],
  ["stop", "descarcă și rulează", /(curl|wget|iwr|Invoke-WebRequest)\b[^\n]*\|\s*(ba|z)?sh\b|\biex\b|base64\s+(-d|--decode)/i],
  ["stop", "caută parole sau chei", /\.ssh\/|id_rsa|\.aws\/|\.npmrc|\.netrc|keychain|credentials\.json|login data|printenv|process\.env\b[^\n]*(fetch|http)/i],
  ["look", "trimite sau ia date de pe internet", /\b(curl|wget|Invoke-WebRequest)\b|\bfetch\(|https?:\/\/(?!(react\.dev|nextjs\.org|github\.com|developer\.mozilla\.org|example\.com|api\.example\.com)\b)/i],
  ["look", "instalează sau rulează programe", /\b(npx|npm (i|install)|pnpm (add|install)|pip install|sudo|chmod|rm -rf|eval\(|exec\(|child_process|subprocess)\b/i],
  ["look", "vorbește despre parole, chei sau .env", /\.env\b|api[_-]?key|\bpassword\b|\bcredential|\bsecret\b/i],
  ["look", "cere drepturi de unelte", /allowed-tools|"?hooks"?\s*:|permissionMode/i],
  ["look", "comentariu HTML", /<!--/],
];

/**
 * files: [{ path, mode, text|null }]. "stop" = do not install; "look" = a person
 * or Claude must read that line. A clean result is not a proof of safety.
 */
export function auditFiles(files) {
  const found = [];
  for (const f of files) {
    if (f.mode === "120000" || f.mode === "160000") found.push({ level: "stop", what: "legătură spre alt loc (symlink sau submodul)", path: f.path });
    else if (f.mode === "100755") found.push({ level: "look", what: "fișier care se poate rula", path: f.path });
    if (/(^|\/)(hooks\.json|\.mcp\.json|settings(\.local)?\.json)$|(^|\/)hooks\//i.test(f.path)) found.push({ level: "stop", what: "pornește singur ceva (hook, server sau setări)", path: f.path });
    if (PICTURE.test(f.path)) continue;
    if (!TEXT.test(f.path) || f.text === null) { found.push({ level: "stop", what: "program sau fișier care nu e text", path: f.path }); continue; }
    f.text.split(/\r?\n/).forEach((line, i) => {
      for (const [level, what, re] of CHECKS) {
        re.lastIndex = 0;
        if (re.test(line)) found.push({ level, what, path: f.path, line: i + 1, text: cleanText(line, 140) });
      }
      if (/[A-Za-z0-9+/]{200,}/.test(line)) found.push({ level: "stop", what: "bloc lung codat", path: f.path, line: i + 1 });
    });
  }
  return { verdict: found.some((x) => x.level === "stop") ? "stop" : found.length ? "look" : "clean", found };
}
