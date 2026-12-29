import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { Line } from "@react-three/drei";
import { BoxGeometry, Color, CylinderGeometry, DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D, type BufferGeometry as Geometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildTrack, type TrackRuntime } from "@/lib/content/tracks";
import { ribbon, barrierGeometry, terrainRibbon } from "@/lib/content/geometry";
import { useGame } from "@/lib/game/store";
import { asphaltTexture,cityFacadeTexture,terrainTexture } from "@/lib/content/textures";
import { placeScenery,type SceneryPlacement } from "@/lib/content/scenery";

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
      const s=runtime.samples[i*4];o.position.set(s.position[0],s.position[1]+.025,s.position[2]);o.rotation.set(0,s.yaw,s.bank);o.scale.set(.17,.025,5);o.updateMatrix();ref.current?.setMatrixAt(i,o.matrix);
      for(let side=0;side<2;side++) {
        const k=(side?1:-1)*(runtime.definition.width/2+.45);
        o.position.set(s.position[0]+Math.cos(s.yaw)*k,s.position[1]+.08+Math.sin(s.bank)*k,s.position[2]-Math.sin(s.yaw)*k);o.scale.set(.8,.12,runtime.length/300+.15);o.updateMatrix();curbs.current?.setMatrixAt(i*2+side,o.matrix);curbs.current?.setColorAt(i*2+side,i%2?white:red);
      }
      for(let lane=-1;lane<=1;lane++){
        const offset=lane*3.7;o.position.set(s.position[0]+Math.cos(s.yaw)*offset,s.position[1]+.044+Math.sin(s.bank)*offset,s.position[2]-Math.sin(s.yaw)*offset);o.rotation.set(0,s.yaw,0);o.scale.set(lane===0?.11:.08,.018,5.5);o.updateMatrix();stripes.current?.setMatrixAt(i*3+lane+1,o.matrix);
      }
    }
    if(ref.current)ref.current.instanceMatrix.needsUpdate=true;
    if(curbs.current){curbs.current.instanceMatrix.needsUpdate=true;if(curbs.current.instanceColor)curbs.current.instanceColor.needsUpdate=true;}
  },[runtime]);
  return <><instancedMesh ref={ref} args={[undefined,undefined,300]}><boxGeometry/><meshStandardMaterial color="#dce6e9" emissive="#91b5bf" emissiveIntensity={.08} roughness={.8}/></instancedMesh><instancedMesh ref={stripes} args={[undefined,undefined,900]}><boxGeometry/><meshStandardMaterial color="#d7dce0" emissive="#586d7d" emissiveIntensity={.08} roughness={.75}/></instancedMesh><instancedMesh ref={curbs} args={[undefined,undefined,600]} receiveShadow><boxGeometry/><meshStandardMaterial roughness={.85}/></instancedMesh></>;
}

