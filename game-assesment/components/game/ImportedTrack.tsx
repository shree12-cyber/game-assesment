import { Component, useEffect, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { Group, Mesh } from "three";
import { extractCollisionMeshes } from "@/lib/maps/colliders";
import type { InstalledMap } from "@/lib/maps/types";
import { useGame } from "@/lib/game/store";
import { customScenes } from "@/lib/maps/custom";

export class MapBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state: { error: string | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error: error.message }; }
  componentDidCatch(error: Error) { useGame.setState({ ready: false, mapError: error.message, paused: true }); }
  render() { return this.state.error ? null : this.props.children; }
}

export function ImportedTrack({ map }: { map: InstalledMap }) {
  if(map.kind==="custom") {const scene=customScenes.get(map.id);if(!scene)throw new Error("This custom scene is no longer in memory. Import it again.");return <PhysicalMap scene={scene} map={map}/>;}
  return <LibraryMap map={map}/>;
}
function LibraryMap({map}:{map:InstalledMap}){
  if (!map.assetUrl || !map.layout) throw new Error("A verified environment and calibration are required.");
  const { scene } = useGLTF(map.assetUrl, false);
  return <PhysicalMap scene={scene} map={map}/>;
}
function PhysicalMap({scene,map}:{scene:Group;map:InstalledMap}){
  const prepared = useMemo(() => {
    const root = new Group(), model = scene.clone(true), layout = map.layout!;
    root.add(model);
    root.scale.setScalar(layout.transform.scale);
    root.rotation.y = layout.transform.rotationY;
    root.position.fromArray(layout.transform.offset);
    root.updateWorldMatrix(true, true);
    model.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.frustumCulled = true;
      object.receiveShadow = true;
      object.castShadow = !(Array.isArray(object.material) ? object.material.some((m) => m.transparent) : object.material.transparent);
    });
    const road = extractCollisionMeshes(root, layout.roadNodes);
    const roadIds = new Set(road.map((mesh) => mesh.id));
    const obstacles = extractCollisionMeshes(root, layout.collisionNodes.filter((n) => !layout.roadNodes.includes(n))).filter((mesh) => !roadIds.has(mesh.id));
    return { root, road, obstacles };
  }, [scene, map.layout]);
  useEffect(() => () => useGame.setState({ ready: false }), []);
  return <>
    <primitive object={prepared.root} dispose={null} />
    <RigidBody type="fixed" colliders={false}>
      {prepared.road.map((mesh, i) => <TrimeshCollider key={`road-${i}`} args={[mesh.vertices, mesh.indices]} friction={1.1} restitution={0} />)}
      {prepared.obstacles.map((mesh, i) => <TrimeshCollider key={`obstacle-${i}`} args={[mesh.vertices, mesh.indices]} friction={0.5} restitution={0.05} />)}
    </RigidBody>
  </>;
}
