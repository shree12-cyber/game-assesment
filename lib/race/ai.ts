import { nearestSample, sampleAt, type TrackRuntime } from "../content/tracks.ts";
import type { Vec3 } from "../maps/types";
import type { Difficulty } from "./logic";

export function angleDifference(angle: number) { return Math.atan2(Math.sin(angle),Math.cos(angle)); }
export function trafficPlan(runtime:TrackRuntime,position:Vec3,yaw:number,baseLane:number,traffic:{position:Vec3;speed:number}[],hint?:number) {
  let limit=Infinity,blocked=false;
  const nearest=nearestSample(runtime.samples,position,hint,runtime.closed),center=runtime.samples[nearest.index].position;
  const cars=traffic.map(o=>{const dx=o.position[0]-position[0],dz=o.position[2]-position[2];return {forward:dx*Math.sin(yaw)+dz*Math.cos(yaw),side:dx*Math.cos(yaw)-dz*Math.sin(yaw),lane:(o.position[0]-center[0])*Math.cos(yaw)-(o.position[2]-center[2])*Math.sin(yaw),speed:o.speed};});
  for(const o of cars)if(o.forward>0&&o.forward<24&&Math.abs(o.side)<3.2){blocked=true;limit=Math.min(limit,Math.max(0,o.speed+(o.forward-7)*.9));}
  if(!blocked)return {lane:baseLane,limit};
  const score=(lane:number)=>cars.filter(o=>o.forward>-7&&o.forward<30).reduce((sum,o)=>sum+Math.max(0,4-Math.abs(o.lane-lane))*10,0)+Math.abs(lane-baseLane)*.1;
  const lane=[-6,0,6].sort((a,b)=>score(a)-score(b))[0];
  return {lane,limit};
}
export function respectTraffic<T extends {throttle:number;accelerate:boolean;brake:boolean}>(input:T,speed:number,limit:number):T {
  if(!Number.isFinite(limit)||speed<0)return input;
  const throttle=Math.min(input.throttle,Math.max(0,Math.min(1,(limit-speed)/4)));
  return {...input,throttle,accelerate:throttle>.03,brake:input.brake||speed>Math.max(1,limit)+1};
}
export function aiInput(runtime: TrackRuntime, position: Vec3, yaw: number, speed: number, hint: number, difficulty: Difficulty, lane: number, carSteering=.51) {
  const nearest=nearestSample(runtime.samples,position,hint,runtime.closed);
  const s=runtime.samples[nearest.index];
  const look=Math.max(10,12+Math.abs(speed)*.65);
  const target=sampleAt(runtime,s.distance+look);
  const tx=target.position[0]+Math.cos(target.yaw)*lane, tz=target.position[2]-Math.sin(target.yaw)*lane;
  const error=angleDifference(Math.atan2(tx-position[0],tz-position[2])-yaw);
  const wheelAngle=Math.atan2(2*2.7*Math.sin(error),Math.max(5,Math.hypot(tx-position[0],tz-position[2])));
  const maxSteer=carSteering/(1+Math.abs(speed)*.025);
  let desired=difficulty==="easy"?35:difficulty==="medium"?43:51;
  // Look far enough ahead to brake before entering a corner, rather than in its middle.
  for(const ahead of [25,50,80,120]) {
    const a=sampleAt(runtime,s.distance+ahead),b=sampleAt(runtime,s.distance+ahead+18);
    const curvature=Math.abs(angleDifference(b.yaw-a.yaw))/18;
    const cornerSpeed=Math.sqrt(7.5/Math.max(.001,curvature))*(difficulty==="easy"?.76:difficulty==="medium"?.87:.96);
    const brakingDistance=Math.max(0,ahead-12);
    desired=Math.min(desired,Math.sqrt(cornerSpeed**2+2*6*brakingDistance));
  }
  desired=Math.min(desired,Math.max(9,45-Math.abs(error)*35));
  if(nearest.distance>runtime.definition.width*.32) desired=Math.min(desired,15);
  return { nearest:nearest.index, desiredSpeed:desired, steering:Math.max(-1,Math.min(1,wheelAngle/maxSteer)), throttle: speed<desired?Math.max(.2,Math.min(1,(desired-speed)/6)):0, brake:speed>desired+1.5, accelerate:speed<desired, left:false,right:false,drift:false,nitro:false };
}
