import { Suspense,useMemo,useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { RigidBody,CuboidCollider,type RapierRigidBody } from "@react-three/rapier";
import { Quaternion,Vector3 } from "three";
import { remoteSnapshots } from "@/lib/network/client";
import { useRace,type Driver } from "@/lib/race/store";
import { getCar } from "@/lib/content/cars";
import { CarBody } from "./CarModel";
import { NitroEffects } from "./NitroEffects";
function RemoteCar({driver}:{driver:Driver}){
  const body=useRef<RapierRigidBody>(null),car=getCar(driver.carId);
  const work=useMemo(()=>({a:new Vector3(),b:new Vector3(),qa:new Quaternion(),qb:new Quaternion()}),[]);
  useFrame(()=>{if(!body.current)return;const list=remoteSnapshots.get(driver.id);if(!list?.length)return;const target=performance.now()-110;let a=list[0],b=list[list.length-1];for(let i=1;i<list.length;i++)if(list[i].time>=target){a=list[i-1];b=list[i];break;}
    const t=Math.max(0,Math.min(1,(target-a.time)/Math.max(1,b.time-a.time)));work.a.fromArray(a.position);work.b.fromArray(b.position);work.a.lerp(work.b,t);work.qa.fromArray(a.rotation);work.qb.fromArray(b.rotation);work.qa.slerp(work.qb,t);
    body.current.setNextKinematicTranslation(work.a);body.current.setNextKinematicRotation(work.qa);
  });
  return <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[0,-1000,0]}><CuboidCollider args={[.88*car.width,.28,1.95*car.length]}/><Suspense fallback={null}><CarBody carId={car.id}/></Suspense><NitroEffects externalBoost={()=>remoteSnapshots.get(driver.id)?.at(-1)?.boosting??false}/><Html center position={[0,1.6,0]} distanceFactor={14} style={{pointerEvents:"none"}} zIndexRange={[5,0]}><span className="driver-nametag">{driver.name}</span></Html></RigidBody>;
}
function SpectatorCamera(){useFrame(({camera},dt)=>{const race=useRace.getState();if(race.entrants.some(d=>d.id===race.playerId))return;const pose=remoteSnapshots.get(race.entrants[0]?.id)?.at(-1);if(!pose)return;const p=pose.position;camera.position.lerp(new Vector3(p[0]-9,p[1]+5,p[2]-10),1-Math.exp(-4*Math.min(dt,.1)));camera.lookAt(p[0],p[1]+1,p[2]);});return null;}
export function RemoteCars(){const entrants=useRace(s=>s.entrants),id=useRace(s=>s.playerId);return <><SpectatorCamera/>{entrants.filter(d=>d.id!==id).map(d=><RemoteCar key={d.id} driver={d}/>)}</>;}
