import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

const artifacts=path.resolve('.artifacts/visual-replacement/validated');
await mkdir(artifacts,{recursive:true});
const origin=process.env.GAME_URL||'http://localhost:3000';
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',[
  '--headless=new','--no-sandbox',`--use-angle=${process.env.BROWSER_ANGLE||'swiftshader'}`,'--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling','--remote-debugging-port=9345',
  `--user-data-dir=${path.join(artifacts,'mobile-profile')}`,'about:blank'
],{windowsHide:true,stdio:'ignore'});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
const errors=[],loadedCars=new Set(),report={realMobileDevice:false,renderer:'pending browser probe',viewports:[],input:{}};
try {
  let targets;
  for(let i=0;i<60;i++){try{targets=await(await fetch('http://localhost:9345/json')).json();if(targets.length)break;}catch{}await wait(200);}
  ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let id=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}if(m.method==='Network.responseReceived'&&m.params.response.url.includes('/assets/cars/')&&m.params.response.status===200)loadedCars.add(m.params.response.url.split('/').at(-1));if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value||a.description).join(' '));if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const until=async(expression,timeout=45000)=>{for(let ms=0;ms<timeout;ms+=250){if(await evaluate(expression))return;await wait(250);}throw Error('Timed out: '+expression);};
  const click=label=>evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent).includes(${JSON.stringify(label)}));if(!b||b.disabled)throw Error('Unavailable '+${JSON.stringify(label)});b.click();return true})()`);
  const screenshot=async name=>{const r=await call('Page.captureScreenshot',{format:'png'});await writeFile(path.join(artifacts,name+'.png'),Buffer.from(r.data,'base64'));};
  const viewport=async(w,h)=>{await call('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<1000});await call('Emulation.setTouchEmulationEnabled',{enabled:w<1000,maxTouchPoints:5});await wait(300);await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');};
  const bounds=selector=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest(${JSON.stringify(selector)})===e}})()`);
  const touch=(type,points=[])=>call('Input.dispatchTouchEvent',{type,touchPoints:points});
  const held=()=>evaluate("document.querySelector('.premium-hud').classList.contains('is-boosting')");
  await call('Runtime.enable');await call('Network.enable');await call('Page.enable');await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await call('Page.navigate',{url:origin});
  await until("!!document.querySelector('.cinematic-menu')");
  await until("document.querySelector('canvas')?.dataset.carLoaded==='street'&&!document.querySelector('.showroom-loading')",60000);
  for(const [w,h] of [[360,800],[390,844],[667,375],[844,390],[1920,1080]]){
    await viewport(w,h);
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'),false);
    await screenshot(`menu-${w}x${h}`);
    await click('GARAGE');await until("document.querySelectorAll('.car-picker button').length===8");
    if(w===1920){for(const carId of ['street','hyper','drift','muscle','rally','super','classic','electric']){await evaluate(`document.querySelector('[data-car=${carId}]').click()`);await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');await wait(300);}await until("performance.getEntriesByType('resource').filter(r=>r.name.includes('/assets/cars/')).length>=8");}
    const labels=await evaluate("[...document.querySelectorAll('.car-picker button')].map(b=>b.getAttribute('aria-label'))");
    for(const label of labels){
      await evaluate(`(()=>{const b=document.querySelector('button[aria-label="${label}"]');b.scrollIntoView({inline:'center',block:'nearest',behavior:'instant'});return true})()`);
      const b=await bounds(`button[aria-label="${label}"]`);
      assert.ok(b.left>=0&&b.right<=w&&b.top>=0&&b.bottom<=h,`garage carousel ${w}x${h}: ${label} reachable`);
    }
    await click('Select GT Race Car');await wait(100);
    await screenshot(`garage-${w}x${h}`);
    await click('Festival home');await click('MULTIPLAYER');await until("!!document.querySelector('.lobby-modal')");
    const lobby=await bounds('.lobby-modal');assert.ok(lobby.left>=0&&lobby.right<=w&&lobby.top>=0&&lobby.bottom<=h,`lobby fits ${w}x${h}: ${JSON.stringify(lobby)}`);
    await click('BACK TO FESTIVAL');
  }
  await viewport(1920,1080);await click('SETTINGS');
  report.qualityPresets=[];
  for(const quality of ['low','medium','high','medium']){
    await evaluate(`(()=>{const select=document.querySelector('.setting-row select');select.value='${quality}';select.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');await wait(500);
    assert.equal(await evaluate("!!document.querySelector('.scene-error')"),false);
    report.qualityPresets.push(quality);
  }
  await click('Close settings');await click('SOLO RACE');await click('Select GT Race Car');await click('SELECT CAR /');
  await until("!!document.querySelector('[data-map=coastal-escape]')");
  await evaluate("document.querySelector('[data-map=coastal-escape]').click()");await click('RACE SETTINGS');await click('START RACE');
  await until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')&&!document.querySelector('.race-countdown')");
  for(const [w,h] of [[360,800],[390,844],[667,375],[844,390],[1920,1080]]){
    await viewport(w,h);
    const items={};
    for(const sel of ['.hud-map','.speed-panel','.lap-panel','.race-position',...(w<1000?['[aria-label=Nitro]','[aria-label=Accelerate]','[aria-label="Steer left"]','[aria-label="Steer right"]','[aria-label="Brake and reverse"]','[aria-label=Handbrake]']:[])]){
      const b=await bounds(sel);items[sel]=b;
      assert.ok(b.left>=0&&b.right<=w&&b.top>=0&&b.bottom<=h,`${w}x${h} ${sel} on screen: ${JSON.stringify(b)}`);
      if(sel.startsWith('[aria')){assert.ok(b.width>=44&&b.height>=44,'44px touch target');assert.equal(b.hit,true,`${sel} receives input`);}
    }
    const rects=Object.entries(items);
    for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
      const [an,a]=rects[i],[bn,b]=rects[j];
      assert.equal(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top,false,`${w}x${h}: ${an} overlaps ${bn}`);
    }
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'),false);
    report.viewports.push({width:w,height:h,bounds:items});await screenshot(`race-${w}x${h}`);
  }
  await viewport(844,390);await click('Reset vehicle');await wait(600);
  const boost=await bounds('[aria-label=Nitro]'),pedal=await bounds('[aria-label=Accelerate]'),left=await bounds('[aria-label="Steer left"]');
  const point=(b,id)=>({x:b.x,y:b.y,id});
  await evaluate("window.touchLog=[];for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>window.touchLog.push({type,id:e.pointerId,target:e.target.closest('button')?.getAttribute('aria-label')}),true)");
  await touch('touchStart',[point(boost,1)]);await until("document.querySelector('.premium-hud').classList.contains('is-boosting')&&Number(document.querySelector('.speed-readout strong').textContent)>5");await wait(500);
  assert.equal(await held(),true,'boost alone engages actual throttle + nitro');
  const energy=Number(await evaluate("document.querySelector('.speed-panel .nitro-label > span:last-child').textContent.replace('%','')"));
  const speed=Number(await evaluate("document.querySelector('.speed-readout strong').textContent"));
  assert.ok(energy<98&&speed>5,`actual boost acceleration and energy drain: ${speed} / ${energy}`);
  report.input.nitroOnly={speed,energy};await screenshot('touch-boost');
  await touch('touchEnd');await until("!document.querySelector('.premium-hud').classList.contains('is-boosting')");assert.equal(await held(),false);
  await click('Reset vehicle');await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  await touch('touchStart',[point(pedal,2)]);await touch('touchStart',[point(pedal,2),point(boost,3),point(left,4)]);await until("document.querySelector('.premium-hud').classList.contains('is-boosting')");
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.touch-button.pressed')].map(b=>b.getAttribute('aria-label')).sort()"),['Accelerate','Nitro','Steer left']);await touch('touchMove',[point(pedal,2)]);await until("!document.querySelector('.premium-hud').classList.contains('is-boosting')");
  assert.equal(await held(),false);assert.equal(await evaluate("document.querySelector('[aria-label=Accelerate]').classList.contains('pressed')"),true,'boost release preserves accelerator');
  await touch('touchCancel');assert.equal(await evaluate("document.querySelectorAll('.touch-button.pressed').length"),0);
  await touch('touchStart',[point(boost,5)]);await wait(250);await touch('touchCancel');await until("!document.querySelector('.premium-hud').classList.contains('is-boosting')");assert.equal(await held(),false);
  await touch('touchStart',[point(boost,6)]);await wait(250);await evaluate("window.dispatchEvent(new Event('blur'))");await touch('touchEnd');await until("!document.querySelector('.premium-hud').classList.contains('is-boosting')");
  assert.equal(await held(),false);assert.equal(await evaluate("document.querySelectorAll('.touch-button.pressed').length"),0);await click('RESUME DRIVE');
  await touch('touchStart',[point(boost,7)]);await wait(250);await click('Pause game');await touch('touchEnd');await wait(250);assert.equal(await held(),false);await click('SETTINGS');await until("!!document.querySelector('#settings-title')");assert.equal(await evaluate("!!document.querySelector('.speed-readout')"),true,'in-race settings retain the live race');await click('Close settings');await screenshot('pause');await click('RESUME DRIVE');
  await evaluate("document.querySelector('[aria-label=Nitro]').dispatchEvent(new PointerEvent('pointercancel',{pointerId:8,bubbles:true}))");
  const key=(type,code,key,windowsVirtualKeyCode)=>call('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode});
  await click('Reset vehicle');await key('keyDown','KeyW','w',87);
  await until("Number(document.querySelector('.speed-readout strong').textContent)>60");
  await key('keyDown','KeyA','a',65);await key('keyDown','Space',' ',32);
  await until("!!document.querySelector('.drift-telemetry.is-drifting')");await screenshot('drift-smoke');
  await key('keyUp','Space',' ',32);await key('keyUp','KeyA','a',65);await key('keyUp','KeyW','w',87);report.input.drift=true;
  await wait(3000);
  report.loadedCars=[...loadedCars];assert.equal(loadedCars.size,8,'all eight factory car GLBs fetched by the browser');
  report.performance=await evaluate("new Promise(resolve=>{const start=performance.now();let frames=0;const sample=()=>{frames++;const elapsed=performance.now()-start;if(elapsed>=3000){const c=document.querySelector('canvas');resolve({fps:Number((frames*1000/elapsed).toFixed(1)),dpr:Number((c.width/c.clientWidth).toFixed(2)),width:c.width,height:c.height,sampleMs:Math.round(elapsed)})}else requestAnimationFrame(sample)};requestAnimationFrame(sample)})");
  report.renderer=await evaluate("(()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)})()");report.pointerEvents=await evaluate('window.touchLog');report.input.release=true;report.input.multiTouch=true;report.input.cancellation=true;report.input.focusLoss=true;report.input.pause=true;
  assert.deepEqual(errors,[]);report.errors=errors;report.passed=true;
  await writeFile(path.join(artifacts,'mobile-visual-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,viewports:report.viewports.map(v=>[v.width,v.height]),input:report.input,performance:report.performance,renderer:report.renderer,realMobileDevice:false},null,2));
} finally {ws?.close();chrome.kill();}
