import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { TrackRuntime } from "./tracks.ts";
import { sampleTerrainHeight, TERRAIN_OFFSETS } from "./scenery.ts";

export function ribbon(runtime: TrackRuntime, inner: number, outer: number, drop=0) {
  const vertices:number[]=[], indices:number[]=[],uv:number[]=[];
  const n=runtime.samples.length;
  for(let i=0;i<=n;i++) {
    const s=runtime.samples[i%n],right=new Vector3(Math.cos(s.yaw),0,-Math.sin(s.yaw));
    for(const side of [inner,outer]) vertices.push(s.position[0]+right.x*side,s.position[1]+Math.sin(s.bank)*side-(Math.abs(side)>runtime.definition.width/2?drop:0),s.position[2]+right.z*side);
    uv.push(0,i/n*runtime.length/10,3,i/n*runtime.length/10);
    if(i<n){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
  }
  const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(vertices,3));g.setAttribute("uv",new Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function barrierGeometry(runtime:TrackRuntime) {
  const v:number[]=[],ix:number[]=[];
  for(const side of [-1,1]) {
    const base=v.length/3;
    for(let i=0;i<=runtime.samples.length;i++) {
      const s=runtime.samples[i%runtime.samples.length],offset=side*(runtime.definition.width/2+1.8);
      const x=s.position[0]+Math.cos(s.yaw)*offset,z=s.position[2]-Math.sin(s.yaw)*offset,y=s.position[1]+Math.sin(s.bank)*offset;
      v.push(x,y,z,x,y+1.05,z);
      if(i<runtime.samples.length){const a=base+i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
  }
  const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();return g;
}

/** Continuous scenic shoulder/terrain ribbon derived from the road samples. */
export function terrainRibbon(runtime:TrackRuntime) {
  const offsets=TERRAIN_OFFSETS,vertices:number[]=[],indices:number[]=[],uv:number[]=[];
  const mountain=runtime.definition.theme==="mountain";
  for(let i=0;i<=runtime.samples.length;i++){
    const s=runtime.samples[i%runtime.samples.length],rightX=Math.cos(s.yaw),rightZ=-Math.sin(s.yaw);
    for(const offset of offsets){
      const distance=Math.max(0,Math.abs(offset)-runtime.definition.width*.5),falloff=mountain?.085:.19;
      const drop=.08+distance*falloff+Math.sin(i*.013+offset*.035)*Math.min(2,distance*.02);
      vertices.push(s.position[0]+rightX*offset,s.position[1]+Math.sin(s.bank)*offset-drop,s.position[2]+rightZ*offset);
      // World-space UVs only: keep every collision vertex and index unchanged.
      uv.push((s.position[0]+rightX*offset)/24,(s.position[2]+rightZ*offset)/24);
    }
    if(i<runtime.samples.length)for(let j=0;j<offsets.length-1;j++){const a=i*offsets.length+j,b=a+offsets.length;indices.push(a,b,a+1,a+1,b,b+1);}
  }
  const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(vertices,3));g.setAttribute("uv",new Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}

/** Scenic cliff faces share the exact outer terrain edge; never used as road collision. */
export function terrainSkirt(runtime:TrackRuntime) {
  const positions:number[]=[],uv:number[]=[],indices:number[]=[],n=runtime.samples.length;
  for(const offset of [TERRAIN_OFFSETS[0],TERRAIN_OFFSETS.at(-1)!]){
    const base=positions.length/3;
    for(let i=0;i<=n;i++){
      const s=runtime.samples[i%n],x=s.position[0]+Math.cos(s.yaw)*offset,z=s.position[2]-Math.sin(s.yaw)*offset,top=sampleTerrainHeight(runtime,i,offset),bottom=runtime.definition.theme==="coast"?-90:-.3;
      positions.push(x,top,z,x,Math.min(bottom,top-1),z);uv.push(s.distance/18,top/18,s.distance/18,bottom/18);
      if(i<n){const a=base+i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
  }
  const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(positions,3));g.setAttribute("uv",new Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}

/** Hide the terrain under the paved corridor, retaining the complete physical mesh. */
export function visibleTerrain(physical:BufferGeometry) {
  const result=physical.clone(),source=physical.index!.array,indices:number[]=[],columns=TERRAIN_OFFSETS.length;
  const left=TERRAIN_OFFSETS.indexOf(-24),right=TERRAIN_OFFSETS.indexOf(24);
  for(let i=0;i<source.length;i+=3){
    const a=source[i]%columns,b=source[i+1]%columns,c=source[i+2]%columns;
    if(Math.max(a,b,c)<=left||Math.min(a,b,c)>=right)indices.push(source[i],source[i+1],source[i+2]);
  }
  result.setIndex(indices);result.computeVertexNormals();return result;
}
