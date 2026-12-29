"use client";

import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Box3, Group, Mesh, Vector3 } from "three";
import { getCarAsset } from "@/lib/content/carAssets";
import type { CarSpec } from "@/lib/content/cars";

// Warm the shared GLTF cache while the menu/showroom is loading so the first
// race frame does not begin with an empty model suspense boundary.
useGLTF.preload(getCarAsset("street").file);

/** One independently transformed instance of the original, textured GT GLB. */
export function CarBody({carId="street"}:{carId?:CarSpec["id"]}) {
  const asset = getCarAsset(carId);
  const { scene } = useGLTF(asset.file);
  const prepared = useMemo(() => {
    const model = scene.clone(true);
    model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(model);
    const size = bounds.getSize(new Vector3()), center = bounds.getCenter(new Vector3());
    if (!Number.isFinite(size.z) || size.z < 0.01) throw new Error(`Vehicle model ${asset.file} has no usable length.`);
    const scale = asset.targetLength / size.z;
    model.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.castShadow = true; object.receiveShadow = true; object.frustumCulled = true;
    });
    // GLTF materials, texture atlases, windows, rubber and lights stay untouched.
    return { model, scale, position: [-center.x * scale, -0.7 - bounds.min.y * scale, -center.z * scale] as [number, number, number] };
  }, [scene, asset]);
  return <group rotation={[0, asset.rotationY, 0]}>
    <group scale={prepared.scale} position={prepared.position}>
      <primitive object={prepared.model} dispose={null} />
    </group>
  </group>;
}

export function GarageCar({ rotating = true,carId="street" }: { rotating?: boolean;carId?:CarSpec["id"] }) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => { if (ref.current && rotating) ref.current.rotation.y += dt * 0.12; });
  return <group ref={ref} position={[0, 0.72, 0]}><Suspense fallback={null}><CarBody carId={carId}/></Suspense></group>;
}
