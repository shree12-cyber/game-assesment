import { useLayoutEffect, useMemo, useRef } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Instances, Instance } from "@react-three/drei";
import { Color, DoubleSide, InstancedMesh, Object3D } from "three";
import { START, START_YAW, TRACK_WIDTH, roadGeometry, trackCurve } from "@/lib/game/track";

const white = new Color("#f1eee5"), orange = new Color("#e2603a");
function RoadDetails() {
  const curbs = useRef<InstancedMesh>(null), stripes = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const dummy = new Object3D();
    for (let i = 0; i < 240; i++) {
      const p = trackCurve.getPointAt(i / 240), t = trackCurve.getTangentAt(i / 240);
      for (let side = 0; side < 2; side++) {
        const sign = side ? 1 : -1;
        dummy.position.set(p.x + t.z * (TRACK_WIDTH / 2 + 0.25) * sign, 0.065, p.z - t.x * (TRACK_WIDTH / 2 + 0.25) * sign);
        dummy.rotation.set(0, Math.atan2(t.x, t.z), 0);
        dummy.scale.set(0.7, 0.1, 2.5); dummy.updateMatrix();
        curbs.current?.setMatrixAt(i * 2 + side, dummy.matrix);
        curbs.current?.setColorAt(i * 2 + side, i % 2 ? white : orange);
      }
      if (i % 3 === 0) {
        dummy.position.set(p.x, 0.055, p.z); dummy.scale.set(0.14, 0.015, 2); dummy.updateMatrix();
        stripes.current?.setMatrixAt(i / 3, dummy.matrix);
      }
    }
    if (curbs.current) { curbs.current.instanceMatrix.needsUpdate = true; if (curbs.current.instanceColor) curbs.current.instanceColor.needsUpdate = true; }
    if (stripes.current) stripes.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <>
    <instancedMesh ref={curbs} args={[undefined, undefined, 480]} receiveShadow><boxGeometry /><meshStandardMaterial roughness={0.9} /></instancedMesh>
    <instancedMesh ref={stripes} args={[undefined, undefined, 80]}><boxGeometry /><meshStandardMaterial color="#e0d7b9" roughness={1} /></instancedMesh>
  </>;
}

function Gate({ t, start = false }: { t: number; start?: boolean }) {
  const p = trackCurve.getPointAt(t), tangent = trackCurve.getTangentAt(t);
  return <group position={[p.x, 0, p.z]} rotation={[0, Math.atan2(tangent.x, tangent.z), 0]}>
    {[-1, 1].map((side) => <group key={side} position={[side * 10, 0, 0]}>
      <RigidBody type="fixed" colliders="cuboid"><mesh position={[0, 3.8, 0]} castShadow><boxGeometry args={[0.65, 7.6, 0.65]} /><meshStandardMaterial color="#26312e" /></mesh></RigidBody>
      <mesh position={[0, 3.8, 0.35]}><boxGeometry args={[0.18, 6.8, 0.03]} /><meshBasicMaterial color="#ff642f" /></mesh>
    </group>)}
    <mesh position={[0, 7.5, 0]} castShadow><boxGeometry args={[20.7, 1.3, 0.8]} /><meshStandardMaterial color="#202c29" /></mesh>
    {Array.from({ length: 13 }, (_, i) => <mesh key={i} position={[-8.4 + i * 1.4, 7.5, 0.415]}><boxGeometry args={[0.65, 0.3, 0.02]} /><meshBasicMaterial color={start ? "#ff723b" : "#dbe9c1"} /></mesh>)}
    {start && Array.from({ length: 34 }, (_, i) => <mesh key={i} position={[-8 + (i % 17), 0.06, Math.floor(i / 17) * 0.8]}><boxGeometry args={[1, 0.025, 0.8]} /><meshStandardMaterial color={(i + Math.floor(i / 17)) % 2 ? "#eee9df" : "#242b2a"} /></mesh>)}
  </group>;
}

function Barriers() {
  const segments = useMemo(() => Array.from({ length: 80 }, (_, i) => {
    const p = trackCurve.getPointAt(i / 80), t = trackCurve.getTangentAt(i / 80);
    return { x: p.x + t.z * 11.4, z: p.z - t.x * 11.4, angle: Math.atan2(t.x, t.z) };
  }).filter((_, i) => !(i >= 8 && i <= 12) && !(i >= 58 && i <= 61)), []);
  return <RigidBody type="fixed" colliders={false}>
    {segments.map((s, i) => <CuboidCollider key={i} position={[s.x, 0.7, s.z]} rotation={[0, s.angle, 0]} args={[0.23, 0.7, 3.3]} />)}
    <Instances limit={80} castShadow receiveShadow><boxGeometry args={[0.46, 1.4, 6.6]} /><meshStandardMaterial roughness={0.85} />
      {segments.map((s, i) => <Instance key={i} position={[s.x, 0.7, s.z]} rotation={[0, s.angle, 0]} color={i % 4 === 0 ? "#ef6b3c" : "#d1c9b8"} />)}
    </Instances>
    <Instances limit={80}><boxGeometry args={[0.025, 0.13, 6.3]} /><meshStandardMaterial color="#303c36" />
      {segments.map((s, i) => <Instance key={i} position={[s.x - Math.cos(s.angle) * 0.25, 1, s.z + Math.sin(s.angle) * 0.25]} rotation={[0, s.angle, 0]} />)}
    </Instances>
  </RigidBody>;
}

