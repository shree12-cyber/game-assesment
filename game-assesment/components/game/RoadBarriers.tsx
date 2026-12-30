import { useEffect, useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from "three";
import type { TrackRuntime } from "@/lib/content/tracks";
import { useSurface } from "./EnvironmentAssets";

/** Visual cross sections swept along the unchanged physical barrier centerline. */
export function RoadBarriers({runtime}:{runtime:TrackRuntime}){
  const city=runtime.definition.theme==="city",concrete=useSurface("concrete_floor_02",[1,1]);
  const geometry=useMemo(()=>{
    const profile=city?[[-.28,0],[-.28,.22],[-.12,.66],[-.12,1.05],[.12,1.05],[.12,.66],[.28,.22],[.28,0]]:[[-.025,.5],[-.12,.61],[-.025,.74],[-.12,.87],[-.025,1.0],[.025,1.0],[-.07,.87],[.025,.74],[-.07,.61],[.025,.5]];
    const positions:number[]=[],uv:number[]=[],indices:number[]=[],n=runtime.samples.length,m=profile.length;
    for(const side of [-1,1]){
      const base=positions.length/3;
      for(let i=0;i<=n;i++){
        const p=runtime.samples[i%n],offset=side*(runtime.definition.width/2+1.8),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
        for(const [x,y]of profile){positions.push(p.position[0]+c*(offset+x),p.position[1]+Math.sin(p.bank)*(offset+x)+y,p.position[2]-s*(offset+x));uv.push(i/n*runtime.length/4,y);}
        if(i<n)for(let j=0;j<m;j++){const a=base+i*m+j,b=base+i*m+(j+1)%m;indices.push(a,b,a+m,b,b+m,a+m);}
      }
    }
    const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(positions,3));g.setAttribute("uv",new Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
  },[runtime,city]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial {...(city?concrete:{})} color={city?"#b5b4a8":"#a2aaa6"} metalness={city?.05:.75} roughness={city?.9:.38} side={DoubleSide}/></mesh>;
}
