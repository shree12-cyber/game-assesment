"use client";

import { Suspense, useState } from "react";
import { Canvas,useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Environment } from "@react-three/drei";
import { ACESFilmicToneMapping,DirectionalLight,Object3D, PCFSoftShadowMap, SRGBColorSpace,Vector3 } from "three";
import { useMemo,useRef } from "react";
import { useGame } from "@/lib/game/store";
import { CompressedAssets } from "./game/CompressedAssets";
import { Vehicle } from "./game/Vehicle";
import { Showroom } from "./game/Showroom";
import { ImportedTrack, MapBoundary } from "./game/ImportedTrack";
import { BuiltInTrack } from "./game/BuiltInTrack";
import { TRACKS } from "@/lib/content/tracks";
import { RaceDirector } from "./game/RaceDirector";
import { useRace } from "@/lib/race/store";
import { RemoteCars } from "./game/RemoteCars";

import { actors } from "@/lib/race/actors";
import { RenderPerformance } from "./game/RenderPerformance";
import { HighQualityEffects } from "./game/HighQualityEffects";
import { TyreEffects } from "./game/TyreEffects";

function FollowSun({night,high}:{night:boolean;high:boolean}){
  const light=useRef<DirectionalLight>(null),target=useMemo(()=>new Object3D(),[]);
  const grid=useMemo(()=>{const offset=new Vector3(-60,110,50),forward=offset.clone().normalize().negate(),right=new Vector3().crossVectors(forward,new Vector3(0,1,0)).normalize(),up=new Vector3().crossVectors(right,forward).normalize();return {offset,right,up,point:new Vector3()};},[]);
  useFrame(()=>{const [x,z]=useGame.getState().position,y=actors.get(useRace.getState().playerId)?.body.translation().y??20;if(light.current){const texel=76/light.current.shadow.mapSize.x,p=grid.point.set(x,y,z),u=p.dot(grid.right),v=p.dot(grid.up);p.addScaledVector(grid.right,Math.round(u/texel)*texel-u).addScaledVector(grid.up,Math.round(v/texel)*texel-v);target.position.copy(p);light.current.position.copy(p).add(grid.offset);target.updateMatrixWorld();}});
  const quality=useGame(s=>s.quality);
  return <><primitive object={target}/><directionalLight ref={light} target={target} castShadow={high} intensity={night?1.5:1.85} color={night?"#ffdeba":"#fff2dc"} shadow-mapSize={quality==="high"?[2048,2048]:[1024,1024]} shadow-camera-left={-38} shadow-camera-right={38} shadow-camera-top={38} shadow-camera-bottom={-38} shadow-camera-near={1} shadow-camera-far={240} shadow-bias={-.00015} shadow-normalBias={.025} shadow-radius={3}/></>;
}

export default function Scene() {
  const quality = useGame((s) => s.quality), screen = useGame((s) => s.screen);
  const paused = useGame((s) => s.paused), activeMapId = useGame((s) => s.activeMapId);
  const maps = useGame((s) => s.maps);
  const activeMap = maps.find((map) => map.id === activeMapId);
  const nonce=useRace(s=>s.nonce),mode=useRace(s=>s.mode);
  const definition=TRACKS.find((track)=>track.id===activeMapId),night=false;
  const driving = screen === "drive"||screen==="results";
  const [lost, setLost] = useState(false);
  if (lost) return <div className="scene-error"><h2>Your graphics connection was interrupted</h2><p>Reload to restore the 3D world.</p><button onClick={() => window.location.reload()}>Reload game</button></div>;
  const dpr:[number,number]=quality==="high"?[1,1.65]:quality==="medium"?[.85,1.2]:[.65,.9];
  return <Canvas shadows={quality!=="low"} dpr={dpr} camera={{ position: [0, 4, 10], fov: 45, near: 0.15, far: 4500 }}
    gl={{ antialias: quality!=="low", powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping }}
    onCreated={({ gl }) => { gl.outputColorSpace=SRGBColorSpace; gl.toneMappingExposure=.9; gl.shadowMap.type=PCFSoftShadowMap; gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setLost(true); }); }}>
    <CompressedAssets>
    <RenderPerformance/>
    {quality==="high"&&<HighQualityEffects/>}
    <color attach="background" args={[driving ? definition?.sky??"#121b25" : "#9caaaf"]} /><fog attach="fog" args={[driving ? definition?.fog??"#202d39" : "#181f26", driving ? 380 : 35, driving ? 2500 : 180]} />
    <hemisphereLight args={[night?"#bfceda":"#d1e4ee", driving ? "#68634e" : "#272b32", driving ? night?.5:.6 : 0.8]} />
    <directionalLight castShadow={!driving} position={driving ? [-50, 65, 35] : [-6, 12, 8]} intensity={driving ? night?.3:.25 : 2.2} color={night?"#bbcde7":"#fff1df"}
      shadow-mapSize={quality === "high" ? [2048, 2048] : [1024, 1024]}
      shadow-camera-left={driving ? -250 : -9} shadow-camera-right={driving ? 250 : 9} shadow-camera-top={driving ? 250 : 9} shadow-camera-bottom={driving ? -250 : -9}
      shadow-camera-far={260} shadow-bias={-0.0003} shadow-normalBias={0.03} />

    {driving&&<FollowSun night={night} high={quality!=="low"}/>}
    <Suspense fallback={null}><Environment files="/assets/environment/lighting/daylight-sky-1k.hdr" background="only" backgroundIntensity={.85}/>{driving&&<Environment files="/assets/environment/lighting/modern-buildings-1k.hdr" environmentIntensity={.55}/>}</Suspense>
    <Suspense fallback={null}>
      {!driving ? <Showroom key={screen === "garage" ? "garage" : "menu"} interactive={screen === "garage"} /> :
        <MapBoundary key={`${activeMapId}-${nonce}`}><Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused={paused&&mode!=="online"}>
          {definition?<BuiltInTrack key={definition.id} id={definition.id}/>:activeMap?.status === "ready" && <ImportedTrack map={activeMap} />}
          <RaceDirector/>
          {activeMap?.status === "ready" && <Vehicle />}
          {activeMap?.status === "ready" && <TyreEffects/>}
          {mode==="online"&&<RemoteCars/>}
        </Physics></MapBoundary>}
    </Suspense>
    </CompressedAssets>
  </Canvas>;
}
