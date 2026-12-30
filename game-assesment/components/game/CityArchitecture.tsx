import { useEffect, useMemo } from "react";
import { BoxGeometry, MeshStandardMaterial } from "three";
import { useGame } from "@/lib/game/store";
import { SceneryBatch, type SceneryInstance } from "./SceneryBatch";

interface Building {position:[number,number,number];size:[number,number,number];yaw:number;style:number}

/** Reusable architectural modules fitted to the existing, verified tower footprints. */
export function CityArchitecture({buildings}:{buildings:Building[]}) {
  const quality=useGame(s=>s.quality);
  const geometry=useMemo(()=>new BoxGeometry(),[]);
  const material=useMemo(()=>new MeshStandardMaterial({color:"#ffffff",metalness:.2,roughness:.65}),[]);
  const chunks=useMemo(()=>{
    const groups:SceneryInstance[][]=[];
    for(let start=0;start<buildings.length;start+=16){
      const parts:SceneryInstance[]=[];
      for(const building of buildings.slice(start,start+16)){
        const [w,h,d]=building.size,[x,y,z]=building.position,c=Math.cos(building.yaw),s=Math.sin(building.yaw);
        const add=(px:number,py:number,pz:number,sx:number,sy:number,sz:number,color:string)=>parts.push({position:[x+px*c+pz*s,y+py,z-px*s+pz*c],scale:[sx,sy,sz],yaw:building.yaw,color});
        const depth=[.72,.76,.86,.58,.82,.64][building.style],width=[.92,1,.86,.56,1,1][building.style];
        // Low facade belts and pilasters belong to the base volume, below setbacks.
        if(building.style!==2&&building.style!==3){
          for(const level of [.18,.36,.54])add(0,h*level,0,w*width+.18,.25,d*depth+.18,"#b2b7b2");
          for(const side of [-1,1])add(side*w*width*.3,h*.3,d*depth*.5+.10,.22,h*.6,.25,"#7f8e94");
          add(0,1.7,d*depth*.5+.12,Math.min(4,w*.22),3.4,.22,"#25404b");
          add(0,3.6,d*depth*.5+.8,Math.min(6,w*.35),.24,1.7,"#a6ada8");
        }
        // Roof service plant stays within the small uppermost roof slab.
        const roof=[.98,1.05,1.15,1,.96,1][building.style]*h,roofX=w*.13;
        add(roofX,roof+.45,0,w*.16,.9,d*.18,"#737f82");
        add(roofX,roof+.94,0,w*.18,.10,d*.20,"#a2aba9");
        if(building.style===1)add(-w*.08,roof+1.25,0,.12,2.5,.12,"#c4c8c1");
      }
      groups.push(parts);
    }
    return groups;
  },[buildings]);
  useEffect(()=>()=>{geometry.dispose();material.dispose();},[geometry,material]);
  return <>{chunks.map((items,i)=><SceneryBatch key={i} items={items} geometry={geometry} material={material} distance={quality==="high"?750:quality==="medium"?480:260}/>)}</>;
}
