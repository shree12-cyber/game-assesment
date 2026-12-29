import { BufferGeometry, Group, Mesh, Vector3 } from "three";

export interface MeshColliderData { id: string; name: string; vertices: Float32Array; indices: Uint32Array }

/** Bake the exact imported world-space triangles, including all parent transforms. */
export function extractCollisionMeshes(root: Group, names: readonly string[]): MeshColliderData[] {
  if (!names.length) return [];
  root.updateWorldMatrix(true, true);
  const seen = new Set<string>(), output: MeshColliderData[] = [], p = new Vector3();
  for (const name of names) {
    const matches: Group[] = [];
    root.traverse((object) => { if (object.name === name) matches.push(object as Group); });
    if (matches.length !== 1) throw new Error(`Collision node '${name}' must identify exactly one imported node.`);
    matches[0].traverse((object) => {
      if (!(object instanceof Mesh) || seen.has(object.uuid)) return;
      seen.add(object.uuid);
      const geometry = object.geometry as BufferGeometry, positions = geometry.getAttribute("position");
      if (!positions || positions.count < 3) return;
      const vertices = new Float32Array(positions.count * 3);
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
        vertices.set([p.x, p.y, p.z], i * 3);
      }
      const indices = geometry.index ? Uint32Array.from(geometry.index.array) : Uint32Array.from({ length: positions.count }, (_, i) => i);
      if (indices.length % 3 !== 0 || vertices.some((n) => !Number.isFinite(n)) || indices.some((n) => n >= positions.count)) throw new Error(`Invalid triangle geometry in '${name}'.`);
      if (object.matrixWorld.determinant() < 0) {
        for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
      }
      output.push({ id: object.uuid, name: object.name || name, vertices, indices });
    });
  }
  if (!output.length) throw new Error("No collision triangles were found in the calibrated nodes.");
  return output;
}
