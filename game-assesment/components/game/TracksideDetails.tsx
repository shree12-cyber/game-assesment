import { useEffect, useMemo } from "react";
import { BoxGeometry, CanvasTexture, CylinderGeometry, MeshStandardMaterial, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useGame } from "@/lib/game/store";
import type { TrackRuntime } from "@/lib/content/tracks";
import { AssetInstances } from "./EnvironmentAssets";
import { SceneryBatch } from "./SceneryBatch";
import { planTrackside } from "@/lib/content/roadside";

function signTexture(name:string,curve:number) {
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext("2d")!;
  ctx.fillStyle="#183a40";ctx.fillRect(0,0,512,256);
  ctx.strokeStyle="#e8ebdc";ctx.lineWidth=7;ctx.strokeRect(10,10,492,236);
  ctx.textAlign="center";ctx.fillStyle="#f4f6e9";ctx.font="bold 29px Arial";
  ctx.fillText(name.toUpperCase(),256,58);
  ctx.font="bold 20px Arial";ctx.fillStyle="#c3d5d0";ctx.fillText("APEX MOTORFEST",256,220);
  ctx.strokeStyle="#f5f4df";ctx.lineWidth=18;ctx.lineCap="round";ctx.lineJoin="round";
  ctx.beginPath();ctx.moveTo(256,175);ctx.lineTo(256,125);ctx.lineTo(256+curve*70,102);ctx.stroke();
  const tip=256+curve*70;
  ctx.beginPath();ctx.moveTo(tip-22,curve?88:126);ctx.lineTo(tip,102);ctx.lineTo(tip+22,curve?118:126);ctx.stroke();
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;return texture;
}

/** Metre-spaced roadside modules derived entirely from the authoritative road samples. */
export function TracksideDetails({runtime}:{runtime:TrackRuntime}) {
  const quality=useGame(s=>s.quality),city=runtime.definition.theme==="city";
  const art=useMemo(()=>{
    const pole=new CylinderGeometry(.13,.19,7.8,8);pole.translate(0,3.9,0);
    const arm=new BoxGeometry(2.7,.15,.17);arm.translate(1.2,7.7,0);
    const lamp=mergeGeometries([pole,arm],false)!;pole.dispose();arm.dispose();
    return {lamp,box:new BoxGeometry(),metal:new MeshStandardMaterial({color:"#708084",metalness:.65,roughness:.45}),
      light:new MeshStandardMaterial({color:"#fff4d7",emissive:"#ffe5b5",emissiveIntensity:city?2.1:.25,roughness:.5}),
      signs:[-1,0,1].map(curve=>{const texture=signTexture(runtime.definition.name,curve);return {texture,material:new MeshStandardMaterial({map:texture,roughness:.7,metalness:.08})};})};
  },[runtime,city]);
  const plan=useMemo(()=>planTrackside(runtime,quality),[runtime,quality]);

  useEffect(()=>()=>{art.lamp.dispose();art.box.dispose();art.metal.dispose();art.light.dispose();for(const s of art.signs){s.texture.dispose();s.material.dispose();}},[art]);
  const distance=quality==="high"?650:quality==="medium"?420:240;
  return <>
    {plan.posts.map((items,i)=><SceneryBatch key={`post-${i}`} items={items} geometry={art.box} material={art.metal} distance={distance}/>)}
    <AssetInstances asset="street_lamp_01" items={plan.lamps.flat().map(p=>({...p,scale:[2.7,7.8,.5]}))} distance={distance} shadow={quality!=="low"}/>
    {plan.lights.map((items,i)=><SceneryBatch key={`light-${i}`} items={items} geometry={art.box} material={art.light} distance={distance}/>)}
    {plan.signs.map((items,i)=><SceneryBatch key={`sign-${i}`} items={items} geometry={art.box} material={art.signs[i].material} distance={distance}/>)}
  </>;
}
