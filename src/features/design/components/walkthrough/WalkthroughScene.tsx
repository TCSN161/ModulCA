"use client";

import { useRef, useEffect, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PointerLockControls, Environment } from "@react-three/drei";
import {
  EffectComposer,
  Bloom,
  DepthOfField,
  Vignette,
  ChromaticAberration,
  N8AO,
  SMAA,
  ToneMapping,
} from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { XR, createXRStore } from "@react-three/xr";
import { useDesignStore } from "../../store";
import type { ModuleConfig } from "../../store";
import { moduleOrigin } from "../../sharedWalls";
import { WALL_HEIGHT } from "../shared/module3d";
import { buildHouse, houseBounds, M } from "../viewer/houseModel";
import { WalkRooms } from "./WalkRooms";
import { buildWallBoxes, resolveCollision, type WallBox } from "./wallBoxes";

import * as THREE from "three";
import { freeSpotWorld, lookTargetWorld } from "./spawn";

/** Element (in WalkthroughPage) whose clicks lock the pointer. Kept as a literal attribute there so the page does not import this 3D module. */
const WALKTHROUGH_LOCK_SELECTOR = "[data-walkthrough-lock-area]";

const MOVE_SPEED = 3; // m/s
const EYE_HEIGHT = 1.6;
const AUTO_TOUR_SPEED = 1.2; // m/s — slower for guided tour
const AUTO_TOUR_PAUSE_MS = 2500; // pause in each room
const PLAYER_RADIUS = 0.25; // collision radius around player

/** Shared WebXR store for VR session management */
export const xrStore = createXRStore({
  controller: { rayPointer: true },
  hand: { rayPointer: true },
});

/* ------------------------------------------------------------------ */
/*  WASD First-Person Movement Controller                              */
/* ------------------------------------------------------------------ */

function MovementController({
  cameraPositionRef,
  wallBoxes,
}: {
  cameraPositionRef: React.MutableRefObject<THREE.Vector3>;
  wallBoxes: WallBox[];
}) {
  const { camera } = useThree();
  const keysRef = useRef<Set<string>>(new Set());
  const velocityRef = useRef(new THREE.Vector3());
  const directionRef = useRef(new THREE.Vector3());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);
      if (e.code === "Space" || e.code === "ControlLeft" || e.code === "ControlRight") {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useFrame((_, delta) => {
    const keys = keysRef.current;
    const vel = velocityRef.current;
    const dir = directionRef.current;

    vel.set(0, 0, 0);
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();

    const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();

    if (keys.has("KeyW") || keys.has("ArrowUp")) vel.add(dir);
    if (keys.has("KeyS") || keys.has("ArrowDown")) vel.sub(dir);
    if (keys.has("KeyA") || keys.has("ArrowLeft")) vel.sub(right);
    if (keys.has("KeyD") || keys.has("ArrowRight")) vel.add(right);

    // Vertical movement: Space = up, Ctrl = down
    if (keys.has("Space")) vel.y += 1;
    if (keys.has("ControlLeft") || keys.has("ControlRight")) vel.y -= 1;

    if (vel.lengthSq() > 0) {
      vel.normalize().multiplyScalar(MOVE_SPEED * delta);
      camera.position.add(vel);
      // Clamp Y
      camera.position.y = Math.max(0.5, Math.min(camera.position.y, WALL_HEIGHT * 2));

      // Wall collision — slide along walls instead of stopping
      const resolved = resolveCollision(camera.position, wallBoxes, PLAYER_RADIUS);
      camera.position.x = resolved.x;
      camera.position.z = resolved.z;
    }

    cameraPositionRef.current.copy(camera.position);
  });

  return null;
}

/* ------------------------------------------------------------------ */
/*  Auto-Tour Controller — walks camera through each room smoothly     */
/* ------------------------------------------------------------------ */

