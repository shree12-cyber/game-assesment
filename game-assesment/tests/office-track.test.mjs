import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTIVE_TRACK_IDS, buildTrack } from "../lib/content/tracks.ts";
import { builtinMaps } from "../lib/content/maps.ts";
import { ribbon } from "../lib/content/geometry.ts";
import { validateLayout } from "../lib/maps/racing.ts";
import { placeScenery, sampleTerrainHeight } from "../lib/content/scenery.ts";

test("all three procedural map definitions share road, collision, grid and ordered route data", () => {
  assert.deepEqual(ACTIVE_TRACK_IDS, ["horizon-city","coastal-escape","mountain-rush"]);
  const maps = builtinMaps();
  assert.equal(maps.length, 3);
  for(const map of maps){
  const runtime = buildTrack(map.id);
  validateLayout(runtime.layout);
  assert.equal(runtime.closed, true);
  assert.ok(runtime.length >= 4000 && runtime.length <= 6000);
  assert.equal(runtime.layout.centerline.length, runtime.samples.length);
  assert.equal(runtime.layout.checkpoints.length, 40);
  assert.equal(runtime.layout.startGrid.length, 6);
  assert.equal(runtime.layout.verified.fullLap, true, "solo browser race and full lap simulation have been completed");

  for (let i = 0; i < runtime.samples.length; i++) {
    const sample = runtime.samples[i], route = runtime.layout.centerline[i];
    assert.ok(Math.hypot(sample.position[0] - route[0], sample.position[1] - route[1], sample.position[2] - route[2]) < 1e-6);
    const next = runtime.samples[(i + 1) % runtime.samples.length];
    assert.ok(Math.hypot(next.position[0] - sample.position[0], next.position[1] - sample.position[1], next.position[2] - sample.position[2]) < 7, "no disconnected road segment");
  }

  for (const gate of runtime.layout.checkpoints) {
    let nearest = Infinity;
    for (const sample of runtime.samples) nearest = Math.min(nearest, Math.hypot(...sample.position.map((v, i) => v - gate.center[i])));
    assert.ok(nearest < .01, `checkpoint ${gate.id} sits on the centerline`);
  }
  for (const grid of runtime.layout.startGrid) {
    let nearest = null, distance = Infinity;
    for (const sample of runtime.samples) {
      const d = Math.hypot(sample.position[0] - grid.position[0], sample.position[2] - grid.position[2]);
      if (d < distance) { nearest = sample; distance = d; }
    }
    assert.ok(nearest);
    const lateral = (grid.position[0] - nearest.position[0]) * Math.cos(nearest.yaw) - (grid.position[2] - nearest.position[2]) * Math.sin(nearest.yaw);
    assert.ok(Math.abs(lateral) < runtime.definition.width / 2 - 1, "grid lateral offset is within drivable asphalt width");
  }

  const road = ribbon(runtime, -runtime.definition.width / 2, runtime.definition.width / 2);
  const positions = road.getAttribute("position");
  const first = runtime.samples[0], rightX = Math.cos(first.yaw), rightZ = -Math.sin(first.yaw);
  assert.ok(Math.abs(positions.getX(0) - (first.position[0] - rightX * runtime.definition.width / 2)) < 1e-5);
  assert.ok(Math.abs(positions.getZ(0) - (first.position[2] - rightZ * runtime.definition.width / 2)) < 1e-5);
  assert.ok(Math.abs(positions.getX(1) - (first.position[0] + rightX * runtime.definition.width / 2)) < 1e-5);
  assert.ok(Math.abs(positions.getZ(1) - (first.position[2] + rightZ * runtime.definition.width / 2)) < 1e-5);
  road.dispose();
  }
});

test("scenery placements are stable, grounded to the built terrain, and clear of the road corridor",()=>{
  for(const id of ACTIVE_TRACK_IDS){
    const runtime=buildTrack(id),offset=runtime.definition.width/2+40;
    for(let sampleIndex=0;sampleIndex<runtime.samples.length;sampleIndex+=37){
      for(const side of [-1,1]){
        const lateral=side*offset,p=placeScenery(runtime,"tree",sampleIndex,lateral,3.6,12),again=placeScenery(runtime,"tree",sampleIndex,lateral,3.6,12);
        assert.deepEqual(p,again,"placement remains deterministic for a fixed track definition");
        assert.ok(Math.abs(lateral)-p.footprintRadius>=runtime.definition.width/2+30,"clearance includes road, shoulder and vehicle margin");
        if(p.valid){
          assert.ok(Math.abs(p.position[1]-sampleTerrainHeight(runtime,sampleIndex,lateral))<1e-8,"contact point follows the same terrain equation as terrainRibbon");
          assert.ok(p.roadClearance>=0,"footprint is clear of every section of the full route, including self-near turns");
          assert.ok(p.slope<1.05,"tree placements reject steep slopes");
        }else assert.ok(p.reason==="road-clearance"||p.reason==="slope",`${id} only rejects known placement constraints`);
      }
    }
    const inRoad=placeScenery(runtime,"building",50,0,4,20);
    assert.equal(inRoad.valid,false);
    assert.equal(inRoad.reason,"road-clearance");
  }
});
