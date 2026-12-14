"use client";

import { memo, useMemo, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import type { ModuleConfig } from "../../store";
import { getEffectiveThickness } from "../../store";
import { FLOOR_MATERIALS, WALL_MATERIALS } from "../../layouts";
import { getModuleLayout } from "../../layoutRotation";
import {
  MODULE_SIZE, WALL_HEIGHT,
  ModuleWalls, ModuleFloor, ModuleCeiling,
  StaticFurniturePiece,
} from "../shared/module3d";
import { useWASD } from "../visualize/scene/useWASD";
import { computeCameraPose, focalToVerticalFov, type HousePreset, type FootprintBounds } from "./cameraPresets";
import { ViewportRig, orbitPropsFor, type SceneCapture } from "./ViewportRig";
import { ScaleFigures } from "./ScaleFigures";

type LightingMode = "daylight" | "evening" | "night";

/** The single module is drawn centred on the origin. */
const MODULE_BOUNDS: FootprintBounds = {
  minX: -MODULE_SIZE / 2, maxX: MODULE_SIZE / 2,
  minZ: -MODULE_SIZE / 2, maxZ: MODULE_SIZE / 2,
};
const MODULE_SPHERE = { center: [0, WALL_HEIGHT / 2, 0] as [number, number, number], radius: 2.6 };

const LIGHTING_CONFIGS: Record<LightingMode, { ambient: number; sun: number; sunColor: string; bgColor: string }> = {
  daylight: { ambient: 0.6, sun: 1.4, sunColor: "#fff8e7", bgColor: "#e8f0f8" },
  evening: { ambient: 0.3, sun: 0.9, sunColor: "#ff9944", bgColor: "#2a1810" },
  night: { ambient: 0.15, sun: 0.3, sunColor: "#6688cc", bgColor: "#0a0a1a" },
};

const SceneContent = memo(function SceneContent({ module, lighting, showPlants, showPeople, firstPerson, showCeiling }: {
  module: ModuleConfig;
  lighting: LightingMode;
  showPlants: boolean;
  showPeople: boolean;
  firstPerson: boolean;
  /** Off for the overview: a cutaway axonometric looks into the room */
  showCeiling: boolean;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const orbitRef = useRef<any>(null);
  useWASD(orbitRef);
  const lc = useMemo(() => LIGHTING_CONFIGS[lighting], [lighting]);
  const { furniture, overrides } = useMemo(() => getModuleLayout(module), [module]);
  const floorColor = useMemo(
    () => FLOOR_MATERIALS.find((f) => f.id === module.floorFinish)?.color || "#D4A76A",
    [module.floorFinish],
  );
  const wallColor = useMemo(
    () => WALL_MATERIALS.find((w) => w.id === module.wallColor)?.color || "#F0EDE5",
    [module.wallColor],
  );
  const effectiveThickness = useMemo(() => getEffectiveThickness(module), [module]);
  const pointLightIntensity = lighting === "night" ? 0.8 : 0.3;
  const pointLightColor = lighting === "night" ? "#ffcc88" : "#fff";

  return (
    <>
      <color attach="background" args={[lc.bgColor]} />
      <ambientLight intensity={lc.ambient} />
      <directionalLight
        position={[6, 8, 4]}
        intensity={lc.sun}
        color={lc.sunColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.1}
        shadow-camera-far={30}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-3, 5, -2]} intensity={lc.sun * 0.2} color={lc.sunColor} />
      <pointLight position={[MODULE_SIZE / 2, WALL_HEIGHT - 0.3, MODULE_SIZE / 2]} intensity={pointLightIntensity} color={pointLightColor} />

      <group position={[-MODULE_SIZE / 2, 0, -MODULE_SIZE / 2]}>
        <ModuleFloor color={floorColor} />
        <ModuleWalls module={module} showSwing={false} wallConfigs={module.wallConfigs} wallColor={wallColor} wallThickness={effectiveThickness} />
        {showCeiling && <ModuleCeiling />}

        {furniture.map((item) => (
          <StaticFurniturePiece
            key={item.id}
            item={item}
            override={overrides[item.id]}
          />
        ))}

        <ScaleFigures showPlants={showPlants} showPeople={showPeople} />
      </group>

      <ContactShadows position={[0, -0.01, 0]} opacity={0.4} scale={12} blur={2.5} />
      <OrbitControls
        ref={orbitRef}
        makeDefault
        enablePan={false}
        {...orbitPropsFor(firstPerson, { minDistance: 0.5, maxDistance: 10, maxPolarAngle: Math.PI / 2.1 })}
      />
    </>
  );
});

export interface RenderScene3DProps {
  module: ModuleConfig;
  lighting: LightingMode;
  /** Camera preset: overview, eye-level exterior, first-person interior (5.03-A) */
  camera: HousePreset;
  /** Lens, 35 mm equivalent (16 = very wide … 50 = normal) */
  focalMm: number;
  showPlants: boolean;
  showPeople?: boolean;
  onReady?: (capture: SceneCapture) => void;
}

function RenderScene3D({ module, lighting, camera, focalMm, showPlants, showPeople = false, onReady }: RenderScene3DProps) {
  const pose = useMemo(() => computeCameraPose(camera, MODULE_BOUNDS), [camera]);
  const fov = focalToVerticalFov(focalMm);
  // Initial props only: ViewportRig moves the live camera afterwards
  const cameraProps = useMemo(
    () => ({ position: pose.position, fov, near: 0.05, far: 100 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <Canvas
      shadows
      gl={{ preserveDrawingBuffer: true }}
      camera={cameraProps}
      style={{ width: "100%", height: "100%" }}
    >
      <SceneContent module={module} lighting={lighting} showPlants={showPlants} showPeople={showPeople} firstPerson={pose.firstPerson} showCeiling={camera !== "overview"} />
      <ViewportRig pose={pose} poseKey={camera} fovDeg={fov} sphere={MODULE_SPHERE} onReady={onReady} />
    </Canvas>
  );
}

export default memo(RenderScene3D);
