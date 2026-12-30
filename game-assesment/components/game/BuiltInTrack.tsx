import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { Line } from "@react-three/drei";
import { BufferGeometry, Float32BufferAttribute, Color, CylinderGeometry, DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D, type BufferGeometry as Geometry } from "three";

import { buildTrack, type TrackRuntime } from "@/lib/content/tracks";
import { ribbon, barrierGeometry, terrainRibbon, visibleTerrain } from "@/lib/content/geometry";
import { useGame } from "@/lib/game/store";
import { raceGateTexture } from "@/lib/content/textures";
import { placeScenery } from "@/lib/content/scenery";

import { DistantLandscape } from "./DistantLandscape";
import { MetropolitanCity } from "./MetropolitanCity";
import { AssetInstances, VisibleInstances, useSurface } from "./EnvironmentAssets";
import { TracksideDetails } from "./TracksideDetails";

import { OceanSurface } from "./OceanSurface";
import { TunnelArchitecture } from "./TunnelArchitecture";
import { cityLayout } from "@/lib/content/city";
import { planEnvironmentScenery } from "@/lib/content/roadside";
import { TerrainCliffs } from "./TerrainCliffs";
import { RoadBarriers } from "./RoadBarriers";
import { ScenicRockCuts } from "./ScenicRockCuts";

