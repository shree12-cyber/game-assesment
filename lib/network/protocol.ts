import type { RacerProgress } from "../race/logic";
export interface NetworkPlayer { id:string; name:string; carId:string; color:string; ready:boolean; connected:boolean }
export interface Room { code:string; hostId:string; players:NetworkPlayer[]; trackId:string; laps:number; phase:"lobby"|"countdown"|"racing"|"finished"; tournament:boolean; stage:number; participants:string[]; startAt:number }
export interface Pose { id:string; position:[number,number,number]; rotation:[number,number,number,number]; velocity:[number,number,number]; time:number; boosting?:boolean }
export interface RaceSnapshot { room:Room; racers:Record<string,RacerProgress>; poses:Pose[]; serverTime:number }
