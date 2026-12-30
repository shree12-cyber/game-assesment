"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { useProgress } from "@react-three/drei";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, Check, Flag, Globe2, MapPin, Maximize, Mountain, Pause, Play, RotateCcw, Settings2, Trophy, UserRound, X, Zap } from "lucide-react";
import { clearControls, setControlSource, formatTime, InputAction, useGame } from "@/lib/game/store";
import { MAP_PATH, mapPoint, START } from "@/lib/game/track";
import { useControls } from "@/lib/game/useControls";
import { mapProjection } from "@/lib/maps/racing";
import { useMapCatalog } from "@/lib/maps/useMapCatalog";
import { GarageDetails, OnlineStatus, RaceMenu, RaceSelector } from "./RaceScreens";
import { RaceSetup,RaceResults } from "./RaceScreens";
import { useRace } from "@/lib/race/store";
import { CARS,getCar } from "@/lib/content/cars";
import { ACTIVE_TRACK_IDS } from "@/lib/content/tracks";
import { remoteSnapshots, useNetwork } from "@/lib/network/client";
import { actors } from "@/lib/race/actors";
import { useEngineAudio } from "@/lib/game/useEngineAudio";
import { playUiSfx,setAudioHidden,setAudioLevels,setMenuMusic,unlockAudio } from "@/lib/game/audio";
import { CustomImportScreen } from "./CustomImportScreen";

function Brand() {
  return <div className="brand"><div className="brand-mark"><i /><i /><i /></div><span>APEX<small>MOTORFEST</small></span></div>;
}

export function MiniMap({ live = false }: { live?: boolean }) {
  const entrants=useRace(s=>s.entrants),playerId=useRace(s=>s.playerId);
  const position = useGame((s) => s.position), heading = useGame((s) => s.heading);
  const layout = useGame((s) => s.activeMapLayout);
  const projection = useMemo(() => layout ? mapProjection(layout.centerline,layout.routeType!=="point-to-point") : null, [layout]);
  const project = projection?.project ?? mapPoint;
  const [x, y] = project(position[0], position[1]);
  const start = layout?.routeType==="point-to-point"?layout.startGrid[0].position:layout?.checkpoints[0].center ?? [START.x, START.y, START.z];
  const [sx, sy] = project(start[0], start[2]);
  const opponents=live?entrants.filter(driver=>driver.id!==playerId).flatMap(driver=>{
    const body=actors.get(driver.id)?.body,remote=remoteSnapshots.get(driver.id)?.at(-1),p=body?.isValid()?body.translation():undefined;
    if(!p&&!remote)return [];const point=project(p?.x??remote!.position[0],p?.z??remote!.position[2]);
    return [{id:driver.id,name:driver.name,point}];
  }):[];
  return <svg viewBox="0 0 220 170" className="minimap" aria-label={layout ? "Race circuit map" : "Legacy test circuit map"}>
    <path d={projection?.path ?? MAP_PATH} fill="none" stroke="currentColor" strokeWidth="12" opacity="0.1" />
    <path d={projection?.path ?? MAP_PATH} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" opacity="0.7" />
    {opponents.map(driver=><circle key={driver.id} data-opponent={driver.id} cx={driver.point[0]} cy={driver.point[1]} r={2.8} fill="#d8f4f4" stroke="#243e32" strokeWidth={1}><title>{driver.name}</title></circle>)}
    {live && <g transform={`translate(${x},${y}) rotate(${-heading * 180 / Math.PI})`}><circle r="9" fill="#ff662f" opacity="0.3" /><path d="M0 6 L-4 -4 L0 -2 L4 -4 Z" fill="#ff7a48" stroke="#fff" strokeWidth="1.2" /></g>}
    <rect x={sx - 3} y={sy - 3} width="6" height="6" fill="#f4f4e9" stroke="#172532" strokeWidth="1" />
  </svg>;
}

function Menu() { return <RaceMenu />; }

function Garage() { return <GarageDetails />; }

