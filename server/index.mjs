import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import express from "express";
import { Server } from "socket.io";
import { ACTIVE_TRACK_IDS } from "../game-assesment/lib/content/tracks.ts";
import { buildMapRuntime,nearestMapSample } from "./map-runtime.mjs";
import { CARS,getCar } from "../game-assesment/lib/content/cars.ts";
import { newProgress,progressRacer,rankRacers } from "../game-assesment/lib/race/logic.ts";

export function isAllowedOrigin(origin,request){
  if(!origin)return true;
  const configured=(process.env.CLIENT_ORIGIN||process.env.CLIENT_ORIGINS||"").split(",").map(value=>value.trim()).filter(Boolean);
  if(configured.includes(origin))return true;
  try{
    const url=new URL(origin);
    if(!["http:","https:"].includes(url.protocol)||url.origin!==origin)return false;
    const protocol=request?.headers["x-forwarded-proto"]?.split(",")[0].trim()||(request?.socket.encrypted?"https":"http");
    if(request&&url.host===request.headers.host&&url.protocol===`${protocol}:`)return true;
    if(process.env.NODE_ENV==="production")return false;
    const host=url.hostname;
    return host==="localhost"||host==="127.0.0.1"||/^192\.168\./.test(host)||/^10\./.test(host)||/^172\.(1[6-9]|2\d|3[01])\./.test(host);
  }catch{return false;}
}

