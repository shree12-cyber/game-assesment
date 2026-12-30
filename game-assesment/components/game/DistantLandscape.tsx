import { useEffect, useMemo } from "react";
import { BufferGeometry, Color, Float32BufferAttribute } from "three";

/** A single original scenic mesh beyond the playable circuits; no collision changes. */
export function DistantLandscape({ mountain }: { mountain: boolean }) {
  const geometry=useMemo(()=>{
    const positions:number[]=[],colors:number[]=[],indices:number[]=[];
    const base=new Color(mountain?"#405e4c":"#697d58"),summit=new Color(mountain?"#a7afa4":"#c5b28f"),haze=new Color("#afc1ca"),snow=new Color("#e1e5dd"),color=new Color();
    const sectors=384,rows=24;
    for(let row=0;row<=rows;row++)for(let col=0;col<=sectors;col++){
      const a=col/sectors*Math.PI*2,t=row/rows,radius=1380+t*1800;
      const ridge=.48+.23*Math.sin(a*3+.4)+.16*Math.sin(a*7-1)+.1*Math.sin(a*13+.5)+.035*Math.sin(a*29+1.2);
      const massif=Math.sin(Math.PI*t*.92)**.8;
      const erosion=Math.sin(a*37+t*17)*Math.sin(a*19-t*31)*.07;
      const elevation=(mountain?640:350)*Math.max(0,ridge+erosion)*massif;
      const x=Math.cos(a)*radius,z=Math.sin(a)*radius,y=(mountain?-12:-75)+elevation;
      positions.push(x,y,z);const altitude=Math.min(1,elevation/(mountain?500:300)),strata=Math.sin(a*47+t*25)*.025+Math.sin(a*17-t*41)*.025;color.copy(base).lerp(summit,altitude).multiplyScalar(1+strata);if(mountain&&elevation>370)color.lerp(snow,Math.min(.7,(elevation-370)/180));color.lerp(haze,.12+t*.38);colors.push(color.r,color.g,color.b);
      if(row<rows&&col<sectors){const v=row*(sectors+1)+col;indices.push(v,v+1,v+sectors+1,v+1,v+sectors+2,v+sectors+1);}
    }
    const g=new BufferGeometry();g.setAttribute("position",new Float32BufferAttribute(positions,3));g.setAttribute("color",new Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
  },[mountain]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry}><meshStandardMaterial vertexColors roughness={1} fog={false}/></mesh>;
}
