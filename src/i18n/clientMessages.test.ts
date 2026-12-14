import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ro from "./messages/ro.json";
import { CLIENT_PART, SERVER_ONLY, clientMessages } from "./clientMessages";

const SRC = path.resolve(__dirname, "..");
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? files(p) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
});
const resolve = (from: string, spec: string): string | null => {
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  return [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")].find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
};

/** Every file that reaches the browser: "use client" files and all they import. */
function browserFiles(): Map<string, string> {
  const seen = new Map<string, string>();
  const todo = files(SRC).filter((f) => /^\s*(\/\*[\s\S]*?\*\/\s*|\/\/.*\s*)*["']use client["']/.test(readFileSync(f, "utf8")));
  while (todo.length) {
    const f = todo.pop()!;
    if (seen.has(f) || !/\.tsx?$/.test(f)) continue;
    const code = readFileSync(f, "utf8");
    seen.set(f, code);
    for (const m of code.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g)) {
      const next = resolve(f, m[1]);
      if (next) todo.push(next);
    }
  }
  return seen;
}

describe("texts sent to the browser", () => {
  it("leaves out the server-only groups and keeps the rest", () => {
    const sent = clientMessages(ro);
    for (const key of SERVER_ONLY) expect(sent).not.toHaveProperty(key);
    expect(sent.showcase).toEqual({ nav: ro.showcase.nav });
    expect(sent.land).toBe(ro.land);
    expect(Object.keys(ro)).toEqual(expect.arrayContaining([...SERVER_ONLY, ...Object.keys(CLIENT_PART)]));
  });

  it("no browser component reads a text that is not sent", () => {
    const all = browserFiles();
    expect(all.size).toBeGreaterThan(100);
    const bad: string[] = [];
    for (const [f, code] of all) for (const m of code.matchAll(/useTranslations\(\s*(?:["'`]([\w.]*)["'`])?/g)) {
      const [group, part] = (m[1] ?? "").split(".");
      const parts = (CLIENT_PART as Record<string, readonly string[]>)[group];
      if (!group || (SERVER_ONLY as readonly string[]).includes(group) || (parts && !parts.includes(part))) bad.push(`${path.relative(SRC, f)}: ${m[1] ?? "(all)"}`);
    }
    expect(bad).toEqual([]);
  }, 30_000); // reads all source files: slow on a busy PC
});
