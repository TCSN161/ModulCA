"use client";

/**
 * 5.34 — Render step live preview with the 3D viewer's look (viewer/layers:
 * base on pads, rooms with furniture, vertical timber cladding, flat roof),
 * on the 2.75 m pitch with shared walls, so the preview matches Visualize.
 * Camera presets, lens, lighting and the RGB + depth capture (ViewportRig)
 * are the same as before: the render request flow does not change.
 *
 * `modules`: the whole house (All Modules) or one module (Single Module).
 */
import { memo, useMemo, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useDesignStore, type ModuleConfig } from "../../store";
import { facadeColor } from "../../viewerPrefs";
import { buildHouse, houseBounds, M } from "../viewer/houseModel";
import { Base, Envelope } from "../viewer/layers/Envelope";
import { Rooms } from "../viewer/layers/Rooms";
import { useWASD } from "../visualize/scene/useWASD";
import type { SiteLayout } from "@/features/site-layout/types";
import Garden3D from "@/features/site-layout/components/Garden3D";
import { gardenBounds, gardenEyePose, gardenPose } from "./gardenView";
import { computeCameraPose, eyeRange, focalToVerticalFov, isGardenCamera, maxPolarFor, type CameraPose, type CameraPreset } from "./cameraPresets";
import { EyeHeightRig, ViewportRig, orbitPropsFor, type SceneCapture } from "./ViewportRig";
import { ScaleFigures } from "./ScaleFigures";
import { NightLights } from "./NightLights";

export type PreviewLighting = "daylight" | "evening" | "night";

/** Daylight = the viewer's light; evening = dusk, low warm sun; night = blue moonlight, dark but readable (the AI starts from it). */
const LIGHT: Record<PreviewLighting, { bg: string; sky: number; skyColor: string; groundColor: string; sun: number; sunColor: string; lamp: number }> = {
  daylight: { bg: "#f6f5f1", sky: 1.1, skyColor: "#ffffff", groundColor: "#cfc8bb", sun: 1.5, sunColor: "#ffffff", lamp: 0 },
  evening: { bg: "#59607a", sky: 1, skyColor: "#b4c2f0", groundColor: "#a08f94", sun: 0.9, sunColor: "#ffcfae", lamp: 5 },
  night: { bg: "#1b2438", sky: 0.7, skyColor: "#8ba6dc", groundColor: "#4a5470", sun: 0.7, sunColor: "#a9c1f2", lamp: 8 },
};

/** Grass outside the plot. */
const LAWN_AROUND = "#7f9a5c";

export interface RenderHouseSceneProps {
  modules: ModuleConfig[];
  camera: CameraPreset;
  focalMm: number;
  /** Eye height above the floor (inside) or the ground (outside), m. */
  eyeM?: number;
  onEyeChange?: (m: number) => void;
  /** Garden cameras: the sketch around the whole house. */
  garden?: SiteLayout | null;
  lighting?: PreviewLighting;
  showPlants?: boolean;
  showPeople?: boolean;
  onReady?: (capture: SceneCapture) => void;
}

