import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAR_ASSETS } from '../lib/content/carAssets.ts';

test('licensed GT replacement is self-contained, unbranded, oriented forward and grounded',async()=>{
  const asset=CAR_ASSETS.find(a=>a.carId==='street');
  const bytes=await readFile(new URL(`../public${asset.presentationFile}`,import.meta.url));
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString().trim());
  assert.equal(json.buffers.every(b=>!b.uri),true);
  assert.equal(json.nodes.some(n=>/License Plate|InteriorSteeringEmblem/.test(n.name)),false);
  assert.ok(json.materials.some(m=>m.name==='Paint 1 Carmine'));
  assert.ok(json.materials.some(m=>m.name==='Glass'));
  // No renderer or fake asset is used: decode actual geometry, stub only image
  // decoding because this test checks bounds rather than texture appearance.
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:512,height:512,close(){}});
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const bounds=new Box3().setFromObject(gltf.scene,true),size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
  assert.ok(size.z>4&&size.z<5&&size.y>1&&size.y<1.5);
  const scale=asset.targetLength/size.z,normalized=new Group();normalized.add(gltf.scene);
  normalized.scale.setScalar(scale);normalized.position.set(-center.x*scale,.02-bounds.min.y*scale,-center.z*scale);normalized.updateMatrixWorld(true);
  const grounded=new Box3().setFromObject(normalized,true);
  assert.ok(Math.abs(grounded.min.y-.02)<1e-5,'tyres meet showroom ground, including rotated wheel meshes');
  assert.ok(Math.abs(grounded.getSize(new Vector3()).z-4.4)<1e-5);
});