const PALM_FRONDS=10;
function palmFrondGeometry() {
  const positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<=10;i++) {
    const t=i/10,width=Math.sin(t*Math.PI)*.27;
    for(const side of [-1,1]) { positions.push(t*1.7,Math.sin(t*Math.PI)*.24-t*t*.45,side*width); uv.push(t,(side+1)/2); }
    if(i<10){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  for(let j=1;j<16;j++)for(const side of [-1,1]){
    const t=j/17,x=t*1.7,y=Math.sin(t*Math.PI)*.24-t*t*.45,tip=side*(.12+Math.sin(t*Math.PI)*.49),n=positions.length/3;
    positions.push(x-.045,y,0,x+.22,y-.08,tip,x+.055,y+.02,side*.04);uv.push(t,0,t,1,t,.1);indices.push(n,n+1,n+2);
  }
  const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(positions,3));g.setAttribute("uv",new Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}

function GroundCover({runtime}:{runtime:TrackRuntime}) {
  const quality=useGame(s=>s.quality),mesh=useRef<InstancedMesh>(null);
  const plants=useMemo(()=>Array.from({length:1200},(_,i)=>i).filter(i=>Math.floor(i/2)%(quality==="high"?1:quality==="medium"?2:10)===0).map(i=>placeScenery(runtime,"tree",i, (i%2?1:-1)*(runtime.definition.width*.5+33+(i*17%65)),.6,.5)).filter(p=>p.valid),[runtime,quality]);
  useLayoutEffect(()=>{if(!mesh.current)return;const o=new Object3D();plants.forEach((p,i)=>{o.position.set(p.position[0],p.groundY-.08,p.position[2]);o.rotation.set(0,i*2.39,0);o.scale.set(1.1+(i%5)*.24,.4+(i%7)*.12,1);o.updateMatrix();mesh.current!.setMatrixAt(i,o.matrix);mesh.current!.setColorAt(i,new Color().setHSL(.20+(i%5)*.015,.22,.24+(i%6)*.025));});mesh.current.instanceMatrix.needsUpdate=true;if(mesh.current.instanceColor)mesh.current.instanceColor.needsUpdate=true;mesh.current.computeBoundingSphere();},[plants]);
  if(runtime.definition.theme==="city")return null;
  return <instancedMesh ref={mesh} args={[undefined,undefined,plants.length]} receiveShadow><coneGeometry args={[.75,1,3,1,true]}/><meshStandardMaterial side={DoubleSide} roughness={1}/></instancedMesh>;
}

function Collider({ geometry, friction=1 }: {geometry:Geometry;friction?:number}) {
  const data=useMemo(()=>[Float32Array.from(geometry.getAttribute("position").array),Uint32Array.from(geometry.index!.array)] as const,[geometry]);
  return <TrimeshCollider args={[data[0],data[1]]} friction={friction} />;
}
function RoadBoundaryColliders({runtime}:{runtime:TrackRuntime}){
  const points=runtime.samples.filter((_,i)=>i%4===0),segment=runtime.length/points.length;
  return <RigidBody type="fixed" colliders={false}>
    {points.flatMap((s,i)=>[-1,1].map(side=>{const offset=side*(runtime.definition.width/2+1.75);return <CuboidCollider key={`${i}-${side}`} position={[s.position[0]+Math.cos(s.yaw)*offset,s.position[1]+.6+Math.sin(s.bank)*offset,s.position[2]-Math.sin(s.yaw)*offset]} rotation={[0,s.yaw,0]} args={[.28,.6,segment*.58]}/>;}))}
  </RigidBody>;
}
function RoadFurniture({ runtime }: {runtime:TrackRuntime}) {
  const ref=useRef<InstancedMesh>(null),curbs=useRef<InstancedMesh>(null),stripes=useRef<InstancedMesh>(null);
  useEffect(()=> {
    const o=new Object3D(),white=new Color("#e8e6d6"),red=new Color(runtime.definition.accent);
    for(let i=0;i<300;i++) {
      const s=runtime.samples[i*4];o.position.set(s.position[0],s.position[1]+.025,s.position[2]);o.rotation.set(-Math.atan2(s.tangent[1],Math.hypot(s.tangent[0],s.tangent[2])),s.yaw,s.bank,"YXZ");o.scale.set(.17,.025,5);o.updateMatrix();ref.current?.setMatrixAt(i,o.matrix);
      for(let side=0;side<2;side++) {
        const k=(side?1:-1)*(runtime.definition.width/2+.45);
        o.position.set(s.position[0]+Math.cos(s.yaw)*k,s.position[1]+.02+Math.sin(s.bank)*k,s.position[2]-Math.sin(s.yaw)*k);o.scale.set(.35,.12,runtime.length/300+.15);o.updateMatrix();curbs.current?.setMatrixAt(i*2+side,o.matrix);curbs.current?.setColorAt(i*2+side,i%2?white:red);
      }
      for(let lane=-2;lane<=2;lane++){
        const offset=lane*runtime.definition.width/6;o.position.set(s.position[0]+Math.cos(s.yaw)*offset,s.position[1]+.044+Math.sin(s.bank)*offset,s.position[2]-Math.sin(s.yaw)*offset);o.rotation.set(-Math.atan2(s.tangent[1],Math.hypot(s.tangent[0],s.tangent[2])),s.yaw,s.bank,"YXZ");o.scale.set(lane===0?.11:.08,.018,5.5);o.updateMatrix();stripes.current?.setMatrixAt(i*5+lane+2,o.matrix);
      }
    }
    for(const mesh of [ref.current,curbs.current,stripes.current]) {
      if(!mesh)continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  },[runtime]);
  return <><instancedMesh ref={stripes} args={[undefined,undefined,1500]}><boxGeometry/><meshStandardMaterial color="#d7dce0" emissive="#586d7d" emissiveIntensity={.08} roughness={.75}/></instancedMesh><instancedMesh ref={curbs} args={[undefined,undefined,600]} receiveShadow><boxGeometry/><meshStandardMaterial roughness={.85}/></instancedMesh></>;
}

function CityEnvironment({runtime}:{runtime:TrackRuntime}){
  const plans=useMemo(()=>cityLayout(runtime),[runtime]);
  const towers=plans.accepted,debug=useGame(s=>s.sceneryDebug);
  return <>
    <MetropolitanCity runtime={runtime}/>
    {debug&&towers.map((tower,i)=><group key={`placement-${i}`}><mesh position={[tower.position[0],tower.placement.groundY+.03,tower.position[2]]}><sphereGeometry args={[.5,6,6]}/><meshBasicMaterial color="#42ff88"/></mesh><mesh position={[tower.position[0],tower.placement.groundY+tower.size[1]*.5,tower.position[2]]} rotation={[0,tower.yaw,0]}><boxGeometry args={tower.size}/><meshBasicMaterial color="#42ff88" wireframe transparent opacity={.28}/></mesh></group>)}
    {debug&&plans.rejected.map((p,i)=><mesh key={`rejected-placement-${i}`} position={[p.position[0],p.groundY+.2,p.position[2]]}><sphereGeometry args={[.65,8,6]}/><meshBasicMaterial color="#ff304b"/></mesh>)}
    <RigidBody type="fixed" colliders={false}>{towers.map((tower,i)=><CuboidCollider key={i} position={[tower.position[0],tower.position[1]+tower.size[1]*.5,tower.position[2]]} rotation={[0,tower.yaw,0]} args={[tower.size[0]*.5,tower.size[1]*.5,tower.size[2]*.5]}/>)}</RigidBody>
  </>;
}
function CityRoadSupports({runtime}:{runtime:TrackRuntime}){
  const concrete=useSurface("concrete_floor_02",[1,4]);
  const ref=useRef<InstancedMesh>(null),debug=useGame(s=>s.trackDebug),supports=useMemo(()=>runtime.samples.filter((s,i)=>i%18===0&&s.position[1]>2.6).flatMap(s=>[-1,1].map(side=>{const offset=side*(runtime.definition.width*.5-1),height=Math.max(.2,s.position[1]+.15);return {position:[s.position[0]+Math.cos(s.yaw)*offset,height*.5-.15,s.position[2]-Math.sin(s.yaw)*offset] as [number,number,number],height,yaw:s.yaw};})),[runtime]);
  useLayoutEffect(()=>{const o=new Object3D();supports.forEach((s,i)=>{o.position.set(...s.position);o.rotation.set(0,s.yaw,0);o.scale.set(1.5,s.height,1.5);o.updateMatrix();ref.current?.setMatrixAt(i,o.matrix);});if(ref.current)ref.current.instanceMatrix.needsUpdate=true;},[supports]);
  return <><instancedMesh ref={ref} args={[undefined,undefined,supports.length]} receiveShadow castShadow><boxGeometry/><meshStandardMaterial {...concrete} normalScale={[.25,.25]} color="#a3a69d" roughness={.94}/></instancedMesh><RigidBody type="fixed" colliders={false}>{supports.map((s,i)=><CuboidCollider key={i} position={s.position} rotation={[0,s.yaw,0]} args={[.75,s.height*.5,.75]}/>)}</RigidBody>{debug&&supports.map((s,i)=><mesh key={`support-ground-${i}`} position={[s.position[0],-.07,s.position[2]]}><sphereGeometry args={[.42,6,6]}/><meshBasicMaterial color="#66ff8d"/></mesh>)}</>;
}
function ScenicTerrain({runtime}:{runtime:TrackRuntime}){
  const theme=runtime.definition.theme as "coast"|"mountain";
  const geometry=useMemo(()=>terrainRibbon(runtime),[runtime]);
  const surface=useMemo(()=>{
    const mesh=visibleTerrain(geometry),p=mesh.getAttribute("position"),colors=new Float32Array(p.count*3);
    // Broad world-space soil variation; position/index buffers remain identical.
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),variation=Math.sin(x*.013+Math.sin(z*.009))*.045+Math.sin(z*.037+x*.021)*.025;colors[i*3]=.93+variation;colors[i*3+1]=.95+variation*.8;colors[i*3+2]=.9+variation*.65;}
    mesh.setAttribute("color",new Float32BufferAttribute(colors,3));return mesh;
  },[geometry]);
  const scan=useSurface(theme==="mountain"?"forest_ground_04":"rocky_terrain_02",[3,3]);
  useEffect(()=>()=>surface.dispose(),[surface]);
  const quality=useGame(s=>s.quality);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <><RigidBody type="fixed" colliders={false}><Collider geometry={geometry} friction={.72}/></RigidBody><mesh geometry={surface} receiveShadow><meshStandardMaterial {...scan} vertexColors normalMap={quality==="low"?undefined:scan.normalMap} normalScale={[.45,.45]} color={theme==="coast"?"#d0c8ad":"#c2c9b1"} roughness={1} side={DoubleSide}/></mesh></>;
}
function EnvironmentInstances({runtime}:{runtime:TrackRuntime}) {

  const theme=runtime.definition.theme,quality=useGame(s=>s.quality),debug=useGame(s=>s.sceneryDebug);
  const frond=useMemo(()=>palmFrondGeometry(),[]);
  useEffect(()=>()=>frond.dispose(),[frond]);
  const candidates=useMemo(()=>planEnvironmentScenery(runtime,quality),[runtime,quality]);
  const placements=useMemo(()=>candidates.filter(p=>p.valid),[candidates]);
  useEffect(()=>{if(process.env.NODE_ENV!=="production")for(const p of candidates)if(!p.valid)console.warn(`[scenery] rejected ${p.kind} placement at sample ${p.sampleIndex}: ${p.reason}`);},[candidates]);
  const treesOnly=useMemo(()=>placements.filter(p=>p.kind==="tree"),[placements]),palms=useMemo(()=>placements.filter(p=>p.kind==="palm"),[placements]),rocksOnly=useMemo(()=>placements.filter(p=>p.kind==="rock"),[placements]);
  const palmArt=useMemo(()=>({trunk:new CylinderGeometry(.5,.7,1,7),bark:new MeshStandardMaterial({color:"#765b3d",roughness:.94}),leaf:new MeshStandardMaterial({color:"#3e795c",side:DoubleSide,roughness:.9})}),[]);
  useEffect(()=>()=>{palmArt.trunk.dispose();palmArt.bark.dispose();palmArt.leaf.dispose();},[palmArt]);
  const palmItems=useMemo(()=>({trunks:palms.map(p=>({position:[p.position[0],p.groundY+p.height*.5,p.position[2]] as [number,number,number],yaw:p.yaw,scale:[.42,p.height,.42] as [number,number,number]})),leaves:palms.flatMap(p=>Array.from({length:PALM_FRONDS},(_,f)=>({position:[p.position[0],p.groundY+p.height*.98,p.position[2]] as [number,number,number],yaw:f*Math.PI*2/PALM_FRONDS+p.sampleIndex*.21,scale:[3.3,2,3.3] as [number,number,number]})))}),[palms]);
  if(theme==="city")return <CityEnvironment runtime={runtime}/>;
  return <>
    <GroundCover runtime={runtime}/>
    {palms.length>0&&<AssetInstances asset="island_tree_01" items={palms.filter((_,i)=>i%3===0).map(p=>({position:[p.position[0],p.groundY-.05,p.position[2]],scale:[7,8,7],yaw:p.yaw}))} distance={quality==="low"?150:280}/>}
    {treesOnly.length>0&&<AssetInstances asset="fir_sapling_medium" items={treesOnly.map(p=>({position:[p.position[0],p.groundY-.08,p.position[2]],scale:[6,p.height,6],yaw:p.yaw}))} distance={quality==="low"?150:290}/>}
    {palms.length>0&&<><VisibleInstances geometry={palmArt.trunk} material={palmArt.bark} items={palmItems.trunks} distance={quality==="low"?180:430} shadow={quality==="high"}/><VisibleInstances geometry={frond} material={palmArt.leaf} items={palmItems.leaves} distance={quality==="low"?180:430} shadow={quality==="high"}/></>}
    {rocksOnly.length>0&&<AssetInstances asset="rock_moss_set_01" items={rocksOnly.map(p=>({position:[p.position[0],p.groundY-.15,p.position[2]],scale:[p.footprintRadius*2,p.height,p.footprintRadius*2],yaw:p.yaw}))} distance={quality==="low"?220:450}/>}
    {debug&&candidates.map((p,i)=><group key={`scenery-debug-${i}`}><mesh position={[p.position[0],p.groundY+.12,p.position[2]]}><sphereGeometry args={[.42,8,6]}/><meshBasicMaterial color={p.valid?"#42ff88":"#ff304b"}/></mesh>{p.valid&&<mesh position={[p.position[0],p.groundY+p.height*.5,p.position[2]]}><boxGeometry args={[p.footprintRadius*2,p.height,p.footprintRadius*2]}/><meshBasicMaterial color="#42ff88" wireframe transparent opacity={.32}/></mesh>}</group>)}
    <ScenicRockCuts runtime={runtime}/>
    <DistantLandscape mountain={theme==="mountain"}/>
  </>;
}

