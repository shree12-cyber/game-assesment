import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createRaceServer } from "./index.mjs";
import { buildMapRuntime } from "./map-runtime.mjs";
const require=createRequire(new URL("../game-assesment/package.json",import.meta.url)),{io}=require("socket.io-client");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function once(socket,event,timeout=4000){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error(`Timed out: ${event}`)),timeout);socket.once(event,data=>{clearTimeout(timer);resolve(data);});});}
function request(socket,event,...args){return new Promise((resolve,reject)=>socket.timeout(2500).emit(event,...args,(error,response)=>error?reject(error):resolve(response)));}
const profile=name=>({name,carId:"street",color:"#ff5b24"});
test("real Socket.IO rooms validate starts, isolate rooms, reconnect sessions, reject bad movement and validate complete laps",async()=>{
 let clock=100000;const server=createRaceServer({now:()=>clock});const port=await server.listen(0),clients=[];
 async function client(token){const socket=io(`http://127.0.0.1:${port}`,{auth:{token},autoConnect:false,reconnection:false,transports:["websocket"]});clients.push(socket);const welcome=once(socket,"welcome");socket.connect();const {id}=await welcome;return {socket,id,token};}
 try{
  const a=await client("test-host-token-000000"),b=await client("test-guest-token-00000"),c=await client("test-other-token-00000");
  let update=once(a.socket,"room");a.socket.emit("room:create",{...profile("ALPHA"),tournament:true});const room=await update;
  update=once(b.socket,"room");b.socket.emit("room:join",{...profile("BETA"),code:room.code});await update;
  update=once(c.socket,"room");c.socket.emit("room:create",profile("ISOLATED"));const isolated=await update;assert.notEqual(isolated.code,room.code);
  let otherStarts=0;c.socket.on("race:start",()=>otherStarts++);
  let notice=once(a.socket,"notice");a.socket.emit("race:start");assert.match(await notice,/ready/i);
  update=once(a.socket,"room");a.socket.emit("room:configure",{trackId:"coastal-escape",laps:1,tournament:true});await update;assert.equal(server.rooms.get(room.code).trackId,"coastal-escape");
  update=once(a.socket,"room");a.socket.emit("room:ready",{...profile("ALPHA"),ready:true});await update;
  update=once(b.socket,"room");b.socket.emit("room:ready",{...profile("BETA"),ready:true});await update;
  const start=once(a.socket,"race:start");a.socket.emit("race:start");assert.equal((await start).participants.length,2);assert.equal(otherStarts,0);
  clock+=5000;await wait(110);
  const send=(socket,data)=>new Promise(resolve=>socket.emit("move",data,resolve));
  assert.equal((await send(a.socket,{position:[NaN,0,0],rotation:[0,0,0,1],velocity:[0,0,0]})).ok,false);
  assert.equal((await send(a.socket,{position:[9000,8,9000],rotation:[0,0,0,1],velocity:[0,0,0]})).reason,"movement");
  const savedId=b.id;b.socket.disconnect();await wait(30);
  const resumed=io(`http://127.0.0.1:${port}`,{auth:{token:b.token},autoConnect:false,reconnection:false,transports:["websocket"]});clients.push(resumed);const welcome=once(resumed,"welcome"),resume=once(resumed,"resume");resumed.connect();assert.equal((await welcome).id,savedId);assert.equal((await resume).room.code,room.code);
  const rt=buildMapRuntime("coastal-escape");
  for(let i=0;i<=rt.samples.length+2;i++){
   clock+=250;const s=rt.samples[i%rt.samples.length];
   const pose={position:[s.position[0],s.position[1]+.64,s.position[2]],rotation:[0,Math.sin(s.yaw/2),0,Math.cos(s.yaw/2)],velocity:[s.tangent[0]*40,s.tangent[1]*40,s.tangent[2]*40]};
   for(const socket of [a.socket,resumed]){const ack=await send(socket,pose);if(i<rt.samples.length)assert.ok(ack.ok,`movement ${i}: ${JSON.stringify(ack)}`);}
  }
  await wait(100);const r=server.rooms.get(room.code);assert.equal(r.phase,"finished");const finisher=r.players.get(a.id).progress;assert.ok(finisher.finishTime>60);assert.equal(finisher.lap,2);assert.equal(finisher.completed,rt.layout.checkpoints.length);
  const time=finisher.finishTime;const again=await send(a.socket,{position:[0,9,1],rotation:[0,0,0,1],velocity:[0,0,0]});assert.equal(again.ok,false);assert.equal(r.players.get(a.id).progress.finishTime,time);
  const advanced=once(a.socket,"race:start");a.socket.emit("tournament:advance");const next=await advanced;assert.equal(next.stage,1);assert.equal(next.participants.length,2);
  update=once(a.socket,"room");a.socket.emit("room:rematch");assert.equal((await update).phase,"lobby");
 }finally{for(const client of clients)client.disconnect();await server.close();}
});

