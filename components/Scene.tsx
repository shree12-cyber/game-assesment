"use client";

import { Suspense, useState } from "react";
import { Canvas,useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Sky } from "@react-three/drei";
import { ACESFilmicToneMapping,DirectionalLight,Object3D } from "three";
import { useMemo,useRef } from "react";
import { useGame } from "@/lib/game/store";
import { Vehicle } from "./game/Vehicle";
import { Showroom } from "./game/Showroom";
import { ImportedTrack, MapBoundary } from "./game/ImportedTrack";
import { BuiltInTrack } from "./game/BuiltInTrack";
import { TRACKS } from "@/lib/content/tracks";
import { RaceDirector } from "./game/RaceDirector";
import { useRace } from "@/lib/race/store";
import { RemoteCars } from "./game/RemoteCars";
import { StudioEnvironment } from "./game/Showroom";
import { actors } from "@/lib/race/actors";

function FollowSun({night,high}:{night:boolean;high:boolean}){
  const light=useRef<DirectionalLight>(null),target=useMemo(()=>new Object3D(),[]);
  useFrame(()=>{const [x,z]=useGame.getState().position,y=actors.get(useRace.getState().playerId)?.body.translation().y??20;if(light.current){light.current.position.set(x-60,y+110,z+50);target.position.set(x,y,z);target.updateMatrixWorld();}});
  return <><primitive object={target}/><directionalLight ref={light} target={target} castShadow={high} intensity={night?1.1:2.8} color={night?"#b4d4ff":"#fff2dc"} shadow-mapSize={high?[2048,2048]:[1024,1024]} shadow-camera-left={-55} shadow-camera-right={55} shadow-camera-top={55} shadow-camera-bottom={-55} shadow-camera-far={350} shadow-normalBias={.04}/></>;
}

export default function Scene() {
  const quality = useGame((s) => s.quality), screen = useGame((s) => s.screen);
  const paused = useGame((s) => s.paused), activeMapId = useGame((s) => s.activeMapId);
  const maps = useGame((s) => s.maps);
  const activeMap = maps.find((map) => map.id === activeMapId);
  const nonce=useRace(s=>s.nonce),mode=useRace(s=>s.mode);
  const definition=TRACKS.find((track)=>track.id===activeMapId),night=definition?.theme==="city";
  const driving = screen === "drive"||screen==="results";
  const [lost, setLost] = useState(false);
  if (lost) return <div className="scene-error"><h2>Your graphics connection was interrupted</h2><p>Reload to restore the 3D world.</p><button onClick={() => window.location.reload()}>Reload game</button></div>;
  const dpr:[number,number]=quality==="high"?[1,1.65]:quality==="medium"?[.85,1.2]:[.65,.9];
  return <Canvas shadows={quality!=="low"} dpr={dpr} camera={{ position: [0, 4, 10], fov: 45, near: 0.15, far: 1800 }}
    gl={{ antialias: quality!=="low", powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping }}
    onCreated={({ gl }) => { gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setLost(true); }); }}>
    <color attach="background" args={[driving ? definition?.sky??"#121b25" : "#181f26"]} /><fog attach="fog" args={[driving ? definition?.fog??"#202d39" : "#181f26", driving ? 380 : 35, driving ? 2500 : 180]} />
    <hemisphereLight args={[night?"#8eacd1":"#d1e4ee", driving ? "#343e4b" : "#272b32", driving ? night?.72:1.8 : 0.8]} />
    <directionalLight castShadow={!driving} position={driving ? [-50, 65, 35] : [-6, 12, 8]} intensity={driving ? night?.45:1.1 : 2.2} color={night?"#bbcde7":"#fff1df"}
      shadow-mapSize={quality === "high" ? [2048, 2048] : [1024, 1024]}
      shadow-camera-left={driving ? -250 : -9} shadow-camera-right={driving ? 250 : 9} shadow-camera-top={driving ? 250 : 9} shadow-camera-bottom={driving ? -250 : -9}
      shadow-camera-far={260} shadow-bias={-0.0003} shadow-normalBias={0.03} />
    {driving&&!night && <Sky sunPosition={[-80,55,60]} turbidity={2.5} rayleigh={0.8} mieCoefficient={0.005} mieDirectionalG={0.8} />}
    {driving&&<FollowSun night={night} high={quality!=="low"}/>}
    {driving&&<StudioEnvironment/>}
    <Suspense fallback={null}>
      {!driving ? <Showroom key={screen === "garage" ? "garage" : "menu"} interactive={screen === "garage"} /> :
        <MapBoundary key={`${activeMapId}-${nonce}`}><Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused={paused&&mode!=="online"}>
          {definition?<BuiltInTrack key={definition.id} id={definition.id}/>:activeMap?.status === "ready" && <ImportedTrack map={activeMap} />}
          <RaceDirector/>
          {activeMap?.status === "ready" && <Vehicle />}
          {mode==="online"&&<RemoteCars/>}
        </Physics></MapBoundary>}
    </Suspense>
  </Canvas>;
}
