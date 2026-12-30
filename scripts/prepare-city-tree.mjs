import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

// The scanned tree's million-triangle leaves collapse poorly into a mobile LOD.
// Preserve the original branch distribution and replace tiny leaf surfaces with
// crossed clusters carrying the same CC0 photographic leaf atlas and cutout alpha.
await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),document=await io.read('.artifacts/visual-replacement/source-assets/island_tree_01/island_tree_01.gltf'),root=document.getRoot();
let leaf;
for(const mesh of root.listMeshes())for(const primitive of mesh.listPrimitives())if(primitive.getMaterial().getName().includes('leaves')){leaf={mesh,primitive,positions:primitive.getAttribute('POSITION').getArray().slice(),material:primitive.getMaterial()};mesh.removePrimitive(primitive);}
if(!leaf)throw Error('Missing source leaves');
const atlas=leaf.material.getBaseColorTexture(),image=await sharp(atlas.getImage()).ensureAlpha().raw().toBuffer({resolveWithObject:true});
for(let i=0;i<image.data.length;i+=4)image.data[i+3]=Math.max(image.data[i],image.data[i+1],image.data[i+2])>18?255:0;
atlas.setImage(await sharp(image.data,{raw:{width:image.info.width,height:image.info.height,channels:4}}).png().toBuffer()).setMimeType('image/png');
leaf.material.setAlphaMode('MASK').setAlphaCutoff(.4).setDoubleSided(true).setMetallicFactor(0).setRoughnessFactor(.92);
await document.transform(dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.004,error:.02}));
const source=leaf.positions,count=source.length/3,mins=[Infinity,Infinity,Infinity],maxs=[-Infinity,-Infinity,-Infinity];
for(let i=0;i<source.length;i++) {const k=i%3;mins[k]=Math.min(mins[k],source[i]);maxs[k]=Math.max(maxs[k],source[i]);}
const extent=Math.max(...maxs.map((v,i)=>v-mins[i])),edge=extent*.072,positions=[],normals=[],uv=[],indices=[];
for(let i=0;i<560;i++){
  const vertex=(i*15485863%count)*3,c=[source[vertex],source[vertex+1],source[vertex+2]];
  for(let cross=0;cross<2;cross++){
    const angle=i*2.399+cross*Math.PI/2,tilt=.4+Math.sin(i*1.7)*.35,u=[Math.cos(angle)*edge*.5,Math.sin(angle)*edge*.5,0],v=[-Math.sin(angle)*tilt*edge*.5,Math.cos(angle)*tilt*edge*.5,edge*.5],n=positions.length/3;
    const normal=[u[1]*v[2],-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...normal);
    for(const [x,y]of[[-1,-1],[1,-1],[-1,1],[1,1]]){positions.push(...c.map((p,k)=>p+x*u[k]+y*v[k]));normals.push(...normal.map(v=>v/length));uv.push((x+1)/2,(y+1)/2);}
    indices.push(n,n+1,n+2,n+1,n+3,n+2);
  }
}
const buffer=root.listBuffers()[0],attribute=(name,type,array)=>document.createAccessor(name).setType(type).setArray(array).setBuffer(buffer);
const primitive=document.createPrimitive().setMaterial(leaf.material).setAttribute('POSITION',attribute('cluster positions','VEC3',new Float32Array(positions))).setAttribute('NORMAL',attribute('cluster normals','VEC3',new Float32Array(normals))).setAttribute('TEXCOORD_0',attribute('leaf atlas UV','VEC2',new Float32Array(uv))).setIndices(attribute('cluster indices','SCALAR',new Uint16Array(indices)));
leaf.mesh.addPrimitive(primitive);leaf.primitive.dispose();
await document.transform(textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:86}),prune());
await io.write('game-assesment/public/assets/environment/models/island_tree_01.glb',document);
console.log('Photographic foliage LOD: 560 crossed leaf clusters, original scanned trunk and branches.');
