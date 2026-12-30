import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { CuboidCollider, RapierRigidBody, RigidBody, useBeforePhysicsStep, useRapier } from "@react-three/rapier";
import { Group, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { START, START_YAW } from "@/lib/game/track";
import { controls, useGame } from "@/lib/game/store";
import { createVehicle, driveVehicle, forwardSpeed, recoverAi, type VehicleController } from "@/lib/game/vehicle";
import { getCar } from "@/lib/content/cars";
import { nearestSample } from "@/lib/content/tracks";
import { useRace, type Driver } from "@/lib/race/store";
import { actors } from "@/lib/race/actors";
import { racingRuntime } from "@/lib/race/actions";
import { aiInput,trafficPlan,respectTraffic } from "@/lib/race/ai";
import { networkMovement, networkReset,takeNetworkPose } from "@/lib/network/client";
import { CarBody } from "./CarModel";
import { NitroEffects } from "./NitroEffects";
import { playUiSfx } from "@/lib/game/audio";

const UP = new Vector3(0, 1, 0);
function Actor({ driver, index, player }: { driver: Driver; index: number; player: boolean }) {
  const body = useRef<RapierRigidBody>(null), visual = useRef<Group>(null), tag = useRef<HTMLSpanElement>(null);
  const vehicle = useRef<VehicleController | null>(null), energy = useRef(100), steering = useRef(0), publish = useRef(0);
  const cameraInitialized = useRef(false), stuck = useRef(0), reversing = useRef(0), lastReset = useRef(-1);
  const nearest = useRef(1198), lane = useRef((index % 3 - 1) * 3.5), practiceTime = useRef(0);
  const avoidanceTime=useRef(0),avoidanceTarget=useRef(0);
  const lastImpact=useRef(0);
  const resetId = useGame(s => s.resetId), activeMapId = useGame(s => s.activeMapId), layout = useGame(s => s.activeMapLayout);
  const trackDebug = useGame(s=>s.trackDebug);
  const runtime = useMemo(() => racingRuntime(activeMapId,layout), [activeMapId, layout]);
  const car = getCar(driver.carId);
  const scratch = useRef({ pos: new Vector3(), rotation: new Quaternion(), forward: new Vector3(), desired: new Vector3(), target: new Vector3(), look: new Vector3() });
  const projected = useRef(new Vector3());
  const spawn = useMemo(() => {
    const first = layout?.startGrid[0]; if (!first) return { position: [START.x, 1.2, START.z] as [number,number,number], yaw: START_YAW };
    if (layout?.startGrid[index]) return layout.startGrid[index];
    const side = index % 2 ? 3 : -3, back = Math.floor(index / 2) * 8;
    return { position: [first.position[0] - Math.sin(first.yaw) * back + Math.cos(first.yaw) * side, first.position[1], first.position[2] - Math.cos(first.yaw) * back - Math.sin(first.yaw) * side] as [number,number,number], yaw: first.yaw };
  }, [layout,index]);
  const { world } = useRapier();
  useEffect(() => {
    if (!body.current) return;
    const controller = createVehicle(world, body.current, car); vehicle.current = controller;
    actors.set(driver.id, { body: body.current, previous: null, nearest: 0, reset: true });
    if (player) useGame.setState({ ready: true });
    return () => { actors.delete(driver.id); vehicle.current = null; world.removeVehicleController(controller); };
  }, [world, car, driver.id, player]);
  useEffect(() => {
    if (!body.current || (!player && lastReset.current !== -1)) return;
    let pose = spawn;
    const race = useRace.getState(), progress = race.racers[driver.id];
    const restored=player&&race.mode==="online"?takeNetworkPose():null;
    if(restored){const q=restored.rotation;pose={position:restored.position,yaw:Math.atan2(2*(q[3]*q[1]+q[0]*q[2]),1-2*(q[1]*q[1]+q[0]*q[0]))};}
    if (player && race.mode === "online" && lastReset.current !== -1) { networkReset(); lastReset.current = resetId; return; }
    if (lastReset.current !== -1 && progress && layout) {
      if(layout.routeType==="point-to-point"){
        const p=runtime?.samples[Math.max(0,Math.min(runtime.samples.length-1,progress.nextCheckpoint*2))]?.position;
        if(p)pose={position:[p[0],p[1]+1.2,p[2]],yaw:runtime?.samples[Math.max(0,Math.min(runtime.samples.length-1,progress.nextCheckpoint*2))]?.yaw??pose.yaw};
      }else{
      const g = layout.checkpoints[(progress.nextCheckpoint - 1 + layout.checkpoints.length) % layout.checkpoints.length];
      pose = { position: [g.center[0] - g.normal[0] * 4, g.center[1] + 1.2, g.center[2] - g.normal[2] * 4], yaw: Math.atan2(g.normal[0], g.normal[2]) };
      }
    }
    const b = body.current; b.setTranslation({ x: pose.position[0], y: pose.position[1], z: pose.position[2] }, true);
    b.setRotation(new Quaternion().setFromAxisAngle(UP, pose.yaw), true); b.setLinvel({ x:0,y:0,z:0 },true); b.setAngvel({x:0,y:0,z:0},true);
    const registration = actors.get(driver.id); if (registration) { registration.reset = true; registration.previous = null; }
    energy.current = 100; steering.current = 0; cameraInitialized.current = false; practiceTime.current = 0;
    nearest.current = runtime ? nearestSample(runtime.samples, pose.position).index : 0;
    lastReset.current = resetId;
  }, [resetId, spawn, player, driver.id, layout, runtime]);
  useBeforePhysicsStep(() => {
    const controller = vehicle.current, b = body.current; if (!controller || !b) return;
    const race = useRace.getState(), game = useGame.getState(), dt = world.timestep, progress = race.racers[driver.id];
    const p = b.translation(), pos: [number,number,number] = [p.x,p.y,p.z], q = b.rotation();
    const yaw = Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x));
    const speed = forwardSpeed(controller);
    const active = race.phase === "idle" ? game.screen === "drive" : race.phase !== "countdown" && progress?.finishTime === null;
    const canDrive = active && (!game.paused || race.mode === "online");
    let input = { ...controls } as Parameters<typeof driveVehicle>[1];
    if (runtime) {
      const close = nearestSample(runtime.samples,pos,nearest.current,runtime.closed); nearest.current = close.index;
      const registration = actors.get(driver.id); if (registration) registration.nearest = close.index;
      if (!player || (race.autoDrive && race.mode !== "online")) {
        let targetLane = (index % 3 - 1) * 3.5;
        avoidanceTime.current=Math.max(0,avoidanceTime.current-dt);
        const traffic=[...actors.entries()].filter(([id])=>id!==driver.id).map(([,other])=>{const o=other.body.translation(),v=other.body.linvel();return {position:[o.x,o.y,o.z] as [number,number,number],speed:Math.hypot(v.x,v.z)};});
        const plan=trafficPlan(runtime,pos,yaw,targetLane,traffic,nearest.current);
        if(Number.isFinite(plan.limit)&&avoidanceTime.current===0){avoidanceTarget.current=plan.lane;avoidanceTime.current=2.5;}
        if(avoidanceTime.current>0)targetLane=avoidanceTarget.current;
        lane.current += (targetLane-lane.current)*Math.min(1,dt*1.5);
        const ai = respectTraffic(aiInput(runtime,pos,yaw,speed,nearest.current,race.difficulty,lane.current,car.steering),speed,plan.limit); input=ai;
        if (canDrive && Math.abs(speed)<.8) stuck.current+=dt; else stuck.current=0;
        if(stuck.current>4){reversing.current=2.2;stuck.current=0;recoverAi(b,car.mass,runtime.samples[nearest.current].position);}
        if(reversing.current>0){reversing.current-=dt;input={...ai,accelerate:false,throttle:0,brake:true,steering:-ai.steering};}
      }
      if (player && game.screen === "drive" && (p.y < layout!.bounds.min[1]-35 || close.distance > 100)) game.reset();
      const surface = close.distance > runtime.definition.width/2+1 ? (car.id==="rally"?.84:.62) : 1;
      const result=driveVehicle(controller,input,dt,energy.current,steering.current,!canDrive,car,surface); energy.current=result.energy;steering.current=result.steering;
      if(player) {
        const direction=runtime.samples[close.index].tangent;
        const velocity=b.linvel(),magnitude=Math.hypot(velocity.x,velocity.z);
        const wrong = magnitude>3 && (velocity.x*direction[0]+velocity.z*direction[2])/magnitude<-.3;
        if(race.wrongWay!==wrong)useRace.setState({wrongWay:wrong});
      }
    } else {
      const result=driveVehicle(controller,input,dt,energy.current,steering.current,!canDrive,car);energy.current=result.energy;steering.current=result.steering;
    }
    if (!player) return;
    if(canDrive)practiceTime.current+=dt;
    publish.current+=dt;
    if(publish.current>.075){publish.current=0;const v=b.linvel(),horizontal=Math.hypot(v.x,v.z),slip=horizontal>4&&speed>0?Math.abs(Math.atan2(v.x*Math.cos(yaw)-v.z*Math.sin(yaw),speed)*180/Math.PI):0,boosting=Boolean(input.nitro&&input.accelerate&&energy.current>0);
      useGame.setState({speed:horizontal*3.6,nitro:energy.current,position:[p.x,p.z],heading:yaw,airborne:![0,1,2,3].some(i=>controller.wheelIsInContact(i)),offroad:runtime?nearestSample(runtime.samples,pos,nearest.current,runtime.closed).distance>runtime.definition.width/2+1:false,slipAngle:slip,drifting:horizontal>6&&slip>8,boosting,gear:speed<-.5?"R":horizontal<.5?"N":String(Math.min(6,Math.floor(horizontal*3.6/40)+1)),...(race.phase==="idle"?{elapsed:practiceTime.current}:{})});
      if(race.mode==="online")networkMovement(pos,[q.x,q.y,q.z,q.w],[v.x,v.y,v.z],boosting);
    }
  });
  useFrame(({camera},dt)=>{
    const b=body.current,controller=vehicle.current;if(!b||!controller)return;
    if(visual.current&&tag.current){visual.current.getWorldPosition(projected.current);projected.current.y+=1.6;projected.current.project(camera);tag.current.style.visibility=projected.current.z>1||projected.current.z< -1||Math.abs(projected.current.x)>.78||projected.current.y<-.4||projected.current.y>.94?"hidden":"visible";}
    if(player){const s=scratch.current,state=useGame.getState();visual.current?.getWorldPosition(s.pos);visual.current?.getWorldQuaternion(s.rotation);
      s.forward.set(0,0,1).applyQuaternion(s.rotation);s.forward.y=0;s.forward.normalize();
      s.desired.copy(s.pos).addScaledVector(s.forward,-(state.camera==="close"?5.28:7.92));s.desired.y=s.pos.y+3.168;
      s.target.copy(s.pos).addScaledVector(s.forward,4.4);s.target.y+=.616;
      const smooth=1-Math.exp(-6*Math.min(dt,.05));if(!cameraInitialized.current){camera.position.copy(s.desired);s.look.copy(s.target);cameraInitialized.current=true;}
      camera.position.lerp(s.desired,smooth);s.look.lerp(s.target,smooth);camera.lookAt(s.look);
      if(camera instanceof PerspectiveCamera){const fov=56+Math.min(state.speed*.015,3);if(Math.abs(camera.fov-fov)>.01){camera.fov+=(fov-camera.fov)*smooth;camera.updateProjectionMatrix();}if(camera.far!==4500){camera.far=4500;camera.updateProjectionMatrix();}}
    }

  });
  return <RigidBody ref={body} position={spawn.position} rotation={[0,spawn.yaw,0]} colliders={false} canSleep={false} linearDamping={.035} angularDamping={2.6} ccd onCollisionEnter={()=>{if(!player)return;const now=performance.now(),v=body.current?.linvel();if(v&&Math.hypot(v.x,v.y,v.z)>13&&now-lastImpact.current>750){lastImpact.current=now;playUiSfx("impact");}}}>
    <CuboidCollider args={[.88*car.width,.28,1.95*car.length]} position={[0,.05,0]} mass={car.mass} friction={.35} restitution={.03}/>
    <group ref={visual}><Suspense fallback={null}><CarBody carId={car.id}/></Suspense>{trackDebug&&<><mesh position={[0,.05,0]}><boxGeometry args={[1.76,.56,3.9]}/><meshBasicMaterial color="#39ff8a" wireframe/></mesh>{[-.7,.7].flatMap(x=>[-1.25,1.25].map(z=><mesh key={`${x}-${z}`} position={[x,-.17,z]}><sphereGeometry args={[.12,8,8]}/><meshBasicMaterial color="#f7ff36"/></mesh>))}</>}{player&&<NitroEffects/>}{!player&&<Html center position={[0,1.6,0]} distanceFactor={14} style={{pointerEvents:"none"}} zIndexRange={[5,0]}><span ref={tag} className="driver-nametag">{driver.name}</span></Html>}
    </group>
  </RigidBody>;
}
export function Vehicle(){
  const raceEntrants=useRace(s=>s.entrants),playerId=useRace(s=>s.playerId),mode=useRace(s=>s.mode),phase=useRace(s=>s.phase);
  const carId=useGame(s=>s.carId),color=useGame(s=>s.color),nickname=useGame(s=>s.nickname);
  const entrants=phase==="idle"?[{id:playerId,name:nickname,carId,color,ai:false}]:raceEntrants;
  return <>{entrants.filter(d=>mode!=="online"||d.id===playerId).map(d=><Actor key={d.id} driver={d} index={entrants.findIndex(e=>e.id===d.id)} player={d.id===playerId}/>)}</>;
}
