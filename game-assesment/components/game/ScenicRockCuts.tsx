import { useMemo } from "react";
import { useGame } from "@/lib/game/store";
import type { TrackRuntime } from "@/lib/content/tracks";
import { placeScenery } from "@/lib/content/scenery";
import { AssetInstances } from "./EnvironmentAssets";

/** Terrain-contact rock cuts and forest groves, kept outside every paved road span. */
export function ScenicRockCuts({runtime}:{runtime:TrackRuntime}){
  const quality=useGame(s=>s.quality),mountain=runtime.definition.theme==="mountain";
  const layout=useMemo(()=>{
    const rocks=[],trees=[];
    for(let i=0;i<1200;i+=12){
      if(quality==="low"&&Math.floor(i/12)%3)continue;
      const side=i%24===0?1:-1,offset=side*(runtime.definition.width/2+49+i%5*4);
      const rock=placeScenery(runtime,"rock",i,offset,11.5,10+i%4*3);
      if(rock.valid)rocks.push({position:[rock.position[0],rock.groundY-.2,rock.position[2]] as [number,number,number],scale:[16,rock.height,16] as [number,number,number],yaw:i*.31});
      for(let j=0;j<(mountain?4:2);j++){
        const tree=placeScenery(runtime,"tree",(i+j*2)%1200,side*(runtime.definition.width/2+35+j*12),4.5,10+j*2);
        if(tree.valid)trees.push({position:[tree.position[0],tree.groundY-.06,tree.position[2]] as [number,number,number],scale:[6,tree.height,6] as [number,number,number],yaw:i*.37+j});
      }
    }
    return {rocks,trees};
  },[runtime,quality,mountain]);
  return <><AssetInstances asset="rock_moss_set_01" items={layout.rocks} distance={quality==="low"?180:380}/><AssetInstances asset="fir_sapling_medium" items={layout.trees} distance={quality==="low"?140:270}/></>;
}
