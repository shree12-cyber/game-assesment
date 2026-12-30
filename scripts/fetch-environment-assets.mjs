import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const stage=path.resolve('.artifacts/visual-replacement/source-assets');
const output=path.resolve('game-assesment/public/assets/environment');
await fs.mkdir(stage,{recursive:true});await fs.mkdir(output,{recursive:true});
async function get(url,file,md5){
  try {const bytes=await fs.readFile(file);if(!md5||createHash('md5').update(bytes).digest('hex')===md5)return;}catch{}
  const response=await fetch(url);if(!response.ok)throw Error(`${response.status}: ${url}`);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(md5&&createHash('md5').update(bytes).digest('hex')!==md5)throw Error(`Download integrity mismatch: ${file}`);
  await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,bytes);
}
const inventory=[];
async function manifest(id){
  const file=`.artifacts/visual-replacement/${id}-files.json`;
  try{return JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));}catch{
    const response=await fetch(`https://api.polyhaven.com/files/${id}`);if(!response.ok)throw Error(`Missing Poly Haven asset ${id}: ${response.status}`);
    const result=await response.json();await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(result));return result;
  }
}
for(const id of ['modular_urban_apartments_facade','modular_factory_facade','island_tree_01','fir_sapling_medium','rock_moss_set_01','street_lamp_01']){
  const files=await manifest(id);
  const source=files.gltf['1k'].gltf,base=path.join(stage,id);
  await get(source.url,path.join(base,`${id}.gltf`),source.md5);
  const includes=Object.entries(source.include);
  // Bounded concurrency avoids overwhelming the public download host.
  for(let i=0;i<includes.length;i+=3)await Promise.all(includes.slice(i,i+3).map(async([relative,item])=>{
    const file=path.resolve(base,relative);if(!file.startsWith(base+path.sep))throw Error('Invalid include path');
    await get(item.url,file,item.md5);
  }));
  const info=await(await fetch(`https://api.polyhaven.com/info/${id}`)).json();
  inventory.push({id,type:'model',source:`https://polyhaven.com/a/${id}`,license:'CC0-1.0',authors:info.authors,sourceFile:source.url});
  console.log(`Downloaded ${id}: ${includes.length} dependencies`);
}
for(const id of ['asphalt_02','concrete_floor_02','brick_wall_001','rocky_terrain_02','forest_ground_04','coast_sand_01']){
  const files=await manifest(id);
  for(const [sourceName,name] of [['Diffuse','color'],['nor_gl','normal'],['Rough','roughness']]){
    const source=files[sourceName]['1k'].jpg;
    await get(source.url,path.join(output,'materials',`${id}-${name}.jpg`),source.md5);
  }
  const info=await(await fetch(`https://api.polyhaven.com/info/${id}`)).json();
  inventory.push({id,type:'material',source:`https://polyhaven.com/a/${id}`,license:'CC0-1.0',authors:info.authors});
  console.log(`Downloaded PBR material ${id}`);
}
const hdr=await manifest('modern_buildings');
await get(hdr.hdri['1k'].hdr.url,path.join(output,'lighting','modern-buildings-1k.hdr'),hdr.hdri['1k'].hdr.md5);
inventory.push({id:'modern_buildings',type:'HDRI',source:'https://polyhaven.com/a/modern_buildings',license:'CC0-1.0',authors:{'Greg Zaal':'photography'}});
const sky=await manifest('kloppenheim_06_puresky');
await get(sky.hdri['1k'].hdr.url,path.join(output,'lighting','daylight-sky-1k.hdr'),sky.hdri['1k'].hdr.md5);
inventory.push({id:'kloppenheim_06_puresky',type:'HDRI',source:'https://polyhaven.com/a/kloppenheim_06_puresky',license:'CC0-1.0',authors:{'Greg Zaal':'Original','Jarod Guest':'Sky edits'}});
await fs.writeFile(path.join(output,'SOURCES.json'),JSON.stringify(inventory,null,2));
