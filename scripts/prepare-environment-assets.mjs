import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const target='game-assesment/public/assets/environment/models';await fs.mkdir(target,{recursive:true});
const reports=[];
for(const id of ['modular_urban_apartments_facade','modular_factory_facade','island_tree_01','fir_sapling_medium','rock_moss_set_01','street_lamp_01']){
  const document=await io.read(`.artifacts/visual-replacement/source-assets/${id}/${id}.gltf`);
  const triangles=()=>document.getRoot().listMeshes().reduce((n,m)=>n+m.listPrimitives().reduce((n,p)=>n+(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3,0),0);
  const before=triangles();
  if(id==='modular_urban_apartments_facade'){
    const keep=new Set(['wall_window_centered_double_01','door_centered_large_01','cornice_standard_standard_01']);
    for(const node of document.getRoot().listNodes())if(node.getMesh()&&!keep.has(node.getName()))node.dispose();
    await document.transform(prune());
  }
  if(id==='modular_factory_facade'){
    for(const node of document.getRoot().listNodes())if(node.getMesh()&&node.getName()!=='window_centered_large_01')node.dispose();
    await document.transform(prune());
  }
  for(const material of document.getRoot().listMaterials())if(material.getAlphaMode()==='BLEND')material.setAlphaMode('MASK').setAlphaCutoff(.35);
  await document.transform(dedup(),weld());
  if(/tree|sapling/.test(id))await document.transform(simplify({simplifier:MeshoptSimplifier,ratio:.0036,error:.03,lockBorder:false}));
  else if(id==='modular_urban_apartments_facade')await document.transform(simplify({simplifier:MeshoptSimplifier,ratio:.2,error:.03}));
  else if(/rock/.test(id))await document.transform(simplify({simplifier:MeshoptSimplifier,ratio:.12,error:.008,lockBorder:false}));
  await document.transform(textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:83}),prune());
  const file=path.join(target,id+'.glb');await io.write(file,document);
  reports.push({id,trianglesBefore:before,trianglesAfter:triangles(),bytes:(await fs.stat(file)).size});
  console.log(JSON.stringify(reports.at(-1)));
}
await fs.writeFile('.artifacts/visual-replacement/asset-optimization.json',JSON.stringify(reports,null,2));