function Settings({onClose}:{onClose?:()=>void}={}) {
  const quality = useGame((s) => s.quality), camera = useGame((s) => s.camera), setScreen = useGame((s) => s.setScreen);
  const [fullscreen] = useState(() => typeof document !== "undefined" && document.fullscreenEnabled);
  const [fullscreenError, setFullscreenError] = useState("");
  const sound=useRace(s=>s.sound),assist=useRace(s=>s.autoDrive),master=useRace(s=>s.masterVolume),music=useRace(s=>s.musicVolume),engine=useRace(s=>s.engineVolume),effects=useRace(s=>s.effectsVolume),ambient=useRace(s=>s.ambientVolume);
  const saveLevel=(key:"masterVolume"|"musicVolume"|"engineVolume"|"effectsVolume"|"ambientVolume",value:number)=>{useRace.setState({[key]:value});try{localStorage.setItem(`apex.${key}`,String(value));}catch{}};
  return <div className="modal-backdrop"><section className="modal" aria-labelledby="settings-title" role="dialog" aria-modal="true"><button className="icon-button modal-close" aria-label="Close settings" onClick={() => onClose?onClose():setScreen("menu")}><X size={20} /></button><span className="eyebrow">TUNE YOUR EXPERIENCE</span><h2 id="settings-title">Game settings</h2><p>Find your balance of detail and performance.</p>
    <label className="setting-row"><span>Graphics<small>Resolution, shadows and scenery density</small></span><select value={quality} onChange={(e) => { useGame.setState({ quality: e.target.value as "low" | "medium" | "high" }); try { localStorage.setItem("apex.quality",e.target.value); } catch {} }}><option value="low">Low / Mobile</option><option value="medium">Medium</option><option value="high">High</option></select></label>
    <label className="setting-row"><span>Chase camera<small>Change while driving with C</small></span><select value={camera} onChange={(e) => useGame.setState({ camera: e.target.value as "chase" | "close" })}><option value="chase">Wide</option><option value="close">Close</option></select></label>
    <label className="setting-row"><span>Sound enabled</span><input aria-label="Sound enabled" type="checkbox" checked={sound} onChange={e=>{useRace.setState({sound:e.target.checked});try{localStorage.setItem("apex.sound",String(e.target.checked));}catch{}}}/></label>
    <div className="audio-mix"><label>MASTER <input aria-label="Master volume" type="range" min="0" max="1" step="0.01" value={master} onChange={e=>saveLevel("masterVolume",Number(e.target.value))}/></label><label>MUSIC <input aria-label="Music volume" type="range" min="0" max="1" step="0.01" value={music} onChange={e=>saveLevel("musicVolume",Number(e.target.value))}/></label><label>ENGINE <input aria-label="Engine volume" type="range" min="0" max="1" step="0.01" value={engine} onChange={e=>saveLevel("engineVolume",Number(e.target.value))}/></label><label>EFFECTS <input aria-label="Effects volume" type="range" min="0" max="1" step="0.01" value={effects} onChange={e=>saveLevel("effectsVolume",Number(e.target.value))}/></label><label>AMBIENCE <input aria-label="Ambient volume" type="range" min="0" max="1" step="0.01" value={ambient} onChange={e=>saveLevel("ambientVolume",Number(e.target.value))}/></label></div>
    <label className="setting-row"><span>Solo driving assist<small>AI steers your car. Disabled in multiplayer.</small></span><input aria-label="Solo driving assist" type="checkbox" checked={assist} onChange={e=>useRace.setState({autoDrive:e.target.checked})}/></label>
    <button className="secondary-button" disabled={!fullscreen} onClick={() => { const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); request.catch(() => setFullscreenError("Your browser could not enter fullscreen. You can keep playing in this window.")); }}><Maximize size={17} />{fullscreen ? "TOGGLE FULLSCREEN" : "FULLSCREEN UNAVAILABLE"}</button>{fullscreenError && <p role="status" className="small">{fullscreenError}</p>}<p className="muted small">On a phone, rotate to landscape for more room to drive.</p>
  </section></div>;
}

function Help() {
  const setScreen = useGame((s) => s.setScreen);
  return <div className="modal-backdrop"><section className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title"><button className="icon-button modal-close" aria-label="Close how to play" onClick={() => setScreen("menu")}><X size={20} /></button><span className="eyebrow">YOUR FIRST MILE</span><h2 id="help-title">Built to be driven.</h2><p>Take a practice lap or leave the asphalt and explore.</p><div className="help-grid">{[["W / ↑", "Accelerate"], ["S / ↓", "Brake / hold to reverse"], ["A D / ← →", "Steer"], ["SPACE", "Handbrake / drift"], ["SHIFT", "Nitro boost"], ["R", "Reset to start"], ["C", "Switch camera"], ["ESC", "Pause / resume"]].map(([key, label]) => <div key={key}><kbd>{key}</kbd><span>{label}</span></div>)}</div><div className="help-note"><Flag size={20} /><span>Follow the circuit through all eight checkpoints to record a practice lap. The orange marker on your map is you.</span></div><button className="primary-button" onClick={() => setScreen("menu")}>GOT IT <ArrowRight size={18} /></button></section></div>;
}