function Scene({ modules, camera, focalMm, eyeM, onEyeChange, garden = null, lighting = "daylight", showPlants = false, showPeople = false, onReady }: RenderHouseSceneProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const orbitRef = useRef<any>(null);
  useWASD(orbitRef);
  const facadeId = useDesignStore((s) => s.viewerPrefs.facade);
  const selected = useDesignStore((s) => s.selectedModule);
  const house = useMemo(() => buildHouse(modules), [modules]);
  const b = useMemo(() => houseBounds(house), [house]);
  const room = house.find((h) => h.module.row === selected?.row && h.module.col === selected?.col) ?? house[0];

  const site = useMemo(() => (isGardenCamera(camera) && garden ? gardenBounds(b, garden) : null), [camera, garden, b]);

  const rig = useMemo((): { pose: CameraPose; key: string } => {
    if (isGardenCamera(camera)) {
      return garden
        ? { pose: camera === "garden" ? gardenPose(b, garden) : gardenEyePose(b, garden), key: `${camera}-${garden.style}-${JSON.stringify(gardenBounds(b, garden))}` }
        : { pose: computeCameraPose("exterior", b), key: `${camera}-none` };
    }
    const roomBounds = room ? { minX: room.x, maxX: room.x + M, minZ: room.z, maxZ: room.z + M } : b;
    const pose = computeCameraPose(camera, b, roomBounds);
    // interior: eye height above the raised floor, not above the ground
    const lift = camera === "interior" && room ? room.heights.floorTopM : 0;
    const up = (v: [number, number, number]): [number, number, number] => [v[0], v[1] + lift, v[2]];
    return {
      pose: { ...pose, position: up(pose.position), target: up(pose.target) },
      key: camera === "interior" ? `interior-${room?.key}` : `${camera}-${b.minX},${b.maxX},${b.minZ},${b.maxZ}`,
    };
  }, [camera, b, room, garden]);

  const l = LIGHT[lighting];
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  // what must be lit and kept in the depth map: the house, or the house with its garden
  const area = site ?? b;
  const span = Math.max(area.maxX - area.minX, area.maxZ - area.minZ);
  const radius = Math.hypot(area.maxX - area.minX, area.maxZ - area.minZ) / 2 + 3;

  return (
    <>
      <color attach="background" args={[l.bg]} />
      <hemisphereLight args={[l.skyColor, l.groundColor, l.sky]} />
      <directionalLight
        position={[cx + radius * 0.5, radius * 1.4 + 4, cz + radius]}
        intensity={l.sun}
        color={l.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-radius}
        shadow-camera-right={radius}
        shadow-camera-top={radius}
        shadow-camera-bottom={-radius}
        shadow-camera-near={0.5}
        shadow-camera-far={radius * 4 + 20}
        shadow-bias={-0.0002}
        shadow-normalBias={0.03}
      />
      {l.lamp > 0 && <NightLights house={house} garden={site ? garden : null} strength={l.lamp} glow={camera === "exterior" || isGardenCamera(camera)} />}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, site ? -0.03 : -0.01, cz]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        {site ? <meshStandardMaterial color={LAWN_AROUND} roughness={1} /> : <shadowMaterial transparent opacity={0.16} />}
      </mesh>
      {site && garden && <Garden3D layout={garden} />}

      <Base house={house} />
      <Rooms house={house} cut={false} furniture ceilings={camera === "interior"} swing={false} />
      {/* overview = cutaway into the rooms (no roof, as the prompt says); the timber facade in every view */}
      <Envelope house={house} facade={facadeColor(facadeId)} roof={camera !== "overview"} />
      {room && (
        <group position={[room.x, room.heights.floorTopM, room.z]}>
          <ScaleFigures showPlants={showPlants} showPeople={showPeople} />
        </group>
      )}

      <OrbitControls
        ref={orbitRef}
        makeDefault
        enablePan={!rig.pose.firstPerson}
        {...orbitPropsFor(rig.pose.firstPerson, { minDistance: 0.5, maxDistance: (span * 1.4 + 4) * 2, maxPolarAngle: maxPolarFor(camera) })}
      />
      <ViewportRig
        pose={rig.pose}
        poseKey={rig.key}
        fovDeg={focalToVerticalFov(focalMm)}
        sphere={{ center: [cx, (b.minY + b.maxY) / 2, cz], radius: Math.hypot(area.maxX - area.minX, b.maxY - b.minY, area.maxZ - area.minZ) / 2 + 0.5 }}
        onReady={onReady}
      />
      {eyeM !== undefined && eyeRange(camera) && (
        <EyeHeightRig eyeM={eyeM} floorM={camera === "interior" && room ? room.heights.floorTopM : 0} lookAlong={rig.pose.firstPerson} poseKey={rig.key} onChange={onEyeChange} />
      )}
    </>
  );
}

function RenderHouseScene(props: RenderHouseSceneProps) {
  if (props.modules.length === 0) return null;
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap, enabled: true }}
      dpr={[1, 1.5]}
      gl={{ preserveDrawingBuffer: true }}
      camera={{ position: [8, 6, 8], fov: focalToVerticalFov(props.focalMm), near: 0.05, far: 300 }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
      style={{ width: "100%", height: "100%" }}
    >
      <Scene {...props} />
    </Canvas>
  );
}

export default memo(RenderHouseScene);
