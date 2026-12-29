import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Group, Mesh, PlaneGeometry } from "three";
import { validateLayout, crossedGate, advanceCheckpoint, mapProjection, routeLength } from "../lib/maps/racing.ts";
import { readGlb } from "../lib/maps/glb.ts";
import { inspectInstalledMap } from "../lib/maps/catalog.server.ts";
import { MAP_DEFINITIONS } from "../lib/maps/registry.ts";
import { extractCollisionMeshes } from "../lib/maps/colliders.ts";
import { createVehicle, driveVehicle } from "../lib/game/vehicle.ts";

const gate = (id, z) => ({ id, center: [0, 1, z], normal: [0, 0, 1], halfWidth: 5, height: 4 });
const layout = (hash = "a".repeat(64)) => ({
  version: 1, modelSha256: hash, transform: { scale: 1, rotationY: 0, offset: [0, 0, 0] },
  startGrid: [{ position: [0, 1.2, 1], yaw: 0 }], checkpoints: [gate("finish", 0), gate("sector-one", 10), gate("sector-two", 20)],
  centerline: [[0, 0, 0], [0, 0, 10], [0, 0, 20], [10, 0, 25], [20, 0, 20], [20, 0, 10], [20, 0, 0], [10, 0, -5]],
  collisionNodes: ["TestSurface"], roadNodes: ["TestSurface"], bounds: { min: [-50, -10, -50], max: [50, 10, 50] },
  difficulty: "Club", verified: { geometry: true, collisions: true, fullLap: true },
});

// Synthetic triangle ONLY for file-format unit tests. Never written to public/ or offered as a map.
function testGlb() {
  const json = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: "TestSurface", mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], buffers: [{ byteLength: 42 }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [10, 0, 10] }, { bufferView: 1, componentType: 5123, count: 3, type: "SCALAR" }] };
  const encoded = Buffer.from(JSON.stringify(json)), jsonBytes = Buffer.alloc(Math.ceil(encoded.length / 4) * 4, 32);
  encoded.copy(jsonBytes);
  const binary = Buffer.alloc(44);
  [0, 0, 0, 10, 0, 0, 0, 0, 10].forEach((n, i) => binary.writeFloatLE(n, i * 4));
  [0, 2, 1].forEach((n, i) => binary.writeUInt16LE(n, 36 + i * 2));
  const bytes = Buffer.alloc(28 + jsonBytes.length + binary.length);
  bytes.write("glTF"); bytes.writeUInt32LE(2, 4); bytes.writeUInt32LE(bytes.length, 8);
  bytes.writeUInt32LE(jsonBytes.length, 12); bytes.writeUInt32LE(0x4e4f534a, 16); jsonBytes.copy(bytes, 20);
  bytes.writeUInt32LE(binary.length, 20 + jsonBytes.length); bytes.writeUInt32LE(0x004e4942, 24 + jsonBytes.length); binary.copy(bytes, 28 + jsonBytes.length);
  return bytes;
}

