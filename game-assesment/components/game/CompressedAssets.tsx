import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { KTX2Loader, type GLTFLoader } from "three-stdlib";

const DecoderContext=createContext<KTX2Loader|null>(null);

/** One local transcoder/worker pool per renderer; no remote decoder URLs. */
export function CompressedAssets({children}:{children:ReactNode}){
  const gl=useThree(s=>s.gl);
  const decoder=useMemo(()=>new KTX2Loader().setTranscoderPath("/decoders/basis/").setWorkerLimit(2).detectSupport(gl),[gl]);
  useEffect(()=>()=>{decoder.dispose();},[decoder]);
  return <DecoderContext.Provider value={decoder}>{children}</DecoderContext.Provider>;
}

export function useSceneGLTF(path:string){
  const decoder=useContext(DecoderContext);
  const extend=useCallback((loader:GLTFLoader)=>{if(decoder)loader.setKTX2Loader(decoder);},[decoder]);
  return useGLTF(path,false,true,extend);
}
