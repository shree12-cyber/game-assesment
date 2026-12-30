import fs from 'node:fs/promises';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document=await io.read('.artifacts/visual-replacement/car-concept/CarConcept.glb');
const root=document.getRoot(),textures=root.listTextures();
// The source showroom pose has both front wheels steered 30 degrees. Remove
// that steering component while retaining each wheel's authored axle rotation.
for(const node of root.listNodes())if(/^WheelFront[LR]$/.test(node.getName())){
  const q=node.getRotation(),length=Math.hypot(q[0],q[3]);node.setRotation([q[0]/length,0,0,q[3]/length]);
}
// The source license excludes trademarks. Remove the logo plate, steering badge,
// and both logo-bearing textures completely, including unused shader references.
for(const node of root.listNodes())if(/License Plate|InteriorSteeringEmblem/.test(node.getName()))node.dispose();
for(const material of root.listMaterials()){
  if(material.getBaseColorTexture()===textures[10])material.setBaseColorTexture(null).setNormalTexture(null).setBaseColorFactor([.012,.012,.012,1]);
  if(material.getEmissiveTexture()===textures[3])material.setEmissiveTexture(null).setEmissiveFactor([0,0,0]);
  if(material.getBaseColorTexture()===textures[3])material.setBaseColorTexture(null);
  if(material.getName()==='Glass'){
    material.getExtension('KHR_materials_transmission')?.dispose();
    material.setAlphaMode('BLEND').setBaseColorFactor([.48,.62,.66,.28]).setMetallicFactor(.15);
  }
}
for(const extension of root.listExtensionsUsed())if(['KHR_materials_variants','KHR_materials_iridescence'].includes(extension.extensionName))extension.dispose();
textures[3].dispose();textures[10].dispose();textures[11].dispose();
await document.transform(prune(),flatten(),join(),dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.32,error:.001}),textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:88}),prune());
await fs.mkdir('game-assesment/public/assets/cars/concept',{recursive:true});
await io.write('game-assesment/public/assets/cars/concept/gt-concept.glb',document);
await fs.copyFile('.artifacts/visual-replacement/car-concept/LICENSE.md','game-assesment/public/assets/cars/concept/SOURCE_LICENSE.md');
await fs.copyFile('.artifacts/visual-replacement/car-concept/metadata.json','game-assesment/public/assets/cars/concept/SOURCE_METADATA.json');
await fs.writeFile('game-assesment/public/assets/cars/concept/ATTRIBUTION.md',`# GT concept presentation mesh

Adapted from Car Concept by Eric Chadwick / Darmstadt Graphics Group GmbH (2024),
based on the CC0 concept car by Unity Fan. Licensed CC-BY-4.0:
https://creativecommons.org/licenses/by/4.0/
Source: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept

Changes: excluded logo geometry and textures removed; material variants removed;
geometry joined and simplified; textures resized to 512px WebP; glass uses
inexpensive alpha blending instead of screen-space transmission. Original
Carmine paint is retained. No paint customization is provided.

The original GT GLB remains alongside this directory. This presentation mesh
uses the existing street vehicle ID, dimensions, physics and engine profile.
`);
console.log({meshes:root.listMeshes().length,triangles:root.listMeshes().reduce((a,m)=>a+m.listPrimitives().reduce((a,p)=>a+p.getIndices().getCount()/3,0),0),bytes:(await fs.stat('game-assesment/public/assets/cars/concept/gt-concept.glb')).size});
