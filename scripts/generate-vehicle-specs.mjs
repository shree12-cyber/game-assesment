import fs from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { CARS,PRIMARY_CAR_IDS } from '../game-assesment/lib/content/cars.ts';
import { getCarAsset } from '../game-assesment/lib/content/carAssets.ts';

await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const mounts={},specs=[];
for(const id of PRIMARY_CAR_IDS){
  const asset=getCarAsset(id),car=CARS.find(c=>c.id===id),document=await io.read('game-assesment/public'+asset.presentationLODs[0]);await document.transform(dequantize());
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],paint=[],wheelNodes=[];
  for(const node of document.getRoot().listNodes()){
    if(/^(wheel_?(?:fl|fr|rl|rr)|Wheel(?:Front|Rear)[LR])$/i.test(node.getName()))wheelNodes.push(node);
    if(!node.getMesh())continue;const m=node.getWorldMatrix();
    for(const primitive of node.getMesh().listPrimitives()){
      const a=primitive.getAttribute('POSITION'),points=[];
      for(let i=0;i<a.getCount();i++){const v=a.getElement(i,[]),world=[0,1,2].map(k=>m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12]);points.push(world);world.forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);});}
      if(/^(car_paint|paint|paint_body|Paint 1 Carmine)$/.test(primitive.getMaterial().getName())){const indices=primitive.getIndices()?.getArray()??Array.from({length:points.length},(_,i)=>i);for(let i=0;i<indices.length;i+=3)paint.push([points[indices[i]],points[indices[i+1]],points[indices[i+2]]]);}
    }
  }
  const size=max.map((v,i)=>v-min[i]),center=min.map((v,i)=>(v+max[i])/2),scale=asset.targetLength/size[2],c=Math.cos(asset.rotationY),s=Math.sin(asset.rotationY);
  const normalized=(p,gameplay=false)=>{const x=(p[0]-center[0])*scale,z=(p[2]-center[2])*scale;return [c*x+s*z,(p[1]-min[1])*scale-(gameplay?.7:0),-s*x+c*z];};
  // Intersect the actual paint triangles vertically. Aerodynamic parts are
  // anchored to their support surfaces, not guessed above the body.
  const surface=(x,z)=>{
    const sx=(c*x-s*z)/scale+center[0],sz=(s*x+c*z)/scale+center[2];let height=-Infinity;
    for(const[a,b,d]of paint){const bx=b[0]-a[0],bz=b[2]-a[2],dx=d[0]-a[0],dz=d[2]-a[2],det=bx*dz-dx*bz;if(Math.abs(det)<1e-10)continue;const px=sx-a[0],pz=sz-a[2],u=(px*dz-dx*pz)/det,v=(bx*pz-px*bz)/det;if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)height=Math.max(height,a[1]+u*(b[1]-a[1])+v*(d[1]-a[1]));}
    if(!Number.isFinite(height))throw Error(`No paint support for ${id} at ${x}, ${z}`);
    return [x,(height-min[1])*scale-.7,z];
  };
  if(id==='drift'||id==='rally'){
    const hood=surface(0,1.12),back=surface(0,.99),front=surface(0,1.25);
    mounts[id]={hood,hoodPitch:-Math.atan2(front[1]-back[1],.26),ventLeft:surface(-.36,1.12),ventRight:surface(.36,1.12),wingLeft:surface(-.55,-1.62),wingRight:surface(.55,-1.62)};
  }
  const wheels=wheelNodes.map(n=>({name:n.getName(),center:normalized(n.getWorldTranslation())})),front=wheels.filter(w=>/front|f[lr]$/i.test(w.name)),rear=wheels.filter(w=>/rear|r[lr]$/i.test(w.name)),mean=(a,k)=>a.reduce((n,w)=>n+w.center[k],0)/a.length;
  specs.push({id,name:car.name,units:'metres',sourceDimensions:size,displayDimensions:size.map(v=>v*scale),forward:'+Z',origin:'centered X/Z, tyre ground Y=0; rendered at chassis local Y=-0.7',wheelbase:Math.abs(mean(front,2)-mean(rear,2)),frontTrack:front.length===2?Math.abs(front[0].center[0]-front[1].center[0]):null,rearTrack:rear.length===2?Math.abs(rear[0].center[0]-rear[1].center[0]):null,wheels,materialGroups:document.getRoot().listMaterials().map(m=>m.getName()),collisionProxy:{halfExtents:[.88*car.width,.28,1.95*car.length],offset:[0,.05,0],mass:car.mass},files:asset.presentationLODs});
}
await fs.writeFile('game-assesment/lib/content/vehicleMounts.json',JSON.stringify(mounts,null,2));
await fs.writeFile('game-assesment/public/assets/cars/premium/VEHICLE_SPECS.json',JSON.stringify(specs,null,2));
console.log(JSON.stringify(mounts,null,2));