function towerGeometry(style:number):Geometry {
  const parts:Geometry[]=[];
  const box=(w:number,h:number,d:number,x=0,y=0,z=0)=>{const g=new BoxGeometry(w,h,d);g.translate(x,y+h/2,z);parts.push(g);};
  const cylinder=(radius:number,h:number,segments:number,x=0,y=0,z=0)=>{const g=new CylinderGeometry(radius*.82,radius,h,segments,1);g.translate(x,y+h/2,z);parts.push(g);};
  if(style===0){box(.92,.78,.72);box(1,.08,.8,0,.78);box(.64,.12,.64,0,.86);}
  if(style===1){box(1,.68,.76);box(.78,.25,.64,.08,.68);box(.5,.12,.5,.08,.93);}
  if(style===2){box(.88,.18,.78,0,0);cylinder(.43,.82,8,0,.18);cylinder(.27,.15,8,0,1);}
  if(style===3){box(.56,.92,.55,-.16,0);box(.48,.7,.58,.28,.1);box(1.1,.12,.72,0,.88);}
  if(style===4){box(1,.62,.82);box(.68,.26,.56,0,.62);box(.5,.08,.42,0,.88);cylinder(.04,.15,5,0,.96);}
  if(style===5){box(1,.72,.64);box(.86,.12,.74,0,.72);box(.7,.16,.6,0,.84);}
  const result=mergeGeometries(parts,false)??new BoxGeometry(1,1,1);for(const part of parts)part.dispose();result.computeVertexNormals();return result;
}
interface Tower { position:[number,number,number]; size:[number,number,number]; yaw:number; color:Color; style:number; placement:SceneryPlacement }
function CityEnvironment({runtime}:{runtime:TrackRuntime}){
  const quality=useGame(s=>s.quality),count=quality==="high"?250:quality==="medium"?155:80;
  const plans=useMemo(()=>{const accepted:Tower[]=[],rejected:SceneryPlacement[]=[];for(let i=0;i<count;i++){
    const sampleIndex=Math.floor(i/count*runtime.samples.length),side=i%2?1:-1,noise=(n:number)=>(Math.sin(i*12.9898+n*78.233)*43758.5453)%1;
    const h=38+Math.abs(noise(2))*94,w=12+Math.abs(noise(3))*13,d=10+Math.abs(noise(4))*12,footprint=Math.hypot(w+2,d+2)*.5;
    const lateral=side*(runtime.definition.width*.5+30+footprint+8+Math.abs(noise(1))*24),placement=placeScenery(runtime,"building",sampleIndex,lateral,footprint,h);
    if(!placement.valid){rejected.push(placement);if(process.env.NODE_ENV!=="production")console.warn(`[scenery] rejected city building ${i}: ${placement.reason}`);continue;}
    accepted.push({position:placement.position,size:[w,h,d],yaw:placement.yaw+noise(5)*.22,color:new Color().setHSL(.56+Math.abs(noise(6))*.05,.1,.48+Math.abs(noise(7))*.12),style:i%6,placement});
  }return {accepted,rejected};},[count,runtime]);
  const towers=plans.accepted;
  const grouped=useMemo(()=>Array.from({length:6},(_,style)=>towers.filter(t=>t.style===style)),[towers]);
  const geometries=useMemo(()=>Array.from({length:6},(_,style)=>towerGeometry(style)),[]);
  const art=useMemo(()=>{const facade=cityFacadeTexture();return {facade,material:new MeshStandardMaterial({color:"#fff",map:facade,emissiveMap:facade,emissive:"#a5b7ba",emissiveIntensity:.24,metalness:.2,roughness:.64})};},[]);
  const meshes=useRef<(InstancedMesh|null)[]>([]),foundations=useRef<InstancedMesh>(null),dummy=useMemo(()=>new Object3D(),[]),debug=useGame(s=>s.sceneryDebug);
  useLayoutEffect(()=>{grouped.forEach((items,style)=>{const mesh=meshes.current[style];if(!mesh)return;items.forEach((tower,i)=>{dummy.position.set(...tower.position);dummy.rotation.set(0,tower.yaw,0);dummy.scale.set(...tower.size);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,tower.color);});mesh.count=items.length;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();});towers.forEach((tower,i)=>{dummy.position.set(tower.position[0],tower.placement.groundY+.07,tower.position[2]);dummy.rotation.set(0,tower.yaw,0);dummy.scale.set(tower.size[0]+2,.44,tower.size[2]+2);dummy.updateMatrix();foundations.current?.setMatrixAt(i,dummy.matrix);});if(foundations.current)foundations.current.instanceMatrix.needsUpdate=true;},[grouped,towers,dummy]);
  useEffect(()=>()=>{for(const geometry of geometries)geometry.dispose();art.material.dispose();art.facade.dispose();},[geometries,art]);
  return <>
    {grouped.map((items,style)=><instancedMesh key={style} ref={node=>{meshes.current[style]=node;}} args={[geometries[style],art.material,items.length]} castShadow receiveShadow frustumCulled={false}/>) }
    <instancedMesh ref={foundations} args={[undefined,undefined,towers.length]} receiveShadow castShadow><boxGeometry/><meshStandardMaterial color="#25303a" roughness={.83}/></instancedMesh>
    {debug&&towers.map((tower,i)=><group key={`placement-${i}`}><mesh position={[tower.position[0],tower.placement.groundY+.03,tower.position[2]]}><sphereGeometry args={[.5,6,6]}/><meshBasicMaterial color="#42ff88"/></mesh><mesh position={[tower.position[0],tower.placement.groundY+tower.size[1]*.5,tower.position[2]]} rotation={[0,tower.yaw,0]}><boxGeometry args={tower.size}/><meshBasicMaterial color="#42ff88" wireframe transparent opacity={.28}/></mesh></group>)}
    {debug&&plans.rejected.map((p,i)=><mesh key={`rejected-placement-${i}`} position={[p.position[0],p.groundY+.2,p.position[2]]}><sphereGeometry args={[.65,8,6]}/><meshBasicMaterial color="#ff304b"/></mesh>)}
    <RigidBody type="fixed" colliders={false}>{towers.map((tower,i)=><CuboidCollider key={i} position={[tower.position[0],tower.position[1]+tower.size[1]*.5,tower.position[2]]} rotation={[0,tower.yaw,0]} args={[tower.size[0]*.5,tower.size[1]*.5,tower.size[2]*.5]}/>)}</RigidBody>
  </>;
}
function CityRoadSupports({runtime}:{runtime:TrackRuntime}){
  const ref=useRef<InstancedMesh>(null),debug=useGame(s=>s.trackDebug),supports=useMemo(()=>runtime.samples.filter((s,i)=>i%18===0&&s.position[1]>2.6).flatMap(s=>[-1,1].map(side=>{const offset=side*(runtime.definition.width*.5-1),height=Math.max(.2,s.position[1]+.15);return {position:[s.position[0]+Math.cos(s.yaw)*offset,height*.5-.15,s.position[2]-Math.sin(s.yaw)*offset] as [number,number,number],height,yaw:s.yaw};})),[runtime]);
  useLayoutEffect(()=>{const o=new Object3D();supports.forEach((s,i)=>{o.position.set(...s.position);o.rotation.set(0,s.yaw,0);o.scale.set(1.5,s.height,1.5);o.updateMatrix();ref.current?.setMatrixAt(i,o.matrix);});if(ref.current)ref.current.instanceMatrix.needsUpdate=true;},[supports]);
  return <><instancedMesh ref={ref} args={[undefined,undefined,supports.length]} receiveShadow castShadow><boxGeometry/><meshStandardMaterial color="#333d45" roughness={.9}/></instancedMesh><RigidBody type="fixed" colliders={false}>{supports.map((s,i)=><CuboidCollider key={i} position={s.position} rotation={[0,s.yaw,0]} args={[.75,s.height*.5,.75]}/>)}</RigidBody>{debug&&supports.map((s,i)=><mesh key={`support-ground-${i}`} position={[s.position[0],-.07,s.position[2]]}><sphereGeometry args={[.42,6,6]}/><meshBasicMaterial color="#66ff8d"/></mesh>)}</>;
}
function ScenicTerrain({runtime}:{runtime:TrackRuntime}){
  const theme=runtime.definition.theme as "coast"|"mountain";
  const geometry=useMemo(()=>terrainRibbon(runtime),[runtime]),texture=useMemo(()=>terrainTexture(theme),[theme]);
  useEffect(()=>()=>{geometry.dispose();texture.dispose();},[geometry,texture]);
  return <><RigidBody type="fixed" colliders={false}><Collider geometry={geometry} friction={.72}/></RigidBody><mesh geometry={geometry} receiveShadow castShadow><meshStandardMaterial map={texture} color={theme==="coast"?"#a3a58c":"#9a9f88"} roughness={.96} side={DoubleSide}/></mesh>{theme==="coast"&&<mesh position={[0,-84,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[5200,5200]}/><meshStandardMaterial color="#397f8e" metalness={.22} roughness={.34}/></mesh>}</>;
}
function EnvironmentInstances({runtime}:{runtime:TrackRuntime}) {
  const trees=useRef<InstancedMesh>(null),trunks=useRef<InstancedMesh>(null),rocks=useRef<InstancedMesh>(null),leaves=useRef<InstancedMesh>(null);
  const theme=runtime.definition.theme,quality=useGame(s=>s.quality),debug=useGame(s=>s.sceneryDebug);
  const count=quality==="high"?250:quality==="medium"?155:80;
  const candidates=useMemo(()=>Array.from({length:count},(_,i)=>{
    const index=Math.floor(i/count*runtime.samples.length),side=i%2?1:-1,kind=i%7===0?"rock":theme==="coast"?"palm":"tree";
    const radius=kind==="rock"?5.4:kind==="palm"?4.5:3.6,height=kind==="rock"?2.1:kind==="palm"?12+(i%4):9+(i%5)*1.3;
    const lateral=side*(runtime.definition.width*.5+39+(i%5)*8);
    return placeScenery(runtime,kind,index,lateral,radius,height);
  }),[runtime,count,theme]);
  const placements=useMemo(()=>candidates.filter(p=>p.valid),[candidates]);
  useEffect(()=>{if(process.env.NODE_ENV!=="production")for(const p of candidates)if(!p.valid)console.warn(`[scenery] rejected ${p.kind} placement at sample ${p.sampleIndex}: ${p.reason}`);},[candidates]);
  const treesOnly=useMemo(()=>placements.filter(p=>p.kind==="tree"),[placements]),palms=useMemo(()=>placements.filter(p=>p.kind==="palm"),[placements]),rocksOnly=useMemo(()=>placements.filter(p=>p.kind==="rock"),[placements]);
  useLayoutEffect(()=>{
    const o=new Object3D();
    treesOnly.forEach((p,i)=>{o.position.set(p.position[0],p.groundY+p.height*.42,p.position[2]);o.rotation.set(0,p.yaw,0);o.scale.set(3.4,p.height*.84,3.4);o.updateMatrix();trees.current?.setMatrixAt(i,o.matrix);});
    palms.forEach((p,i)=>{o.position.set(p.position[0],p.groundY+p.height*.5,p.position[2]);o.rotation.set(0,p.yaw,0);o.scale.set(.42,p.height,.42);o.updateMatrix();trunks.current?.setMatrixAt(i,o.matrix);for(let f=0;f<6;f++){const a=f*Math.PI/3+p.sampleIndex*.21;o.position.set(p.position[0]+Math.cos(a)*.9,p.groundY+p.height*.88,p.position[2]+Math.sin(a)*.9);o.rotation.set(.52,a,.14);o.scale.set(3.3,.2,.55);o.updateMatrix();leaves.current?.setMatrixAt(i*6+f,o.matrix);}});
    rocksOnly.forEach((p,i)=>{o.position.set(p.position[0],p.groundY+p.height*.43,p.position[2]);o.rotation.set(.08,p.sampleIndex*.73,.03);o.scale.set(p.footprintRadius,p.height*.86,p.footprintRadius);o.updateMatrix();rocks.current?.setMatrixAt(i,o.matrix);});
    for(const [ref,n] of [[trees,treesOnly.length],[trunks,palms.length],[leaves,palms.length*6],[rocks,rocksOnly.length]] as const){if(ref.current){ref.current.count=n;ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();}}
  },[placements,treesOnly,palms,rocksOnly]);
  if(theme==="city")return <CityEnvironment runtime={runtime}/>;
  return <>
    {treesOnly.length>0&&<instancedMesh ref={trees} args={[undefined,undefined,treesOnly.length]} castShadow><coneGeometry args={[1,1,8]}/><meshStandardMaterial color="#335f4d" roughness={.95}/></instancedMesh>}
    {palms.length>0&&<><instancedMesh ref={trunks} args={[undefined,undefined,palms.length]} castShadow><cylinderGeometry args={[.5,.7,1,7]}/><meshStandardMaterial color="#765b3d" roughness={.94}/></instancedMesh><instancedMesh ref={leaves} args={[undefined,undefined,palms.length*6]} castShadow><coneGeometry args={[1,1,4]}/><meshStandardMaterial color="#3e795c" side={DoubleSide} roughness={.9}/></instancedMesh></>}
    {rocksOnly.length>0&&<instancedMesh ref={rocks} args={[undefined,undefined,rocksOnly.length]} castShadow><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#777d78" flatShading roughness={.95}/></instancedMesh>}
    {debug&&candidates.map((p,i)=><group key={`scenery-debug-${i}`}><mesh position={[p.position[0],p.groundY+.12,p.position[2]]}><sphereGeometry args={[.42,8,6]}/><meshBasicMaterial color={p.valid?"#42ff88":"#ff304b"}/></mesh>{p.valid&&<mesh position={[p.position[0],p.groundY+p.height*.5,p.position[2]]}><boxGeometry args={[p.footprintRadius*2,p.height,p.footprintRadius*2]}/><meshBasicMaterial color="#42ff88" wireframe transparent opacity={.32}/></mesh>}</group>)}
    {Array.from({length:24},(_,i)=>{const a=i*Math.PI*2/24,r=1800,h=theme==="alpine"?240:theme==="mountain"?240:theme==="desert"?160:70;return <mesh key={i} position={[Math.cos(a)*r,h*.3-50,Math.sin(a)*r]} scale={[280,h+(i%4)*35,220]} rotation={[0,i,0]}><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color={runtime.definition.ground} flatShading roughness={1}/></mesh>;})}
  </>;
}

function Landmarks({runtime}:{runtime:TrackRuntime}) {
  const start=runtime.samples[0], width=runtime.definition.width;
  return <>
    <group position={start.position} rotation={[0,start.yaw,0]}>
      {[-1,1].map(side=><mesh key={side} position={[side*(width/2+2),4,0]} castShadow><boxGeometry args={[.6,8,.6]}/><meshStandardMaterial color="#253644"/></mesh>)}
      <mesh position={[0,8,0]}><boxGeometry args={[width+5,1.2,1]}/><meshStandardMaterial color="#1d2c39" emissive={runtime.definition.accent} emissiveIntensity={.3}/></mesh>
      {Array.from({length:Math.floor(width)*2},(_,i)=><mesh key={i} position={[-width/2+(i%Math.floor(width))+.5,.02,Math.floor(i/Math.floor(width))-.5]}><boxGeometry args={[1,.04,1]}/><meshStandardMaterial color={(i+Math.floor(i/Math.floor(width)))%2?"#eeeedd":"#18232c"}/></mesh>)}
    </group>
    {/* Covered gallery follows the actual road tangent. Its clear width leaves every lane open. */}
    {Array.from({length:16},(_,i)=>{
      const s=runtime.samples[350+i*3];return <group key={i} position={s.position} rotation={[0,s.yaw,0]}>
        {[-1,1].map(side=><mesh key={side} position={[side*(width/2+3),5,0]}><boxGeometry args={[1,10,1]}/><meshStandardMaterial color="#727c81"/></mesh>)}
        <mesh position={[0,10,0]}><boxGeometry args={[width+7,1,14]}/><meshStandardMaterial color={runtime.definition.theme==="desert"?"#986f50":"#707e86"}/></mesh>
        {i%3===0&&<mesh position={[0,9.45,0]}><boxGeometry args={[8,.08,.5]}/><meshBasicMaterial color="#fff1c8"/></mesh>}
      </group>;
    })}
    <mesh position={[0,-.15,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[2600,2600]}/><meshStandardMaterial color={runtime.definition.ground} roughness={1}/></mesh>
    {runtime.definition.theme==="coast"&&<mesh position={[-1200,0,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[1800,6500]}/><meshStandardMaterial color="#277f9f" metalness={.45} roughness={.23}/></mesh>}
  </>;
}

export function BuiltInTrack({id}:{id:string}) {
  const runtime=useMemo(()=>buildTrack(id),[id]);
  const debug=useGame(s=>s.trackDebug);
  const geometries=useMemo(()=>{
    const w=runtime.definition.width/2;
    return {road:ribbon(runtime,-w,w),left:ribbon(runtime,-w-25,-w,1.8),right:ribbon(runtime,w,w+25,1.8),barriers:barrierGeometry(runtime)};
  },[runtime]);
  const asphalt=useMemo(()=>asphaltTexture(),[]);
  useEffect(()=>()=>asphalt.dispose(),[asphalt]);
  useEffect(()=>()=>{Object.values(geometries).forEach(g=>g.dispose());},[geometries]);
  return <>
    <RigidBody type="fixed" colliders={false}>
      <Collider geometry={geometries.road}/><Collider geometry={geometries.left} friction={.6}/><Collider geometry={geometries.right} friction={.6}/><Collider geometry={geometries.barriers} friction={.4}/>
    </RigidBody>
    <RoadBoundaryColliders runtime={runtime}/>
    <mesh geometry={geometries.road} receiveShadow><meshStandardMaterial map={asphalt} color={runtime.definition.theme==="city"?"#aab4bb":"#586369"} roughness={runtime.definition.theme==="city"?.58:.88} metalness={runtime.definition.theme==="city"?.1:.05} side={DoubleSide}/></mesh>
    {[geometries.left,geometries.right].map((g,i)=><mesh key={i} geometry={g} receiveShadow><meshStandardMaterial color={runtime.definition.ground} roughness={1} side={DoubleSide}/></mesh>)}
    <mesh geometry={geometries.barriers}><meshStandardMaterial color={runtime.definition.theme==="city"?"#60728a":"#c0c3b7"} roughness={.65} metalness={.3} side={DoubleSide}/></mesh>
    <RoadFurniture runtime={runtime}/><EnvironmentInstances runtime={runtime}/>{runtime.definition.theme==="city"?<CityRoadSupports runtime={runtime}/>:<ScenicTerrain runtime={runtime}/>}<Landmarks runtime={runtime}/>{debug&&<TrackDebug runtime={runtime} road={geometries.road} barriers={geometries.barriers}/>}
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
