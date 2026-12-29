import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createImportFixture} from './import-fixture.mjs';
import {CARS} from '../lib/content/cars.ts';
import {CAR_ASSETS} from '../lib/content/carAssets.ts';
const availableTracks=[{id:'midnight',name:'Grand Prix Circuit'},{id:'coastal',name:'Drift Docks'},{id:'mountain',name:'Forest Off-Road'}];
const origin=process.env.GAME_URL||'http://localhost:3000',artifacts=path.resolve('.artifacts');await mkdir(artifacts,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port=9333',`--user-data-dir=${path.join(artifacts,'chrome-profile')}`,'--window-size=1440,900','about:blank'],{windowsHide:true,stdio:'ignore'});
const connections=[],errors=[];
async function attach(target){
 const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});connections.push(ws);let id=0;const pending=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);if(m.error){p.reject(Error(m.error.message));}else{p.resolve(m.result);}}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value||a.description).join(' '));};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));setTimeout(()=>{if(pending.has(n)){pending.delete(n);reject(Error('CDP timeout: '+method));}},20000).unref();});
 const evaluate=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const until=async(expression,timeout=30000)=>{for(let elapsed=0;elapsed<timeout;elapsed+=500){if(await evaluate(expression))return;await wait(500);}throw Error('Timed out: '+expression);};
 const click=label=>evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent).includes(${JSON.stringify(label)}));if(!b)throw Error('Button missing: '+${JSON.stringify(label)});if(b.disabled)throw Error('Button disabled: '+${JSON.stringify(label)});b.click();return true;})()`);
 const screenshot=async name=>{const {data}=await cdp('Page.captureScreenshot',{format:'png'});await writeFile(path.join(artifacts,name+'.png'),Buffer.from(data,'base64'));};
 const key=(type,code,key,windowsVirtualKeyCode)=>cdp('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode});
 const choose=(selector,value)=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
 await cdp('Runtime.enable');await cdp('Page.enable');
 return {cdp,evaluate,until,click,screenshot,key,choose};
}
try{
 let targets;for(let i=0;i<60;i++){try{targets=await(await fetch('http://localhost:9333/json')).json();if(targets.length)break;}catch{}await wait(250);}assert.ok(targets?.length,'Chrome started');
 const page=await attach(targets.find(t=>t.type==='page'));
 await page.cdp('Storage.clearDataForOrigin',{origin,storageTypes:'local_storage,session_storage'});
 await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await page.cdp('Page.navigate',{url:origin});
 await page.until("!!document.querySelector('.cinematic-menu')");await wait(1800);await page.screenshot('desktop-menu');
 const catalog=await(await fetch(origin+'/api/maps')).json();assert.deepEqual(catalog.maps.filter(m=>m.kind==='builtin'&&m.status==='ready').map(m=>m.name),['Grand Prix Circuit','Drift Docks','Forest Off-Road']);
 for(let i=0;i<CARS.length;i++){
  const car=CARS[i],track=availableTracks[i%availableTracks.length],asset=CAR_ASSETS.find(entry=>entry.carId===car.id);await page.click('SOLO RACE');await page.until("!!document.querySelector('.car-picker')");
  assert.equal(await page.evaluate("document.querySelectorAll('.car-picker button').length"),8);await page.evaluate(`document.querySelector('[data-car="${car.id}"]').click()`);
  assert.equal(await page.evaluate('localStorage.getItem("apex.car")'),car.id);assert.ok(asset);await page.until(`performance.getEntriesByType('resource').some(r=>r.name.includes(${JSON.stringify(asset.file)}))`,45000);if(i===1)await page.screenshot('garage-hypercar');if(i===4)await page.screenshot('garage-rally');
  await page.click('CONTINUE /');await page.until("document.querySelectorAll('.built-in-cards button').length===3");await page.evaluate(`document.querySelector('[data-map="${track.id}"]').click()`);
  if(i===0)await page.screenshot('desktop-track-selection');await page.click('RACE SETTINGS');await page.until("!!document.querySelector('#setup-title')");await page.click('START RACE');
  await page.until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')");await wait(600);
  assert.ok((await page.evaluate("document.querySelector('.speed-top').textContent")).includes(car.name.toUpperCase()));
  assert.ok((await page.evaluate("document.querySelector('.practice-badge').textContent")).toUpperCase().includes(track.name.toUpperCase()));
  assert.equal(await page.evaluate("document.querySelectorAll('.driver-nametag').length"),6);await page.screenshot('track-'+track.id+'-car-'+car.id);
  await page.key('keyDown','Escape','Escape',27);await page.key('keyUp','Escape','Escape',27);await page.until("!!document.querySelector('.pause-modal')");await page.click('RETURN TO FESTIVAL');
 }
 // Real input and touch, independent of driving assist.
 await page.click('SOLO RACE');await page.evaluate("document.querySelector('[data-car=street]').click()");await page.click('CONTINUE /');await page.evaluate("document.querySelector('[data-map=midnight]').click()");await page.click('RACE SETTINGS');await page.click('START RACE');
 await page.until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')");await page.until("!document.querySelector('.race-countdown')");
 await page.key('keyDown','KeyW','w',87);await wait(1800);const keyboardSpeed=await page.evaluate("Number(document.querySelector('.speed-readout strong').textContent)");await page.key('keyUp','KeyW','w',87);assert.ok(keyboardSpeed>5);
 await page.key('keyDown','KeyR','r',82);await page.key('keyUp','KeyR','r',82);await wait(300);
 await page.cdp('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await page.cdp('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await wait(400);
 const pedal=await page.evaluate("(()=>{const r=document.querySelector('[aria-label=Accelerate]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()");await page.cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...pedal,id:1}]});await wait(1500);const touchSpeed=await page.evaluate("Number(document.querySelector('.speed-readout strong').textContent)");await page.cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.ok(touchSpeed>5);await page.screenshot('mobile-driving');
 await page.cdp('Emulation.setDeviceMetricsOverride',{width:740,height:360,deviceScaleFactor:1,mobile:true});await wait(250);assert.ok(await page.evaluate("document.querySelector('[aria-label=Accelerate]').getBoundingClientRect().bottom<=innerHeight"));assert.equal(await page.evaluate('document.documentElement.scrollWidth>innerWidth'),false);
 await page.key('keyDown','Escape','Escape',27);await page.key('keyUp','Escape','Escape',27);await page.click('RETURN TO FESTIVAL');await page.screenshot('mobile-menu');
 await page.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await page.cdp('Emulation.setTouchEmulationEnabled',{enabled:false});
 // Invalid GLB and the actual user-provided GLB load into the workshop.
 await page.click('TRACK SELECTION');await page.click('IMPORT CUSTOM TRACK');await page.until("!!document.querySelector('.file-picker input')");
 await writeFile(path.join(artifacts,'invalid.glb'),'<html>This is not a model</html>');const doc=await page.cdp('DOM.getDocument');const input=await page.cdp('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'.file-picker input'});await page.cdp('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[path.join(artifacts,'invalid.glb')]});await page.until("!!document.querySelector('[role=alert]')");assert.match(await page.evaluate("document.querySelector('[role=alert]').textContent"),/glTF|GLB|binary/i);
 await page.click('INSPECT BUNDLED CLUB CIRCUIT');await page.until("!!document.querySelector('.import-success')",45000);await wait(800);await page.screenshot('custom-glb-preview');await page.click('SAVE CUSTOM PLAYTEST');await page.until("!!document.querySelector('[role=alert]')");assert.match(await page.evaluate("document.querySelector('[role=alert]').textContent"),/grid|waypoint/i);
 const fixture=await createImportFixture(path.join(artifacts,'import-fixture'));
 let doc2=await page.cdp('DOM.getDocument'),input2=await page.cdp('DOM.querySelector',{nodeId:doc2.root.nodeId,selector:'.file-picker input'});
 await page.cdp('DOM.setFileInputFiles',{nodeId:input2.nodeId,files:[fixture[0]]});await page.until("document.querySelector('[role=alert]')?.textContent.includes('Missing external resource')");
 await page.cdp('DOM.setFileInputFiles',{nodeId:input2.nodeId,files:fixture});await page.until("document.querySelector('.import-config')?.textContent.includes('Sidecar metadata validated')");await wait(600);await page.screenshot('custom-gltf-textured-preview');await page.click('SAVE CUSTOM PLAYTEST');await page.until("!!document.querySelector('[data-map^=custom-]')");await page.click('RACE SETTINGS');await page.click('START RACE');await page.until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')");await page.screenshot('custom-metadata-physics');await page.key('keyDown','Escape','Escape',27);await page.key('keyUp','Escape','Escape',27);await page.click('RETURN TO FESTIVAL');
 let fullRace=null;
 if(process.argv.includes('--full-race')){
  await page.click('SOLO RACE');await page.evaluate("document.querySelector('[data-car=street]').click()");await page.click('CONTINUE /');await page.evaluate("document.querySelector('[data-map=midnight]').click()");await page.click('RACE SETTINGS');await page.click('START RACE');await page.until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')");await page.click('DRIVING ASSIST OFF');
  const started=Date.now();let lastProgress=0;
  for(let elapsed=0;elapsed<360000;elapsed+=1000){if(await page.evaluate("!!document.querySelector('.results-panel')"))break;await wait(1000);if(Date.now()-lastProgress>30000){lastProgress=Date.now();console.log('Solo physics race running: '+await page.evaluate("document.querySelector('.checkpoint-label')?.textContent+' / '+document.querySelector('.lap-panel>strong')?.textContent"));}}
  assert.ok(await page.evaluate("!!document.querySelector('.results-panel')"),'solo reaches actual results');fullRace={wallSeconds:(Date.now()-started)/1000,classification:await page.evaluate("document.querySelector('.results-table').innerText")};await page.screenshot('solo-results');await page.click('MAIN MENU');
 }
 // Two real browser clients create, join, ready and race in the same room.
 await page.click('MULTIPLAYER');await page.click('CREATE ROOM');await page.until("document.querySelector('.lobby-modal h2')?.textContent.startsWith('ROOM ')");const roomCode=await page.evaluate("document.querySelector('.lobby-modal h2').textContent.split(' ')[1]");
 const {targetId}=await page.cdp('Target.createTarget',{url:origin+'/?room='+roomCode,newWindow:true,width:1100,height:750});const pages=await(await fetch('http://localhost:9333/json')).json();const guest=await attach(pages.find(t=>t.id===targetId));await guest.until("document.querySelectorAll('.lobby-players>div').length===2");await page.until("document.querySelectorAll('.lobby-players>div').length===2");
 await page.click('READY UP');await guest.click('READY UP');await page.until("!![...document.querySelectorAll('button')].find(b=>b.textContent==='START MULTIPLAYER RACE'&&!b.disabled)");await page.screenshot('multiplayer-lobby');await page.click('START MULTIPLAYER RACE');
 await page.until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')");await guest.until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')");await wait(4000);await page.cdp('Page.bringToFront');await page.key('keyDown','KeyW','w',87);await wait(2000);await page.key('keyUp','KeyW','w',87);
 await guest.cdp('Page.bringToFront');await wait(800);assert.equal(await guest.evaluate("document.querySelectorAll('.driver-nametag').length"),2);await guest.screenshot('multiplayer-remote-cars');
 await guest.key('keyDown','KeyW','w',87);await wait(1800);await guest.key('keyUp','KeyW','w',87);await wait(300);await guest.cdp('Page.reload');await guest.until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')");await wait(700);assert.equal(await guest.evaluate("document.querySelectorAll('.driver-nametag').length"),2,'reload resumes the same participant');
 assert.deepEqual(errors.filter(error=>!error.includes("Couldn't load texture")),[],'no browser runtime errors outside the expected missing-resource importer fixture');
 const summary={passed:true,builtinMaps:3,selectableCars:8,loadedCarAssets:CAR_ASSETS.map(asset=>asset.file),keyboardSpeed,touchSpeed,customGLBPreview:true,customGLTFTexturesAndSidecar:true,multiplayerBrowsers:2,reconnectReload:true,fullRace,runtimeErrors:errors,artifacts};await writeFile(path.join(artifacts,fullRace?'browser-full-result.json':'browser-smoke-result.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
}finally{for(const ws of connections)ws.close();chrome.kill();}