function Ramp() {
  return <group position={[2, 0, 27]} rotation={[0, Math.PI + 0.2, 0]}>
    <RigidBody type="fixed" colliders="cuboid"><mesh position={[0, 0.95, 0]} rotation={[-0.15, 0, 0]} receiveShadow castShadow><boxGeometry args={[8, 0.4, 14]} /><meshStandardMaterial color="#454f4c" roughness={0.9} /></mesh></RigidBody>
    {[-2, 0, 2].map((x) => <mesh key={x} position={[x, 1.22, 0]} rotation={[-0.15, 0, 0]}><boxGeometry args={[0.25, 0.02, 12]} /><meshStandardMaterial color="#f17742" /></mesh>)}
  </group>;
}

export function Track() {
  const geometry = useMemo(() => roadGeometry(), []);
  return <>
    <RigidBody type="fixed" colliders={false} friction={1}>
      <CuboidCollider args={[600, 1, 600]} position={[0, -1, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[1200, 1200]} /><meshStandardMaterial color="#c7a77c" roughness={1} /></mesh>
    </RigidBody>
    <mesh geometry={geometry} receiveShadow><meshStandardMaterial color="#414847" roughness={0.98} side={DoubleSide} /></mesh>
    <RoadDetails /><Barriers /><Gate t={0} start /><Gate t={0.27} /><Gate t={0.62} /><Ramp />
    <group position={[START.x, 0.08, START.z]} rotation={[0, START_YAW, 0]}>
      {[-5, 5].map((x) => <mesh key={x} position={[x, 0, 2]}><boxGeometry args={[2.5, 0.015, 0.15]} /><meshStandardMaterial color="#eee9df" /></mesh>)}
    </group>
  </>;
}

function Palm({ position, scale = 1, rotation = 0 }: { position: [number, number, number]; scale?: number; rotation?: number }) {
  return <group position={position} scale={scale} rotation={[0, rotation, -0.08]}>
    <mesh position={[0, 3.5, 0]} castShadow><cylinderGeometry args={[0.17, 0.33, 7, 7]} /><meshStandardMaterial color="#76654a" roughness={1} /></mesh>
    {Array.from({ length: 7 }, (_, i) => <group key={i} position={[0, 7, 0]} rotation={[0, i * Math.PI * 2 / 7, 0]}><mesh position={[0, -0.1, 1.6]} rotation={[Math.PI / 2 + 0.22, 0, 0]} castShadow><coneGeometry args={[0.65, 4.4, 3]} /><meshStandardMaterial color={i % 2 ? "#62784b" : "#405e3e"} roughness={1} side={DoubleSide} /></mesh></group>)}
  </group>;
}

export function Scenery() {
  return <>
    {Array.from({ length: 26 }, (_, i) => {
      const angle = i * Math.PI * 2 / 26, radius = 240 + Math.sin(i * 7) * 45;
      const height = 24 + (Math.sin(i * 23) + 1) * 34;
      return <mesh key={i} position={[Math.cos(angle) * radius, height * 0.22 - 8, Math.sin(angle) * radius]} scale={[60 + i % 4 * 12, height, 55]} rotation={[0, i * 0.6, 0]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={i % 3 ? "#b39a7b" : "#988c77"} roughness={1} flatShading /></mesh>;
    })}
    {Array.from({ length: 23 }, (_, i) => {
      const p = trackCurve.getPointAt(i / 23), t = trackCurve.getTangentAt(i / 23);
      return <Palm key={i} position={[p.x - t.z * (18 + i % 3 * 3), 0, p.z + t.x * (18 + i % 3 * 3)]} scale={0.8 + i % 4 * 0.13} rotation={i * 2} />;
    })}
    <Instances limit={70} castShadow receiveShadow>
      <dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#a18d6c" roughness={1} />
      {Array.from({ length: 70 }, (_, i) => {
        const a = i * 2.399, r = 135 + i % 9 * 8;
        return <Instance key={i} position={[Math.cos(a) * r, 0.5, Math.sin(a) * r]} scale={[1 + i % 3, 0.7 + i % 2, 1.3]} rotation={[i, i, 0]} />;
      })}
    </Instances>
    <group position={[-54, 0, 88]} rotation={[0, -0.15, 0]}>
      {[0, 1, 2].map((i) => <group key={i} position={[i * 13, 0, 0]}>
        <mesh position={[0, 2.1, 0]} castShadow><boxGeometry args={[11, 4.2, 7]} /><meshStandardMaterial color="#e1dac8" roughness={0.8} /></mesh>
        <mesh position={[0, 4.25, 0]} castShadow><boxGeometry args={[11.7, 0.25, 7.7]} /><meshStandardMaterial color="#263b32" /></mesh>
        <mesh position={[0, 2, -3.55]}><boxGeometry args={[8, 2.8, 0.05]} /><meshStandardMaterial color="#273834" /></mesh>
        <mesh position={[0, 3.7, -3.65]}><boxGeometry args={[6, 0.3, 0.05]} /><meshBasicMaterial color="#ff703d" /></mesh>
      </group>)}
    </group>
    {[-82, -48, -13, 23].map((x, i) => <group key={x} position={[x, 0, 83]}>
      <mesh position={[0, 5.1, 0]}><cylinderGeometry args={[0.05, 0.07, 10.2, 6]} /><meshStandardMaterial color="#313c35" /></mesh>
      <mesh position={[0.9, 7.5, 0]}><boxGeometry args={[1.8, 4.5, 0.06]} /><meshStandardMaterial color={i % 2 ? "#ed6535" : "#253b34"} side={DoubleSide} /></mesh>
    </group>)}
    <group position={[23, 0, 4]}><mesh position={[0, 0.25, 0]} receiveShadow><cylinderGeometry args={[14, 15, 0.5, 48]} /><meshStandardMaterial color="#b59a71" /></mesh><Palm position={[0, 0.5, 0]} scale={1.5} /><Palm position={[5, 0.5, -3]} scale={1.1} /></group>
  </>;
}
