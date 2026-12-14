// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ro from "./messages/ro.json";
import nl from "./messages/nl.json";
import { dataKey } from "./useDataText";
import { getPresetsForType, FLOOR_MATERIALS, WALL_MATERIALS } from "@/features/design/layouts";
import { STYLE_PINS, PROMPT_TEMPLATES, RENDER_RESOLUTIONS } from "@/features/design/components/render/renderConstants";
import { MODULE_TYPES } from "@/shared/types";

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return e.name.endsWith(".tsx") && !e.name.includes(".test.") ? [p] : [];
  });
}

const missing = (messages: { ui: Record<string, string>; data: Record<string, string> }, texts: Iterable<string>) =>
  [...new Set(texts)].filter((t) => /[a-z]/i.test(t) && !(dataKey(t) in messages.ui) && !(dataKey(t) in messages.data));

/** Every tx("…") and <Tx text="…" /> in the code (useUiText). */
const inCode = sources("src").flatMap((f) => {
  const src = readFileSync(f, "utf8");
  if (!src.includes("useUiText")) return [];
  return [...src.matchAll(/\btx\(("(?:[^"\\]|\\.)*")\)|<Tx text=("[^"]*")/g)].map((m) => JSON.parse(m[1] ?? m[2]) as string);
});

/** Labels that live in data files and are translated when shown. */
const inData = [
  ...MODULE_TYPES.flatMap((m) => getPresetsForType(m.id).flatMap((p) => p.furniture.map((f) => f.label))),
  ...[...FLOOR_MATERIALS, ...WALL_MATERIALS].map((m) => m.label),
  ...Object.values(STYLE_PINS).flat().flatMap((p) => [p.label, p.cat]),
  ...Object.values(PROMPT_TEMPLATES).flatMap((p) => [p.label, p.description]),
  ...Object.values(RENDER_RESOLUTIONS).map((r) => r.label),
];

describe("useUiText: no English left in the project steps", () => {
  it("finds the texts in the code", () => expect(inCode.length).toBeGreaterThan(300));
  it("every text has Romanian", () => expect(missing(ro, [...inCode, ...inData])).toEqual([]));
  it("every text has Dutch", () => expect(missing(nl, [...inCode, ...inData])).toEqual([]));
});
