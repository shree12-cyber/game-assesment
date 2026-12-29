import { Box3,Group,LoadingManager,Mesh,Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { readGlb } from "./glb";
export const customScenes=new Map<string,Group>();
export function disposeScene(scene:Group){const geometries=new Set(),materials=new Set(),textures=new Set();scene.traverse(object=>{if(!(object instanceof Mesh))return;if(!geometries.has(object.geometry)){geometries.add(object.geometry);object.geometry.dispose();}for(const material of Array.isArray(object.material)?object.material:[object.material]){if(materials.has(material))continue;materials.add(material);for(const value of Object.values(material))if(value instanceof Texture&&!textures.has(value)){textures.add(value);const image=value.source.data;if(image&&typeof image.close==="function")image.close();value.dispose();}material.dispose();}});}
export async function importModel(files:File[],onProgress:(value:number)=>void){
  const model=files.find(f=>/\.(glb|gltf)$/i.test(f.name));if(!model)throw new Error("Choose a .glb or .gltf model. Include its .bin and texture files for external glTF resources.");
  if(files.reduce((sum,f)=>sum+f.size,0)>128*1024*1024)throw new Error("The import exceeds 128 MB. Optimize the model and textures first.");
  const data=await model.arrayBuffer();let json:Record<string,unknown>;
  if(/\.glb$/i.test(model.name))json=readGlb(new Uint8Array(data)).json;else try{json=JSON.parse(new TextDecoder().decode(data));}catch{throw new Error("The glTF JSON is invalid.");}
  if((json.extensionsRequired as string[]|undefined)?.includes("KHR_draco_mesh_compression"))throw new Error("This asset requires Draco decoding. Export an uncompressed GLB, or provide a local Draco decoder before importing it.");
  const urls=new Map<string,string>(),created:string[]=[];
  for(const file of files){const url=URL.createObjectURL(file);created.push(url);urls.set(file.name,url);if(file.webkitRelativePath)urls.set(file.webkitRelativePath.replace(/^[^/]+\//,""),url);}
  const manager=new LoadingManager();manager.setURLModifier(url=>{if(url.startsWith("data:")||url.startsWith("blob:"))return url;const clean=decodeURIComponent(url).replace(/^\.\//,"").split("?")[0];const match=urls.get(clean)||urls.get(clean.split("/").pop()!);if(!match)throw new Error(`Missing external resource: ${clean}. Select the .bin and texture files together with the .gltf, or export a self-contained GLB.`);return match;});
  manager.onProgress=(_,loaded,total)=>onProgress(20+Math.round(loaded/Math.max(1,total)*70));
  const loader=new GLTFLoader(manager);loader.setMeshoptDecoder(MeshoptDecoder);
  try{
    onProgress(10);const gltf=await loader.parseAsync(/\.gltf$/i.test(model.name)?new TextDecoder().decode(data):data,"");
    const scene=gltf.scene;let count=0,triangles=0;const names=new Set<string>();
    scene.traverse(object=>{if(!(object instanceof Mesh))return;count++;triangles+=(object.geometry.index?.count??object.geometry.getAttribute("position")?.count??0)/3;if(!object.name||names.has(object.name))object.name=`${object.name||"Surface"}__${count}`;names.add(object.name);object.castShadow=true;object.receiveShadow=true;});
    const box=new Box3().setFromObject(scene);if(!count||box.isEmpty()){disposeScene(scene);throw new Error("The model has no visible triangle meshes. Cameras and empty nodes do not form a racing environment.");}
    if(triangles>1800000){disposeScene(scene);throw new Error("The model exceeds the 1.8 million triangle import budget. Simplify it for browser/mobile use.");}
    let hash:string;
    if(globalThis.crypto?.subtle)hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data))).map(n=>n.toString(16).padStart(2,"0")).join("");
    else{const response=await fetch("/api/map-digest",{method:"POST",body:model});if(!response.ok)throw new Error("Could not validate the model checksum.");hash=(await response.json()).sha256;}
    onProgress(100);return {scene,hash,model,names:[...names],box,triangles};
  }finally{created.forEach(url=>URL.revokeObjectURL(url));}
}
