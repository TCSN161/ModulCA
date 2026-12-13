"use client";

/** 5.20: floors, walls, doors and furniture of every module, reusing the existing 3D builders. */
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { wallHeights } from "../../../annex/moduleHeight";
import { FLOOR_MATERIALS, WALL_MATERIALS } from "../../../layouts";
import { getModuleLayout } from "../../../layoutRotation";
import { StaticFurniturePiece } from "../../shared/module3d";
import { Walls } from "../../visualize/scene/WallBuilder";
import { InstancedBoxes } from "../InstancedBoxes";
import { CUT_HEIGHT, builtWalls, planCaps, slabRect, type ModuleInfo } from "../houseModel";

/** Cuts everything inside at a world height (needs renderer.localClippingEnabled). */
function ClipAbove({ y, children }: { y: number | null; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const planes = useMemo(() => (y === null ? null : [new THREE.Plane(new THREE.Vector3(0, -1, 0), y)]), [y]);
  // every render: the walls inside may have been rebuilt
  useLayoutEffect(() => {
    ref.current?.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.clippingPlanes = planes;
        m.clipShadows = true;
        m.needsUpdate = true;
      }
    });
  });
  return <group ref={ref}>{children}</group>;
}

export function Rooms({ house, cut, furniture, ceilings, swing }: {
  house: ModuleInfo[];
  /** Walls cut at 1.2 m (plan, interior). */
  cut: boolean;
  furniture: boolean;
  ceilings: boolean;
  swing: boolean;
}) {
  return (
    <group>
      {house.map((h) => {
        const mod = h.module;
        const floor = h.heights.floorTopM;
        const floorColor = FLOOR_MATERIALS.find((f) => f.id === mod.floorFinish)?.color || "#D4A76A";
        const wallColor = WALL_MATERIALS.find((w) => w.id === mod.wallColor)?.color || "#F0EDE5";
        const layout = furniture ? getModuleLayout(mod) : null;
        const caps = cut ? planCaps(h) : null;
        const built = builtWalls(h);
        const slab = slabRect(h);
        const [sw, sd, sx, sz] = [slab.x1 - slab.x0, slab.z1 - slab.z0, (slab.x0 + slab.x1) / 2, (slab.z0 + slab.z1) / 2];
        return (
          <group key={h.key} position={[h.x, floor, h.z]}>
            {!h.open && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[sx, 0.002, sz]} receiveShadow>
                <planeGeometry args={[sw, sd]} />
                <meshStandardMaterial color={floorColor} roughness={0.8} />
              </mesh>
            )}
            <ClipAbove y={cut ? floor + CUT_HEIGHT : null}>
              <Walls
                color={wallColor}
                wallConfigs={built.walls}
                wallThickness={built.thick}
                heights={wallHeights(mod.heightVariant)}
                module={mod}
                showSwing={swing}
              />
            </ClipAbove>
            {caps && (
              <>
                <InstancedBoxes boxes={caps.walls} color="#4b4843" />
                <InstancedBoxes boxes={caps.glass} color="#7fb6d6" />
              </>
            )}
            {ceilings && !h.open && (
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[sx, h.heights.clearM - 0.002, sz]}>
                <planeGeometry args={[sw, sd]} />
                <meshStandardMaterial color="#f8f7f4" roughness={0.9} />
              </mesh>
            )}
            {layout?.furniture.map((item) => (
              <StaticFurniturePiece key={item.id} item={item} override={layout.overrides[item.id]} />
            ))}
          </group>
        );
      })}
    </group>
  );
}
