import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { AssetInstances, useSurface } from "./EnvironmentAssets";
import type { SceneryInstance } from "@/lib/content/roadside";

/** Original daylight pavilion: real walls, structural bays, glazing and ceiling. */
export function ShowroomArchitecture(){
  const sign=useMemo(()=>{const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=128;const ctx=canvas.getContext("2d")!;ctx.fillStyle="#575d5a";ctx.fillRect(0,0,1024,128);ctx.fillStyle="#f1eada";ctx.font="600 55px Arial";ctx.textAlign="center";ctx.fillText("APEX  /  MOTORFEST",512,85);const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;return t;},[]);
  useEffect(()=>()=>sign.dispose(),[sign]);
  const concrete=useSurface("concrete_floor_02",[8,5]),brick=useSurface("brick_wall_001",[5,2]);
  const trees=useMemo(()=>[-12,-5,5,13].map((x,i)=>({position:[x,-.14,-16] as [number,number,number],scale:[7,9+i%2*2,7] as [number,number,number],yaw:i*1.2})),[]);
  const windows=useMemo(()=>[-10,-6,-2,2,6,10].map(x=>({position:[x,1,-11.7],scale:[3.8,4,.32],yaw:0} as SceneryInstance)),[]);
  return <>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.13,0]} receiveShadow><planeGeometry args={[100,100]}/><meshStandardMaterial {...concrete} color="#a9a8a1" roughness={.32} metalness={.18}/></mesh>
    <mesh position={[0,1.1,-12]} receiveShadow><boxGeometry args={[32,2.46,.6]}/><meshStandardMaterial {...brick} color="#d1c9b5"/></mesh>
    <mesh position={[0,7.9,-12]}><boxGeometry args={[32,1.8,.7]}/><meshStandardMaterial color="#a19b89" roughness={.65}/></mesh>
    <AssetInstances asset="modular_factory_facade" part="window_centered_large_01" items={windows} distance={100}/>
    {[-15,-10,-5,0,5,10,15].map(x=><group key={x}>
      <mesh position={[x,4.5,-11.4]} castShadow><boxGeometry args={[.25,9.26,.45]}/><meshStandardMaterial color="#555f5d" metalness={.7} roughness={.4}/></mesh>
      <mesh position={[x,8.8,0]} castShadow><boxGeometry args={[.22,.4,24]}/><meshStandardMaterial color="#69716d" metalness={.65} roughness={.4}/></mesh>
      <mesh position={[x,8.55,-1]} rotation={[Math.PI/2,0,0]}><planeGeometry args={[.1,16]}/><meshBasicMaterial color="#f5efdb" toneMapped={false}/></mesh>
    </group>)}
    {[-1,1].map(side=><group key={side}>
      <mesh position={[side*16,3.6,-2]} receiveShadow><boxGeometry args={[.4,7.46,22]}/><meshStandardMaterial color="#b9b4a4" roughness={.85}/></mesh>
      <mesh position={[side*15.75,2.7,-7]} rotation={[0,side*Math.PI/2,0]}><planeGeometry args={[5,3.6]}/><meshStandardMaterial color="#233f43" metalness={.6} roughness={.2}/></mesh>
    </group>)}
    <mesh position={[0,10.1,0]} rotation={[Math.PI/2,0,0]}><planeGeometry args={[32,26]}/><meshStandardMaterial color="#d7e2e0" roughness={.3} transparent opacity={.4}/></mesh>
    {Array.from({length:26},(_,i)=><mesh key={`slat-${i}`} position={[-15.65,3.6,-11+i*.8]} castShadow><boxGeometry args={[.13,7.2,.09]}/><meshStandardMaterial color="#8c7355" roughness={.65}/></mesh>)}
    <mesh position={[0,-.04,-7.5]} receiveShadow><boxGeometry args={[31,.12,1.4]}/><meshStandardMaterial color="#4d5a51" roughness={1}/></mesh>
    {[-11,-7,7,11].map(x=><group key={x} position={[x,-.13,-7.4]}><mesh position={[0,.35,0]}><cylinderGeometry args={[.65,.5,.7,12]}/><meshStandardMaterial {...concrete}/></mesh><mesh position={[0,1.2,0]}><sphereGeometry args={[.75,12,8]}/><meshStandardMaterial color="#415b32" roughness={1}/></mesh></group>)}
    <AssetInstances asset="island_tree_01" items={trees} distance={100}/>
    <mesh position={[0,7.8,-11.6]}><planeGeometry args={[12,1.5]}/><meshBasicMaterial map={sign}/></mesh>
    <mesh position={[0,-.085,0]} receiveShadow><cylinderGeometry args={[4.3,4.5,.2,80]}/><meshStandardMaterial color="#737b75" metalness={.4} roughness={.24}/></mesh>
    <mesh position={[0,.018,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[4.26,4.28,80]}/><meshBasicMaterial color="#eee3c8" toneMapped={false}/></mesh>
  </>;
}
