import { readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { Matrix4, Quaternion, Vector3 } from "three";
import { validateLayout } from "../lib/maps/racing.ts";

const root=path.resolve("public/assets/maps");
const tracks=[
  {id:"grand-prix",name:"Grand Prix Circuit"},
  {id:"drift-docks",name:"Drift Docks"},
  {id:"forest-offroad",name:"Forest Off-Road"},
];
const vec=v=>new Vector3(v[0],v[1],v[2]);
function nodeLocal(node){
  if(node.matrix)return new Matrix4().fromArray(node.matrix);
  const p=new Vector3(...(node.translation??[0,0,0])),q=new Quaternion(...(node.rotation??[0,0,0,1])),s=new Vector3(...(node.scale??[1,1,1]));
  return new Matrix4().compose(p,q,s);
}
function pointTriangleDistanceSq(p,a,b,c){
  const ab=b.clone().sub(a),ac=c.clone().sub(a),ap=p.clone().sub(a),d1=ab.dot(ap),d2=ac.dot(ap);
  if(d1<=0&&d2<=0)return p.distanceToSquared(a);
  const bp=p.clone().sub(b),d3=ab.dot(bp),d4=ac.dot(bp);
  if(d3>=0&&d4<=d3)return p.distanceToSquared(b);
  const vc=d1*d4-d3*d2;
  if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);return p.distanceToSquared(a.clone().addScaledVector(ab,v));}
  const cp=p.clone().sub(c),d5=ab.dot(cp),d6=ac.dot(cp);
  if(d6>=0&&d5<=d6)return p.distanceToSquared(c);
  const vb=d5*d2-d1*d6;
  if(vb<=0&&d2>=0&&d6<=0){const w=d2/(d2-d6);return p.distanceToSquared(a.clone().addScaledVector(ac,w));}
  const va=d3*d6-d5*d4;
  if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return p.distanceToSquared(b.clone().addScaledVector(c.clone().sub(b),w));}
  const denom=1/(va+vb+vc),v=vb*denom,w=vc*denom;
  return p.distanceToSquared(a.clone().addScaledVector(ab,v).addScaledVector(ac,w));
}
function meshTriangles(gltf,binary,roadNames,layout){
  const nodes=gltf.nodes??[],views=gltf.bufferViews??[],accessors=gltf.accessors??[],meshes=gltf.meshes??[];
  const rootTransform=new Matrix4().compose(vec(layout.transform.offset),new Quaternion().setFromAxisAngle(new Vector3(0,1,0),layout.transform.rotationY),new Vector3().setScalar(layout.transform.scale));
  const triangles=[],seen=new Set();
  function walk(index,parent){
    const node=nodes[index];if(!node)return;
    const world=rootTransform.clone().multiply(parent).multiply(nodeLocal(node));
    if(roadNames.has(node.name)&&Number.isInteger(node.mesh)){
      const mesh=meshes[node.mesh];
      for(const primitive of mesh?.primitives??[]){
        const pos=accessors[primitive.attributes?.POSITION];if(!pos)continue;
        const view=views[pos.bufferView],offset=(view.byteOffset??0)+(pos.byteOffset??0),stride=view.byteStride??12,vertices=[];
        for(let i=0;i<pos.count;i++)vertices.push(new Vector3(new DataView(binary.buffer,binary.byteOffset+offset+i*stride,12).getFloat32(0,true),new DataView(binary.buffer,binary.byteOffset+offset+i*stride,12).getFloat32(4,true),new DataView(binary.buffer,binary.byteOffset+offset+i*stride,12).getFloat32(8,true)).applyMatrix4(world));
        let indices;
        if(Number.isInteger(primitive.indices)){const acc=accessors[primitive.indices],iv=views[acc.bufferView],io=(iv.byteOffset??0)+(acc.byteOffset??0),component=acc.componentType,bytes=component===5125?4:component===5123?2:1,dv=new DataView(binary.buffer,binary.byteOffset+io,iv.byteLength);indices=Array.from({length:acc.count},(_,i)=>bytes===4?dv.getUint32(i*bytes,true):bytes===2?dv.getUint16(i*bytes,true):dv.getUint8(i));}
        else indices=vertices.map((_,i)=>i);
        for(let i=0;i+2<indices.length;i+=3){const a=vertices[indices[i]],b=vertices[indices[i+1]],c=vertices[indices[i+2]];if(a&&b&&c)triangles.push([a,b,c]);}
        seen.add(node.name);
      }
    }
    for(const child of node.children??[])walk(child,world);
  }
  for(const index of gltf.scenes?.[gltf.scene??0]?.nodes??[])walk(index,new Matrix4());
  return {triangles,seen};
}
const output=[];
for(const track of tracks){
  const dir=path.join(root,track.id),model=await readFile(path.join(dir,"scene.glb")),layout=JSON.parse(await readFile(path.join(dir,"layout.json"),"utf8")),hash=createHash("sha256").update(model).digest("hex");
  const v=new DataView(model.buffer,model.byteOffset,model.byteLength),jsonBytes=v.getUint32(12,true),json=JSON.parse(model.subarray(20,20+jsonBytes).toString("utf8").trim()),binary=Buffer.from(model.subarray(28+jsonBytes));
  const errors=[];try{validateLayout(layout);}catch(error){errors.push(error.message);}
  if(hash!==layout.modelSha256)errors.push("layout checksum does not match scene.glb");
  const road=meshTriangles(json,binary,new Set(layout.roadNodes),layout),required=new Set(layout.collisionNodes),names=new Set(json.nodes.map(node=>node.name).filter(Boolean));
  for(const name of [...layout.roadNodes,...layout.collisionNodes])if(!names.has(name))errors.push(`node not present in GLB: ${name}`);
  if(!road.triangles.length)errors.push("no road triangles found under declared road nodes");
  let maxRoadMiss=0;
  if(road.triangles.length){for(const p of layout.centerline){const point=vec(p);let closest=Infinity;for(const [a,b,c]of road.triangles)closest=Math.min(closest,pointTriangleDistanceSq(point,a,b,c));maxRoadMiss=Math.max(maxRoadMiss,Math.sqrt(closest));}if(maxRoadMiss>1.5)errors.push(`centerline leaves declared road mesh (max nearest-surface distance ${maxRoadMiss.toFixed(2)}m)`);}
  output.push({id:track.id,name:track.name,bytes:model.length,meshNodes:json.nodes.length,roadNodesFound:[...road.seen],roadTriangles:road.triangles.length,routePoints:layout.centerline.length,grid:layout.startGrid.length,gates:layout.checkpoints.length,routeType:layout.routeType,hashMatches:hash===layout.modelSha256,maxCenterlineToRoadMeters:Number(maxRoadMiss.toFixed(3)),declaredCollisionNodes:required.size,fullLapFlag:layout.verified.fullLap,errors});
}
console.log(JSON.stringify(output,null,2));
if(output.some(track=>track.errors.length))process.exitCode=1;
