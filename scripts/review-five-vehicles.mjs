import { spawn } from 'node:child_process';
import { mkdir,writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { GARAGE_CARS } from '../game-assesment/lib/content/cars.ts';

const directory=path.resolve('.artifacts/five-vehicle-upgrade/review'),port=9370;
await mkdir(directory,{recursive:true});
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-sandbox',`--use-angle=${process.env.BROWSER_ANGLE||'d3d11'}`,'--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding',`--remote-debugging-port=${port}`,`--user-data-dir=${path.join(directory,'profile')}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms)),errors=[],results=[];let ws;
try{
  let tabs;for(let i=0;i<50;i++){try{tabs=await(await fetch(`http://localhost:${port}/json`)).json();if(tabs.length)break;}catch{}await wait(200);}
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let id=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value||a.description).join(' '));};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const until=async expression=>{const start=Date.now();while(Date.now()-start<90000){if(await evaluate(expression))return;await wait(250);}throw Error('Timed out: '+expression+' / '+errors.join('\n'));};
  const click=label=>evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent).includes(${JSON.stringify(label)}));if(!b||b.disabled)throw Error('Unavailable '+${JSON.stringify(label)});b.click();return true})()`);
  const frames=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  const screenshot=async name=>{await frames();const r=await call('Page.captureScreenshot',{format:'png'});await writeFile(path.join(directory,name+'.png'),Buffer.from(r.data,'base64'));console.log('Captured',name);};
  const drag=async pixels=>{const x=1050,y=460;await call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});for(let i=1;i<=8;i++)await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+pixels*i/8,y,button:'left',buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+pixels,y,button:'left',buttons:0,clickCount:1});await wait(550);};
  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await call('Page.navigate',{url:process.env.GAME_URL||'http://localhost:3000'});
  await until("document.querySelector('canvas')?.dataset.carLoaded==='street'&&!document.querySelector('.showroom-loading')");await screenshot('main-menu');
  for(const [index,car] of GARAGE_CARS.entries()){
    await click('GARAGE');await until("document.querySelectorAll('.car-picker button').length===5");await evaluate(`document.querySelector('[data-car=${car.id}]').click()`);await until(`document.querySelector('canvas')?.dataset.carLoaded==='${car.id}'&&!document.querySelector('.showroom-loading')`);await wait(350);await screenshot(car.id+'-garage');
    await evaluate("document.querySelector('.game-ui').style.visibility='hidden'");await drag(1080*(Math.PI/4+.45)/(Math.PI*2));await screenshot(car.id+'-front');
    for(const [view,delta]of [['front-quarter',-135],['side',-135],['rear-quarter',-135],['rear',-135]]){await drag(delta);await screenshot(car.id+'-'+view);}
    const thumb=await call('Page.captureScreenshot',{format:'jpeg',quality:88,clip:{x:690,y:360,width:1140,height:620,scale:.35}});await writeFile(`game-assesment/public/previews/cars/${car.id}.jpg`,Buffer.from(thumb.data,'base64'));
    await evaluate("document.querySelector('.game-ui').style.visibility=''");
    await click('SELECT CAR /');await until("document.querySelectorAll('.premium-track-card').length===3");const map=['horizon-city','horizon-city','coastal-escape','mountain-rush','mountain-rush'][index];await evaluate(`document.querySelector('[data-map="${map}"]').click()`);await click('RACE SETTINGS');await click('START RACE');await until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')&&!document.querySelector('.race-countdown')");
    await call('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyW',key:'w',windowsVirtualKeyCode:87});await until("Number(document.querySelector('.speed-readout strong').textContent)>30");await call('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyW',key:'w',windowsVirtualKeyCode:87});await screenshot(car.id+'-chase');
    results.push({id:car.id,name:car.name,map,views:['garage','front','front-quarter','side','rear-quarter','rear','chase']});await click('Pause game');await click('RETURN TO FESTIVAL');await until("!!document.querySelector('.cinematic-menu')");
  }
  assert.deepEqual(errors,[]);await writeFile(path.join(directory,'review-report.json'),JSON.stringify({passed:true,realMobileDevice:false,cars:results,errors},null,2));
}finally{ws?.close();chrome.kill();}
