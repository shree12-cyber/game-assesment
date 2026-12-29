"use client";
import { io,type Socket } from "socket.io-client";
import { create } from "zustand";
import { useGame } from "../game/store";
import { useRace } from "../race/store";
import { actors } from "../race/actors";
import type { Pose, RaceSnapshot, Room } from "./protocol";
import { rankRacers } from "../race/logic";

export const useNetwork=create<{status:"offline"|"connecting"|"connected"|"reconnecting";room:Room|null;id:string;error:string|null}>(()=>({status:"offline",room:null,id:"",error:null}));
export const remoteSnapshots=new Map<string,Pose[]>();
let socket:Socket|null=null;
let connectionPromise:Promise<Socket>|null=null;
let pendingPose:Pose|null=null;
export function takeNetworkPose(){const pose=pendingPose;pendingPose=null;return pose;}
function profile(){const g=useGame.getState();return {name:g.nickname,carId:g.carId,color:g.color};}
function begin(room:Room,resumePose?:Pose){
  pendingPose=resumePose??null;
  const id=useNetwork.getState().id,game=useGame.getState(),race=useRace.getState();
  if(!room.participants.includes(id))useNetwork.setState({error:"You are spectating this heat after elimination."});
  const entrants=room.players.filter(p=>room.participants.includes(p.id)).map(p=>({...p,ai:false}));
  const layout=game.maps.find((map)=>map.id===room.trackId&&map.status==="ready")?.layout;
  if(!layout){useNetwork.setState({error:`${room.trackId} is not available on this client. Refresh the track library before joining.`});useGame.getState().setScreen("maps");return;}
  game.reset();useGame.setState({activeMapId:room.trackId,selectedMapId:room.trackId,activeMapLayout:layout,mapError:null,screen:"drive",paused:false,ready:false});
  useRace.setState({mode:"online",phase:"countdown",nonce:race.nonce+1,entrants,playerId:id,laps:room.laps,elapsed:0,countdown:Math.max(0,Math.ceil((room.startAt-Date.now())/1000)),startAt:room.startAt,racers:{},stage:room.stage,autoDrive:false});
}
function applySnapshot(snapshot:RaceSnapshot){
  const room=snapshot.room,state=useNetwork.getState(),race=useRace.getState();useNetwork.setState({room});
  for(const pose of snapshot.poses){const list=remoteSnapshots.get(pose.id)??[];list.push({...pose,time:performance.now()});if(list.length>8)list.shift();remoteSnapshots.set(pose.id,list);}
  const player=snapshot.racers[state.id],elapsed=Math.max(0,(snapshot.serverTime-room.startAt)/1000);
  const phase=room.phase==="countdown"?"countdown":player?.finishTime!==null&&player?.finishTime!==undefined?"finished":room.phase==="finished"?"finished":"racing";
  if(race.mode==="online"){
    useRace.setState({racers:snapshot.racers,elapsed,countdown:Math.max(0,Math.ceil((room.startAt-snapshot.serverTime)/1000)),phase,position:rankRacers(Object.values(snapshot.racers)).findIndex(p=>p.id===state.id)+1});
    if(player)useGame.setState({elapsed:Math.max(0,elapsed-player.lapStartedAt),lap:Math.min(room.laps,player.lap),checkpoint:player.nextCheckpoint,bestLap:player.bestLap});
    if(phase==="finished"&&useGame.getState().screen==="drive")useGame.getState().setScreen("results");
  }
}
export function connectNetwork():Promise<Socket>{
  if(socket?.connected)return Promise.resolve(socket);
  if(connectionPromise)return connectionPromise;
  useNetwork.setState({status:"connecting",error:null});
  if(!socket){
    let token:string|null=null;try{token=sessionStorage.getItem("apex.session");}catch{}
    if(!token){token=Array.from(crypto.getRandomValues(new Uint8Array(24))).map(n=>n.toString(16).padStart(2,"0")).join("");try{sessionStorage.setItem("apex.session",token);}catch{}}
    const url=process.env.NEXT_PUBLIC_RACE_SERVER_URL||(process.env.NODE_ENV==="development"?`${location.protocol}//${location.hostname}:4001`:location.origin);
    socket=io(url,{auth:{token},reconnection:true,timeout:5000,autoConnect:false});
    socket.on("welcome",({id}:{id:string})=>{const old=useNetwork.getState();if(old.room&&old.id&&old.id!==id){useNetwork.setState({room:null,error:"The previous session expired. Join the room again."});useRace.setState({phase:"idle"});useGame.getState().setScreen("online");}useNetwork.setState({id,status:"connected",error:null});});
    socket.on("room",(room:Room)=>{useNetwork.setState({room,error:null});if(room.phase==="lobby"&&useRace.getState().mode==="online"){useRace.setState({phase:"idle"});useGame.getState().setScreen("online");}});
    socket.on("race:start",(room:Room)=>{useNetwork.setState({room});remoteSnapshots.clear();begin(room);});
    socket.on("race:state",applySnapshot);
    socket.on("resume",(snapshot:RaceSnapshot)=>{useNetwork.setState({room:snapshot.room});if(snapshot.room.phase!=="lobby"){begin(snapshot.room,snapshot.poses.find(p=>p.id===useNetwork.getState().id));applySnapshot(snapshot);}});
    socket.on("pose:reset",(pose:Pose)=>{pendingPose=pose;const actor=actors.get(useNetwork.getState().id);if(actor&&useGame.getState().ready){actor.body.setTranslation({x:pose.position[0],y:pose.position[1],z:pose.position[2]},true);actor.body.setRotation({x:pose.rotation[0],y:pose.rotation[1],z:pose.rotation[2],w:pose.rotation[3]},true);actor.body.setLinvel({x:0,y:0,z:0},true);actor.body.setAngvel({x:0,y:0,z:0},true);actor.reset=true;actor.previous=null;pendingPose=null;}});
    socket.on("notice",(message:string)=>useNetwork.setState({error:message}));
    socket.on("disconnect",()=>useNetwork.setState({status:"reconnecting"}));
    socket.on("connect",()=>useNetwork.setState({status:"connected",error:null}));
    socket.on("connect_error",(error:Error)=>useNetwork.setState({status:"offline",error:`Cannot reach the race server at ${url}. ${error.message||"Check your connection and try again."}`}));
  }
  const current=socket!;
  const pending=new Promise<Socket>((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();useNetwork.setState({status:"offline",error:"Connection to the race server timed out. Check that the backend is running and reachable."});reject(new Error("Race server connection timed out."));},6500);const cleanup=()=>{clearTimeout(timer);current.off("connect",ready);current.off("connect_error",failed);};const ready=()=>{cleanup();useNetwork.setState({status:"connected",error:null});resolve(current);};const failed=(error:Error)=>{cleanup();reject(error);};current.once("connect",ready);current.once("connect_error",failed);if(!current.active)current.connect();});
  const shared=pending.finally(()=>{connectionPromise=null;});
  connectionPromise=shared;
  return shared;
}
async function roomRequest(event:string,...data:unknown[]):Promise<boolean>{
  try{const s=await connectNetwork();return await new Promise((resolve,reject)=>s.timeout(5000).emit(event,...data,(error:Error|null,response:{ok?:boolean;error?:string;room?:Room})=>{if(error){reject(new Error(`${event} timed out. The server did not confirm the request.`));return;}if(!response?.ok){reject(new Error(response?.error||`${event} was rejected by the server.`));return;}if(response.room)useNetwork.setState({room:response.room,error:null});resolve(true);}));}
  catch(error){useNetwork.setState({error:error instanceof Error?error.message:`${event} failed.`});return false;}
}
export async function createRoom(tournament=false){return roomRequest("room:create",{...profile(),tournament});}
export async function joinRoom(code:string){return roomRequest("room:join",{...profile(),code:code.trim().toUpperCase()});}
export async function selectOnlineCar(carId:string){return roomRequest("player:select-car",{carId});}
export async function roomAction(event:string,data?:unknown){return data===undefined?roomRequest(event):roomRequest(event,data);}
export async function leaveRoom(){const ok=await roomAction("room:leave");if(ok){remoteSnapshots.clear();useNetwork.setState({room:null,error:null});useRace.setState({phase:"idle",mode:"solo"});}return ok;}
export function networkMovement(position:Pose["position"],rotation:Pose["rotation"],velocity:Pose["velocity"],boosting=false){if(socket?.connected)socket.emit("move",{position,rotation,velocity,boosting});}
export function networkReset(){socket?.emit("reset");}