function AutoTourController({
  modules,
  cameraPositionRef,
  active,
  onFinished,
}: {
  modules: ModuleConfig[];
  cameraPositionRef: React.MutableRefObject<THREE.Vector3>;
  active: boolean;
  onFinished: () => void;
}) {
  const { camera } = useThree();
  const stateRef = useRef<{
    waypoints: THREE.Vector3[];
    currentIdx: number;
    pauseUntil: number;
    lookTarget: THREE.Vector3;
  } | null>(null);

  // Build waypoints when tour starts
  useEffect(() => {
    if (!active || modules.length === 0) {
      stateRef.current = null;
      return;
    }
    const wps = modules.map((m) => {
      const [x, z] = freeSpotWorld(m); // 3.11: not inside the bed
      return new THREE.Vector3(x, EYE_HEIGHT, z);
    });
    stateRef.current = {
      waypoints: wps,
      currentIdx: 0,
      pauseUntil: Date.now() + AUTO_TOUR_PAUSE_MS,
      lookTarget: wps.length > 1 ? wps[1].clone() : wps[0].clone().add(new THREE.Vector3(0, 0, 1)),
    };
    // Teleport to first room
    camera.position.copy(wps[0]);
    cameraPositionRef.current.copy(wps[0]);
  }, [active, modules, camera, cameraPositionRef]);

  useFrame((_, delta) => {
    const st = stateRef.current;
    if (!st || !active) return;

    const now = Date.now();
    // Pausing in current room
    if (now < st.pauseUntil) {
      // Slowly rotate camera to look around
      const angle = ((now % 8000) / 8000) * Math.PI * 2;
      const lookX = camera.position.x + Math.sin(angle) * 2;
      const lookZ = camera.position.z + Math.cos(angle) * 2;
      camera.lookAt(lookX, EYE_HEIGHT, lookZ);
      return;
    }

    const nextIdx = st.currentIdx + 1;
    if (nextIdx >= st.waypoints.length) {
      onFinished();
      return;
    }

    const target = st.waypoints[nextIdx];
    const dir = target.clone().sub(camera.position);
    const dist = dir.length();

    if (dist < 0.3) {
      // Arrived at next room
      camera.position.copy(target);
      cameraPositionRef.current.copy(target);
      st.currentIdx = nextIdx;
      st.pauseUntil = now + AUTO_TOUR_PAUSE_MS;
      return;
    }

    // Move towards target
    dir.normalize().multiplyScalar(AUTO_TOUR_SPEED * delta);
    camera.position.add(dir);
    cameraPositionRef.current.copy(camera.position);

    // Look towards target
    camera.lookAt(target.x, EYE_HEIGHT, target.z);
  });

  return null;
}

/* ------------------------------------------------------------------ */
/*  Scene contents                                                     */
/* ------------------------------------------------------------------ */

