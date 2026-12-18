/**
 * Data checks for the public catalogue. With EXPORT_SCENES=<file> it also
 * writes the scene JSON that docs/research/blender-3d/uses/render_uses.py reads.
 */
import { writeFileSync } from "node:fs";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { modelFrame } from "@/features/design/layouts";
import { realGlbPath } from "@/features/design/components/shared/realModels";
import { USE_CASES, moduleItems, whatsappHref } from "./uses";

function glbFor(it: ReturnType<typeof moduleItems>[number]) {
  const f = modelFrame(it);
  return it.glb ?? realGlbPath(it.label, f.modelW, f.modelD);
}

describe("public use catalogue", () => {
  it("has unique slugs and furniture that exists", () => {
    expect(new Set(USE_CASES.map((u) => u.slug)).size).toBe(USE_CASES.length);
    for (const u of USE_CASES) {
      for (const m of u.modules) {
        if (m.preset) expect(moduleItems(m).length, `${u.slug} ${m.type}/${m.preset}`).toBeGreaterThan(0);
        for (const it of moduleItems(m)) {
          const glb = glbFor(it);
          if (glb) expect(existsSync(path.join("public", glb)), glb).toBe(true);
        }
      }
    }
  });

  it("shows WhatsApp only with a configured number", () => {
    expect(whatsappHref("x", "")).toBeNull();
    expect(whatsappHref("a b", "+40 700 000 000")).toBe("https://wa.me/40700000000?text=a%20b");
  });

  it("exports scenes on request", () => {
    const out = process.env.EXPORT_SCENES;
    if (!out) return;
    const scenes = USE_CASES.filter((u) => u.render).map((u) => ({
      slug: u.slug,
      cols: u.cols ?? u.modules.length,
      modules: u.modules.map((m) => ({
        type: m.type,
        front: m.front,
        wallWest: m.wallWest,
        items: moduleItems(m).map((it) => ({ ...it, ...modelFrame(it), glb: glbFor(it) })),
      })),
    }));
    writeFileSync(out, JSON.stringify(scenes));
  });
});
