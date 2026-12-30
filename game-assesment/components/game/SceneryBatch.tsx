import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, InstancedMesh, Object3D, Vector3, type BufferGeometry, type Material } from "three";
import type { SceneryInstance } from "@/lib/content/roadside";
export type { SceneryInstance } from "@/lib/content/roadside";

/** Small spatial batches keep both instancing and ordinary frustum culling useful. */
export function SceneryBatch({items,geometry,material,distance=550,castShadow=false}:{items:SceneryInstance[];geometry:BufferGeometry;material:Material;distance?:number;castShadow?:boolean}) {
  const ref=useRef<InstancedMesh>(null),dummy=useMemo(()=>new Object3D(),[]),center=useMemo(()=>new Vector3(),[]),timer=useRef(0);
  useLayoutEffect(()=>{
    const mesh=ref.current;if(!mesh)return;
    items.forEach((item,i)=>{dummy.position.set(...item.position);dummy.rotation.set(item.pitch??0,item.yaw,item.roll??0,"YXZ");dummy.scale.set(...item.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(item.color)mesh.setColorAt(i,new Color(item.color));});
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[items,dummy]);
  useFrame(({camera},dt)=>{
    timer.current+=dt;if(timer.current<.3)return;timer.current=0;
    const mesh=ref.current;if(!mesh?.boundingSphere)return;
    center.copy(mesh.boundingSphere.center);mesh.localToWorld(center);
    mesh.visible=camera.position.distanceTo(center)<distance+mesh.boundingSphere.radius;
  });
  // Geometry/material are shared by all batches and disposed by their owner.
  useEffect(()=>{const mesh=ref.current;return()=>mesh?.dispose();},[]);
  return <instancedMesh ref={ref} args={[geometry,material,items.length]} castShadow={castShadow} receiveShadow dispose={null}/>;
}
