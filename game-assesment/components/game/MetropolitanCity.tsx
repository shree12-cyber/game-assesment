import { useEffect, useMemo } from "react";
import { BoxGeometry, BufferGeometry, Color, ExtrudeGeometry, MeshStandardMaterial, Shape } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cityLayout } from "@/lib/content/city";
import type { TrackRuntime } from "@/lib/content/tracks";
import { planUrbanTrees, planCityAvenue, type SceneryInstance } from "@/lib/content/roadside";
import { useGame } from "@/lib/game/store";
import { SceneryBatch } from "./SceneryBatch";
import { AssetInstances, useSurface } from "./EnvironmentAssets";

function outline(style:number) {
  const s=new Shape(),r=style===2?.36:style===4?.18:.08;
  s.moveTo(-.5+r,-.5);s.lineTo(.5-r,-.5);s.quadraticCurveTo(.5,-.5,.5,-.5+r);s.lineTo(.5,.5-r);s.quadraticCurveTo(.5,.5,.5-r,.5);s.lineTo(-.5+r,.5);s.quadraticCurveTo(-.5,.5,-.5,.5-r);s.lineTo(-.5,-.5+r);s.quadraticCurveTo(-.5,-.5,-.5+r,-.5);
  return s;
}
function tower(style:number) {
  const pieces:BufferGeometry[]=[];
  const stages=style%3===0?3:2;
  for(let i=0;i<stages;i++){
    const h=i===0?.62:.38/(stages-1),start=i===0?0:.62+(i-1)*h,scale=1-i*.16;
    const g=new ExtrudeGeometry(outline(style),{depth:h,bevelEnabled:false,curveSegments:style===2?10:3});g.rotateX(-Math.PI/2);g.scale(scale,1,scale);g.translate(style===1?i*.055:0,start,0);pieces.push(g);
  }
  const merged=mergeGeometries(pieces,false)!;pieces.forEach(g=>g.dispose());return merged;
}