export function createRaceServer({now=()=>Date.now(),reconnectGrace=20000,requestHandler}={}){
  const rooms=new Map(),sessions=new Map();
  const app=express();
  app.disable("x-powered-by");
  app.set("trust proxy",1);
  app.get("/health",(_req,res)=>res.set("Cache-Control","no-store").json({ok:true,service:"apex-race-server",rooms:rooms.size,players:[...sessions.values()].filter(player=>player.connected).length}));
  if(requestHandler)app.use((req,res,next)=>Promise.resolve(requestHandler(req,res)).catch(next));
  else app.get("/",(_req,res)=>res.set("Cache-Control","no-store").json({service:"APEX race server",health:"/health"}));
  const http=createServer(app);
  const io=new Server(http,{cors:(req,callback)=>callback(null,{origin:isAllowedOrigin(req.headers.origin,req),methods:["GET","POST"]}),allowRequest:(req,callback)=>callback(null,isAllowedOrigin(req.headers.origin,req)),maxHttpBufferSize:32768,pingTimeout:10000});
  const publicRoom=r=>({code:r.code,hostId:r.hostId,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,carId:p.carId,color:p.color,ready:p.ready,connected:p.connected})),trackId:r.trackId,laps:r.laps,phase:r.phase,tournament:r.tournament,stage:r.stage,participants:r.participants,startAt:r.startAt});
  const snapshot=r=>({room:publicRoom(r),racers:Object.fromEntries([...r.players.values()].filter(p=>r.participants.includes(p.id)).map(p=>[p.id,p.progress]).concat([...(r.retired??new Map()).entries()])),poses:[...r.players.values()].filter(p=>r.participants.includes(p.id)&&p.pose).map(p=>({...p.pose,id:p.id,time:now()})),serverTime:now()});
  const announce=r=>io.to(r.code).emit("room",publicRoom(r));
  const fail=(s,message)=>s.emit("notice",message);
  const reply=(s,ack,ok,room,message)=>{if(!ok&&message)fail(s,message);if(typeof ack==="function")ack({ok,...(room?{room:publicRoom(room)}:{}),...(message?{error:message}:{})});};
  function remove(player){const r=rooms.get(player.roomCode);if(!r)return;if(r.phase!=="lobby"&&r.participants.includes(player.id)){r.retired??=new Map();r.retired.set(player.id,{...player.progress,disconnected:true});}r.players.delete(player.id);player.roomCode=null;io.sockets.sockets.get(player.socketId)?.leave(r.code);if(!r.players.size){rooms.delete(r.code);return;}if(r.hostId===player.id)r.hostId=[...r.players.keys()][0];announce(r);}
  function begin(r,participants){
    r.retired=new Map();r.participants=participants??[...r.players.keys()];r.phase="countdown";r.startAt=now()+4000;r.firstFinish=0;
    const rt=buildMapRuntime(r.trackId);
    r.participants.forEach((id,i)=>{const p=r.players.get(id),spawn=rt.layout.startGrid[i]??rt.layout.startGrid[0];p.progress=newProgress(p.id,p.name,p.carId,p.color,rt.layout.routeType);p.pose={position:[...spawn.position],rotation:[0,Math.sin(spawn.yaw/2),0,Math.cos(spawn.yaw/2)],velocity:[0,0,0],boosting:false};p.nitro=100;p.boostAt=now();p.lastMove=now();p.rateAt=now();p.tokens=24;p.nearest=rt.samples.length-2;p.lastReset=0;});
    io.to(r.code).emit("race:start",publicRoom(r));
  }
  io.on("connection",socket=>{
    const token=socket.handshake.auth?.token;
    if(typeof token!=="string"||token.length<16||token.length>128){socket.disconnect(true);return;}
    let player=sessions.get(token);
    if(player?.connected&&player.socketId!==socket.id){io.sockets.sockets.get(player.socketId)?.disconnect(true);}
    if(!player){player={id:randomBytes(6).toString("hex"),token,name:"Driver",carId:"street",color:"#ff5b24",roomCode:null,ready:false,connected:true};sessions.set(token,player);}
    player.socketId=socket.id;player.connected=true;player.disconnectedAt=null;socket.emit("welcome",{id:player.id});
    if(player.roomCode&&rooms.has(player.roomCode)){const r=rooms.get(player.roomCode);socket.join(r.code);socket.emit("resume",snapshot(r));if(player.pose)socket.emit("pose:reset",{...player.pose,id:player.id,time:now()});announce(r);}
    const actions=[];
    const guard=()=>{const t=now();while(actions.length&&actions[0]<t-10000)actions.shift();if(actions.length>=35)return false;actions.push(t);return true;};
    const current=()=>rooms.get(player.roomCode);
    const profile=data=>{if(!data||typeof data.name!=="string"||!CARS.some(c=>c.id===data.carId)||!/^#[0-9a-f]{6}$/i.test(data.color??""))return false;player.name=data.name.replace(/[\x00-\x1f]/g,"").trim().slice(0,18)||"Driver";player.carId=data.carId;player.color=data.color;return true;};
    socket.on("room:create",(data,ack)=>{if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!profile(data))return reply(socket,ack,false,null,"Choose a valid nickname and driver profile.");if(rooms.size>=200)return reply(socket,ack,false,null,"The server is full.");remove(player);let code;do{code=randomBytes(3).toString("hex").toUpperCase();}while(rooms.has(code));const r={code,hostId:player.id,players:new Map([[player.id,player]]),trackId:"horizon-city",laps:1,phase:"lobby",tournament:!!data.tournament,stage:0,participants:[],startAt:0};rooms.set(code,r);player.roomCode=code;player.ready=false;socket.join(code);announce(r);reply(socket,ack,true,r);});
    socket.on("room:join",(data,ack)=>{if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!profile(data))return reply(socket,ack,false,null,"Invalid profile.");const code=typeof data.code==="string"?data.code.trim().toUpperCase():"",r=rooms.get(code);if(!r)return reply(socket,ack,false,null,"Room not found. Check the six-character code.");if(r.phase!=="lobby")return reply(socket,ack,false,null,"This race has already started.");if(r.players.size>=4&&!r.players.has(player.id))return reply(socket,ack,false,null,"This room already has four drivers.");if(player.roomCode===code){announce(r);return reply(socket,ack,true,r);}remove(player);r.players.set(player.id,player);player.roomCode=code;player.ready=false;socket.join(code);announce(r);reply(socket,ack,true,r);});
    socket.on("room:leave",ack=>{if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");remove(player);reply(socket,ack,true,null);});
    socket.on("player:select-car",(data,ack)=>{const r=current();if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!r||r.phase!=="lobby")return reply(socket,ack,false,null,"Car selection is only available in the lobby.");if(!data||!CARS.some(car=>car.id===data.carId))return reply(socket,ack,false,null,"Unknown vehicle selection.");player.carId=data.carId;player.ready=false;announce(r);reply(socket,ack,true,r);});
    socket.on("room:ready",(data,ack)=>{const r=current();if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!r||r.phase!=="lobby")return reply(socket,ack,false,null,"This lobby is no longer accepting ready changes.");if(!data||!profile(data))return reply(socket,ack,false,null,"Invalid player profile.");player.ready=!!data.ready;announce(r);reply(socket,ack,true,r);});
    socket.on("room:configure",(data,ack)=>{const r=current();if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!r||r.hostId!==player.id||r.phase!=="lobby")return reply(socket,ack,false,null,"Only the room host can change lobby settings.");if(!data||!ACTIVE_TRACK_IDS.includes(data.trackId)||!Number.isInteger(data.laps)||data.laps<1||data.laps>5)return reply(socket,ack,false,null,"Invalid race settings.");r.trackId=data.trackId;r.laps=data.laps;r.tournament=!!data.tournament;for(const p of r.players.values())p.ready=false;announce(r);reply(socket,ack,true,r);});
    socket.on("race:start",ack=>{const r=current();if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!r||r.hostId!==player.id||r.phase!=="lobby")return reply(socket,ack,false,null,"Only the host can start a lobby race.");if(r.players.size<2||[...r.players.values()].some(p=>!p.connected||!p.ready))return reply(socket,ack,false,null,"At least two connected drivers must all be ready.");r.stage=0;begin(r);reply(socket,ack,true,r);});
    socket.on("room:rematch",ack=>{const r=current();if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!r||r.hostId!==player.id)return reply(socket,ack,false,null,"Only the host can reset this room.");r.phase="lobby";r.participants=[];r.stage=0;for(const p of r.players.values())p.ready=false;announce(r);reply(socket,ack,true,r);});
    socket.on("tournament:advance",ack=>{const r=current();if(!guard())return reply(socket,ack,false,null,"Too many room actions. Please wait a moment.");if(!r||r.hostId!==player.id||!r.tournament||r.phase!=="finished"||r.stage>=2)return reply(socket,ack,false,null,"This tournament heat cannot advance.");const ranked=rankRacers(r.participants.map(id=>r.players.get(id)?.progress).filter(Boolean)).filter(p=>p.finishTime!==null);const count=r.stage===0?Math.max(2,Math.ceil(ranked.length*.75)):2;if(ranked.length<2)return reply(socket,ack,false,null,"At least two finishers are required to advance.");r.stage++;begin(r,ranked.slice(0,count).map(p=>p.id));reply(socket,ack,true,r);});
    socket.on("move",(data,ack)=>{
      const reject=reason=>{if(typeof ack==="function")ack({ok:false,reason});};const r=current();if(!r||!r.participants.includes(player.id)||r.phase!=="racing"||player.progress.finishTime!==null)return reject("inactive");
      const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>typeof x==="number"&&Number.isFinite(x));
      if(!data||!vec(data.position,3)||!vec(data.rotation,4)||!vec(data.velocity,3))return reject("invalid");
      const t=now();player.tokens=Math.min(24,player.tokens+(t-player.rateAt)*.024);player.rateAt=t;if(player.tokens<1)return reject("rate");player.tokens--;
      const rt=buildMapRuntime(r.trackId),car=getCar(player.carId),dt=Math.max(.001,Math.min(.5,(t-player.lastMove)/1000));
      const nitroElapsed=Math.max(0,(t-(player.boostAt??t))/1000);player.nitro=Math.max(0,Math.min(100,(player.nitro??100)+(player.boosting?-27:11)*nitroElapsed));player.boostAt=t;player.boosting=Boolean(data.boosting)&&player.nitro>0;
      const distance=Math.hypot(...data.position.map((n,i)=>n-player.pose.position[i]));
      const rotationLength=Math.hypot(...data.rotation);
      const movementCap=car.maxSpeed*(player.boosting?1.24:1.08);
      if(distance>movementCap*dt+3||Math.hypot(...data.velocity)>movementCap+1||rotationLength<.95||rotationLength>1.05||data.position[1]<rt.layout.bounds.min[1]-35||data.position[1]>rt.layout.bounds.max[1]+35){socket.emit("pose:reset",{...player.pose,id:player.id,time:t});return reject("movement");}
      const nearest=nearestMapSample(rt.samples,data.position,player.nearest,rt.closed);if(nearest.distance>80)return reject("bounds");player.nearest=nearest.index;
      const elapsed=(t-r.startAt)/1000;
      const next=progressRacer(player.progress,player.pose.position,data.position,rt.layout.checkpoints,elapsed,r.laps,rt.layout.routeType);
      if(next.finishTime!==null&&next.finishTime<rt.length*r.laps/(car.maxSpeed*1.35)*.8)return reject("impossible finish");
      let progressDistance=rt.samples[nearest.index].distance;if(rt.closed&&next.completed===0&&progressDistance>rt.length*.5)progressDistance-=rt.length;player.progress={...next,distance:progressDistance};player.pose={position:data.position,rotation:data.rotation,velocity:data.velocity,boosting:player.boosting};player.lastMove=t;
      if(next.finishTime!==null&&!r.firstFinish)r.firstFinish=t;
      if(typeof ack==="function")ack({ok:true,completed:next.completed,finished:next.finishTime!==null});
    });
      socket.on("reset",()=>{const r=current();if(!r||r.phase!=="racing"||!r.participants.includes(player.id)||now()-player.lastReset<2000)return;const rt=buildMapRuntime(r.trackId);let position,yaw;if(rt.layout.routeType==="point-to-point"){const s=rt.samples[Math.max(0,Math.min(rt.samples.length-1,(player.progress.nextCheckpoint-1)*2))];position=[s.position[0],s.position[1]+1.2,s.position[2]];yaw=s.yaw;}else{const g=rt.layout.checkpoints[(player.progress.nextCheckpoint-1+rt.layout.checkpoints.length)%rt.layout.checkpoints.length];position=[g.center[0]-g.normal[0]*4,g.center[1]+1.2,g.center[2]-g.normal[2]*4];yaw=Math.atan2(g.normal[0],g.normal[2]);}player.pose={position,rotation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],velocity:[0,0,0],boosting:false};player.nitro=100;player.boosting=false;player.lastMove=now();player.lastReset=now();socket.emit("pose:reset",{...player.pose,id:player.id,time:now()});});
    socket.on("disconnect",()=>{player.connected=false;player.ready=false;player.disconnectedAt=now();const r=current();if(r)announce(r);});
  });
  const timer=setInterval(()=>{
    const t=now();
    for(const player of sessions.values())if(!player.connected&&t-player.disconnectedAt>reconnectGrace){remove(player);sessions.delete(player.token);}
    for(const r of rooms.values()){
      if(r.phase==="countdown"&&t>=r.startAt)r.phase="racing";
      if(r.phase==="racing") {
        const participants=r.participants.map(id=>r.players.get(id)).filter(Boolean);
        if(participants.every(p=>p.progress.finishTime!==null)||r.firstFinish&&t-r.firstFinish>90000)r.phase="finished";
      }
      if(r.phase!=="lobby")io.to(r.code).emit("race:state",snapshot(r));
    }
  },80);timer.unref();
  return {app,http,io,rooms,listen:(port=Number(process.env.PORT)||4001)=>new Promise((resolve,reject)=>{const onError=error=>{http.off("listening",onListening);reject(error);};const onListening=()=>{http.off("error",onError);resolve(http.address().port);};http.once("error",onError);http.once("listening",onListening);http.listen(port,"0.0.0.0");}),close:()=>new Promise(resolve=>{clearInterval(timer);io.close(()=>{if(http.listening)http.close(()=>resolve());else resolve();});})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const server=createRaceServer();server.listen(Number(process.env.PORT)||4001).then(port=>console.log(`APEX race server listening on 0.0.0.0:${port}`)).catch(error=>{console.error(`Race server could not bind its port: ${error.message}. Set PORT to an available port and NEXT_PUBLIC_RACE_SERVER_URL to its URL.`);process.exitCode=1;});}
