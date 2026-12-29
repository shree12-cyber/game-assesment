import { buildTrack, runtimeFromLayout, TRACKS, type TrackRuntime } from "../content/tracks";
import { useGame, clearControls } from "../game/store";
import type { InstalledMap } from "../maps/types";
import { newProgress, rankRacers, tournamentAdvance } from "./logic";
import { useRace, type Driver } from "./store";
import type { RaceMapLayout } from "../maps/types";
import { CARS } from "../content/cars";

const names=["NOVA","KAI","RIVERA","SAGE","REMY","BLAKE","INDIGO"];
const paints=["#29c9dd","#f3ce58","#a08af1","#ef6581","#d6e2d1","#69be89","#f09f5b"];
export function racingRuntime(mapId?:string,mapLayout?:RaceMapLayout|null):TrackRuntime|null {
  const s=useGame.getState();
  const id=mapId??s.activeMapId;
  if(TRACKS.some(t=>t.id===id)) return buildTrack(id);
  const layout=mapLayout===undefined?s.activeMapLayout:mapLayout;if(!layout)return null;
  return runtimeFromLayout(id,s.maps.find(m=>m.id===id)?.name??"Imported Circuit",layout);
}
export function startRace(map?:InstalledMap,entrants?:Driver[],stage=0) {
  const game=useGame.getState(),race=useRace.getState();
  const chosen=map??game.maps.find(m=>m.id===game.selectedMapId);
  if(!chosen?.layout||chosen.status!=="ready")return;
  const drivers=entrants??[{id:"player",name:game.nickname,carId:game.carId,color:game.color,ai:false},...Array.from({length:race.aiCount},(_,i)=>({id:`ai-${i}`,name:names[i],carId:CARS[(i+1)%CARS.length].id,color:paints[i],ai:true}))];
  clearControls();game.reset();
  useGame.setState({activeMapId:chosen.id,activeMapLayout:chosen.layout,screen:"drive",ready:false,paused:false,mapError:null,bestLap:null});
  useRace.setState({mode:race.flow==="tournament"?"tournament":"solo",phase:"countdown",nonce:race.nonce+1,entrants:drivers,racers:Object.fromEntries(drivers.map(d=>[d.id,newProgress(d.id,d.name,d.carId,d.color,chosen.layout?.routeType)])),playerId:"player",laps:chosen.layout.routeType==="point-to-point"?1:race.laps,elapsed:0,countdown:3,stage,position:drivers.length,startAt:0,wrongWay:false});
}
export function rematch(){ const s=useRace.getState(); if(s.mode==="tournament") {useRace.setState({stage:0});startRace();} else startRace(); }
export function nextTournamentHeat(){const r=useRace.getState(),ids=tournamentAdvance(Object.values(r.racers),r.stage);if(!ids.includes(r.playerId)||r.stage>=2)return;startRace(undefined,r.entrants.filter(d=>ids.includes(d.id)),r.stage+1);}
export function localResults(){return rankRacers(Object.values(useRace.getState().racers));}