function SceneContent({
  modules,
  teleportTarget,
  onTeleportDone,
  controlsRef,
  cameraPositionRef,
  enhanced,
  autoTour,
  onAutoTourFinished,
}: {
  modules: ModuleConfig[];
  teleportTarget: { row: number; col: number } | null;
  onTeleportDone: () => void;
  controlsRef: React.RefObject<any>;
  cameraPositionRef: React.MutableRefObject<THREE.Vector3>;
  enhanced: boolean;
  autoTour: boolean;
  onAutoTourFinished: () => void;
}) {
  const { camera } = useThree();

  // The same house as the 3D viewer: 2.75 m pitch, each shared wall and its door once
  const house = useMemo(() => buildHouse(modules), [modules]);
  const wallBoxes = useMemo(() => buildWallBoxes(house), [house]);

  /** Compute bounding box of all modules → center shadow frustum on building */
  const sceneBounds = useMemo(() => {
    if (modules.length === 0) {
      return { centerX: 0, centerZ: 0, radius: 20 };
    }
    const { minX, maxX, minZ, maxZ } = houseBounds(house);
    const centerX = (minX + maxX) / 2;
    const centerZ = (minZ + maxZ) / 2;
    // Radius covers full building + 10m margin for ground shadows
    const radius = Math.max(maxX - minX, maxZ - minZ) / 2 + 10;
    return { centerX, centerZ, radius };
  }, [house, modules.length]);

  // 3.11: on arrival, face the first room's furniture (spawn spot comes from freeSpotWorld)
  useEffect(() => {
    const first = modules[0];
    if (!first) return;
    const [lx, lz] = lookTargetWorld(first);
    camera.lookAt(lx, EYE_HEIGHT * 0.8, lz);
  }, [camera, modules]);

  // Teleport
  useEffect(() => {
    if (!teleportTarget) return;
    const target = modules.find((m) => m.row === teleportTarget.row && m.col === teleportTarget.col);
    const [x, z] = target
      ? freeSpotWorld(target) // 3.11: free spot, not inside furniture
      : [moduleOrigin(0, teleportTarget.col).x + M / 2, moduleOrigin(teleportTarget.row, 0).z + M / 2];
    camera.position.set(x, EYE_HEIGHT, z);
    cameraPositionRef.current.set(x, EYE_HEIGHT, z);
    if (target) {
      const [lx, lz] = lookTargetWorld(target); // 3.11: face the furniture, not a corner
      camera.lookAt(lx, EYE_HEIGHT * 0.8, lz);
    }
    onTeleportDone();
  }, [teleportTarget, modules, camera, cameraPositionRef, onTeleportDone]);

  // Sun position (offset from building center so shadows look natural)
  const sunX = sceneBounds.centerX + 15;
  const sunZ = sceneBounds.centerZ + 10;
  const sunY = 25;
  // Shadow camera target — building center
  const shadowTargetRef = useRef<THREE.Object3D>(null);

  return (
    <>
      {/* Shadow target — empty object at building center, referenced by directionalLight */}
      <object3D ref={shadowTargetRef} position={[sceneBounds.centerX, 0, sceneBounds.centerZ]} />

      {/* Lighting — enhanced mode has richer, more realistic lighting */}
      <ambientLight intensity={enhanced ? 0.25 : 0.4} />
      <directionalLight
        position={[sunX, sunY, sunZ]}
        target={shadowTargetRef.current ?? undefined}
        intensity={enhanced ? 1.4 : 1.0}
        castShadow
        shadow-mapSize-width={enhanced ? 4096 : 2048}
        shadow-mapSize-height={enhanced ? 4096 : 2048}
        shadow-bias={-0.00008}
        shadow-normalBias={0.04}
        shadow-camera-near={1}
        shadow-camera-far={sunY + sceneBounds.radius * 2 + 10}
        shadow-camera-left={-sceneBounds.radius}
        shadow-camera-right={sceneBounds.radius}
        shadow-camera-top={sceneBounds.radius}
        shadow-camera-bottom={-sceneBounds.radius}
      />
      <directionalLight
        position={[sceneBounds.centerX - 10, 15, sceneBounds.centerZ - 5]}
        intensity={enhanced ? 0.5 : 0.3}
      />
      {enhanced && (
        <>
          {/* Warm fill light from below for enhanced mode */}
          <hemisphereLight args={["#ffeedd", "#88aacc", 0.3]} />
          {/* Soft backlight for depth */}
          <directionalLight position={[-5, 8, -15]} intensity={0.2} color="#aaccff" />
        </>
      )}

      {/* Per-module point lights — no castShadow (directional sun handles shadows).
          Multiple shadow-casting point lights cause visible shadow artifacts. */}
      {house.map((h) => (
        <pointLight
          key={`light-${h.key}`}
          position={[h.x + M / 2, WALL_HEIGHT - 0.3, h.z + M / 2]}
          intensity={enhanced ? 0.9 : 0.6}
          distance={enhanced ? 7 : 5}
          decay={2}
          color={enhanced ? "#fff0d6" : "#fff5e6"}
        />
      ))}

      {/* Ground plane — exterior surface around buildings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#c8c4b8" roughness={0.95} metalness={0.0} />
      </mesh>

      {/* Sky dome for better ambient feel */}
      {enhanced && (
        <mesh>
          <sphereGeometry args={[80, 32, 16]} />
          <meshBasicMaterial color="#d4e6f1" side={THREE.BackSide} />
        </mesh>
      )}

      <WalkRooms house={house} />

      {/* Lock only on clicks inside the 3D area. Without a selector drei listens on the whole document, so a click on a
          step link asked for pointer lock right before navigation removed the canvas (Sentry MODULCA-WEB-7). */}
      <PointerLockControls ref={controlsRef} selector={WALKTHROUGH_LOCK_SELECTOR} />
      {!autoTour && <MovementController cameraPositionRef={cameraPositionRef} wallBoxes={wallBoxes} />}
      <AutoTourController
        modules={modules}
        cameraPositionRef={cameraPositionRef}
        active={autoTour}
        onFinished={onAutoTourFinished}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Exported wrapper                                                   */
/* ------------------------------------------------------------------ */

interface WalkthroughSceneProps {
  teleportTarget: { row: number; col: number } | null;
  onTeleportDone: () => void;
  controlsRef: React.RefObject<any>;
  cameraPositionRef: React.MutableRefObject<THREE.Vector3>;
  enhanced?: boolean;
  cinematic?: boolean;
  vrEnabled?: boolean;
  autoTour?: boolean;
  onAutoTourFinished?: () => void;
}

/**
 * Post-processing pipeline — three presets:
 *  - standard: no effects, fastest
 *  - enhanced: SMAA + N8AO (free, subtle)
 *  - cinematic: SMAA + N8AO + Bloom + DoF + Vignette + ChromaticAberration (Premium+)
 */
/**
 * 3.11 perf: the sun and the house do not move while you walk, so the shadow map
 * does not need a redraw every frame (2048²/4096² pass over every shadow caster,
 * which grew when 3.10 made all furniture GLBs cast shadows). Redraw on mount,
 * when the modules change, and once a second so GLBs that load later still get
 * their shadows.
 */
function StaticShadows({ modules }: { modules: ModuleConfig[] }) {
  const gl = useThree((s) => s.gl);
  const acc = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, modules]);
  useFrame((_, delta) => {
    acc.current += delta;
    if (acc.current >= 1) {
      acc.current = 0;
      gl.shadowMap.needsUpdate = true;
    }
  });
  return null;
}

