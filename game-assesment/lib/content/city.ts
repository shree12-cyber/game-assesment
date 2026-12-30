import { Color } from "three";
import type { TrackRuntime } from "./tracks.ts";
import { placeScenery, type SceneryPlacement } from "./scenery.ts";

export interface CityBuilding { position:[number,number,number];size:[number,number,number];yaw:number;color:Color;style:number;placement:SceneryPlacement }
/** Preserve the original medium/default district as the collision layout on every device. */
export function cityLayout(runtime:TrackRuntime) {
  const count=155,accepted:CityBuilding[]=[],rejected:SceneryPlacement[]=[];
  for(let i=0;i<count;i++){
    const sampleIndex=Math.floor(i/count*runtime.samples.length),side=i%2?1:-1,noise=(n:number)=>(Math.sin(i*12.9898+n*78.233)*43758.5453)%1;
    const h=38+Math.abs(noise(2))*94,w=12+Math.abs(noise(3))*13,d=10+Math.abs(noise(4))*12,footprint=Math.hypot(w+2,d+2)*.5;
    const lateral=side*(runtime.definition.width*.5+30+footprint+8+Math.abs(noise(1))*24),placement=placeScenery(runtime,"building",sampleIndex,lateral,footprint,h);
    if(!placement.valid){rejected.push(placement);continue;}
    accepted.push({position:placement.position,size:[w,h,d],yaw:placement.yaw+noise(5)*.22,color:new Color().setHSL(.56+Math.abs(noise(6))*.05,.1,.48+Math.abs(noise(7))*.12),style:i%6,placement});
  }
  return {accepted,rejected};
}
