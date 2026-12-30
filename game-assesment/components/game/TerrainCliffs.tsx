import { useEffect, useMemo } from "react";
import { DoubleSide } from "three";
import type { TrackRuntime } from "@/lib/content/tracks";
import { terrainSkirt } from "@/lib/content/geometry";

import { useSurface } from "./EnvironmentAssets";
import { useGame } from "@/lib/game/store";

export function TerrainCliffs({runtime}:{runtime:TrackRuntime}) {
  const quality=useGame(s=>s.quality),geometry=useMemo(()=>terrainSkirt(runtime),[runtime]);
  const scan=useSurface("rocky_terrain_02",[3,3]);

  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh geometry={geometry} receiveShadow><meshStandardMaterial {...scan} normalMap={quality==="low"?undefined:scan.normalMap} color="#b3a593" roughness={1} side={DoubleSide}/></mesh>;
}