function Landmarks({runtime}:{runtime:TrackRuntime}) {
  const paving=useSurface("concrete_floor_02",[160,160]);
  const start=runtime.samples[0], width=runtime.definition.width;
  const banner=useMemo(()=>raceGateTexture(runtime.definition.name),[runtime]);
  useEffect(()=>()=>banner.dispose(),[banner]);
  return <>
    <group position={start.position} rotation={[0,start.yaw,0]}>
      {[-1,1].map(side=>{const offset=side*(width/2+2),bottom=Math.sin(start.bank)*offset-1.8*2/25,height=8-bottom;return <mesh key={side} position={[offset,bottom+height/2,0]} castShadow><boxGeometry args={[.6,height,.6]}/><meshStandardMaterial color="#253644"/></mesh>;})}
      <mesh position={[0,8,0]}><boxGeometry args={[width+5,1.2,1]}/><meshStandardMaterial map={banner} roughness={.65} metalness={.1}/></mesh>
      {Array.from({length:Math.floor(width)*2},(_,i)=><mesh key={i} position={[-width/2+(i%Math.floor(width))+.5,.02,Math.floor(i/Math.floor(width))-.5]}><boxGeometry args={[1,.04,1]}/><meshStandardMaterial color={(i+Math.floor(i/Math.floor(width)))%2?"#eeeedd":"#18232c"}/></mesh>)}
    </group>
    {/* Covered gallery follows the actual road tangent. Its clear width leaves every lane open. */}
    {Array.from({length:16},(_,i)=>{
      const s=runtime.samples[350+i*3];return <group key={i} position={s.position} rotation={[0,s.yaw,0]}>
        {[-1,1].map(side=>{const offset=side*(width/2+3),bottom=Math.sin(s.bank)*offset-1.8*3/25,height=10-bottom;return <mesh key={side} position={[offset,bottom+height/2,0]} castShadow><boxGeometry args={[1,height,1]}/><meshStandardMaterial color="#727c81"/></mesh>;})}
      <mesh position={[0,10,0]} castShadow receiveShadow><boxGeometry args={[width+7,1,14]}/><meshStandardMaterial color={runtime.definition.theme==="desert"?"#986f50":"#707e86"}/></mesh>
        {i%3===0&&<mesh position={[0,9.45,0]}><boxGeometry args={[8,.08,.5]}/><meshBasicMaterial color="#fff1c8"/></mesh>}
      </group>;
    })}
    {runtime.definition.theme!=="coast"&&<mesh position={[0,-.15,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[2600,2600]}/><meshStandardMaterial {...paving} color={runtime.definition.theme==="city"?"#c5bda8":runtime.definition.ground} roughness={1}/></mesh>}
    {runtime.definition.theme==="coast"&&<OceanSurface/>}
  </>;
}

export function BuiltInTrack({id}:{id:string}) {
  const runtime=useMemo(()=>buildTrack(id),[id]);
  const quality=useGame(s=>s.quality);
  const debug=useGame(s=>s.trackDebug);
  const geometries=useMemo(()=>{
    const w=runtime.definition.width/2;
    return {road:ribbon(runtime,-w,w),left:ribbon(runtime,-w-25,-w,1.8),right:ribbon(runtime,w,w+25,1.8),barriers:barrierGeometry(runtime)};
  },[runtime]);
  const asphalt=useSurface("asphalt_02",[runtime.definition.width/6,5],quality==="low"?2:8);
  const concrete=useSurface("concrete_floor_02",[5,8]);
  const shoulder=useSurface(runtime.definition.theme==="mountain"?"forest_ground_04":"coast_sand_01",[3,2.5]);




  useEffect(()=>()=>{Object.values(geometries).forEach(g=>g.dispose());},[geometries]);
  return <>
    <RigidBody type="fixed" colliders={false}>
      <Collider geometry={geometries.road}/><Collider geometry={geometries.left} friction={.6}/><Collider geometry={geometries.right} friction={.6}/><Collider geometry={geometries.barriers} friction={.4}/>
    </RigidBody>
    <RoadBoundaryColliders runtime={runtime}/>
    <mesh geometry={geometries.road} receiveShadow><meshStandardMaterial {...asphalt} normalMap={quality==="low"?undefined:asphalt.normalMap} normalScale={[.3,.3]} color="#bfc0b9" roughness={.97} metalness={0} side={DoubleSide}/></mesh>
    {[geometries.left,geometries.right].map((g,i)=><mesh key={i} geometry={g} receiveShadow><meshStandardMaterial {...(runtime.definition.theme==="city"?concrete:shoulder)} normalMap={quality==="low"?undefined:runtime.definition.theme==="city"?concrete.normalMap:shoulder.normalMap} normalScale={[.35,.35]} color={runtime.definition.theme==="city"?"#a4a596":"#d4cdb0"} roughness={1} side={DoubleSide}/></mesh>)}
    <RoadBarriers runtime={runtime}/>
    <RoadFurniture runtime={runtime}/><TracksideDetails runtime={runtime}/><EnvironmentInstances runtime={runtime}/>{runtime.definition.theme==="city"?<CityRoadSupports runtime={runtime}/>:<><ScenicTerrain runtime={runtime}/><TerrainCliffs runtime={runtime}/></>}<Landmarks runtime={runtime}/><TunnelArchitecture runtime={runtime}/>{debug&&<TrackDebug runtime={runtime} road={geometries.road} barriers={geometries.barriers}/>}
  </>;
}

/** Append ?trackDebug=1 in development to inspect exactly the shared route data. */
function TrackDebug({runtime,road,barriers}:{runtime:TrackRuntime;road:Geometry;barriers:Geometry}){
  const centerline=useMemo(()=>runtime.samples.filter((_,i)=>i%4===0).map(s=>s.position),[runtime]);
  return <>
    <mesh geometry={road}><meshBasicMaterial color="#28f4ff" wireframe transparent opacity={.28} depthWrite={false} side={DoubleSide}/></mesh>
    <mesh geometry={barriers}><meshBasicMaterial color="#ff4d32" wireframe transparent opacity={.65} depthWrite={false} side={DoubleSide}/></mesh>
    <Line points={centerline} color="#f7ff36" lineWidth={2}/>
    {runtime.layout.checkpoints.map((gate,i)=>{const yaw=Math.atan2(gate.normal[0],gate.normal[2]);return <group key={gate.id} position={gate.center} rotation={[0,yaw,0]}><mesh><boxGeometry args={[gate.halfWidth*2,.12,.2]}/><meshBasicMaterial color={i===0?"#ff5e47":"#42f2ff"} transparent opacity={.75}/></mesh><mesh position={[-gate.halfWidth,gate.height/2,0]}><boxGeometry args={[.14,gate.height,.14]}/><meshBasicMaterial color="#ff5e47"/></mesh><mesh position={[gate.halfWidth,gate.height/2,0]}><boxGeometry args={[.14,gate.height,.14]}/><meshBasicMaterial color="#ff5e47"/></mesh></group>;})}
    {runtime.layout.startGrid.map((grid,i)=><mesh key={i} position={[grid.position[0],grid.position[1]+.5,grid.position[2]]} rotation={[0,grid.yaw,0]}><boxGeometry args={[1.9,1,4.4]}/><meshBasicMaterial color="#fff339" wireframe/></mesh>)}
  </>;
}
