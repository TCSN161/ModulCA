"use client";

/**
 * The Preview step: the real timber building (the 3D viewer's layers, 2.75 m
 * pitch) with its doors and windows, clickable module by module. With a garden
 * sketch chosen (5.38) it stands on its plot; without one, on the plain lawn
 * (1.08: before, coloured boxes without doors or windows).
 */
import { useMemo, useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { MODULE_TYPES } from "@/shared/types";
import { useModuleText } from "@/i18n/useModuleText";
import { useDesignStore, type ModuleConfig } from "@/features/design/store";
import { facadeColor } from "@/features/design/viewerPrefs";
import { buildHouse, M } from "@/features/design/components/viewer/houseModel";
import { Base, Envelope } from "@/features/design/components/viewer/layers/Envelope";
import { Rooms } from "@/features/design/components/viewer/layers/Rooms";
import Garden3D from "@/features/site-layout/components/Garden3D";
import { houseMiddle } from "@/features/site-layout/plot";
import type { SiteLayout } from "@/features/site-layout/types";

/** Land around the plot. */
const AROUND = "#7f9a5c";

function PickBox({ size, marked, onClick, onContextMenu }: {
  size: [number, number, number];
  marked: boolean;
  onClick: (e: MouseEvent) => void;
  onContextMenu: (e: MouseEvent) => void;
}) {
  const [hover, setHover] = useState(false);
  const outline = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(size[0] + 0.08, size[1] + 0.04, size[2] + 0.08)), [size]);
  return (
    <group>
      <mesh
        onClick={(e) => { e.stopPropagation(); onClick(e.nativeEvent); }}
        onContextMenu={(e) => { e.stopPropagation(); onContextMenu(e.nativeEvent); }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = "default"; }}
      >
        <boxGeometry args={size} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {(marked || hover) && (
        <lineSegments geometry={outline}>
          <lineBasicMaterial color="#E8913A" transparent opacity={marked ? 1 : 0.5} />
        </lineSegments>
      )}
    </group>
  );
}

export default function HouseScene({ modules, layout, selected, onPick, onMenu }: {
  modules: ModuleConfig[];
  /** The garden sketch, or null: no garden chosen. */
  layout: SiteLayout | null;
  selected: { row: number; col: number } | null;
  onPick: (m: ModuleConfig, e: MouseEvent) => void;
  onMenu: (m: ModuleConfig, e: MouseEvent) => void;
}) {
  const house = useMemo(() => buildHouse(modules), [modules]);
  const { roomLabel } = useModuleText();
  const facadeId = useDesignStore((s) => s.viewerPrefs.facade);
  const [mx, mz] = houseMiddle(modules);
  const sizes = useMemo(() => new Map(house.map((h) => [h.key, [M, h.open ? h.heights.floorTopM + 0.1 : h.heights.totalM, M] as [number, number, number]])), [house]);
  return (
    <>
      {layout && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
          <circleGeometry args={[140, 48]} />
          <meshStandardMaterial color={AROUND} roughness={1} />
        </mesh>
      )}
      <group position={[-mx, 0, -mz]}>
        {layout && <Garden3D layout={layout} />}
        <Base house={house} />
        <Rooms house={house} cut={false} furniture={false} ceilings={false} swing={false} />
        <Envelope house={house} facade={facadeColor(facadeId)} />
        {house.map((h) => {
          const size = sizes.get(h.key)!;
          return (
            <group key={h.key} position={[h.x + M / 2, size[1] / 2, h.z + M / 2]}>
              <PickBox
                size={size}
                marked={selected?.row === h.module.row && selected?.col === h.module.col}
                onClick={(e) => onPick(h.module, e)}
                onContextMenu={(e) => onMenu(h.module, e)}
              />
              {/* all rooms look the same from outside: their names, with the colour of the plan */}
              {house.length > 1 && (
                <Html center position={[0, size[1] / 2 + 0.35, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
                  <span className="flex items-center gap-1 whitespace-nowrap rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-brand-charcoal shadow-sm">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: MODULE_TYPES.find((t) => t.id === h.module.moduleType)?.color ?? "#888" }} />
                    {roomLabel(h.module.moduleType, h.module.label)}
                  </span>
                </Html>
              )}
            </group>
          );
        })}
      </group>
    </>
  );
}
