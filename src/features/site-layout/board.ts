/** 5.38: what is already placed on the plot; every new element asks here first. */
import { MODULE_OUTER_M, moduleOrigin } from "@/features/design/sharedWalls";
import { box, dist, gap, insetIn, middle, type Blob } from "./geometry";
import type { Path, Pt } from "./types";

export type Tag = "module" | "landing" | "path" | "parking" | "seat" | "deck" | "bed" | "play" | "barrier" | "tree" | "shrub" | "light";
/** Free space asked per tag, m; a missing tag = must not overlap; null = may overlap. */
export type Clear = Partial<Record<Tag, number | null>>;

const TOUCH = 1e-6;

function circle(b: Blob): { c: Pt; reach: number } {
  const c = middle(b.pts);
  return { c, reach: Math.max(...b.pts.map((p) => dist(p, c))) + b.r };
}

export class Board {
  /** `c`, `reach` = bounding circle, to skip far things without exact geometry. */
  private placed: { tag: Tag; blob: Blob; c: Pt; reach: number }[] = [];
  readonly house: Pt[][];

  constructor(readonly plot: Pt[], modules: { row: number; col: number }[]) {
    this.house = modules.map((m) => { const { x, z } = moduleOrigin(m.row, m.col); return box(x, z, x + MODULE_OUTER_M, z + MODULE_OUTER_M); });
    for (const pts of this.house) this.add("module", { pts, r: 0 });
  }

  add(tag: Tag, blob: Blob) { this.placed.push({ tag, blob, ...circle(blob) }); }
  addPath(p: Path) { for (const b of pathBlobs(p)) this.add("path", b); }

  /** Inside the plot by `margin` and free of everything placed so far. */
  free(blob: Blob, margin: number, clear: Clear = {}): boolean {
    const { c, reach } = circle(blob);
    for (const o of this.placed) {
      const want = clear[o.tag];
      if (want === null) continue;
      if (dist(c, o.c) - reach - o.reach >= (want ?? 0)) continue;
      if (gap(blob, o.blob) < (want ?? 0) - TOUCH) return false;
    }
    return insetIn(blob, this.plot) >= margin - TOUCH;
  }

  distance(tag: Tag, p: Pt): number {
    return Math.min(Infinity, ...this.placed.filter((o) => o.tag === tag).map((o) => gap({ pts: [p], r: 0 }, o.blob)));
  }
}

export const pathBlobs = (p: Path): Blob[] => p.pts.slice(1).map((b, i) => ({ pts: [p.pts[i], b], r: p.width / 2 }));
