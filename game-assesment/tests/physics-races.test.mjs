import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { CARS } from "../lib/content/cars.ts";
import { TRACKS,buildTrack } from "../lib/content/tracks.ts";
import { ribbon,barrierGeometry } from "../lib/content/geometry.ts";
import { createVehicle,driveVehicle,forwardSpeed,recoverAi } from "../lib/game/vehicle.ts";
import { aiInput,trafficPlan,respectTraffic } from "../lib/race/ai.ts";
import { newProgress,progressRacer,tournamentAdvance } from "../lib/race/logic.ts";
const require=createRequire(import.meta.url),R=createRequire(require.resolve("@react-three/rapier"))( "@dimforge/rapier3d-compat");await R.init();

export function simulateRace(id,cars,difficulty="medium"){
 const rt=buildTrack(id),world=new R.World({x:0,y:-9.81,z:0}),geometries=[ribbon(rt,-rt.definition.width/2,rt.definition.width/2),barrierGeometry(rt),ribbon(rt,-rt.definition.width/2-25,-rt.definition.width/2,1.8),ribbon(rt,rt.definition.width/2,rt.definition.width/2+25,1.8)];
 for(const g of geometries)world.createCollider(R.ColliderDesc.trimesh(Float32Array.from(g.attributes.position.array),Uint32Array.from(g.index.array)));
 const states=cars.map((car,i)=>{const first=rt.layout.startGrid[0],spawn=rt.layout.startGrid[i]??{position:[first.position[0]+(i%2?3:-3),first.position[1],first.position[2]-Math.floor(i/2)*8],yaw:first.yaw};const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...spawn.position).setRotation({x:0,y:Math.sin(spawn.yaw/2),z:0,w:Math.cos(spawn.yaw/2)}).setLinearDamping(.035).setAngularDamping(2.6).setCanSleep(false));world.createCollider(R.ColliderDesc.cuboid(.88*car.width,.28,1.95*car.length).setTranslation(0,.05,0).setMass(car.mass),body);return {body,car,vehicle:createVehicle(world,body,car),steering:0,hint:1198,lane:cars.length>1?(i%3-1)*3.5:0,avoid:0,avoidLane:0,stuck:0,reverse:0,previous:spawn.position,progress:newProgress(car.id,car.name,car.id,"#fff")};});
 let frame=0;
 try{
 for(;frame<27000&&states.some(s=>s.progress.finishTime===null);frame++){
  for(const [i,s]of states.entries()){
   const p=s.body.translation(),q=s.body.rotation(),pos=[p.x,p.y,p.z],yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.x*q.x)),speed=forwardSpeed(s.vehicle);let target=cars.length>1?(i%3-1)*3.5:0;s.avoid=Math.max(0,s.avoid-1/60);
   const plan=trafficPlan(rt,pos,yaw,target,states.filter(o=>o!==s).map(o=>{const p=o.body.translation(),v=o.body.linvel();return {position:[p.x,p.y,p.z],speed:Math.hypot(v.x,v.z)};}),s.hint);if(Number.isFinite(plan.limit)&&s.avoid===0){s.avoidLane=plan.lane;s.avoid=2.5;}
   if(s.avoid>0)target=s.avoidLane;s.lane+=(target-s.lane)/60*1.5;
   let input=respectTraffic(aiInput(rt,pos,yaw,speed,s.hint,difficulty,s.lane,s.car.steering),speed,plan.limit);s.hint=input.nearest;
   if(frame>120&&Math.abs(speed)<.8)s.stuck+=1/60;else s.stuck=0;
   if(s.stuck>4){s.reverse=2.2;s.stuck=0;recoverAi(s.body,s.car.mass,rt.samples[s.hint].position);}
   if(s.reverse>0){s.reverse-=1/60;input={...input,accelerate:false,brake:true,steering:-input.steering};}
   const out=driveVehicle(s.vehicle,input,1/60,100,s.steering,frame<120,s.car);s.steering=out.steering;
   s.progress=progressRacer(s.progress,s.previous,pos,rt.layout.checkpoints,Math.max(0,(frame-120)/60),1);s.previous=pos;
   assert.ok(p.y>-25&&p.y<220,`${id}/${s.car.id}: car left the road vertically`);
  }world.step();
 }
 return states.map(s=>({...s.progress,frames:frame,index:s.hint,position:s.body.translation(),rotation:s.body.rotation(),speed:forwardSpeed(s.vehicle)}));
 }finally{world.free();geometries.forEach(g=>g.dispose());}
}
for(const track of TRACKS)test(`Rapier: every car completes ${track.name} with all 40 checkpoints`,()=>{
 for(const car of CARS){const [result]=simulateRace(track.id,[car]);assert.ok(result.finishTime!==null,`${car.name}: stopped at checkpoint ${result.nextCheckpoint}, route sample ${result.index}`);assert.equal(result.completed,40);}
});
for(const track of TRACKS)test(`Rapier: six-car race field completes ${track.name}`,()=>{const grid=Array.from({length:6},(_,i)=>({...CARS[0],id:`gt-grid-${i}`,name:`GT Grid ${i+1}`}));const results=simulateRace(track.id,grid);for(const result of results)assert.ok(result.finishTime!==null,JSON.stringify(result));});

test("Rapier: two qualifying heats and championship run with advancing finishers",()=>{let field=CARS.slice(0,6);for(let stage=0;stage<3;stage++){const result=simulateRace("coastal-escape",field);assert.ok(result.every(r=>r.finishTime!==null));if(stage<2){const ids=tournamentAdvance(result,stage);field=field.filter(c=>ids.includes(c.id));assert.equal(field.length,stage===0?4:3);}}});
