import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTIVE_TRACK_IDS, buildTrack } from "../lib/content/tracks.ts";
import { planTrackside, planCityAvenue, planUrbanTrees, planEnvironmentScenery, roadsideClearance } from "../lib/content/roadside.ts";
import { cityLayout } from "../lib/content/city.ts";
import { terrainRibbon, terrainSkirt, visibleTerrain } from "../lib/content/geometry.ts";
import { sampleTerrainHeight, TERRAIN_OFFSETS } from "../lib/content/scenery.ts";

test("roadside modules are deterministic, finite and clear of every road span at each quality",()=>{
  for(const id of ACTIVE_TRACK_IDS)for(const quality of ['low','medium','high']){
    const runtime=buildTrack(id),plan=planTrackside(runtime,quality);
    assert.deepEqual(plan,planTrackside(runtime,quality));
    for(const part of [...plan.posts.flat(),...plan.lamps.flat(),...plan.lights.flat(),...plan.signs.flat()]){
      assert.ok([...part.position,...part.scale,part.yaw].every(Number.isFinite));
      assert.ok(part.scale.every(v=>v>0));
    }
    for(const lamp of plan.lamps.flat()){
      const p=[lamp.position[0]+Math.cos(lamp.yaw)*1.2,lamp.position[1],lamp.position[2]-Math.sin(lamp.yaw)*1.2];
      assert.equal(roadsideClearance(runtime,p,1.6,8),true,`${id} lamp arm avoids all spans`);
    }
    for(const sign of plan.signs.flat())assert.equal(roadsideClearance(runtime,[sign.position[0],sign.position[1]-3.6,sign.position[2]],2,4.6),true);
    const first=runtime.samples[0].position;
    assert.equal(roadsideClearance(runtime,first,1,8),false,"reject an object on the main road");
  }
});

test("scenic terrain cannot bleed through asphalt and its physical triangle data stays intact",()=>{
  const physical=terrainRibbon(buildTrack('mountain-rush')),before=Array.from(physical.index.array),visible=visibleTerrain(physical);
  assert.deepEqual(Array.from(physical.index.array),before);
  for(let i=0;i<visible.index.count;i+=3){
    const columns=[visible.index.getX(i)%9,visible.index.getX(i+1)%9,visible.index.getX(i+2)%9];
    assert.ok(Math.max(...columns)<=3||Math.min(...columns)>=5);
  }
  visible.dispose();physical.dispose();
});

test("vegetation contact uses the actual terrain mesh between cross-section vertices",()=>{
  for(const id of ['coastal-escape','mountain-rush']){
    const runtime=buildTrack(id),geometry=terrainRibbon(runtime),position=geometry.getAttribute('position');
    for(let sample=0;sample<runtime.samples.length;sample+=37)for(let offset=1;offset<TERRAIN_OFFSETS.length;offset++){
      const a=TERRAIN_OFFSETS[offset-1],b=TERRAIN_OFFSETS[offset],t=.37,lateral=a+(b-a)*t;
      const expected=position.getY(sample*9+offset-1)*(1-t)+position.getY(sample*9+offset)*t;
      assert.ok(Math.abs(sampleTerrainHeight(runtime,sample,lateral)-expected)<1e-4);
    }
    geometry.dispose();
  }
});

test("detail presets retain shared world anchors and cliff faces meet terrain without seams",()=>{
  for(const id of ACTIVE_TRACK_IDS){
    const runtime=buildTrack(id),master=planEnvironmentScenery(runtime,'high'),key=p=>JSON.stringify([p.position,p.height,p.kind]);
    const all=new Set(master.map(key));
    for(const quality of ['low','medium'])for(const p of planEnvironmentScenery(runtime,quality))assert.ok(all.has(key(p)),"presets only omit shared scenic objects");
    if(id==='horizon-city'){
      const a=cityLayout(runtime),b=cityLayout(runtime);assert.deepEqual(a,b);
      assert.ok(a.accepted.length>60);
      for(const building of a.accepted){assert.equal(building.placement.valid,true);assert.equal(building.position[1],0);}
    }else{
      const terrain=terrainRibbon(runtime),cliffs=terrainSkirt(runtime),top=terrain.getAttribute('position'),edge=cliffs.getAttribute('position');
      for(const i of [...Array.from({length:Math.ceil(runtime.samples.length/19)},(_,i)=>i*19),runtime.samples.length]){
        for(let c=0;c<3;c++)assert.ok(Math.abs(top.array[(i*9)*3+c]-edge.array[(i*2)*3+c])<1e-4,"left cliff meets original terrain edge");
        for(let c=0;c<3;c++)assert.ok(Math.abs(top.array[(i*9+8)*3+c]-edge.array[((runtime.samples.length+1)*2+i*2)*3+c])<1e-4,"right cliff meets original terrain edge");
      }
      terrain.dispose();cliffs.dispose();
    }
  }
});

test("urban planting rejects buildings and road corridors, and stays grounded",()=>{
  const runtime=buildTrack("horizon-city"),sample=runtime.samples[20];
  const buildings=[{position:[sample.position[0]+70,0,sample.position[2]],size:[30,60,30]}];
  for(const quality of ['low','medium','high'])for(const tree of planUrbanTrees(runtime,buildings,quality)){
    assert.equal(tree.valid,true);assert.equal(tree.position[1],0);
    assert.ok(tree.roadClearance>=0);
    for(const b of buildings)assert.ok(Math.hypot(tree.position[0]-b.position[0],tree.position[2]-b.position[2])>Math.hypot(b.size[0],b.size[2])*.5+4.5);
  }
});


test("city avenue planters have safe footprints, ground contact and shared quality anchors",()=>{
  const runtime=buildTrack('horizon-city'),full=planCityAvenue(runtime,'high'),low=planCityAvenue(runtime,'low');
  assert.ok(full.trees.length>50);
  for(let i=0;i<full.trees.length;i++){
    const tree=full.trees[i],planter=full.planters[i];
    assert.ok(Math.abs(tree.position[1]-(planter.position[1]+planter.scale[1]/2))<1e-6);
    assert.equal(roadsideClearance(runtime,[tree.position[0],tree.position[1]-.35,tree.position[2]],4.5,8),true);
  }
  const anchors=new Set(full.trees.map(t=>JSON.stringify(t)));
  assert.ok(low.trees.every(t=>anchors.has(JSON.stringify(t))));
});
