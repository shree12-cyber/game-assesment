import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, MeshStandardMaterial, Shape } from "three";
import type { TrackRuntime } from "@/lib/content/tracks";
import { useGame } from "@/lib/game/store";
import { SceneryBatch } from "./SceneryBatch";

/** Dresses the existing covered gallery; road and collision geometry are unchanged. */
export function TunnelArchitecture({runtime}:{runtime:TrackRuntime}) {
  const quality=useGame(s=>s.quality);
  const geometry=useMemo(()=>{
    const inner=runtime.definition.width*.5+2.8,outer=inner+.7,shape=new Shape();
    shape.moveTo(-outer,-.9);shape.lineTo(-outer,3);shape.absellipse(0,3,outer,7.1,Math.PI,0,true,0);
    shape.lineTo(outer,-.9);shape.lineTo(inner,-.9);shape.lineTo(inner,3);shape.absellipse(0,3,inner,6.4,0,Math.PI,false,0);shape.lineTo(-inner,-.9);shape.closePath();
    return new ExtrudeGeometry(shape,{depth:1.1,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:1,curveSegments:32});
  },[runtime]);
  const material=useMemo(()=>new MeshStandardMaterial({color:runtime.definition.theme==="coast"?"#b7b3a4":"#8e9794",roughness:.92}),[runtime]);
  const items=useMemo(()=>Array.from({length:quality==="low"?8:16},(_,i)=>{
    const sample=runtime.samples[350+i*(quality==="low"?6:3)];
    return {position:sample.position,scale:[1,1,1] as [number,number,number],yaw:sample.yaw,roll:sample.bank,pitch:-Math.atan2(sample.tangent[1],Math.hypot(sample.tangent[0],sample.tangent[2]))};
  }),[runtime,quality]);
  useEffect(()=>()=>{geometry.dispose();material.dispose();},[geometry,material]);
  return <SceneryBatch items={items} geometry={geometry} material={material} distance={500} castShadow={quality!=="low"}/>;
}
