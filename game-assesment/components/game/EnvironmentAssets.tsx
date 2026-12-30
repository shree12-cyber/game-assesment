import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { Box3, BufferGeometry, Frustum, InstancedMesh, Material, Matrix4, Mesh, MeshStandardMaterial, Object3D, RepeatWrapping, Sphere, SRGBColorSpace, Vector3 } from "three";
import { useSceneGLTF } from "./CompressedAssets";
import type { SceneryInstance } from "@/lib/content/roadside";

const ROOT="/assets/environment/";
/** Cached, local photographic PBR maps. Clones own their UV transform, not image memory. */
export function useSurface(name:string,repeat:[number,number]=[1,1],anisotropy=4) {
  const source=useTexture([`${ROOT}materials/${name}-color.jpg`,`${ROOT}materials/${name}-normal.jpg`,`${ROOT}materials/${name}-roughness.jpg`]);
  const [x,y]=repeat;
  const maps=useMemo(()=>source.map((t,i)=>{const c=t.clone();c.wrapS=c.wrapT=RepeatWrapping;c.repeat.set(x,y);c.anisotropy=anisotropy;if(i===0)c.colorSpace=SRGBColorSpace;c.needsUpdate=true;return c;}),[source,x,y,anisotropy]);
  useEffect(()=>()=>maps.forEach(t=>t.dispose()),[maps]);
  return {map:maps[0],normalMap:maps[1],roughnessMap:maps[2]};
}

/** Bake a kit part's transforms and normalize its bounds. Instances share geometry and original materials. */
export function AssetInstances({asset,part,items,distance=420,shadow=true}:{asset:string;part?:string;items:SceneryInstance[];distance?:number;shadow?:boolean}) {
  const {scene}=useSceneGLTF(`${ROOT}models/${asset}.glb`);
  const pieces=useMemo(()=>{
    scene.updateMatrixWorld(true);
    const root=part?scene.getObjectByName(part):scene;
    if(!root)throw new Error(`Missing environment module ${asset}/${part}`);
    const bounds=new Box3().setFromObject(root,true),size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
    const parts:{geometry:BufferGeometry;material:Material|Material[];owned:Material[]}[]=[];
    root.traverse(n=>{if(!(n instanceof Mesh))return;const g=n.geometry.clone();g.applyMatrix4(n.matrixWorld);g.translate(-center.x,-bounds.min.y,-center.z);g.scale(1/Math.max(size.x,.001),1/Math.max(size.y,.001),1/Math.max(size.z,.001));const owned:Material[]=[];const prepare=(m:Material)=>{if(!(m instanceof MeshStandardMaterial))return m;const glass=asset==="modular_urban_apartments_facade"&&/glass/i.test(m.name),foliage=asset==="fir_sapling_medium"&&/twigs/i.test(m.name);if(!glass&&!foliage)return m;const copy=m.clone();copy.transparent=false;copy.opacity=1;copy.depthWrite=true;if(foliage){copy.alphaTest=.25;copy.alphaToCoverage=true;copy.roughness=.9;copy.metalness=0;}else{copy.roughness=.32;copy.envMapIntensity=.75;}owned.push(copy);return copy;};const material=Array.isArray(n.material)?n.material.map(prepare):prepare(n.material);parts.push({geometry:g,material,owned});});
    return parts;
  },[scene,part,asset]);
  useEffect(()=>()=>pieces.forEach(p=>{p.geometry.dispose();p.owned.forEach(m=>m.dispose());}),[pieces]);
  return <>{pieces.map((p,i)=><VisibleInstances key={i} {...p} items={items} distance={distance} shadow={shadow}/>)}</>;
}

export function VisibleInstances({geometry,material,items,distance,shadow}:{geometry:BufferGeometry;material:Material|Material[];items:SceneryInstance[];distance:number;shadow:boolean}) {
  const ref=useRef<InstancedMesh>(null),time=useRef(1);
  const culling=useMemo(()=>({frustum:new Frustum(),matrix:new Matrix4(),sphere:new Sphere()}),[]);
  const bounds=useMemo(()=>{geometry.computeBoundingSphere();return geometry.boundingSphere!.clone();},[geometry]);
  const transforms=useMemo(()=>items.map(item=>{const o=new Object3D();o.position.set(...item.position);o.rotation.set(item.pitch??0,item.yaw,item.roll??0,"YXZ");o.scale.set(...item.scale);o.updateMatrix();return o.matrix.clone();}),[items]);
  useLayoutEffect(()=>{const mesh=ref.current;if(!mesh)return;transforms.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.count=items.length;mesh.instanceMatrix.needsUpdate=true;time.current=1;},[transforms,items]);
  useFrame(({camera},dt)=>{time.current+=dt;if(time.current<.25)return;time.current=0;const mesh=ref.current;if(!mesh)return;let count=0;culling.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);culling.frustum.setFromProjectionMatrix(culling.matrix);items.forEach((item,i)=>{const dx=item.position[0]-camera.position.x,dz=item.position[2]-camera.position.z;culling.sphere.copy(bounds).applyMatrix4(transforms[i]);if(dx*dx+dz*dz<distance*distance&&culling.frustum.intersectsSphere(culling.sphere))mesh.setMatrixAt(count++,transforms[i]);});mesh.count=count;mesh.instanceMatrix.needsUpdate=true;});
  return <instancedMesh ref={ref} args={[geometry,material,Math.max(1,items.length)]} frustumCulled={false} castShadow={shadow} receiveShadow dispose={null}/>;
}
