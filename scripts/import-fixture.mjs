// Synthetic file-format fixture, written only to ignored test artifacts. Not a shipped track.
import { writeFile,mkdir } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import path from "node:path";
export async function createImportFixture(directory){
 await mkdir(directory,{recursive:true});
 const binary=Buffer.alloc(66);[0,0,0,100,0,0,0,0,100].forEach((n,i)=>binary.writeFloatLE(n,i*4));[0,0,1,0,0,1].forEach((n,i)=>binary.writeFloatLE(n,36+i*4));[0,2,1].forEach((n,i)=>binary.writeUInt16LE(n,60+i*2));
 const json={asset:{version:"2.0"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:"TestRoad",mesh:0}],meshes:[{name:"TestRoad",primitives:[{attributes:{POSITION:0,TEXCOORD_0:1},indices:2,material:0}]}],materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1},doubleSided:true}],textures:[{source:0}],images:[{uri:"paint.png"}],buffers:[{uri:"mesh.bin",byteLength:66}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:24},{buffer:0,byteOffset:60,byteLength:6}],accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3",min:[0,0,0],max:[100,0,100]},{bufferView:1,componentType:5126,count:3,type:"VEC2"},{bufferView:2,componentType:5123,count:3,type:"SCALAR"}]};
 const raw=Buffer.from(JSON.stringify(json));
 const crc32=data=>{let crc=0xffffffff;for(const n of data){crc^=n;for(let b=0;b<8;b++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
 const chunk=(type,data)=>{const name=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);name.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc32(Buffer.concat([name,data])),8+data.length);return out;};
 const header=Buffer.alloc(13);header.writeUInt32BE(1);header.writeUInt32BE(1,4);header[8]=8;header[9]=6;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",deflateSync(Buffer.from([0,200,220,235,255]))),chunk("IEND",Buffer.alloc(0))]);
 const centerline=[[25,0,10],[35,0,15],[40,0,25],[35,0,35],[25,0,40],[15,0,35],[10,0,25],[15,0,15]];
 const gates=centerline.map((p,i)=>{const next=centerline[(i+1)%centerline.length],dx=next[0]-p[0],dz=next[2]-p[2],n=Math.hypot(dx,dz);return {id:`test-gate-${i}`,center:p,normal:[dx/n,0,dz/n],halfWidth:5,height:5};});
 const layout={version:1,modelSha256:createHash("sha256").update(raw).digest("hex"),transform:{scale:1,rotationY:0,offset:[0,0,0]},startGrid:[{position:[25,1.2,7],yaw:Math.atan2(gates[0].normal[0],gates[0].normal[2])}],checkpoints:gates,centerline,roadNodes:["TestRoad"],collisionNodes:["TestRoad"],bounds:{min:[-10,-5,-10],max:[110,15,110]},difficulty:"Club",verified:{geometry:true,collisions:false,fullLap:false}};
 await writeFile(path.join(directory,"model.gltf"),raw);await writeFile(path.join(directory,"mesh.bin"),binary);await writeFile(path.join(directory,"paint.png"),png);await writeFile(path.join(directory,"layout.json"),JSON.stringify(layout));
 return ["model.gltf","mesh.bin","paint.png","layout.json"].map(f=>path.join(directory,f));
}
