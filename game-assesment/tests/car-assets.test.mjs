import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { CAR_ASSETS } from "../lib/content/carAssets.ts";
import { CARS } from "../lib/content/cars.ts";
import { ENGINE_PROFILES, validateEngineProfiles } from "../lib/content/engineProfiles.ts";
import { builtinMaps } from "../lib/content/maps.ts";
import { getMapCatalog } from "../lib/maps/catalog.server.ts";

test("the eight car registry entries point to valid, self-contained GLB vehicle scenes", async () => {
  assert.equal(CAR_ASSETS.length, 8);
  assert.equal(new Set(CAR_ASSETS.map((asset) => asset.carId)).size, 8);
  for (const asset of CAR_ASSETS) {
    const bytes = await readFile(new URL(`../public${asset.file}`, import.meta.url));
    assert.equal(bytes.readUInt32LE(0), 0x46546c67, `${asset.file} magic`);
    assert.equal(bytes.readUInt32LE(4), 2, `${asset.file} glTF version`);
    assert.equal(bytes.readUInt32LE(8), bytes.length, `${asset.file} declared size`);
    const jsonLength = bytes.readUInt32LE(12);
    const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString().trim());
    assert.ok(gltf.scenes?.length && gltf.meshes?.length, `${asset.file} has a renderable scene`);
    assert.ok(gltf.images?.length && gltf.materials?.length, `${asset.file} has embedded visual materials`);
    assert.equal(gltf.buffers?.every((buffer) => !buffer.uri || buffer.uri.startsWith("data:")), true);
  }
});

test("every selectable vehicle has a real asset and balanced driving configuration", () => {
  assert.equal(CARS.length, 8);
  for (const car of CARS) {
    const asset = CAR_ASSETS.find((candidate) => candidate.carId === car.id);
    assert.ok(asset, `${car.id} registry mapping`);
    assert.ok(asset.targetLength >= 4.4 && asset.targetLength <= 4.8);
    assert.ok(car.maxSpeed > 50 && car.maxSpeed < 90);
    assert.ok(car.engineForce > 0 && car.grip > 0 && car.brake > 0);
  }
});

test("each selectable car has a distinct, explicitly synthesized engine identity",()=>{
  assert.deepEqual(validateEngineProfiles(),[]);
  assert.equal(Object.keys(ENGINE_PROFILES).length,8);
  assert.equal(new Set(Object.values(ENGINE_PROFILES).map(profile=>profile.identity)).size,8);
  assert.ok(Object.values(ENGINE_PROFILES).every(profile=>profile.idleHz>0&&profile.redlineHz>profile.idleHz&&profile.harmonic>1));
});

test("the three original spline tracks are the only built-in race maps", async () => {
  const maps = builtinMaps();
  assert.deepEqual(maps.map((map) => map.id), ["horizon-city", "coastal-escape", "mountain-rush"]);
  assert.ok(maps.every((map) => map.status === "ready" && map.kind === "builtin" && map.layout?.checkpoints.length === 40));
  assert.ok(maps.every((map) => map.assetUrl === null && map.previewUrl?.endsWith(`${map.id}-race.jpg`)));
  for(const map of maps){
    const image=await readFile(new URL(`../public${map.previewUrl}`,import.meta.url));
    assert.equal(image.readUInt16BE(0),0xffd8,"track card uses a real captured JPEG");
    assert.ok(image.length>10000,"track preview is not an empty placeholder");
  }
});
test("server map catalog exposes generated definitions and no imported GLBs", async()=>{
 const catalog=await getMapCatalog();
 assert.deepEqual(catalog.map(map=>map.id),["horizon-city","coastal-escape","mountain-rush"]);
 assert.ok(catalog.every(map=>map.assetUrl===null&&map.layout?.verified.fullLap));
});
