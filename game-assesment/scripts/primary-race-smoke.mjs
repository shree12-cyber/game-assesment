import { spawn } from "node:child_process";
import { mkdir,writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

const origin=process.argv[2]?.startsWith("http")?process.argv[2]:process.env.GAME_URL||"http://localhost:3000",artifacts=path.resolve(process.env.ARTIFACT_DIR||".artifacts");
const debugPort=Number(process.env.SMOKE_PORT||9338);
const mapArg=process.argv.find(arg=>arg.startsWith("--map="))?.slice(6)||"horizon-city",carArg=process.argv.find(arg=>arg.startsWith("--car="))?.slice(6)||"street";
const maps={"horizon-city":"Horizon City","coastal-escape":"Coastal Escape","mountain-rush":"Mountain Rush"},cars={street:"GT RACE CAR",hyper:"HYPERCAR",drift:"DRIFT CAR",muscle:"MUSCLE CAR",rally:"RALLY SEDAN",super:"FORMULA RACER",classic:"TUNER COUPE",electric:"TROPHY TRUCK"},carNames={street:"GT Race Car",hyper:"Hypercar",drift:"Drift Car",muscle:"Muscle Car",rally:"Rally Sedan",super:"Formula Racer",classic:"Tuner Coupe",electric:"Trophy Truck"};
assert.ok(maps[mapArg],`unknown map ${mapArg}`);assert.ok(cars[carArg],`unknown car ${carArg}`);
await mkdir(artifacts,{recursive:true});
const chrome=spawn(process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",["--headless=new","--no-sandbox","--disable-dev-shm-usage",`--use-angle=${process.env.BROWSER_ANGLE||"swiftshader"}`,"--enable-unsafe-swiftshader","--disable-background-timer-throttling","--disable-renderer-backgrounding","--disable-backgrounding-occluded-windows",`--remote-debugging-port=${debugPort}`,`--user-data-dir=${path.join(artifacts,"primary-race-profile")}`,"--window-size=1440,900","about:blank"],{windowsHide:true,stdio:"ignore"});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const errors=[],audioContexts=new Map();
try{
  for(let i=0;i<50;i++){try{const t=await(await fetch(`http://localhost:${debugPort}/json`)).json();if(t.length)break;}catch{}await wait(200);}
  const targets=await(await fetch(`http://localhost:${debugPort}/json`)).json(),ws=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});let id=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.method==="Runtime.consoleAPICalled"&&m.params.type==="error")errors.push(m.params.args.map(a=>a.value||a.description).join(" "));};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>{const out=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description||out.exceptionDetails.text);return out.result.value;};
  const until=async(expression,timeout=30000)=>{for(let elapsed=0;elapsed<timeout;elapsed+=300){if(await evaluate(expression))return;await wait(300);}throw Error(`Timed out: ${expression}`);};
  const click=label=>evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||x.textContent).includes(${JSON.stringify(label)}));if(!b||b.disabled)throw Error('Button unavailable: '+${JSON.stringify(label)});b.click();return true})()`);
  const key=(type,code,key,windowsVirtualKeyCode)=>call("Input.dispatchKeyEvent",{type,code,key,windowsVirtualKeyCode});
  const screenshot=async filename=>{const {data}=await call("Page.captureScreenshot",{format:"png"});await writeFile(path.join(artifacts,filename),Buffer.from(data,"base64"));};
  ws.addEventListener("message",event=>{const message=JSON.parse(event.data);if(message.method==="WebAudio.contextCreated"||message.method==="WebAudio.contextChanged"){const context=message.params.context;audioContexts.set(context.contextId,context);}});
  await call("Runtime.enable");await call("Page.enable");await call("WebAudio.enable");await call("Page.navigate",{url:origin});
  await until("!!document.querySelector('.cinematic-menu')");
  await until("document.querySelector('canvas')?.dataset.carLoaded==='street'&&!document.querySelector('.showroom-loading')",60000);
  await evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))");
  const menu=await evaluate("document.querySelector('.cinematic-menu').innerText");
  await screenshot("race-menu.png");
  await click("SOLO RACE");await until("document.querySelectorAll('.car-picker button').length===8");
  assert.equal(await evaluate("document.querySelectorAll('.car-picker button').length"),8,"all downloaded cars are selectable in the garage");
  await click(`Select ${carNames[carArg]}`);
  await click("SELECT CAR /");await until("document.querySelectorAll('.premium-track-card').length===3");
  assert.equal(await evaluate("document.querySelectorAll('.premium-track-card').length"),3,"all three original procedural tracks are in selection");
  await evaluate(`(()=>{const b=document.querySelector('[data-map="${mapArg}"]');if(!b||b.disabled)throw Error('Selected map unavailable: ${mapArg}');b.click();return true})()`);
  const selected=await evaluate("({map:document.querySelector('[aria-pressed=true][data-map]')?.dataset.map,car:document.querySelector('.garage-main-copy h1')?.innerText})");
  assert.equal(selected.map,mapArg);
  await click("RACE SETTINGS");await click("START RACE");
  await until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')",45000);
  await until("document.querySelectorAll('.driver-nametag').length===5",45000);
  await wait(1500);await screenshot(`${mapArg}-race.png`);
  if(process.argv.includes("--capture-preview")){
    await evaluate("document.querySelector('.premium-hud').style.visibility='hidden'");
    const size=await evaluate("({width:innerWidth,height:innerHeight})");
    const {data}=await call("Page.captureScreenshot",{format:"jpeg",quality:88,clip:{x:0,y:0,...size,scale:.65}});
    await writeFile(path.resolve("game-assesment/public/previews",`${mapArg}-race.jpg`),Buffer.from(data,"base64"));
    await evaluate("document.querySelector('.premium-hud').style.visibility=''");
  }
  const initial=await evaluate("({map:document.querySelector('.practice-badge').innerText,car:document.querySelector('.speed-top').innerText,drivers:document.querySelectorAll('.driver-nametag').length,route:document.querySelector('.hud-map')?.innerText})");
  assert.ok(initial.map.toUpperCase().includes(maps[mapArg].toUpperCase()),`actual race map is ${initial.map}`);assert.match(initial.car,new RegExp(cars[carArg],"i"));assert.equal(initial.drivers,5);
  await until("!document.querySelector('.race-countdown')");
  await key("keyDown","KeyW","w",87);await wait(1400);const speed=Number(await evaluate("document.querySelector('.speed-readout strong').textContent"));await key("keyUp","KeyW","w",87);assert.ok(speed>10,`keyboard driving speed is ${speed} km/h`);
  await key("keyDown","KeyW","w",87);await key("keyDown","ShiftLeft","Shift",16);await until("document.querySelector('.premium-hud').classList.contains('is-boosting')");const boosting=await evaluate("document.querySelector('.premium-hud').classList.contains('is-boosting')");assert.ok(boosting,"nitro activates while throttle is held");await screenshot(`${mapArg}-nitro.png`);await key("keyUp","ShiftLeft","Shift",16);await key("keyUp","KeyW","w",87);
  const audioRunning=[...audioContexts.values()].some(context=>context.contextState==="running");assert.ok(audioRunning,"existing Web Audio context is running after keyboard interaction");
  await key("keyDown","KeyR","r",82);await key("keyUp","KeyR","r",82);await wait(300);
  await call("Emulation.setDeviceMetricsOverride",{width:844,height:390,deviceScaleFactor:1,mobile:true});await call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:5});await wait(500);
  assert.equal(await evaluate("document.documentElement.scrollWidth>innerWidth"),false,"landscape layout fits the viewport");
  const pedal=await evaluate("(()=>{const r=document.querySelector('[aria-label=Accelerate]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,bottom:r.bottom}})()");
  assert.ok(pedal.bottom<=390&&pedal.x>0&&pedal.x<844,"touch accelerator is on screen");
  await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:pedal.x,y:pedal.y,id:1}]});await wait(1600);const touchSpeed=Number(await evaluate("document.querySelector('.speed-readout strong').textContent"));await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});assert.ok(touchSpeed>5,"emulated touch drives the vehicle");await screenshot(`${mapArg}-mobile.png`);
  await call("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});await call("Emulation.setTouchEmulationEnabled",{enabled:false});
  let fullRace=null;
  let restart=false;
  if(process.argv.includes("--full-race")){
    await click("DRIVING ASSIST OFF");assert.match(await evaluate("document.querySelector('.assist-toggle')?.innerText||''"),/ON/,"solo driving assist is engaged for the finish smoke");const started=Date.now();
    for(let elapsed=0;elapsed<360000;elapsed+=700){if(await evaluate("!!document.querySelector('.results-panel')"))break;if(elapsed>0&&elapsed%30000<700)console.log(JSON.stringify({raceElapsedMs:elapsed,lap:await evaluate("document.querySelector('.lap-panel')?.innerText"),speed:await evaluate("document.querySelector('.speed-readout strong')?.innerText"),checkpoint:await evaluate("document.querySelector('.checkpoint-label')?.innerText")}));await wait(700);}
    if(!await evaluate("!!document.querySelector('.results-panel')")){await screenshot(`${mapArg}-race-timeout.png`);console.error(JSON.stringify({timeout:true,lap:await evaluate("document.querySelector('.lap-panel')?.innerText"),speed:await evaluate("document.querySelector('.speed-readout strong')?.innerText"),checkpoint:await evaluate("document.querySelector('.checkpoint-label')?.innerText"),position:await evaluate("document.querySelector('.race-position')?.innerText")}));}
    assert.ok(await evaluate("!!document.querySelector('.results-panel')"),"AI racing line and ordered checkpoints reach the real results screen");
    fullRace={wallSeconds:(Date.now()-started)/1000,results:await evaluate("document.querySelector('.results-table').innerText")};await screenshot(`${mapArg}-results.png`);
    await click("RACE AGAIN");await until("!!document.querySelector('.speed-readout')&&!document.querySelector('.results-panel')&&!document.querySelector('.driving-load')",45000);restart=true;
  }
  assert.deepEqual(errors.filter(e=>!e.includes("favicon")),[],"browser has no runtime or WebGL errors");
  const renderer=await evaluate("(()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)})()");
  const result={renderer,passed:true,mapCount:3,selectedMap:mapArg,selectedCar:carArg,opponents:5,initial,speed,nitro:boosting,audioContextRunning:audioRunning,audioAudibilityVerified:false,mobileEmulation:{width:844,height:390,touchSpeed},fullRace,restart,errors,menu,artifacts};
  await writeFile(path.join(artifacts,`race-smoke-${mapArg}-${carArg}.json`),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));ws.close();
}finally{chrome.kill();}
