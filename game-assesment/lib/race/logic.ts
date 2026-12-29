import { advanceCheckpoint } from "../maps/racing.ts";
import type { CheckpointGate, Vec3 } from "../maps/types";

export interface RacerProgress { id: string; name: string; carId: string; color: string; lap: number; nextCheckpoint: number; completed: number; distance: number; bestLap: number | null; lapStartedAt: number; finishTime: number | null; disconnected?: boolean }
export function newProgress(id: string, name: string, carId: string, color: string, routeType: "circuit" | "point-to-point" = "circuit"): RacerProgress {
  return { id,name,carId,color,lap:1,nextCheckpoint:routeType==="point-to-point"?0:1,completed:0,distance:0,bestLap:null,lapStartedAt:0,finishTime:null };
}
export function progressRacer(racer: RacerProgress, from: Vec3, to: Vec3, gates: CheckpointGate[], elapsed: number, laps: number, routeType: "circuit" | "point-to-point" = "circuit"): RacerProgress {
  if (racer.finishTime !== null) return racer;
  const step=advanceCheckpoint(racer.nextCheckpoint,from,to,gates);
  if(step.next===racer.nextCheckpoint) return racer;
  const pointFinish=routeType==="point-to-point"&&racer.nextCheckpoint===gates.length-1;
  const next={...racer,nextCheckpoint:pointFinish?gates.length:step.next,completed:racer.completed+1};
  if(pointFinish){const time=elapsed-racer.lapStartedAt;next.bestLap=time;next.lap=2;next.finishTime=elapsed;}
  else if(step.finishedLap){
    const lapTime=elapsed-racer.lapStartedAt;
    next.bestLap=racer.bestLap===null?lapTime:Math.min(racer.bestLap,lapTime);
    next.lapStartedAt=elapsed; next.lap++;
    if(next.lap>laps) next.finishTime=elapsed;
  }
  return next;
}
export function rankRacers(racers: readonly RacerProgress[]) {
  return [...racers].sort((a,b)=> {
    const ad=a.disconnected&&a.finishTime===null,bd=b.disconnected&&b.finishTime===null;
    if(ad&&!bd)return 1;if(bd&&!ad)return -1;
    if(a.finishTime!==null && b.finishTime!==null) return a.finishTime-b.finishTime;
    if(a.finishTime!==null) return -1; if(b.finishTime!==null) return 1;
    return b.completed-a.completed || b.distance-a.distance;
  });
}
export type Difficulty="easy"|"medium"|"hard";
export function tournamentAdvance(results: readonly RacerProgress[], stage: number) {
  const ordered=rankRacers(results).filter(r=>r.finishTime!==null);
  return ordered.slice(0,stage===0?4:3).map(r=>r.id);
}