/** Architecture lives around the authoritative cityLayout. No colliders, routes or gameplay state here. */
export function MetropolitanCity({runtime}:{runtime:TrackRuntime}) {
  const buildings=useMemo(()=>cityLayout(runtime).accepted,[runtime]),quality=useGame(s=>s.quality);
  const stone=useSurface("concrete_floor_02",[3,3]),brick=useSurface("brick_wall_001",[3,3]);
  const bodies=useMemo(()=>Array.from({length:6},(_,style)=>tower(style)),[]);
  const materials=useMemo(()=>Array.from({length:6},(_,i)=>new MeshStandardMaterial({color:["#71848a","#a49f8e","#799299","#a4aba5","#627c82","#a08d79"][i],metalness:i%2?.15:.32,roughness:.38,envMapIntensity:.8})),[]);
  const box=useMemo(()=>new BoxGeometry(),[]);
  const frame=useMemo(()=>new MeshStandardMaterial({color:"#aab0a8",roughness:.72,metalness:.18}),[]);
  const geometry=useMemo(()=>{
    const bands:BufferGeometry[]=[],fins:BufferGeometry[]=[];
    const add=(parts:BufferGeometry[],b:typeof buildings[number],x:number,y:number,z:number,w:number,h:number,d:number)=>{const g=new BoxGeometry(w,h,d);g.translate(x,y,z);g.rotateY(b.yaw);g.translate(...b.position);parts.push(g);};
    for(const b of buildings){const [w,h,d]=b.size;
      // Match the rounded core outline: rectangular slabs protruded through curved facades.
      const coreHeight=h-12;
      for(let y=12.15;y<h-.2;y+=4.2){
        const t=(y-12)/coreHeight,stage=t<.62?0:b.style%3===0?(t<.81?1:2):1,shrink=1-stage*.16;
        const g=new ExtrudeGeometry(outline(b.style),{depth:.1,bevelEnabled:false,curveSegments:b.style===2?10:3});
        g.rotateX(-Math.PI/2);g.scale(w*shrink+.1,1,d*shrink+.1);g.translate(b.style===1?stage*.055*w:0,y,0);g.rotateY(b.yaw);g.translate(...b.position);bands.push(g);
      }
      // Ribs follow the actual rounded perimeter and start above the masonry podium.
      for(const p of outline(b.style).getSpacedPoints(20).slice(0,-1)){
        add(fins,b,p.x*w*1.002,12+coreHeight*.31,-p.y*d*1.002,.09,coreHeight*.62,.09);
      }
    }
    const merge=(parts:BufferGeometry[])=>{const result=mergeGeometries(parts,false)!;parts.forEach(g=>g.dispose());return result;};
    return {bands:merge(bands),fins:merge(fins)};
  },[buildings]);
  const layout=useMemo(()=>{
    const fronts:SceneryInstance[]=[],doors:SceneryInstance[]=[],cornices:SceneryInstance[]=[],plazas:SceneryInstance[]=[],podiums:SceneryInstance[]=[],roof:SceneryInstance[]=[];
    buildings.forEach((b,i)=>{
      const [w,h,d]=b.size,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
      const item=(x:number,y:number,z:number,scale:SceneryInstance["scale"],yaw=0):SceneryInstance=>({position:[b.position[0]+c*x+s*z,y,b.position[2]-s*x+c*z],scale,yaw:b.yaw+yaw});
      plazas.push(item(0,-.08,0,[w+5,.18,d+5]));podiums.push(item(0,6,0,[w-.3,12,d-.3]));
      for(const side of [-1,1]){
        const columns=Math.max(2,Math.floor(w/3.5)),step=w/columns;
        for(let col=0;col<columns;col++)for(let floor=0;floor<3;floor++){
          const panel=item(-w*.5+step*(col+.5),floor*3.8,side*(d*.5+.2),[step,3.8,.32],side<0?Math.PI:0);
          // Interior cladding in intersecting fixed city blocks is invisible and can flicker.
          const buried=buildings.some(other=>{if(other===b||panel.position[1]>=other.size[1])return false;const dx=panel.position[0]-other.position[0],dz=panel.position[2]-other.position[2],c=Math.cos(other.yaw),s=Math.sin(other.yaw);return Math.abs(c*dx-s*dz)<other.size[0]*.5-.2&&Math.abs(s*dx+c*dz)<other.size[2]*.5-.2;});
          if(!buried)(floor===0&&col===Math.floor(columns/2)?doors:fronts).push(panel);
        }
        cornices.push(item(0,11.4,side*d*.5,[w,.5,.55],side<0?Math.PI:0));
      }
      roof.push(item(0,h+.05,0,[w*.25,1.5,d*.25]));
      if(i%3===0)roof.push(item(w*.22,h+.05,-d*.2,[w*.18,.7,d*.2]));
    });
    return {fronts,doors,cornices,plazas,podiums,roof};
  },[buildings]);
  const avenue=useMemo(()=>planCityAvenue(runtime,quality),[runtime,quality]);
  const trees=useMemo(()=>[...avenue.trees,...planUrbanTrees(runtime,buildings,quality).map(p=>({position:[p.position[0],p.groundY-.05,p.position[2]] as [number,number,number],scale:[7,p.height+4,7] as [number,number,number],yaw:p.yaw}))],[runtime,buildings,quality,avenue]);
  useEffect(()=>()=>{bodies.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());box.dispose();frame.dispose();Object.values(geometry).forEach(g=>g.dispose());},[bodies,materials,box,frame,geometry]);
  return <>
    {bodies.map((g,style)=><SceneryBatch key={style} geometry={g} material={materials[style]} distance={1600} castShadow items={buildings.filter(b=>b.style===style).map(b=>({position:[b.position[0],12,b.position[2]],scale:[b.size[0],b.size[1]-12,b.size[2]],yaw:b.yaw}))}/>)}
    <mesh geometry={geometry.bands} material={frame} receiveShadow/><mesh geometry={geometry.fins} material={frame}/>
    <CityBlocks items={avenue.planters} concrete={stone}/><CityBlocks items={avenue.soil} concrete={brick}/>
    <CityBlocks items={layout.plazas} concrete={stone}/><CityBlocks items={layout.podiums} concrete={brick}/>
    <SceneryBatch items={layout.roof} geometry={box} material={frame} distance={700} castShadow/>
    <AssetInstances asset="modular_urban_apartments_facade" part="wall_window_centered_double_01" items={layout.fronts} distance={240}/>
    <AssetInstances asset="modular_urban_apartments_facade" part="door_centered_large_01" items={layout.doors} distance={260}/>
    <AssetInstances asset="modular_urban_apartments_facade" part="cornice_standard_standard_01" items={layout.cornices} distance={430}/>
    <AssetInstances asset="island_tree_01" items={trees} distance={quality==="low"?160:290}/>
  </>;
}
function CityBlocks({items,concrete}:{items:SceneryInstance[];concrete:ReturnType<typeof useSurface>}){
  const {map,normalMap,roughnessMap}=concrete;
  const g=useMemo(()=>new BoxGeometry(),[]),m=useMemo(()=>new MeshStandardMaterial({map,normalMap,roughnessMap,color:new Color("#d2c9b3"),roughness:.94}),[map,normalMap,roughnessMap]);
  useEffect(()=>()=>{g.dispose();m.dispose();},[g,m]);return <SceneryBatch items={items} geometry={g} material={m} distance={1200} castShadow/>;
}
