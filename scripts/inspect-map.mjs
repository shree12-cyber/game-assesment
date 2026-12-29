import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import { readGlb } from "../lib/maps/glb.ts";

const filename = path.resolve(process.argv[2] || "public/maps/club-circuit/environment.glb");
try {
  const bytes = await readFile(filename), { json } = readGlb(bytes);
  const nodes = [], bounds = new Box3();
  let triangles = 0, primitives = 0;
  const visit = (index, parent = new Matrix4()) => {
    const node = json.nodes[index];
    const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(new Vector3().fromArray(node.translation || [0, 0, 0]), new Quaternion().fromArray(node.rotation || [0, 0, 0, 1]), new Vector3().fromArray(node.scale || [1, 1, 1]));
    const matrix = parent.clone().multiply(local);
    if (node.mesh !== undefined) {
      const mesh = json.meshes[node.mesh];
      const entry = { node: node.name || `(unnamed node ${index})`, mesh: mesh.name || `(mesh ${node.mesh})`, triangles: 0, bounds: null };
      const nodeBounds = new Box3();
      for (const primitive of mesh.primitives) {
        primitives++;
        const accessor = json.accessors?.[primitive.attributes?.POSITION];
        const count = primitive.indices !== undefined ? json.accessors?.[primitive.indices]?.count : accessor?.count;
        if ((primitive.mode ?? 4) === 4) entry.triangles += (count || 0) / 3;
        if (accessor?.min && accessor?.max) nodeBounds.union(new Box3(new Vector3().fromArray(accessor.min), new Vector3().fromArray(accessor.max)).applyMatrix4(matrix));
      }
      if (!nodeBounds.isEmpty()) { bounds.union(nodeBounds); entry.bounds = { min: nodeBounds.min.toArray(), max: nodeBounds.max.toArray() }; }
      triangles += entry.triangles; nodes.push(entry);
    }
    for (const child of node.children || []) visit(child, matrix);
  };
  const scene = json.scenes?.[json.scene ?? 0];
  if (!scene) throw new Error("The GLB has no default scene.");
  for (const index of scene.nodes || []) visit(index);
  const report = {
    filename, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length,
    triangles, materialDrawGroups: primitives, materials: (json.materials || []).map((m, i) => m.name || `Material ${i}`),
    embeddedImages: json.images?.length || 0, extensions: json.extensionsUsed || [],
    bounds: bounds.isEmpty() ? null : { min: bounds.min.toArray(), max: bounds.max.toArray(), size: bounds.getSize(new Vector3()).toArray() },
    nodes,
    next: "Inspect road and obstacle nodes, measure scale/spawn/centerline/gates, then drive a full lap. This report does not assert driveability.",
  };
  await mkdir(".artifacts", { recursive: true });
  await writeFile(".artifacts/map-inspection.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(`Map inspection could not run: ${error.message}\nExpected file: ${filename}\nDownload the original GLB from the creator; do not create an empty placeholder.`);
  process.exitCode = 1;
}
