"use client";

import { Suspense, useDeferredValue, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Box3, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from "three";
import { useReducedMotion } from "motion/react";
import { getCarAsset, getCarModelFile } from "@/lib/content/carAssets";
import type { CarSpec } from "@/lib/content/cars";
import { useGame } from "@/lib/game/store";
import { useSceneGLTF } from "./CompressedAssets";

// Warm the shared GLTF cache while the menu/showroom is loading so the first
// race frame does not begin with an empty model suspense boundary.
useGLTF.preload(getCarAsset("street").presentationFile??getCarAsset("street").file);

/** One independently transformed instance of the original, textured GT GLB. */
export function CarBody({carId="street"}:{carId?:CarSpec["id"]}) {
  const asset = getCarAsset(carId);
  const quality=useGame(s=>s.quality),screen=useGame(s=>s.screen);
  const { scene } = useSceneGLTF(getCarModelFile(asset,quality,screen!=="drive"&&screen!=="results"));
  const root=useRef<Group>(null);
  const motion=useMemo(()=>({position:new Vector3(),previous:new Vector3(),delta:new Vector3(),forward:new Vector3(),quaternion:new Quaternion(),spin:new Quaternion(),steer:new Quaternion(),axisX:new Vector3(1,0,0),axisY:new Vector3(0,1,0),initialized:false,heading:0,phase:0,steering:0}),[]);
  useEffect(()=>{const canvas=document.querySelector("canvas");if(canvas)canvas.dataset.carLoaded=carId;},[scene,carId]);
  const prepared = useMemo(() => {
    const model = scene.clone(true);
    model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(model,true);
    const size = bounds.getSize(new Vector3()), center = bounds.getCenter(new Vector3());
    if (!Number.isFinite(size.z) || size.z < 0.01) throw new Error(`Vehicle model ${asset.file} has no usable length.`);
    const scale = asset.targetLength / size.z;
    const materials:MeshStandardMaterial[]=[];
    model.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.castShadow = true; object.receiveShadow = true; object.frustumCulled = true;
      const improve=(source:MeshStandardMaterial)=>{
        const material=source.clone();
        // Keep the factory texture, color and metallic/roughness maps. A bounded
        // response makes the existing scanned paint readable under real HDR light.
        if(material.isMeshStandardMaterial&&!asset.presentationFile){material.roughness=Math.min(material.roughness,.68);material.metalness=Math.min(material.metalness,.75);material.envMapIntensity=.8;}
        materials.push(material);return material;
      };
      object.material=Array.isArray(object.material)?object.material.map(m=>improve(m as MeshStandardMaterial)):improve(object.material as MeshStandardMaterial);
    });
    const nodes:Object3D[]=[];model.traverse(node=>nodes.push(node));
    const wheels=nodes.filter(n=>/^(wheel_?(?:fl|fr|rl|rr)|Wheel(?:Front|Rear)[LR])$/i.test(n.name)).map(node=>({node,rest:node.quaternion.clone(),front:/front|f[lr]$/i.test(node.name),separateSteer:/^steer_/i.test(node.parent?.name??"")}));
    const radii=wheels.map(w=>new Box3().setFromObject(w.node,true).getSize(new Vector3()).y*scale/2);
    const wheelRadius=radii.length?radii.reduce((a,b)=>a+b,0)/radii.length:.34;
    const steering=nodes.filter(n=>/^steer_F[LR]$/i.test(n.name)).map(node=>({node,rest:node.quaternion.clone()}));
    return { model, scale, materials,wheels,steering,wheelRadius, position: [-center.x * scale, -0.7 - bounds.min.y * scale, -center.z * scale] as [number, number, number] };
  }, [scene, asset]);
  useEffect(()=>()=>prepared.materials.forEach(m=>m.dispose()),[prepared]);
  useFrame((_,dt)=>{
    if(!root.current)return;
    root.current.getWorldPosition(motion.position);root.current.getWorldQuaternion(motion.quaternion);motion.forward.set(0,0,1).applyQuaternion(motion.quaternion);
    const heading=Math.atan2(motion.forward.x,motion.forward.z);
    if(!motion.initialized){motion.previous.copy(motion.position);motion.heading=heading;motion.initialized=true;}
    const distance=motion.delta.copy(motion.position).sub(motion.previous).dot(motion.forward),yaw=Math.atan2(Math.sin(heading-motion.heading),Math.cos(heading-motion.heading));
    if(Math.abs(distance)<8)motion.phase=(motion.phase+distance/Math.max(.2,prepared.wheelRadius)*(asset.rotationY===0?1:-1))%(Math.PI*2);
    const target=Math.abs(distance)/Math.max(dt,.001)>1?Math.max(-.38,Math.min(.38,yaw/Math.max(dt,.001)*.16)):0;
    motion.steering+=(target-motion.steering)*(1-Math.exp(-12*Math.min(dt,.1)));
    motion.spin.setFromAxisAngle(motion.axisX,motion.phase);motion.steer.setFromAxisAngle(motion.axisY,motion.steering);
    for(const wheel of prepared.wheels){wheel.node.quaternion.copy(motion.spin).multiply(wheel.rest);if(wheel.front&&!wheel.separateSteer)wheel.node.quaternion.premultiply(motion.steer);}
    for(const steer of prepared.steering)steer.node.quaternion.copy(motion.steer).multiply(steer.rest);
    motion.previous.copy(motion.position);motion.heading=heading;
  });
  return <group ref={root}><group rotation={[0, asset.rotationY, 0]}>
    <group scale={prepared.scale} position={prepared.position}>
      <primitive object={prepared.model} dispose={null} />
    </group>
  </group></group>;
}

export function GarageCar({ rotating = true,carId="street" }: { rotating?: boolean;carId?:CarSpec["id"] }) {
  const ref = useRef<Group>(null);
  const reduced=useReducedMotion(),previewId=useDeferredValue(carId);
  useFrame((_, dt) => { if (ref.current && rotating&&!reduced) ref.current.rotation.y += dt * 0.12; });
  return <group ref={ref} position={[0, 0.72, 0]}><Suspense fallback={null}><CarBody carId={previewId}/></Suspense></group>;
}