test("checkpoint crossing is directional, bounded and swept at high speed", () => {
  const g = gate("finish", 0);
  assert.ok(crossedGate([0, 1, -100], [0, 1, 100], g));
  assert.equal(crossedGate([0, 1, 1], [0, 1, -1], g), false);
  assert.equal(crossedGate([6, 1, -1], [6, 1, 1], g), false);
  assert.equal(crossedGate([0, 6, -1], [0, 6, 1], g), false);
  assert.equal(crossedGate([0, 1, -1], [0, 1, -0.1], g), false);
});
test("lap progression rejects skipped gates and finishes only after the ordered sectors", () => {
  const gates = layout().checkpoints;
  assert.deepEqual(advanceCheckpoint(1, [0, 1, 19], [0, 1, 21], gates), { next: 1, finishedLap: false });
  assert.deepEqual(advanceCheckpoint(1, [0, 1, 9], [0, 1, 11], gates), { next: 2, finishedLap: false });
  assert.deepEqual(advanceCheckpoint(2, [0, 1, 19], [0, 1, 21], gates), { next: 0, finishedLap: false });
  assert.deepEqual(advanceCheckpoint(0, [0, 1, 1], [0, 1, -1], gates), { next: 0, finishedLap: false });
  assert.deepEqual(advanceCheckpoint(0, [0, 1, -1], [0, 1, 1], gates), { next: 1, finishedLap: true });
});
test("layout validation rejects invalid scale, duplicate gates, missing colliders and out-of-bounds grids", () => {
  validateLayout(layout());
  const a = layout(); a.transform.scale = 0; assert.throws(() => validateLayout(a), /transform/);
  const b = layout(); b.checkpoints[1].id = "finish"; assert.throws(() => validateLayout(b), /duplicated/);
  const c = layout(); c.collisionNodes = []; assert.throws(() => validateLayout(c), /node names/);
  const d = layout(); d.startGrid[0].position = [500, 0, 0]; assert.throws(() => validateLayout(d), /bounds/);
});
test("minimap uses measured route bounds and length includes elevation", () => {
  const points = layout().centerline, projection = mapProjection(points);
  for (const [x, , z] of points) {
    const [mx, my] = projection.project(x, z);
    assert.ok(mx >= 15 && mx <= 205 && my >= 15 && my <= 155);
  }
  assert.equal(routeLength([[0, 0, 0], [3, 4, 0]]), 10);
});
test("GLB validation rejects HTML, truncated binaries and empty scenes", () => {
  assert.throws(() => readGlb(Buffer.from("<html>not a model</html>")));
  const good = testGlb(); assert.equal(readGlb(good).json.nodes[0].name, "TestSurface");
  assert.throws(() => readGlb(good.subarray(0, good.length - 1)));
});
test("catalog never advertises missing files or an uncalibrated model as driveable", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "apex-map-test-"));
  try {
    assert.equal(MAP_DEFINITIONS.length, 0, "downloaded maps are not part of active configuration");
    const def = { id:"test-map", name:"Test map", subtitle:"test", author:"test", sourceUrl:"", downloadUrl:"", license:"test", description:"test", publisherSpecs:"test" };
    const missing = await inspectInstalledMap(def, root);
    assert.equal(missing.status, "missing"); assert.equal(missing.assetUrl, null); assert.equal(missing.previewUrl, null);
    const directory = path.join(root, "assets", "maps", def.id); await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "scene.glb"), "<html>Access denied</html>");
    assert.equal((await inspectInstalledMap(def, root)).status, "invalid");
    const bytes = testGlb(); await writeFile(path.join(directory, "scene.glb"), bytes);
    assert.equal((await inspectInstalledMap(def, root)).status, "needs-calibration");
    const calibration = layout(createHash("sha256").update(bytes).digest("hex"));
    calibration.verified.fullLap = false;
    await writeFile(path.join(directory, "layout.json"), JSON.stringify(calibration));
    assert.equal((await inspectInstalledMap(def, root)).status, "needs-calibration");
    calibration.verified.fullLap = true;
    await writeFile(path.join(directory, "layout.json"), JSON.stringify(calibration));
    assert.equal((await inspectInstalledMap(def, root)).status, "ready");
    calibration.modelSha256 = "0".repeat(64);
    await writeFile(path.join(directory, "layout.json"), JSON.stringify(calibration));
    assert.equal((await inspectInstalledMap(def, root)).status, "needs-calibration");
  } finally {
    const resolved = path.resolve(root), expected = path.resolve(os.tmpdir()) + path.sep;
    if (resolved.startsWith(expected) && path.basename(resolved).startsWith("apex-map-test-")) await rm(resolved, { recursive: true });
  }
});
test("collider baking preserves nested model transforms and refuses ambiguous node names", () => {
  const root = new Group(); root.position.set(12, 3, -8); root.scale.setScalar(2);
  const group = new Group(); group.position.y = 1; group.name = "RoadGroup";
  const mesh = new Mesh(new PlaneGeometry(10, 10)); mesh.name = "Road"; mesh.rotation.x = -Math.PI / 2; group.add(mesh); root.add(group);
  const [data] = extractCollisionMeshes(root, ["RoadGroup"]);
  assert.equal(data.vertices[1], 5);
  assert.ok(Math.abs(data.vertices[0] - 2) < 0.001);
  assert.throws(() => extractCollisionMeshes(root, ["Absent"]), /exactly one/);
  const duplicate = mesh.clone(); group.add(duplicate);
  assert.throws(() => extractCollisionMeshes(root, ["Road"]), /exactly one/);
  mesh.geometry.dispose();
});
test("vehicle suspension drives on extracted raised trimesh geometry without a flat fallback ground", async () => {
  const require = createRequire(import.meta.url), R = createRequire(require.resolve("@react-three/rapier"))("@dimforge/rapier3d-compat");
  await R.init();
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  const root = new Group(), mesh = new Mesh(new PlaneGeometry(150, 150, 2, 2)); mesh.name = "TestSurface"; mesh.rotation.x = -Math.PI / 2; root.position.set(23, 4, -10); root.rotation.y = 0.3; root.add(mesh);
  try {
    const [data] = extractCollisionMeshes(root, ["TestSurface"]);
    world.createCollider(R.ColliderDesc.trimesh(data.vertices, data.indices));
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(23, 5.2, -10).setLinearDamping(0.035).setAngularDamping(2.6));
    world.createCollider(R.ColliderDesc.cuboid(0.88, 0.28, 1.95).setTranslation(0, 0.05, 0).setMass(1050), body);
    const vehicle = createVehicle(world, body);
    const input = { accelerate: false, brake: false, left: false, right: false, drift: false, nitro: false };
    for (let i = 0; i < 240; i++) { driveVehicle(vehicle, { ...input, accelerate: i >= 120 }, 1 / 60, 100, 0); world.step(); }
    assert.ok(body.translation().y > 4.3 && body.translation().y < 5);
    assert.ok(body.translation().z > -5, "car drives on the raised mesh");
    assert.ok([0, 1, 2, 3].every((i) => vehicle.wheelIsInContact(i)));
  } finally { world.free(); mesh.geometry.dispose(); }
});
