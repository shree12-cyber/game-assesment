import { CARS } from "./cars.ts";

export interface EngineProfile { carId:string; identity:string; idleHz:number; redlineHz:number; harmonic:number; bass:number; air:number; turbo:boolean; }

/** Synthesized game-audio identities; these are sound-design profiles, not vehicle recordings. */
export const ENGINE_PROFILES:Readonly<Record<string,EngineProfile>>={
  street:{carId:"street",identity:"refined high-rev GT",idleHz:42,redlineHz:148,harmonic:2.02,bass:.34,air:.32,turbo:false},
  hyper:{carId:"hyper",identity:"bright aggressive hypercar",idleHz:52,redlineHz:188,harmonic:2.7,bass:.18,air:.64,turbo:false},
  drift:{carId:"drift",identity:"raspy turbo tuner",idleHz:37,redlineHz:156,harmonic:2.34,bass:.27,air:.68,turbo:true},
  muscle:{carId:"muscle",identity:"deep torque V8-style",idleHz:29,redlineHz:112,harmonic:1.48,bass:.82,air:.16,turbo:false},
  rally:{carId:"rally",identity:"punchy turbo rally",idleHz:39,redlineHz:151,harmonic:2.16,bass:.43,air:.6,turbo:true},
  super:{carId:"super",identity:"high-rev formula racer",idleHz:58,redlineHz:196,harmonic:3.05,bass:.12,air:.7,turbo:false},
  classic:{carId:"classic",identity:"sporty four-cylinder turbo",idleHz:36,redlineHz:143,harmonic:2.22,bass:.25,air:.53,turbo:true},
  electric:{carId:"electric",identity:"low powerful off-road truck",idleHz:31,redlineHz:119,harmonic:1.62,bass:.74,air:.22,turbo:false},
};

export function validateEngineProfiles(){return CARS.flatMap(car=>ENGINE_PROFILES[car.id]?[]:[`Missing engine profile: ${car.id}`]);}
export function getEngineProfile(carId:string){return ENGINE_PROFILES[carId]??ENGINE_PROFILES.street;}
