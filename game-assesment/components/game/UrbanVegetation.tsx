import { useEffect, useMemo } from "react";
import { CylinderGeometry, MeshStandardMaterial, SphereGeometry } from "three";
import type { TrackRuntime } from "@/lib/content/tracks";
import { planUrbanTrees, type SceneryInstance } from "@/lib/content/roadside";
import { useGame } from "@/lib/game/store";
import { SceneryBatch } from "./SceneryBatch";

export function UrbanVegetation({runtime,buildings}:{runtime:TrackRuntime;buildings:{position:readonly number[];size:readonly number[]}[]}) {
  const quality=useGame(s=>s.quality);
  const plants=useMemo(()=>planUrbanTrees(runtime,buildings,quality),[runtime,buildings,quality]);
  const art=useMemo(()=>({trunk:new CylinderGeometry(.16,.25,1,7),crown:new SphereGeometry(1,10,7),bark:new MeshStandardMaterial({color:"#6a5b48",roughness:1}),leaf:new MeshStandardMaterial({color:"#ffffff",roughness:.95})}),[]);
  const plan=useMemo(()=>{
    const trunks:SceneryInstance[]=[],crowns:SceneryInstance[]=[],beds:SceneryInstance[]=[];
    plants.forEach((p,i)=>{
      const [x,,z]=p.position,h=p.height;
      trunks.push({position:[x,p.groundY+h*.23-.2,z],scale:[1,h*.46,1],yaw:p.yaw});
      for(const side of [-1,1])crowns.push({position:[x+side*.9,p.groundY+h*.65,z+side*.4],scale:[2.1,h*.31,2.2],yaw:i*.79,color:["#4f704d","#607a50","#3e654c","#73845a"][i%4]});
      beds.push({position:[x,-.15,z],scale:[4.5,.18,4.5],yaw:0,color:"#64765a"});
    });return {trunks,crowns,beds};
  },[plants]);
  useEffect(()=>()=>{art.trunk.dispose();art.crown.dispose();art.bark.dispose();art.leaf.dispose();},[art]);
  return <><SceneryBatch items={plan.trunks} geometry={art.trunk} material={art.bark} distance={420}/><SceneryBatch items={plan.crowns} geometry={art.crown} material={art.leaf} distance={550} castShadow={quality==="high"}/><SceneryBatch items={plan.beds} geometry={art.crown} material={art.leaf} distance={420}/></>;
}
