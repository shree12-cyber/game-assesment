import { useRef } from "react";
import { useBeforePhysicsStep } from "@react-three/rapier";
import { useRace } from "@/lib/race/store";
import { actors } from "@/lib/race/actors";
import { racingRuntime } from "@/lib/race/actions";
import { progressRacer, rankRacers } from "@/lib/race/logic";
import { useGame } from "@/lib/game/store";
import type { Vec3 } from "@/lib/maps/types";
import type { RacerProgress } from "@/lib/race/logic";

export function RaceDirector(){
  const clock=useRef(-3),publish=useRef(0);
  const progress=useRef<Record<string,RacerProgress>|null>(null);
  useBeforePhysicsStep(world=>{
    const state=useRace.getState(),game=useGame.getState();if(state.mode==="online"||state.phase==="idle"||!game.ready)return;
    const runtime=racingRuntime();if(!runtime)return;
    clock.current+=world.timestep;publish.current+=world.timestep;
    if(clock.current<0){if(publish.current>.08){publish.current=0;useRace.setState({countdown:Math.ceil(-clock.current)});}return;}
    if(state.phase==="countdown")useRace.setState({phase:"racing",countdown:0});
    if(!progress.current)progress.current={...state.racers};
    const racers=progress.current;
    for(const [id,actor]of actors){
      const racer=racers[id];if(!racer)continue;const p=actor.body.translation(),position:Vec3=[p.x,p.y,p.z];
      if(actor.previous&&!actor.reset)racers[id]=progressRacer(racer,actor.previous,position,runtime.layout.checkpoints,clock.current,state.laps,runtime.layout.routeType);
      actor.previous=position;actor.reset=false;
      let distance=runtime.samples[actor.nearest]?.distance??0;
      if(runtime.closed&&racers[id].completed===0&&distance>runtime.length*.5)distance-=runtime.length;
      racers[id]={...racers[id],distance};
    }
    if(publish.current>.075){
      publish.current=0;const player=racers[state.playerId],rank=rankRacers(Object.values(racers)).findIndex(r=>r.id===state.playerId)+1;
      useRace.setState({racers:{...racers},elapsed:clock.current,position:rank});
      if(player){useGame.setState({elapsed:clock.current-player.lapStartedAt,bestLap:player.bestLap,lap:Math.min(state.laps,player.lap),checkpoint:player.nextCheckpoint});
        if(player.finishTime!==null&&state.phase!=="finished"){useRace.setState({phase:"finished",autoDrive:false});useGame.getState().setScreen("results");}
      }
    }
  });return null;
}