function PostFX({ enhanced, cinematic }: { enhanced: boolean; cinematic: boolean }) {
  if (!enhanced && !cinematic) return null;
  return (
    <EffectComposer multisampling={0} enableNormalPass>
      <N8AO aoRadius={0.5} intensity={cinematic ? 2 : 1} distanceFalloff={0.5} />
      {cinematic && (
        <>
          <Bloom
            intensity={0.35}
            luminanceThreshold={0.85}
            luminanceSmoothing={0.4}
            mipmapBlur
          />
          <DepthOfField
            focusDistance={0.02}
            focalLength={0.05}
            bokehScale={2.5}
            height={480}
          />
          <ChromaticAberration
            offset={[0.0005, 0.0005]}
            radialModulation={false}
            modulationOffset={0}
            blendFunction={BlendFunction.NORMAL}
          />
        </>
      )}
      {/* The composer switches renderer tone mapping off; without this, highlights clip to white */}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {cinematic && <Vignette eskil={false} offset={0.15} darkness={0.6} />}
      <SMAA />
    </EffectComposer>
  );
}

export default function WalkthroughScene({
  teleportTarget, onTeleportDone, controlsRef, cameraPositionRef, enhanced = false,
  cinematic = false, vrEnabled = false, autoTour = false, onAutoTourFinished,
}: WalkthroughSceneProps) {
  const modules = useDesignStore((s) => s.modules);

  const initialPos = useMemo(() => {
    if (modules.length === 0) return [0, EYE_HEIGHT, 0] as [number, number, number];
    const first = modules[0];
    const [x, z] = freeSpotWorld(first); // 3.11: spawn on free floor, not inside the bed
    return [x, EYE_HEIGHT, z] as [number, number, number];
  }, [modules]);

  if (modules.length === 0) return null;

  // Cinematic implies enhanced lighting
  const useEnhanced = enhanced || cinematic;
  // Background: cinematic gets darker sky for dramatic contrast
  const bgColor = cinematic ? "#c4c4c8" : useEnhanced ? "#d4d0ca" : "#e8e5e0";

  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap, enabled: true }} // PCFSoft is deprecated (three falls back to PCF)
      dpr={[1, 1.5]} // 3.11 perf: cap the pixel ratio while walking
      camera={{ position: initialPos, fov: 70, near: 0.1, far: 200 }}
      style={{ background: bgColor, width: "100%", height: "100%" }}
      gl={{
        antialias: true,
        toneMapping: useEnhanced ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping,
        toneMappingExposure: cinematic ? 0.85 : useEnhanced ? 1.2 : 1,
      }}
    >
      <XR store={xrStore}>
        {/* Cinematic mode uses HDRI environment for reflections + realistic lighting */}
        {cinematic && <Environment preset="apartment" background={false} environmentIntensity={0.35} />}
        <StaticShadows modules={modules} />
        <SceneContent
          modules={modules}
          teleportTarget={teleportTarget}
          onTeleportDone={onTeleportDone}
          controlsRef={controlsRef}
          cameraPositionRef={cameraPositionRef}
          enhanced={useEnhanced}
          autoTour={autoTour}
          onAutoTourFinished={onAutoTourFinished || (() => {})}
        />
        {/* Post-processing pipeline (disabled in VR — breaks stereo rendering) */}
        {!vrEnabled && <PostFX enhanced={enhanced && !cinematic} cinematic={cinematic} />}
      </XR>
    </Canvas>
  );
}
