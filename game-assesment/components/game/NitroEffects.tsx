import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, InstancedMesh, Mesh, Object3D, PointLight } from "three";
import { useGame } from "@/lib/game/store";

/** Light-weight boost cues attached to the car; camera pose is never touched. */
export function NitroEffects({ externalBoost }: { externalBoost?: () => boolean }) {
  const quality=useGame(s=>s.quality),count=quality==="low"?6:quality==="medium"?12:18;
  const flames = useRef<Group>(null), streaks = useRef<InstancedMesh>(null), glow=useRef<PointLight>(null), strength = useRef(0);
  const dummy = useMemo(() => new Object3D(), []);
  useFrame(({ clock }, dt) => {
    const target = externalBoost ? Number(externalBoost()) : Number(useGame.getState().boosting);
    strength.current += (target - strength.current) * (1 - Math.exp(-dt * 9));
    const power = strength.current;
    if(glow.current)glow.current.intensity=power*2.6;
    if (flames.current) {
      flames.current.visible = power > .012;
      flames.current.scale.set(1, .5 + power * (0.7 + Math.sin(clock.elapsedTime * 48) * .15), .55 + power * .7);
      flames.current.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const material = child.material;
        if (Array.isArray(material)) material.forEach((m) => { if ("opacity" in m) m.opacity = power * .48; });
        else if ("opacity" in material) material.opacity = power * (child.geometry.type === "ConeGeometry" && child.scale.x > .8 ? .48 : .92);
      });
    }
    if (!streaks.current) return;
    const mesh = streaks.current, mat = mesh.material;
    mesh.visible = power > .025;
    if (Array.isArray(mat)) mat.forEach((m) => { if ("opacity" in m) m.opacity = power * .7; });
    else if ("opacity" in mat) mat.opacity = power * .7;
    const time = clock.elapsedTime * (13 + power * 32);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), z = -1.8 - ((row * 2.8 + time) % 25);
      dummy.position.set(side * (1.45 + (row % 3) * .48), .18 + (row % 4) * .42, z);
      dummy.rotation.set(0, 0, side * (row % 2 ? .13 : -.13));
      dummy.scale.set(1, 1, .35 + power * (1.2 + row % 3)); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <>
    <pointLight ref={glow} position={[0,.35,-2.15]} color="#21cfff" intensity={0} distance={5.5} decay={2}/>
    <group ref={flames} visible={false}>
      {[-.52,.52].map((x) => <group key={x} position={[x,.25,-2.02]} rotation={[-Math.PI/2,0,0]}>
        <mesh><coneGeometry args={[.17,1,8,1]}/><meshBasicMaterial color="#08b8ff" transparent opacity={0} depthWrite={false} toneMapped={false}/></mesh>
        <mesh scale={[.56,1.16,.56]}><coneGeometry args={[.12,.82,7,1]}/><meshBasicMaterial color="#c7ffff" transparent opacity={0} depthWrite={false} toneMapped={false}/></mesh>
      </group>)}
    </group>
    <instancedMesh ref={streaks} args={[undefined,undefined,count]} frustumCulled={false} visible={false}>
      <boxGeometry args={[.018,.018,1]}/><meshBasicMaterial color="#b5f6ff" transparent opacity={0} depthWrite={false} toneMapped={false}/>
    </instancedMesh>
  </>;
}
