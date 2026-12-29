import { useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { useGame } from "@/lib/game/store";
import { GarageCar } from "./CarModel";

/** Locally generated studio reflections; no CDN presets or remote HDR downloads. */
export function StudioEnvironment() {
  return <Environment resolution={128} frames={1}>
    <Lightformer form="rect" intensity={4} color="#dbefff" scale={[8, 4, 1]} position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} />
    <Lightformer form="rect" intensity={3} color="#fff5e5" scale={[12, 2, 1]} position={[-5, 3, 1]} rotation={[0, Math.PI / 2, 0]} />
    <Lightformer form="rect" intensity={2} color="#ffd2a8" scale={[10, 2, 1]} position={[5, 3, 0]} rotation={[0, -Math.PI / 2, 0]} />
  </Environment>;
}

export function Showroom({ interactive }: { interactive: boolean }) {
  const { size } = useThree();
  const quality = useGame((s) => s.quality);
  const carId=useGame(s=>s.carId);
  const aspect = size.width / size.height;
  const target: [number, number, number] = aspect < 1 ? [-0.6, 1.1, 0] : interactive ? [-1.05, 0.65, 0] : [-1.85, 0.8, 0];
  const cameraPosition: [number, number, number] = aspect < 1 ? [7.4, 3, 8] : interactive ? [5.2, 2.6, 6.1] : [5.1, 2.35, 5.9];
  return <>
    <StudioEnvironment />
    <PerspectiveCamera makeDefault position={cameraPosition} fov={aspect < 1 ? 44 : 38} near={0.1} far={500} onUpdate={(camera) => camera.lookAt(...target)} />
    <group rotation={[0, -0.45, 0]}><GarageCar rotating={interactive} carId={carId}/></group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[300, 300]} /><meshStandardMaterial color="#242a2f" metalness={0.28} roughness={0.38} /></mesh>
    <ContactShadows position={[0, 0.015, 0]} opacity={0.65} scale={13} blur={2.8} far={4} resolution={quality === "high" ? 512 : 256} frames={interactive ? Infinity : 1} />
    <mesh position={[0, 0.019, -4.5]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 0.035]} /><meshBasicMaterial color="#ff783f" /></mesh>
    <mesh position={[0, 0.019, 5.8]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 0.025]} /><meshBasicMaterial color="#697b86" /></mesh>
    <rectAreaLight position={[2, 7, 0]} rotation={[-Math.PI / 2, 0, 0]} width={8} height={10} intensity={5} color="#c7ddea" />
    {interactive && <OrbitControls makeDefault target={target} enablePan={false} minDistance={5} maxDistance={12} minPolarAngle={0.55} maxPolarAngle={1.5} enableDamping dampingFactor={0.06} />}
  </>;
}
