import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, dequantize, join, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const output='game-assesment/public/assets/cars/premium';await fs.mkdir(output,{recursive:true});
const sources=[
  {id:'street',name:'APEX GT',slug:'apex-gt',source:'.artifacts/visual-replacement/car-concept/CarConcept.glb',rotationY:0,license:'CC-BY-4.0',author:'Eric Chadwick / Darmstadt Graphics Group GmbH; original concept by Unity Fan',url:'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept'},
  {id:'drift',name:'APEX RS',slug:'apex-rs',source:'.artifacts/five-vehicle-upgrade/rs-source.glb',rotationY:Math.PI,license:'MIT',author:'OSDS contributors (2026)',url:'https://github.com/OSDSOnline/osds/blob/1b6266e5029d620208a971eab578a885ffca9881/data/art/cars/porsche992/porsche992.glb'},
  {id:'hyper',name:'APEX HYPER',slug:'apex-hyper',tevy:'supercar',rotationY:0,license:'CC0-1.0',author:'tevy',url:'https://tevy.dev/models/supercar'},
  {id:'muscle',name:'APEX MUSCLE',slug:'apex-muscle',source:'.artifacts/five-vehicle-upgrade/muscle-candidate.glb',rotationY:Math.PI,license:'MIT',author:'OSDS contributors (2026)',url:'https://github.com/OSDSOnline/osds/blob/1b6266e5029d620208a971eab578a885ffca9881/data/art/cars/nextgenstock/nextgenstock.glb'},
  {id:'rally',name:'APEX RALLY',slug:'apex-rally',tevy:'family-sedan',rotationY:0,license:'CC0-1.0',author:'tevy',url:'https://tevy.dev/models/family-sedan'},
];
const wheel=/^(wheel_?(?:fl|fr|rl|rr)|Wheel(?:Front|Rear)[LR]|steer_[FR][LR])$/i;
const wheelAncestor=node=>{for(let current=node;current;current=current.getParentNode())if(wheel.test(current.getName()))return true;return false;};
const triangles=doc=>doc.getRoot().listMeshes().reduce((n,m)=>n+m.listPrimitives().reduce((n,p)=>n+(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3,0),0);
function dimensions(document){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],wheels=[];
  for(const node of document.getRoot().listNodes()){
    if(wheel.test(node.getName())&&!/^steer/i.test(node.getName()))wheels.push({name:node.getName(),center:node.getWorldTranslation()});
    if(!node.getMesh())continue;const m=node.getWorldMatrix();
    for(const primitive of node.getMesh().listPrimitives()){
      const a=primitive.getAttribute('POSITION'),v=[0,0,0];
      for(let i=0;i<a.getCount();i++){a.getElement(i,v);for(let k=0;k<3;k++){const n=m[k]*v[0]+m[4+k]*v[1]+m[8+k]*v[2]+m[12+k];min[k]=Math.min(min[k],n);max[k]=Math.max(max[k],n);}}
    }
  }
  return {min,max,size:max.map((v,i)=>v-min[i]),wheels};
}
const reports=[];
for(const entry of sources){
  const levels=[];
  for(let lod=0;lod<3;lod++){
    const file=entry.tevy?`.artifacts/five-vehicle-upgrade/sources/${entry.tevy}-lod${lod}.glb`:entry.source;
    const document=await io.read(file),root=document.getRoot();await document.transform(dequantize());
    if(entry.id==='street'){
      const textures=root.listTextures();
      for(const node of root.listNodes()){
        if(/License Plate|InteriorSteeringEmblem/.test(node.getName()))node.dispose();
        else if(/^WheelFront[LR]$/.test(node.getName())){const q=node.getRotation(),l=Math.hypot(q[0],q[3]);node.setRotation([q[0]/l,0,0,q[3]/l]);}
      }
      for(const material of root.listMaterials()){
        if(material.getBaseColorTexture()===textures[10])material.setBaseColorTexture(null).setNormalTexture(null).setBaseColorFactor([.012,.012,.012,1]);
        if(material.getEmissiveTexture()===textures[3])material.setEmissiveTexture(null).setEmissiveFactor([0,0,0]);
        if(material.getBaseColorTexture()===textures[3])material.setBaseColorTexture(null);
        if(material.getName()==='Glass'){material.getExtension('KHR_materials_transmission')?.dispose();material.setAlphaMode('BLEND').setBaseColorFactor([.48,.62,.66,.28]).setMetallicFactor(.15);}
      }
      for(const extension of root.listExtensionsUsed())if(['KHR_materials_variants','KHR_materials_iridescence'].includes(extension.extensionName))extension.dispose();
      for(const i of [3,10,11])textures[i].dispose();
    }
    // Intentional, fixed factory finishes for the two original MIT bases; keep
    // normal/roughness maps and all glass, rubber, brake and light materials.
    if(entry.id==='drift'||entry.id==='muscle')for(const material of root.listMaterials()){
      if(material.getName()==='car_paint')material.setBaseColorTexture(null).setBaseColorFactor(entry.id==='drift'?[.81,.83,.82,1]:[.012,.035,.11,1]).setMetallicFactor(.62).setRoughnessFactor(.25);
      if(/tyre_side_wall/.test(material.getName()))material.setBaseColorTexture(null).setNormalTexture(null).setBaseColorFactor([.018,.019,.02,1]);
    }
    const before=dimensions(document),scene=root.listScenes()[0];
    // Move only the four wheel/steer hierarchies out of the static body. Joining
    // the remaining geometry by material preserves usable wheel pivots.
    const moving=root.listNodes().filter(n=>wheel.test(n.getName())&&!wheelAncestor(n.getParentNode()));
    for(const node of moving){const m=node.getWorldMatrix();node.getParentNode()?.removeChild(node);scene.addChild(node);node.setMatrix(m);}
    for(const node of root.listNodes())if(node.getMesh()&&!wheelAncestor(node)){
      const m=node.getWorldMatrix();node.getParentNode()?.removeChild(node);scene.addChild(node);node.setMatrix(m);node.setName('');
    }
    await document.transform(dedup(),weld(),join({filter:n=>!wheelAncestor(n)}));
    if(!entry.tevy){const target=lod===0?130000:lod===1?45000:13000;await document.transform(simplify({simplifier:MeshoptSimplifier,ratio:Math.min(1,target/triangles(document)),error:lod===0?.001:lod===1?.003:.008}),textureCompress({encoder:sharp,targetFormat:'webp',resize:[lod===0?1024:lod===1?512:256,lod===0?1024:lod===1?512:256],quality:lod===0?90:84}));}
    await document.transform(prune());
    const name=`${entry.slug}-lod${lod}.glb`,destination=path.join(output,name);await io.write(destination,document);
    const after=dimensions(document);
    if(after.size.some(v=>!Number.isFinite(v)||v<=0))throw Error(`Invalid model bounds ${name}`);
    levels.push({lod,file:`/assets/cars/premium/${name}`,bytes:(await fs.stat(destination)).size,triangles:triangles(document),dimensions:after.size,wheels:after.wheels,materialGroups:root.listMaterials().map(m=>m.getName())});
    console.log(JSON.stringify({name,triangles:triangles(document),bytes:levels.at(-1).bytes,wheelPivots:moving.map(n=>n.getName())}));
    if(lod===0)entry.sourceDimensions=before.size;
  }
  reports.push({...entry,levels});
}
await fs.writeFile(path.join(output,'SOURCES.json'),JSON.stringify(reports,null,2));
await fs.copyFile('.artifacts/five-vehicle-upgrade/sources/OSDS-LICENSE',path.join(output,'OSDS_LICENSE.txt'));
await fs.copyFile('.artifacts/five-vehicle-upgrade/sources/OSDS-data-LICENSES.md',path.join(output,'OSDS_ASSET_LICENSES.md'));
await fs.copyFile('.artifacts/five-vehicle-upgrade/sources/OSDS-CREDITS.md',path.join(output,'OSDS_SOURCE_CREDITS.md'));
await fs.writeFile('.artifacts/five-vehicle-upgrade/model-preparation.json',JSON.stringify(reports,null,2));
