import { create } from "zustand";
import type { Difficulty, RacerProgress } from "./logic";
export interface Driver { id:string; name:string; carId:string; color:string; ai:boolean }
interface RaceState {
  mode:"solo"|"online"|"tournament"; flow:"solo"|"online"|"tournament"|null;
  phase:"idle"|"countdown"|"racing"|"finished"; nonce:number; laps:number; aiCount:number; difficulty:Difficulty;
  entrants:Driver[]; racers:Record<string,RacerProgress>; playerId:string; elapsed:number; countdown:number;
  stage:number; qualifiers:string[]; startAt:number; wrongWay:boolean; position:number; sound:boolean; autoDrive:boolean;
  masterVolume:number; musicVolume:number; engineVolume:number; effectsVolume:number; ambientVolume:number;
}
export const useRace=create<RaceState>(()=>({mode:"solo",flow:null,phase:"idle",nonce:0,laps:1,aiCount:5,difficulty:"medium",entrants:[],racers:{},playerId:"player",elapsed:0,countdown:3,stage:0,qualifiers:[],startAt:0,wrongWay:false,position:1,sound:true,autoDrive:false,masterVolume:.78,musicVolume:.32,engineVolume:.3,effectsVolume:.5,ambientVolume:.12}));
