#!/usr/bin/env node
/**
 * 9.x Radar: first safety check of a skill or plugin from GitHub. Reads the
 * files at one fixed version, installs nothing, runs nothing, writes nothing.
 *
 *   node scripts/radar/audit-skill.mjs vercel-labs/agent-skills skills/react-best-practices
 *
 * Exit code 2 = "stop". "clean" is not a proof: the files are still read by
 * Claude before anything is installed (docs/radar/README.md).
 */
import { auditFiles } from "./lib.mjs";

const [repo, folder = "", ref = ""] = process.argv.slice(2);
if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? "")) { console.error("Folosire: node scripts/radar/audit-skill.mjs <owner/repo> <folder> [versiune]"); process.exit(1); }

const api = async (p) => {
  const res = await fetch(`https://api.github.com/repos/${repo}${p}`, { headers: { accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`GitHub ${p}: HTTP ${res.status}`);
  return res.json();
};

const info = await api("");
const commit = await api(`/commits/${encodeURIComponent(ref || info.default_branch)}`);
const tree = await api(`/git/trees/${commit.sha}?recursive=1`);
if (tree.truncated) throw new Error("repo prea mare: lista de fișiere e incompletă, verificarea nu e valabilă");
const prefix = folder ? `${folder.replace(/\/+$/, "")}/` : "";
const picked = tree.tree.filter((f) => f.type !== "tree" && f.path.startsWith(prefix));
if (!picked.length) throw new Error("niciun fișier în folderul cerut");
if (picked.length > 400) throw new Error(`${picked.length} fișiere: alege un folder mai mic`);

const files = [];
for (const f of picked) {
  let text = null;
  if (f.type === "blob" && f.mode !== "120000") {
    const res = await fetch(`https://raw.githubusercontent.com/${repo}/${commit.sha}/${f.path.split("/").map(encodeURIComponent).join("/")}`, { signal: AbortSignal.timeout(25_000) });
    if (!res.ok) throw new Error(`${f.path}: HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!bytes.includes(0)) text = bytes.toString("utf8");
  }
  files.push({ path: f.path, mode: f.mode, text });
}

const { verdict, found } = auditFiles(files);
console.log(`${repo}/${prefix} @ ${commit.sha}`);
console.log(`Proprietar: ${info.owner.login} (${info.owner.type}) · creat ${info.created_at.slice(0, 10)} · ultima schimbare ${commit.commit.committer.date.slice(0, 10)} · licență ${info.license?.spdx_id ?? "nespecificată la nivel de repo"}`);
console.log(`${files.length} fișiere citite. Rezultat: ${{ stop: "OPRIT", look: "DE CITIT", clean: "NIMIC SUSPECT GĂSIT" }[verdict]}`);
for (const x of found) console.log(`${x.level === "stop" ? "⛔" : "👀"} ${x.what}: ${x.path}${x.line ? `:${x.line}` : ""}${x.text ? `  ${x.text}` : ""}`);
if (verdict === "stop") process.exitCode = 2;
