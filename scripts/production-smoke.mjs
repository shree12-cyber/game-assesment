import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdir,readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createHash,randomBytes } from "node:crypto";
const require=createRequire(new URL("../game-assesment/package.json",import.meta.url));
const {io}=require("socket.io-client");
const origin=process.env.GAME_URL||"http://127.0.0.1:3000";
const clients=[];
const once=(socket,event)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(`Timed out: ${event}`)),12000);socket.once(event,data=>{clearTimeout(timer);resolve(data);});});
const request=(socket,event,...args)=>new Promise((resolve,reject)=>socket.timeout(5000).emit(event,...args,(error,response)=>error?reject(error):resolve(response)));
const profile=name=>({name,carId:"street",color:"#ff5b24"});
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
try{
  const health=await fetch(`${origin}/health`);
  assert.equal(health.status,200);assert.equal((await health.json()).ok,true);
  for(const route of ["/","/?room=ABC123"]){const res=await fetch(origin+route);assert.equal(res.status,200);assert.match(res.headers.get("content-type"),/text\/html/);}
  const html=await(await fetch(origin)).text();
  const chunks=[...html.matchAll(/(?:src|href)="([^"<>]*\/_next\/static\/[^"<>]+\.(?:js|css))"/g)].map(match=>match[1]);
  assert.ok(chunks.length,"built JavaScript and CSS are linked");
  for(const chunk of new Set(chunks))assert.equal((await fetch(new URL(chunk,origin))).status,200,chunk);
  const catalog=await(await fetch(`${origin}/api/maps`)).json();
  assert.deepEqual(catalog.maps.filter(map=>map.status==="ready").map(map=>map.id),["horizon-city","coastal-escape","mountain-rush"]);
  assert.deepEqual((await(await fetch(`${origin}/api/lan`)).json()).origins,[]);
  const publicDir=fileURLToPath(new URL("../game-assesment/public/",import.meta.url));
  const files=await readdir(publicDir,{recursive:true,withFileTypes:true});let assets=0,models=0;
  for(const entry of files.filter(entry=>entry.isFile())){
    const local=path.join(entry.parentPath,entry.name),url="/"+path.relative(publicDir,local).split(path.sep).map(encodeURIComponent).join("/");
    const res=await fetch(origin+url);assert.equal(res.status,200,url);
    assert.equal(digest(Buffer.from(await res.arrayBuffer())),digest(await readFile(local)),`${url} is preserved byte-for-byte`);
    assets++;if(entry.name.endsWith(".glb"))models++;
  }
  async function connect(token){
    const socket=io(origin,{auth:{token},autoConnect:false,reconnection:false,timeout:5000});clients.push(socket);
    const welcome=once(socket,"welcome");socket.connect();const {id}=await welcome;
    if(socket.io.engine.transport.name!=="websocket")await once(socket.io.engine,"upgrade");
    assert.equal(socket.io.engine.transport.name,"websocket");return {socket,id,token};
  }
  const a=await connect(randomBytes(24).toString("hex")),b=await connect(randomBytes(24).toString("hex"));
  const created=await request(a.socket,"room:create",profile("PROD HOST"));assert.equal(created.ok,true);
  const code=created.room.code;assert.equal((await request(b.socket,"room:join",{...profile("PROD GUEST"),code})).room.players.length,2);
  assert.equal((await request(a.socket,"room:configure",{trackId:"coastal-escape",laps:1,tournament:false})).ok,true);
  for(const client of [a,b])assert.equal((await request(client.socket,"room:ready",{...profile("READY"),ready:true})).ok,true);
  const started=once(b.socket,"race:start");assert.equal((await request(a.socket,"race:start")).ok,true);assert.equal((await started).trackId,"coastal-escape");
  b.socket.disconnect();
  const resumedSocket=io(origin,{auth:{token:b.token},autoConnect:false,reconnection:false,transports:["websocket"]});clients.push(resumedSocket);
  const welcome=once(resumedSocket,"welcome"),resume=once(resumedSocket,"resume");resumedSocket.connect();
  assert.equal((await welcome).id,b.id);assert.equal((await resume).room.code,code);
  console.log(JSON.stringify({origin,health:"passed",frontend:"passed",builtChunks:new Set(chunks).size,assets,models,assetBytes:"identical",socket:"polling upgraded to WebSocket",players:2,roomConfiguration:"passed",countdown:"passed",reconnect:"passed",publicHttps:new URL(origin).protocol==="https:"},null,2));
}finally{for(const socket of clients)socket.disconnect();}
