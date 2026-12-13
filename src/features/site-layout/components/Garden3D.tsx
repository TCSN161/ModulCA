"use client";

/**
 * 5.38: the garden sketch in 3D, house frame (put it in the same group as the
 * house). Five draw calls whatever the garden: lawn, flat surfaces, boxes,
 * leaves, trunks. No textures, no downloaded models, nothing per frame.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gardenModel, type Flat3 } from "../model3d";
import type { SiteLayout } from "../types";

/** Horizontal polygons with their colours, merged into one geometry. */
function flatGeometry(flats: Flat3[]): THREE.BufferGeometry | null {
  const parts = flats.map((f) => {
    // shape in x / −z, then laid down: y up
    const geo = new THREE.ShapeGeometry(new THREE.Shape(f.pts.map(([x, z]) => new THREE.Vector2(x, -z))));
    geo.rotateX(-Math.PI / 2).translate(0, f.y, 0);
    const c = new THREE.Color(f.color), n = geo.getAttribute("position").count;
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat()), 3));
    return geo;
  });
  const merged = parts.length ? mergeGeometries(parts) : null;
  parts.forEach((p) => p.dispose());
  return merged;
}

function Flats({ flats }: { flats: Flat3[] }) {
  const geo = useMemo(() => flatGeometry(flats), [flats]);
  useEffect(() => () => geo?.dispose(), [geo]);
  if (!geo) return null;
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} />
    </mesh>
  );
}

interface Piece { p: [number, number, number]; s: [number, number, number]; yaw: number; tilt?: number; color: string }

function Pieces({ pieces, shape }: { pieces: Piece[]; shape: "box" | "leaves" | "trunk" }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D(), c = new THREE.Color();
    o.rotation.order = "YXZ";
    pieces.forEach((b, i) => {
      o.position.set(...b.p);
      o.rotation.set(b.tilt ?? 0, b.yaw, 0);
      o.scale.set(...b.s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c.set(b.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [pieces]);
  if (pieces.length === 0) return null;
  return (
    <instancedMesh key={pieces.length} ref={ref} args={[undefined, undefined, pieces.length]} castShadow receiveShadow>
      {shape === "box" ? <boxGeometry /> : shape === "leaves" ? <icosahedronGeometry args={[1, 2]} /> : <cylinderGeometry args={[0.8, 1, 1, 7]} />}
      <meshStandardMaterial roughness={0.9} flatShading={shape === "leaves"} />
    </instancedMesh>
  );
}

export default function Garden3D({ layout }: { layout: SiteLayout }) {
  const m = useMemo(() => {
    const g = gardenModel(layout);
    return {
      flats: [g.lawn, ...g.flats],
      boxes: g.boxes,
      leaves: g.blobs.map((b): Piece => ({ p: b.p, s: b.r, yaw: b.yaw, color: b.color })),
      trunks: g.trunks.map((t): Piece => ({ p: t.p, s: [t.r, t.h, t.r], yaw: 0, color: t.color })),
    };
  }, [layout]);
  return (
    <group>
      <Flats flats={m.flats} />
      <Pieces pieces={m.boxes} shape="box" />
      <Pieces pieces={m.leaves} shape="leaves" />
      <Pieces pieces={m.trunks} shape="trunk" />
    </group>
  );
}
