"use client";
import { useEffect, useRef } from "react";
import { controls, useGame } from "./store";
import { useRace } from "../race/store";
import { createEngineVoice,playUiSfx,setAudioLevels,setAmbientTheme,updateVehicleEffects } from "./audio";
import { TRACKS } from "../content/tracks";

/** Per-car synthesized sound profiles; no recorded engine samples are bundled. */
export function useEngineAudio(){
  const sound=useRace(s=>s.sound),phase=useRace(s=>s.phase),countdown=useRace(s=>s.countdown),master=useRace(s=>s.masterVolume),engineVolume=useRace(s=>s.engineVolume),music=useRace(s=>s.musicVolume),effects=useRace(s=>s.effectsVolume),ambient=useRace(s=>s.ambientVolume);
  const carId=useGame(s=>s.carId),mapId=useGame(s=>s.activeMapId),screen=useGame(s=>s.screen),boosting=useGame(s=>s.boosting),drifting=useGame(s=>s.drifting),airborne=useGame(s=>s.airborne),racePosition=useRace(s=>s.position),voice=useRef<ReturnType<typeof createEngineVoice>>(null),wasBoosting=useRef(false),wasDrifting=useRef(false),wasAirborne=useRef(false),wasBraking=useRef(false),previousCheckpoint=useRef(0),previousLap=useRef(1),previousPosition=useRef(1);
  useEffect(()=>{setAudioLevels({master,music,engine:engineVolume,effects,ambient,enabled:sound});},[master,music,engineVolume,effects,ambient,sound]);
  useEffect(()=>{
    const active=sound&&screen==="drive"&&(phase==="countdown"||phase==="racing");
    if(!active){voice.current?.stop();voice.current=null;updateVehicleEffects(false,0,false,0,false);setAmbientTheme(TRACKS.find(track=>track.id===mapId)?.theme??"city",false);return;}
    voice.current=createEngineVoice(carId);const theme=TRACKS.find(track=>track.id===mapId)?.theme??"city";setAmbientTheme(theme,true);
    const timer=setInterval(()=>{const g=useGame.getState(),r=useRace.getState(),speed=g.speed/3.6,throttle=controls.accelerate?1:controls.brake?-.35:0,shifted=voice.current?.update(speed,throttle,g.gear,g.boosting,g.drifting,g.paused||r.phase!=="racing");if(shifted)playUiSfx("gear");if(controls.brake&&speed>15&&!wasBraking.current)playUiSfx("brake");wasBraking.current=controls.brake&&speed>15;updateVehicleEffects(g.boosting,Math.min(1,speed/65),g.drifting,speed,g.offroad);},50);
    return()=>{clearInterval(timer);voice.current?.stop();voice.current=null;updateVehicleEffects(false,0,false,0,false);setAmbientTheme(theme,false);};
  },[sound,screen,phase,carId,mapId]);
  useEffect(()=>{if(!sound)return;if(phase==="countdown")playUiSfx("countdown");else if(phase==="racing"&&countdown===0)playUiSfx("start");},[phase,countdown,sound]);
  useEffect(()=>{if(boosting&&!wasBoosting.current)playUiSfx("nitro");wasBoosting.current=boosting;},[boosting,sound]);
  useEffect(()=>{if(drifting&&!wasDrifting.current)playUiSfx("drift");wasDrifting.current=drifting;},[drifting,sound]);
  useEffect(()=>{if(airborne)wasAirborne.current=true;else if(wasAirborne.current){if(sound&&useGame.getState().speed>20)playUiSfx("landing");wasAirborne.current=false;}},[airborne,sound]);
  useEffect(()=>{if(sound&&racePosition<previousPosition.current&&phase==="racing")playUiSfx("overtake");previousPosition.current=racePosition;},[racePosition,phase,sound]);
  useEffect(()=>{if(sound&&phase==="finished")playUiSfx("finish");},[phase,sound]);
  const checkpoint=useGame(s=>s.checkpoint),lap=useGame(s=>s.lap);
  useEffect(()=>{if(!sound)return;if(checkpoint!==previousCheckpoint.current&&checkpoint>previousCheckpoint.current)playUiSfx("checkpoint");if(lap>previousLap.current)playUiSfx("finish");previousCheckpoint.current=checkpoint;previousLap.current=lap;},[checkpoint,lap,sound]);
}
