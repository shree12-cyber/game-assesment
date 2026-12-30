import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three";
import { useGame } from "@/lib/game/store";

export function OceanSurface() {
  const quality=useGame(s=>s.quality);
  const normal=useMemo(()=>{
    const n=128,data=new Uint8Array(n*n*4);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/n*Math.PI*2,v=y/n*Math.PI*2;
      const nx=Math.cos(u*3+v)*.14+Math.sin(u*7-v*2)*.045,ny=Math.sin(v*4+u)*.11+Math.cos(v*9-u*2)*.04;
      data.set([128+nx*127,128+ny*127,Math.sqrt(1-nx*nx-ny*ny)*127+128,255],(y*n+x)*4);
    }
    const t=new DataTexture(data,n,n,RGBAFormat);t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(160,130);t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
  },[]);
  useEffect(()=>()=>normal.dispose(),[normal]);
  useFrame((_,dt)=>{if(quality!=="low"&&!useGame.getState().paused)normal.offset.set(normal.offset.x+dt*.012,normal.offset.y+dt*.004);});
  return <mesh position={[0,-3,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[7000,7000]}/><meshStandardMaterial color="#326d78" normalScale={[.4,.32]} normalMap={quality==="low"?undefined:normal} roughness={.26} metalness={0} envMapIntensity={.8}/></mesh>;
}
