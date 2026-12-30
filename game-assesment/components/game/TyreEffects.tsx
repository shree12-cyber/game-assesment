import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DataTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, MeshBasicMaterial, Object3D, PlaneGeometry, RGBAFormat, Vector3 } from "three";
import { actors } from "@/lib/race/actors";
import { useRace } from "@/lib/race/store";
import { useGame } from "@/lib/game/store";
import { getCar } from "@/lib/content/cars";

/** A fixed pool in world space. Smoke is visual feedback for actual tyre slip. */
export function TyreEffects() {
  const quality=useGame(s=>s.quality),count=quality==="high"?72:quality==="medium"?40:16;
  const ref=useRef<InstancedMesh>(null),cursor=useRef(0),emission=useRef(0),strength=useRef(0);
  const pool=useRef<{position:Vector3;life:number;duration:number;size:number}[]>([]);
  const art=useMemo(()=>{
    const data=new Uint8Array(64*64*4);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const r=Math.hypot((x-31.5)/31.5,(y-31.5)/31.5),alpha=Math.pow(Math.max(0,1-r*r),2)*160;
      data.set([220,225,220,alpha],(y*64+x)*4);
    }
    const texture=new DataTexture(data,64,64,RGBAFormat);texture.magFilter=LinearFilter;texture.needsUpdate=true;
    const fades=new Float32Array(count),geometry=new PlaneGeometry(1,1);geometry.setAttribute("smokeFade",new InstancedBufferAttribute(fades,1));
    const material=new MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.30});
    material.onBeforeCompile=shader=>{
      shader.vertexShader="attribute float smokeFade; varying float vSmokeFade;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvSmokeFade = smokeFade;");
      shader.fragmentShader="varying float vSmokeFade;\n"+shader.fragmentShader.replace("#include <alphamap_fragment>","#include <alphamap_fragment>\ndiffuseColor.a *= vSmokeFade;");
    };
    return {texture,geometry,material,dummy:new Object3D()};
  },[count]);
  useEffect(()=>{const mesh=ref.current;return()=>{mesh?.dispose();art.geometry.dispose();art.material.dispose();art.texture.dispose();};},[art]);
  useFrame(({camera},dt)=>{
    const mesh=ref.current;if(!mesh)return;
    if(pool.current.length!==count)pool.current=Array.from({length:count},()=>({position:new Vector3(),life:0,duration:1.2,size:0}));
    const game=useGame.getState(),actor=actors.get(useRace.getState().playerId);
    if(game.paused||game.screen!=="drive")return;
    const target=game.drifting&&!game.airborne&&game.speed>20?Math.min(1,game.slipAngle/25):0;
    strength.current+=(target-strength.current)*(1-Math.exp(-dt*8));emission.current+=dt;
    if(actor&&strength.current>.08&&emission.current>(quality==="low"?.11:.055)){
      emission.current=0;const p=actor.body.translation(),yaw=game.heading,car=getCar(game.carId),cos=Math.cos(yaw),sin=Math.sin(yaw);
      for(const side of [-1,1]){
        const particle=pool.current[cursor.current++%count],x=side*.73*car.width,z=-1.35*car.length;
        particle.position.set(p.x+x*cos+z*sin,p.y-.48,p.z-x*sin+z*cos);
        particle.duration=.85+strength.current*.55;particle.life=particle.duration;particle.size=.45+strength.current*.45;
      }
    }
    pool.current.forEach((p,i)=>{
      p.life=Math.max(0,p.life-dt);
      if(p.life>0){p.position.y+=dt*.55;p.position.x+=dt*.18;}
      const age=1-p.life/p.duration,scale=p.life>0?p.size*(1+age*3.8):0;
      art.dummy.position.copy(p.position);art.dummy.quaternion.copy(camera.quaternion);art.dummy.scale.setScalar(scale);art.dummy.updateMatrix();mesh.setMatrixAt(i,art.dummy.matrix);art.geometry.getAttribute("smokeFade").setX(i,Math.pow(1-age,1.5));
    });
    mesh.instanceMatrix.needsUpdate=true;art.geometry.getAttribute("smokeFade").needsUpdate=true;
    mesh.visible=pool.current.some(p=>p.life>0);
  });
  return <instancedMesh ref={ref} args={[art.geometry,art.material,count]} frustumCulled={false} visible={false} dispose={null}/>;
}
