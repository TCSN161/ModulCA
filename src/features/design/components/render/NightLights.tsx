"use client";

/**
 * 1.08: what is switched on in the evening and at night: a lamp in every room,
 * the windows glowing from inside (outside views) and the garden path lights.
 * Point lights cast no shadows, so their reach is kept short.
 */
import { useMemo } from "react";
import type { SiteLayout } from "@/features/site-layout/types";
import { M, sideBox, type Box, type ModuleInfo } from "../viewer/houseModel";

const WARM = "#ffcf8a";
/** Path lights that really light the ground; the others only show a lit head. */
const LIT_MAX = 8;

export function NightLights({ house, garden, strength, glow }: {
  house: ModuleInfo[];
  garden: SiteLayout | null;
  /** Room lamps, candela. */
  strength: number;
  /** Lit window panes: only for views from outside, they would hide the room. */
  glow: boolean;
}) {
  const panes = useMemo(() => house.filter((h) => !h.open).flatMap((h) => h.sides.flatMap((s): Box[] => {
    if (!s.exterior || !s.opening || s.opening.kind !== "window") return [];
    const b = sideBox(s.side, s.opening, 0.045, 0.05); // just in front of the glass pane
    return [{ s: b.s, p: [b.p[0] + h.x, b.p[1] + h.heights.floorTopM, b.p[2] + h.z] }];
  })), [house]);
  const posts = useMemo(() => garden?.items.filter((i) => i.kind === "light") ?? [], [garden]);

  return (
    <group>
      {house.filter((h) => !h.open).map((h) => (
        <pointLight key={h.key} position={[h.x + M / 2, h.heights.floorTopM + h.heights.clearM - 0.4, h.z + M / 2]} intensity={strength} distance={5} color={WARM} />
      ))}
      {glow && panes.map((b, i) => (
        <mesh key={i} position={b.p}>
          <boxGeometry args={b.s} />
          <meshBasicMaterial color={WARM} transparent opacity={0.55} toneMapped={false} />
        </mesh>
      ))}
      {posts.map((p, i) => (
        <group key={i} position={[p.at[0], p.h, p.at[1]]}>
          <mesh>
            <sphereGeometry args={[0.08, 10, 8]} />
            <meshBasicMaterial color="#ffe6b8" toneMapped={false} />
          </mesh>
          {i < LIT_MAX && <pointLight position={[0, 0.25, 0]} intensity={strength * 0.35} distance={4} color={WARM} />}
        </group>
      ))}
    </group>
  );
}
