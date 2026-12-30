import type { TrackRuntime } from "./tracks.ts";
import { placeScenery } from "./scenery.ts";
export interface SceneryInstance { position:[number,number,number]; scale:[number,number,number]; yaw:number; pitch?:number; roll?:number; color?:string }

/** Canonical expressway planting anchors; quality only removes a stable subset. */
export function planCityAvenue(runtime:TrackRuntime,quality:"low"|"medium"|"high") {
  const trees:SceneryInstance[]=[],planters:SceneryInstance[]=[],soil:SceneryInstance[]=[];
  for(let i=0;i<runtime.samples.length;i+=18){
    if(quality==="low"&&Math.floor(i/18)%2)continue;
    for(const side of [-1,1]){
      const p=runtime.samples[i],offset=side*(runtime.definition.width/2+8),x=p.position[0]+Math.cos(p.yaw)*offset,z=p.position[2]-Math.sin(p.yaw)*offset,y=p.position[1]+Math.sin(p.bank)*offset-1.8*8/25;
      if(!roadsideClearance(runtime,[x,y,z],4.5,8))continue;
      trees.push({position:[x,y+.35,z],scale:[5.5,7.5,5.5],yaw:i*.7});
      planters.push({position:[x,y+.15,z],scale:[6,.4,6],yaw:p.yaw});
      soil.push({position:[x,y+.35,z],scale:[5,.08,5],yaw:p.yaw});
    }
  }
  return {trees,planters,soil};
}

export function planUrbanTrees(runtime:TrackRuntime,buildings:{position:readonly number[];size:readonly number[]}[],quality:"low"|"medium"|"high") {
  const count=180,stride=quality==="high"?1:quality==="medium"?2:4;
  return Array.from({length:count},(_,i)=>placeScenery(runtime,"tree",Math.floor(i/count*1200),(i%2?1:-1)*(runtime.definition.width*.5+48+i%4*14),4.5,6+i%4))
    .filter((_,i)=>Math.floor(i/2)%stride===0)
    .filter(p=>p.valid&&buildings.every(b=>Math.hypot(p.position[0]-b.position[0],p.position[2]-b.position[2])>Math.hypot(b.size[0],b.size[2])*.5+4.5));
}

export function planEnvironmentScenery(runtime:TrackRuntime,quality:"low"|"medium"|"high") {
  if(runtime.definition.theme==="city")return [];
  const count=700,stride=quality==="high"?1:quality==="medium"?2:6;
  return Array.from({length:count},(_,i)=>{
    const index=Math.floor(i/count*runtime.samples.length),side=i%2?1:-1,kind=i%7===0?"rock":runtime.definition.theme==="coast"?"palm":"tree";
    const radius=kind==="rock"?5.4:kind==="palm"?4.5:3.6,height=kind==="rock"?2.1:kind==="palm"?12+(i%4):9+(i%5)*1.3;
    return placeScenery(runtime,kind,index,side*(runtime.definition.width*.5+39+(i%5)*8),radius,height);
  }).filter((_,i)=>Math.floor(i/2)%stride===0);
}

/** Reject a decorative module if any road span enters its horizontal/vertical envelope. */
export function roadsideClearance(runtime:TrackRuntime,position:readonly number[],radius:number,height:number) {
  const reach=runtime.definition.width*.5+radius;
  return !runtime.samples.some(sample=>Math.abs(sample.position[1]-position[1]-height*.5)<height*.5+2 && Math.hypot(sample.position[0]-position[0],sample.position[2]-position[2])<reach);
}

export function planTrackside(runtime:TrackRuntime,quality:"low"|"medium"|"high") {
  const city=runtime.definition.theme==="city";

    const posts:SceneryInstance[]=[],lamps:SceneryInstance[]=[],lights:SceneryInstance[]=[],signs:SceneryInstance[][]=[[],[],[]];
    const stride=quality==="low"?48:24;
    for(let i=0;i<runtime.samples.length;i+=stride){
      const sample=runtime.samples[i],yaw=sample.yaw,c=Math.cos(yaw),s=Math.sin(yaw);
      for(const side of [-1,1]){
        const offset=side*(runtime.definition.width*.5+3.2);
        const p:[number,number,number]=[sample.position[0]+c*offset,sample.position[1]+Math.sin(sample.bank)*offset-1.8*3.2/25,sample.position[2]-s*offset];
        const armCenter:[number,number,number]=[p[0]-c*side*1.2,p[1],p[2]+s*side*1.2];
        if((city||i%96===0)&&roadsideClearance(runtime,armCenter,1.6,8)){
          const rotation=yaw+(side>0?Math.PI:0);
          lamps.push({position:p,scale:[1,1,1],yaw:rotation});
          lights.push({position:[p[0]-c*side*2.3,p[1]+7.58,p[2]+s*side*2.3],scale:[.75,.10,.45],yaw});
        }
        const rail=side*(runtime.definition.width*.5+1.8);
        const foot:[number,number,number]=[sample.position[0]+c*rail,sample.position[1]+Math.sin(sample.bank)*rail-.15,sample.position[2]-s*rail];
        if(roadsideClearance(runtime,foot,.15,1.2))posts.push({position:[foot[0],foot[1]+.6,foot[2]],scale:[.13,1.2,.18],yaw});
      }
      if(i%144===0){
        const next=runtime.samples[(i+24)%1200],turn=sample.tangent[0]*next.tangent[2]-sample.tangent[2]*next.tangent[0],curve=Math.abs(turn)<.06?0:turn>0?-1:1;
        const offset=runtime.definition.width*.5+3.7,base=sample.position[1]+Math.sin(sample.bank)*offset-1.8*3.7/25;
        const x=sample.position[0]+c*offset,z=sample.position[2]-s*offset;
        if(roadsideClearance(runtime,[x,base,z],2,4.6)){
          posts.push({position:[x,base+1.8,z],scale:[.12,3.6,.12],yaw});
          signs[curve+1].push({position:[x,base+3.6,z],scale:[4,2,.12],yaw:yaw+Math.PI});
        }
      }
    }
    const chunks=(items:SceneryInstance[])=>Array.from({length:Math.ceil(items.length/24)},(_,i)=>items.slice(i*24,i*24+24));
    return {posts:chunks(posts),lamps:chunks(lamps),lights:chunks(lights),signs};

}
