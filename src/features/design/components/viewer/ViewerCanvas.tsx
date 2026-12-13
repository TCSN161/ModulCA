"use client";

/** 5.20: one <Canvas> for all views: switching a view swaps layers and camera, never the WebGL context. */
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import type { SavedView, SectionAxis, Side, ViewId } from "../../viewerPrefs";
import { captureRgbPng } from "../render/depthCapture";
import { orbitPropsFor } from "../render/ViewportRig";
import { cameraFor, ISO_POLAR, savedCamera, zoomFor, type CameraSpec } from "./cameras";
import { houseBounds, sectionAt, sectionCaps, type HouseBounds, type ModuleInfo } from "./houseModel";
import { InstancedBoxes } from "./InstancedBoxes";
import Garden3D from "@/features/site-layout/components/Garden3D";
import { useSiteLayout } from "@/features/site-layout/useSiteLayout";
import { Base, Envelope } from "./layers/Envelope";
import { Rooms } from "./layers/Rooms";
import { Structure } from "./layers/Structure";
import { WalkControls } from "./WalkControls";
import type { WalkInput } from "./walkModel";

export type CameraSnapshot = Pick<SavedView, "position" | "target" | "fov" | "zoom" | "size">;

export interface ViewerCapture {
  camera: () => CameraSnapshot;
  /** PNG data URI of the current frame. */
  image: () => string | null;
}

export interface ViewerCanvasProps {
  house: ModuleInfo[];
  view: ViewId;
  side: Side;
  axis: SectionAxis;
  roomKey: string | null;
  fullHeight: boolean;
  panels: boolean;
  boards: boolean;
  facade: string;
  /** Changes when the user asks to reset the camera. */
  resetNonce: number;
  /** Replay this saved view with a fixed camera (Render step). */
  saved?: SavedView;
  /** Rooms view: walk with the keys or this on-screen pad. */
  pad?: MutableRefObject<WalkInput>;
  /** Called when walking takes you into another module. */
  onRoom?: (key: string) => void;
  onReady: (capture: ViewerCapture) => void;
}

const BACKGROUND = "#f6f5f1";
/** Long side of a captured frame: what the render engine gets (≤ 1024). */
const CAPTURE_SIDE = 1024;

function Lights({ b, shadows }: { b: HouseBounds; shadows: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const radius = Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 3;
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    light.target.position.set(cx, 0, cz);
    scene.add(light.target);
    light.shadow.camera.updateProjectionMatrix();
    return () => void scene.remove(light.target);
  }, [cx, cz, radius, scene]);
  const small = typeof window !== "undefined" && window.innerWidth < 768;
  return (
    <>
      <hemisphereLight args={["#ffffff", "#cfc8bb", shadows ? 1.1 : 1.8]} />
      <directionalLight
        ref={sun}
        position={[cx + radius * 0.5, radius * 1.4 + 4, cz + radius]}
        intensity={shadows ? 1.5 : 0.7}
        castShadow={shadows}
        shadow-mapSize={small ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-radius}
        shadow-camera-right={radius}
        shadow-camera-top={radius}
        shadow-camera-bottom={-radius}
        shadow-camera-near={0.5}
        shadow-camera-far={radius * 4 + 20}
        shadow-radius={5}
        shadow-bias={-0.0002}
        shadow-normalBias={0.03}
      />
    </>
  );
}

function Rig({ spec, onReady }: { spec: CameraSpec; onReady: ViewerCanvasProps["onReady"] }) {
  const size = useThree((s) => s.size);
  const get = useThree((s) => s.get);
  useEffect(() => {
    const snapshot = (): CameraSnapshot => {
      const { camera, controls, size: now } = get();
      const target = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
      const round = (v: THREE.Vector3) => v.toArray().map((n) => Math.round(n * 1000) / 1000) as [number, number, number];
      return camera instanceof THREE.OrthographicCamera
        ? { position: round(camera.position), target: round(target ?? new THREE.Vector3()), zoom: camera.zoom, size: [Math.round(now.width), Math.round(now.height)] }
        : { position: round(camera.position), target: round(target ?? new THREE.Vector3()), fov: (camera as THREE.PerspectiveCamera).fov, size: [Math.round(now.width), Math.round(now.height)] };
    };
    onReady({
      camera: snapshot,
      image: () => {
        const { gl, scene, camera, size: now } = get();
        // draw this one frame with a 1024 px long side, however small the box on screen is
        const before = gl.getPixelRatio();
        gl.setPixelRatio(Math.min(4, CAPTURE_SIDE / Math.max(now.width, now.height)));
        const url = captureRgbPng(gl, scene, camera);
        gl.setPixelRatio(before);
        gl.render(scene, camera);
        return url;
      },
    });
  }, [get, onReady]);

  const controls = spec.locked
    ? { enableRotate: false, enableZoom: false, enablePan: false }
    : spec.rotate === "look"
      ? { ...orbitPropsFor(true, { minDistance: 0, maxDistance: 1, maxPolarAngle: Math.PI }) }
      : spec.rotate === "azimuth"
        ? { enableRotate: true, minPolarAngle: ISO_POLAR, maxPolarAngle: ISO_POLAR }
        : spec.rotate === "none"
          ? { enableRotate: false }
          : { maxPolarAngle: Math.PI / 2.05, minDistance: 3, maxDistance: 120 };

  return (
    <>
      {spec.ortho ? (
        <OrthographicCamera makeDefault position={spec.position} zoom={zoomFor(spec, size.width, size.height)} near={0.1} far={250} />
      ) : (
        <PerspectiveCamera makeDefault position={spec.position} fov={spec.fov} near={0.05} far={300} />
      )}
      <OrbitControls makeDefault target={spec.target} enableDamping={false} {...controls} />
    </>
  );
}