test("acknowledged room flow shares race snapshots and cleans rooms after real clients leave",async()=>{
 let clock=100000;const server=createRaceServer({now:()=>clock});const port=await server.listen(0),clients=[];
 const connect=async token=>{const socket=io(`http://127.0.0.1:${port}`,{auth:{token},autoConnect:false,reconnection:false,transports:["websocket"]});clients.push(socket);const welcome=once(socket,"welcome");socket.connect();const {id}=await welcome;return {socket,id};};
 try{
  const a=await connect("ack-host-session-000001"),b=await connect("ack-guest-session-000001");
  const created=await request(a.socket,"room:create",profile("ALPHA"));assert.equal(created.ok,true);assert.match(created.room.code,/^[A-F0-9]{6}$/);
  const bRoom=once(b.socket,"room"),joined=await request(b.socket,"room:join",{...profile("BETA"),code:created.room.code});assert.equal(joined.ok,true);assert.equal((await bRoom).players.length,2);
  assert.equal((await request(a.socket,"player:select-car",{carId:"hyper"})).ok,true);
  assert.equal((await request(a.socket,"room:ready",{...profile("ALPHA"),carId:"hyper",ready:true})).ok,true);
  assert.equal((await request(b.socket,"room:ready",{...profile("BETA"),ready:true})).ok,true);
  const startA=once(a.socket,"race:start"),startB=once(b.socket,"race:start");const started=await request(a.socket,"race:start");assert.equal(started.ok,true);assert.equal((await startA).code,created.room.code);assert.equal((await startB).players.length,2);
  clock+=5000;
  const stateA=once(a.socket,"race:state"),stateB=once(b.socket,"race:state");await wait(100);
  const [snapshotA,snapshotB]=await Promise.all([stateA,stateB]);assert.deepEqual(snapshotA.room.players.map(p=>p.id).sort(),snapshotB.room.players.map(p=>p.id).sort());
  const aPose=snapshotA.poses.find(p=>p.id===a.id);assert.ok(aPose,"race snapshot includes the host pose");
  const moved=await request(a.socket,"move",{position:aPose.position,rotation:aPose.rotation,velocity:[0,0,0],boosting:false});assert.equal(moved.ok,true);
  const afterA=once(a.socket,"race:state"),afterB=once(b.socket,"race:state");await wait(100);const [sharedA,sharedB]=await Promise.all([afterA,afterB]);assert.ok(sharedA.poses.some(p=>p.id===a.id));assert.ok(sharedB.poses.some(p=>p.id===a.id));
  const roomUpdate=once(a.socket,"room"),left=await request(b.socket,"room:leave");assert.equal(left.ok,true);assert.equal((await roomUpdate).players.length,1);
  assert.equal((await request(a.socket,"room:leave")).ok,true);assert.equal(server.rooms.size,0);
  const health=await fetch(`http://127.0.0.1:${port}/health`).then(res=>res.json());assert.equal(health.ok,true);assert.equal(health.rooms,0);
 }finally{for(const socket of clients)socket.disconnect();await server.close();}
});
