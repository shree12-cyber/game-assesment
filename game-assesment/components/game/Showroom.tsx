import { useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, PerspectiveCamera, useProgress } from "@react-three/drei";
import { useGame } from "@/lib/game/store";
import { GarageCar } from "./CarModel";
import { BackSide } from "three";
import { ShowroomArchitecture } from "./ShowroomArchitecture";

/** Locally generated studio reflections; no CDN presets or remote HDR downloads. */
export function StudioEnvironment({outdoor=false,warm=false}:{outdoor?:boolean;warm?:boolean}) {
  const quality=useGame(s=>s.quality);
  return <Environment resolution={quality==="high"?256:128} frames={1} environmentIntensity={outdoor?.55:.65} key={`${outdoor}-${warm}-${quality}`}>
    {outdoor&&<><mesh><sphereGeometry args={[40,24,12]}/><meshBasicMaterial color={warm?"#b9c4cd":"#b9d6e9"} side={BackSide}/></mesh><Lightformer form="rect" intensity={.5} color="#6e715b" scale={[70,70,1]} position={[0,-12,0]} rotation={[-Math.PI/2,0,0]}/><Lightformer form="circle" intensity={warm?5:7} color={warm?"#ffce94":"#fff4df"} scale={5} position={[-20,18,15]} rotation={[0,Math.PI/2,0]}/></>}
    {!outdoor&&<><Lightformer form="rect" intensity={2.5} color="#dbefff" scale={[8, 4, 1]} position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} />
    <Lightformer form="rect" intensity={2} color="#fff5e5" scale={[12, 2, 1]} position={[-5, 3, 1]} rotation={[0, Math.PI / 2, 0]} />
    <Lightformer form="rect" intensity={2} color="#ffd2a8" scale={[10, 2, 1]} position={[5, 3, 0]} rotation={[0, -Math.PI / 2, 0]} /></>}
  </Environment>;
}

export function Showroom({ interactive }: { interactive: boolean }) {
  const { size } = useThree();
  const quality = useGame((s) => s.quality);
  const carId=useGame(s=>s.carId);
  const loading=useProgress(s=>s.active);
  const aspect = size.width / size.height;
  const target: [number, number, number] = aspect < 1 ? interactive?[0, 1.1, 0]:[0,-1.8,0] : interactive ? [-.8, 1.05, 0] : [-1.7, 1.1, 0];
  const cameraPosition: [number, number, number] = aspect < 1 ? [9.4, 3.8, 12.2] : interactive ? [6.7, 2.6, 7.5] : [6.8, 2.5, 7.3];
  return <>
    <StudioEnvironment />
    <PerspectiveCamera makeDefault position={cameraPosition} fov={aspect < 1 ? 44 : 38} near={0.1} far={500} onUpdate={(camera) => camera.lookAt(...target)} />
    <group rotation={[0, -0.45, 0]}><GarageCar rotating={interactive} carId={carId}/></group>
    <ShowroomArchitecture/>
    {!loading&&<ContactShadows key={carId} position={[0, 0.035, 0]} opacity={0.65} scale={13} blur={2.8} far={4} resolution={quality === "high" ? 512 : quality==="low"?128:256} frames={interactive&&quality==="high" ? Infinity : 1} />}
    <rectAreaLight position={[2, 7, 0]} rotation={[-Math.PI / 2, 0, 0]} width={8} height={10} intensity={5} color="#c7ddea" />
    {interactive && <OrbitControls makeDefault target={target} enablePan={false} minDistance={aspect<1?9:5} maxDistance={aspect<1?20:12} minPolarAngle={0.55} maxPolarAngle={1.5} enableDamping dampingFactor={0.06} />}
  </>;
}