/** Section views: everything in front of the cut line is hidden, cut faces filled. */
function SectionCut({ house, axis }: { house: ModuleInfo[]; axis: SectionAxis }) {
  const get = useThree((s) => s.get);
  const at = sectionAt(house, axis);
  const caps = useMemo(() => sectionCaps(house, axis, at), [house, axis, at]);
  useLayoutEffect(() => {
    const normal = axis === "A" ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(-1, 0, 0);
    const { gl } = get();
    gl.clippingPlanes = [new THREE.Plane(normal, at)];
    return () => {
      gl.clippingPlanes = [];
    };
  }, [get, axis, at]);
  return <InstancedBoxes boxes={caps} color="#3f3c38" />;
}

const grow = (b: HouseBounds, m: number): HouseBounds => ({ ...b, minX: b.minX - m, maxX: b.maxX + m, minZ: b.minZ - m, maxZ: b.maxZ + m });

function Scene(props: ViewerCanvasProps) {
  const { house, view, side, axis, roomKey, fullHeight, panels, boards, facade, resetNonce, saved, pad, onRoom, onReady } = props;
  const size = useThree((s) => s.size);
  const bounds = useMemo(() => houseBounds(house), [house]);
  // 5.38: garden sketch, in the views that look outside; its camera stands further back
  const garden = useSiteLayout();
  const gardenShown = !!garden && (view === "exterior" || view === "axo" || view === "rooms");
  const around = gardenShown && view !== "rooms" ? 3 : 0;
  const room = house.find((h) => h.key === roomKey) ?? house[0];
  const portrait = size.width < size.height;
  const spec = useMemo(
    () => {
      const base = cameraFor(view, grow(bounds, around), { side, axis, room, portrait });
      return saved ? savedCamera(base, saved) : base;
    },
    // the camera moves on view changes only, not on every design edit
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, side, axis, room?.key, portrait, resetNonce, saved?.id, around, bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ],
  );
  const cut = view === "plan" || (view === "interior" && !fullHeight);
  const outside = view === "exterior" || view === "facade" || view === "axo" || view === "section";
  const elevation = view === "facade" || view === "section";
  const cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;

  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <Lights b={grow(bounds, gardenShown ? 8 : 0)} shadows={view !== "rooms" && view !== "section" && view !== "plan"} />
      <Rig key={`${view}-${side}-${axis}-${room?.key}-${resetNonce}-${portrait}-${saved?.id}-${around}`} spec={spec} onReady={onReady} />

      {view === "rooms" && !saved && pad && onRoom && <WalkControls house={house} pad={pad} onRoom={onRoom} />}

      {elevation ? (
        // ground line instead of a ground plane seen edge-on
        <mesh position={[cx, -0.012, cz]}>
          <boxGeometry args={[bounds.maxX - bounds.minX + 4, 0.02, bounds.maxZ - bounds.minZ + 4]} />
          <meshBasicMaterial color="#9a958a" />
        </mesh>
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.01, cz]} receiveShadow>
          <planeGeometry args={[400, 400]} />
          {/* only the shadows are drawn: the page stays as light as the background */}
          <shadowMaterial transparent opacity={0.16} />
        </mesh>
      )}

      {view === "structure" ? (
        <Structure house={house} panels={panels} boards={boards} />
      ) : (
        <>
          <Base house={house} />
          <Rooms house={house} cut={cut} furniture ceilings={view === "rooms"} swing={view === "plan" || view === "interior"} />
          {gardenShown && <Garden3D layout={garden} />}
          {(outside || view === "rooms") && <Envelope house={house} facade={facade} />}
          {view === "section" && <SectionCut house={house} axis={axis} />}
        </>
      )}
    </>
  );
}

export default function ViewerCanvas(props: ViewerCanvasProps) {
  // Opened straight from a link, the canvas can miss its first measurement and
  // stay at 300 × 150 (seen on a phone-size window); ask for a new one.
  useEffect(() => {
    const timer = setTimeout(() => window.dispatchEvent(new Event("resize")), 400);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap, enabled: true }}
      dpr={[1, 1.5]}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
      style={{ width: "100%", height: "100%", touchAction: "none" }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
