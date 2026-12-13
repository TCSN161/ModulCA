/** 5.38: furniture of the sitting area and the steps up to the raised floor. */
import { D } from "./dims";
import { outFrom } from "./exits";
import type { Draft } from "./generate";
import { add, perp } from "./geometry";
import type { Item, Pt } from "./types";

export function furnish(g: Draft) {
  steps(g);
  if (!g.seat) return;
  const { c, w, d, u } = g.seat, v = perp(u);
  const rot = -Math.atan2(u[1], u[0]);
  const at = (x: number, z: number): Pt => add(add(c, u, x), v, z);
  const put = (kind: Item["kind"], x: number, z: number, iw: number, id: number, h: number, turn = 0) =>
    g.items.push({ kind, at: at(x, z), w: iw, d: id, h, rot: rot + turn });

  if (g.program.seat === "dining") {
    const l = Math.min(D.tableL, w - 1.6), depth = Math.min(D.tableD, d - 1.4);
    put("table", 0, 0, l, depth, 0.74);
    const n = l > 1.6 ? 3 : 2;
    for (let i = 0; i < n; i++) for (const s of [1, -1]) put("chair", ((i + 0.5) / n - 0.5) * l, s * (depth / 2 + 0.2), 0.45, 0.45, 0.8, s > 0 ? 0 : Math.PI);
  } else if (g.program.seat === "lounge") {
    for (const s of [1, -1]) if (w > 2.6 || s > 0) put("lounger", s * Math.min(0.8, w / 4), 0, D.loungerW, Math.min(D.loungerL, d - 0.2), 0.35);
    put("table", 0, 0, 0.4, 0.4, 0.4);
  } else {
    put("bench", 0, -d / 2 + 0.4, Math.min(1.6, w - 0.6), 0.45, 0.45);
    put("table", 0, 0.15, 0.7, 0.7, 0.45);
  }
}

/** One or more steps in front of every exit, rise ≤ 0.20 m (OWN), as high as the floor needs. */
function steps(g: Draft) {
  for (const a of g.exits) {
    const landed = g.areas.some((l) => l.kind === "landing" && Math.abs((l.pts[0][0] + l.pts[2][0]) / 2 - outFrom(a, D.landing / 2)[0]) < 1e-6 && Math.abs((l.pts[0][1] + l.pts[2][1]) / 2 - outFrom(a, D.landing / 2)[1]) < 1e-6);
    const n = Math.ceil(a.floorM / 0.2 - 1e-6) - 1; // the last rise is the floor itself
    if (!landed || n < 1) continue;
    const along = perp(a.out);
    for (let i = 1; i <= n; i++) {
      const depth = 0.32 * (n - i + 1);
      g.items.push({ kind: "step", at: outFrom(a, 0.03 + depth / 2), w: a.kind === "door" ? 1.2 : 2.2, d: depth, h: (a.floorM * i) / (n + 1), rot: -Math.atan2(along[1], along[0]) });
    }
  }
}