function TouchButton({ action, label, children, className = "" }: { action: InputAction; label: string; children: React.ReactNode; className?: string }) {
  const button = useRef<HTMLButtonElement>(null), pointers = useRef(new Set<number>());
  const release = (id: number) => {
    pointers.current.delete(id);
    setControlSource(action, `pointer:${id}`, false);
    if (action === "nitro") setControlSource("accelerate", `boost:${id}`, false);
    if (!pointers.current.size) button.current?.classList.remove("pressed");
  };
  useEffect(() => {
    const reset = () => { for (const id of [...pointers.current]) release(id); };
    const unsubscribe = useGame.subscribe((state, previous) => {
      if (state.paused || state.screen !== previous.screen) reset();
    });
    window.addEventListener("blur", reset);
    const hidden = () => { if (document.hidden) reset(); };
    document.addEventListener("visibilitychange", hidden);
    return () => { reset(); unsubscribe(); window.removeEventListener("blur", reset); document.removeEventListener("visibilitychange", hidden); };
  // The input action is fixed for this button's lifetime.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);
  return <button ref={button} type="button" className={`touch-button ${className}`} aria-label={label} onContextMenu={e => e.preventDefault()}
    onPointerDown={e => {
      e.preventDefault();
      if (e.button !== 0 || useGame.getState().paused || !useGame.getState().ready) return;
      e.currentTarget.setPointerCapture(e.pointerId); pointers.current.add(e.pointerId);
      setControlSource(action, `pointer:${e.pointerId}`, true);
      // The existing boost physics requires throttle. A phone boost press supplies
      // it without dropping another finger's accelerator when boost is released.
      if (action === "nitro") setControlSource("accelerate", `boost:${e.pointerId}`, true);
      e.currentTarget.classList.add("pressed");
    }} onPointerUp={e => release(e.pointerId)} onPointerCancel={e => release(e.pointerId)} onLostPointerCapture={e => release(e.pointerId)}>{children}</button>;
}

function HUD() {
  const [pauseSettings,setPauseSettings]=useState(false);
  useEffect(()=>useGame.subscribe((state,previous)=>{if(previous.paused&&!state.paused)setPauseSettings(false);}),[]);
  useEngineAudio();
  const racePhase=useRace(s=>s.phase),countdown=useRace(s=>s.countdown),racePosition=useRace(s=>s.position),racers=useRace(s=>s.entrants),totalLaps=useRace(s=>s.laps),mode=useRace(s=>s.mode),wrongWay=useRace(s=>s.wrongWay),assist=useRace(s=>s.autoDrive);
  const carId=useGame(s=>s.carId),connection=useNetwork(s=>s.status);
  const speed = useGame((s) => s.speed), nitro = useGame((s) => s.nitro), elapsed = useGame((s) => s.elapsed), lap = useGame((s) => s.lap);
  const best = useGame((s) => s.bestLap), paused = useGame((s) => s.paused), airborne = useGame((s) => s.airborne);
  const maps = useGame((s) => s.maps), activeId = useGame((s) => s.activeMapId), layout = useGame((s) => s.activeMapLayout);
  const drifting = useGame((s) => s.drifting), slip = useGame((s) => s.slipAngle), gear = useGame((s) => s.gear), boosting = useGame((s) => s.boosting);
  const ready = useGame((s) => s.ready), error = useGame((s) => s.mapError), checkpoint = useGame((s) => s.checkpoint);
  const progress = useProgress((s) => s.progress);
  const mapName = activeId === "legacy" ? "LEGACY TEST CIRCUIT" : maps.find((map) => map.id === activeId)?.name ?? "CIRCUIT";
  return <div className={`hud premium-hud ${boosting ? "is-boosting" : ""}`}>
    <div className="boost-airflow" aria-hidden="true">{Array.from({length:6},(_,i)=><i key={i} style={{"--line":i} as React.CSSProperties}/>)}</div>
    <div className="velocity-vignette" style={{ opacity: Math.min(0.7, speed / 400) }} />
    <div className="hud-top"><div className="practice-badge"><span /> {activeId === "legacy" ? "PHYSICS TEST" : mode==="online"?"ONLINE RACE":mode==="tournament"?"TOURNAMENT":"SOLO RACE"} <i /> {mapName}</div><div className="hud-tools"><span className="solo-position">{mode.toUpperCase()} <small>{mode==="online"?connection:"LOCAL SESSION"}</small></span><button className="icon-button" aria-label="Change camera" onClick={() => useGame.setState((s) => ({ camera: s.camera === "chase" ? "close" : "chase" }))}><Camera size={19} /></button><button className="icon-button" aria-label="Reset vehicle" onClick={() => useGame.getState().reset()}><RotateCcw size={18} /></button><button className="icon-button" aria-label="Pause game" onClick={() => { clearControls(); useGame.setState({ paused: true }); }}><Pause size={20} /></button></div></div>
    <div className={`hud-nitro ${boosting?"active":""}`} aria-label={`Nitro ${Math.round(nitro)} percent${boosting?", boosting":""}`}><div><span><Zap size={15} fill="currentColor"/>{boosting?"NITRO ACTIVE":nitro<99?"NITRO RECHARGING":"NITRO"}</span><b>{Math.round(nitro)}%</b></div><i><em style={{width:`${nitro}%`}}/></i></div>
    <div className="lap-panel"><span className="eyebrow">{racePhase==="idle"?"PRACTICE LAP":"LAP"} <b>{String(lap).padStart(2, "0")} / {totalLaps}</b></span><strong>{formatTime(elapsed)}</strong><span className="best-lap"><Trophy size={13} /> BEST <b>{best === null ? "—" : formatTime(best)}</b></span><span className="checkpoint-label">{checkpoint === 0 ? "FINISH LINE" : `CHECKPOINT ${checkpoint} / ${(layout?.checkpoints.length ?? 8) - 1}`}</span></div>
    <div className="race-position"><strong>{racePosition}</strong><span>/ {racers.length||1} POSITION</span></div>
    {racePhase==="countdown"&&ready&&<div className="race-countdown" key={countdown}><strong>{countdown||"GO"}</strong><span>GET READY / {mode.toUpperCase()}</span></div>}
    {wrongWay&&racePhase==="racing"&&<div className="wrong-way">WRONG WAY / TURN AROUND</div>}
    <div className="race-connection">{mode==="online"?connection.toUpperCase():"SOLO / OFFLINE READY"}</div>
    {mode!=="online"&&<button className={`assist-toggle ${assist?"enabled":""}`} onClick={()=>useRace.setState({autoDrive:!assist})}>{assist?"DRIVING ASSIST ON":"DRIVING ASSIST OFF"}</button>}
    {airborne && speed > 15 && <div className="airborne-label"><Mountain size={18} /> AIRBORNE</div>}
    <div className="hud-map"><MiniMap live /><span><MapPin size={12} /> {mapName}</span></div>
    <div className="speed-panel"><svg className="speed-dial" viewBox="0 0 250 230" aria-hidden="true"><path d="M37 193 A112 112 0 1 1 213 193" className="speed-rim" /><path d="M37 193 A112 112 0 1 1 213 193" className="speed-arc" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - Math.min(1, speed / 238)} /></svg><div className="speed-top"><span className="gear">{gear}</span><span>{getCar(carId).name.toUpperCase()} <small>AWD / AUTO</small></span></div><div className="speed-readout"><strong>{Math.round(speed).toString().padStart(3, "0")}</strong><span>KM/H</span></div><div className="rev-bars">{Array.from({ length: 24 }, (_, i) => <i key={i} className={i < speed / 9 ? "active" : ""} />)}</div><div className="nitro-label"><span><Zap size={13} fill="currentColor" /> {boosting?"NITRO ACTIVE":nitro<99?"NITRO / RECHARGE":"NITRO READY"}</span><span>{Math.round(nitro)}%</span></div><div className={`nitro-track ${nitro<99?"is-recharging":""}`}><i style={{ width: `${nitro}%` }} /></div></div>
    <div className={`drift-telemetry ${drifting ? "is-drifting" : ""}`}><div><span>TIRE SLIP</span><strong>{Math.round(slip)}<small>°</small></strong></div><div className="slip-track"><i style={{ width: `${Math.min(100, slip / 45 * 100)}%` }} /></div><span>{drifting ? "DRIFTING" : "SPACE / HANDBRAKE"}</span></div>
    <div className="desktop-drive-hint"><kbd>W A S D</kbd> DRIVE <i /> <kbd>SPACE</kbd> DRIFT <i /> <kbd>SHIFT</kbd> NITRO <i /> <kbd>R</kbd> RESET</div>
    <div className="touch-controls"><div className="touch-steering"><TouchButton action="left" label="Steer left"><ArrowLeft /></TouchButton><TouchButton action="right" label="Steer right"><ArrowRight /></TouchButton></div><div className="touch-pedals"><div><TouchButton action="drift" label="Handbrake" className="touch-small">DRIFT</TouchButton><TouchButton action="nitro" label="Nitro" className="touch-small nitro-touch"><Zap size={16} /><span>BOOST</span></TouchButton></div><div><TouchButton action="brake" label="Brake and reverse"><ArrowDown /></TouchButton><TouchButton action="accelerate" label="Accelerate" className="accelerator"><ArrowUp /></TouchButton></div></div></div>
    {!ready && !error && <div className="driving-load"><div className="loading-spinner" /><span>PREPARING CIRCUIT</span><small>{Math.round(progress)}%</small></div>}
    {error && <div className="modal-backdrop"><section className="modal" role="alert"><span className="race-kicker">CIRCUIT UNAVAILABLE</span><h2>Let’s check the track.</h2><p>{error}</p><button className="primary-button" onClick={() => { useGame.setState({ mapError: null }); useGame.getState().setScreen("maps"); }}>RETURN TO TRACK LIBRARY <ArrowRight size={16} /></button></section></div>}
    {paused && !error && (pauseSettings?<Settings onClose={()=>setPauseSettings(false)}/>:<div className="pause-overlay"><section className="pause-navigation" role="dialog" aria-modal="true" aria-labelledby="pause-title"><span className="race-kicker">APEX MOTORFEST / {mapName}</span><h2 id="pause-title">PAUSED<span>THE ROAD CAN WAIT.</span></h2><p>{mode==="online"?"Your online race continues while this menu is open.":"Take a moment. Your race will be here."}</p><nav aria-label="Pause menu"><button className="pause-selected" onClick={(e)=>{useGame.setState({paused:false});e.currentTarget.blur();}}><Play size={20}/>RESUME DRIVE<ArrowRight size={20}/></button><button onClick={()=>{useGame.getState().reset();useGame.setState({paused:false});}}><RotateCcw size={20}/>RESET VEHICLE</button><button onClick={()=>setPauseSettings(true)}><Settings2 size={20}/>SETTINGS</button><button onClick={()=>useGame.getState().setScreen("menu")}><Flag size={20}/>RETURN TO FESTIVAL</button></nav><small>{getCar(carId).name.toUpperCase()} / {mode.toUpperCase()}</small></section><div className="pause-side-note">BACK ON THE GRID<br/><strong>WHEN YOU ARE.</strong></div></div>)} 
  </div>;
}

export default function GameUI() {
  const sceneLoading=useProgress(s=>s.active);
  useControls();
  useMapCatalog();
  const screen = useGame((s) => s.screen), nickname = useGame((s) => s.nickname), setScreen = useGame((s) => s.setScreen);
  const [profile, setProfile] = useState(false), [draft, setDraft] = useState("");
  const [audioUnlocked,setAudioUnlocked]=useState(false),racePhase=useRace(s=>s.phase),sound=useRace(s=>s.sound),master=useRace(s=>s.masterVolume),music=useRace(s=>s.musicVolume),engine=useRace(s=>s.engineVolume),effects=useRace(s=>s.effectsVolume),ambient=useRace(s=>s.ambientVolume);
  useEffect(()=>{const unlock=()=>{unlockAudio();setAudioUnlocked(true);};window.addEventListener("pointerdown",unlock,{once:true});window.addEventListener("keydown",unlock,{once:true});return()=>{window.removeEventListener("pointerdown",unlock);window.removeEventListener("keydown",unlock);};},[]);
  useEffect(()=>{if(!audioUnlocked)return;const levels={master,music,engine,effects,ambient,enabled:sound};setAudioLevels(levels);setMenuMusic(sound&&screen!=="drive"&&screen!=="results"&&racePhase!=="countdown",levels);},[audioUnlocked,screen,racePhase,sound,master,music,engine,effects,ambient]);
  useEffect(()=>{const visibility=()=>setAudioHidden(document.hidden);document.addEventListener("visibilitychange",visibility);return()=>document.removeEventListener("visibilitychange",visibility);},[]);
  useEffect(()=>{if(!audioUnlocked)return;let last=0;const onClick=(event:MouseEvent)=>{if(!(event.target instanceof Element)||!event.target.closest("button"))return;const now=performance.now();if(now-last<90)return;last=now;playUiSfx(event.target.closest(".race-cta,.primary-button")?"confirm":"select");};document.addEventListener("click",onClick,true);return()=>document.removeEventListener("click",onClick,true);},[audioUnlocked]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("apex.nickname");
      if (saved) useGame.setState({ nickname: saved.slice(0, 18) });
      const car=localStorage.getItem("apex.car"),track=localStorage.getItem("apex.track"),sound=localStorage.getItem("apex.sound");
      if(car&&CARS.some(entry=>entry.id===car))useGame.setState({carId:car});
      if(track&&ACTIVE_TRACK_IDS.some(id=>id===track))useGame.setState({selectedMapId:track});
      if(sound!==null)useRace.setState({sound:sound==="true"});
      for(const key of ["masterVolume","musicVolume","engineVolume","effectsVolume","ambientVolume"] as const){const value=localStorage.getItem(`apex.${key}`);if(value!==null&&Number.isFinite(Number(value)))useRace.setState({[key]:Math.max(0,Math.min(1,Number(value)))});}
    } catch { /* The game remains playable without local storage. */ }
  }, []);
  useEffect(()=>{if(new URLSearchParams(location.search).has("room"))useGame.getState().setScreen("online");},[]);
  useEffect(()=>{if(process.env.NODE_ENV!=="production"){const params=new URLSearchParams(location.search);if(params.get("trackDebug")==="1")useGame.setState({trackDebug:true});if(params.get("environmentDebug")==="1")useGame.setState({sceneryDebug:true});}},[]);
  if (screen === "drive") return <HUD />;
  if(screen==="results")return <RaceResults/>;
  if(screen==="import")return <CustomImportScreen/>;
  return <MotionConfig reducedMotion="user"><div className={`game-ui premium-ui ${screen === "garage" ? "garage-view" : ""} ${screen === "maps" ? "map-selection-view" : ""}`}>
    {sceneLoading&&<div className="showroom-loading" role="status"><i/>PREPARING YOUR GARAGE</div>}
    <div className="menu-shade" /><header className="topbar"><button className="brand-button" aria-label="Festival home" onClick={() => setScreen("menu")}><Brand /></button><nav aria-label="Main navigation"><button className={screen === "menu" ? "active" : ""} onClick={() => setScreen("menu")}>FESTIVAL</button><button className={screen === "garage" ? "active" : ""} onClick={() => setScreen("garage")}>GARAGE</button><button className={screen === "maps" ? "active" : ""} onClick={() => setScreen("maps")}>SELECT RACE</button></nav><div className="topbar-right"><span className="local-badge"><span /> LOCAL BUILD</span><button className="profile-button" aria-label="Edit driver profile" onClick={() => { setDraft(nickname); setProfile(true); }}><span className="avatar"><UserRound size={17} /></span><span>{nickname}<small>THE DRIVER’S EDITION</small></span></button><button className="icon-button settings-button" aria-label="Game settings" onClick={() => setScreen("settings")}><Settings2 size={19} /></button></div></header>
    {screen === "garage" ? <Garage /> : screen === "maps" ? <RaceSelector /> : <Menu />}
    <footer className="menu-footer"><span><Globe2 size={12} /> APEX MOTORFEST / THE DRIVER’S EDITION</span><span>LOCAL BUILD <i /> ORIGINAL DRIVING EXPERIENCE</span><button onClick={() => setScreen("help")}>HOW TO PLAY <ArrowUp size={12} /></button></footer>
    {screen === "settings" && <Settings />}{screen === "help" && <Help />}{screen === "online" && <OnlineStatus />}
    {screen==="setup"&&<RaceSetup/>}
    {profile && <div className="modal-backdrop"><form className="modal profile-modal" onSubmit={(e) => { e.preventDefault(); const name = draft.trim().slice(0, 18) || "Driver"; useGame.setState({ nickname: name }); try { localStorage.setItem("apex.nickname", name); } catch {} setProfile(false); }}><button type="button" className="icon-button modal-close" aria-label="Close profile" onClick={() => setProfile(false)}><X size={20} /></button><span className="eyebrow">THE DRIVER’S SEAT</span><h2>Make a name.</h2><label htmlFor="nickname">Your nickname</label><input id="nickname" maxLength={18} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus autoComplete="nickname" placeholder="Driver" /><button className="primary-button" type="submit">SAVE PROFILE <Check size={18} /></button></form></div>}
  </div></MotionConfig>;
}
