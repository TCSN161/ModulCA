"use client";

/**
 * Rooms of the walkthrough: the house of the 3D viewer (2.75 m pitch), so a
 * wall between two modules, and its door, is drawn once, by its owner.
 */
import * as THREE from "three";
import { FLOOR_MATERIALS, WALL_MATERIALS } from "../../layouts";
import { getModuleLayout } from "../../layoutRotation";
import type { WallSide } from "../../store";
import { ModuleWalls, StaticFurniturePiece, WALL_HEIGHT } from "../shared/module3d";
import { builtWalls, slabRect, type ModuleInfo } from "../viewer/houseModel";

export function WalkRooms({ house }: { house: ModuleInfo[] }) {
  return (
    <>
      {house.map((h) => {
        const mod = h.module;
        const floorColor = FLOOR_MATERIALS.find((f) => f.id === mod.floorFinish)?.color || "#D4A76A";
        const wallColor = WALL_MATERIALS.find((w) => w.id === mod.wallColor)?.color || "#F0EDE5";
        const { furniture, overrides } = getModuleLayout(mod);
        const { walls, thick } = builtWalls(h);
        const shared = Object.fromEntries(h.sides.map((s) => [s.side, s.role === "shared"])) as Record<WallSide, boolean>;
        const sl = slabRect(h);
        const size: [number, number] = [sl.x1 - sl.x0, sl.z1 - sl.z0];
        const x = (sl.x0 + sl.x1) / 2, z = (sl.z0 + sl.z1) / 2;
        return (
          <group key={h.key} position={[h.x, 0, h.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.001, z]} receiveShadow>
              <planeGeometry args={size} />
              <meshStandardMaterial color={floorColor} roughness={0.8} />
            </mesh>
            <ModuleWalls module={mod} showSwing={false} wallConfigs={walls} wallColor={wallColor} wallThickness={thick} bothFaces={shared} />
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[x, WALL_HEIGHT, z]}>
              <planeGeometry args={size} />
              <meshStandardMaterial color="#f8f7f4" roughness={0.9} side={THREE.DoubleSide} />
            </mesh>
            {furniture.map((item) => (
              <StaticFurniturePiece key={item.id} item={item} override={overrides[item.id]} />
            ))}
          </group>
        );
      })}
    </>
  );
}
