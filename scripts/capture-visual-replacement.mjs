import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const output=path.resolve('.artifacts/visual-replacement/final'),origin=process.env.GAME_URL||'http://localhost:3000';
await mkdir(output,{recursive:true});await mkdir('game-assesment/public/previews/cars',{recursive:true});
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-sandbox',`--use-angle=${process.env.BROWSER_ANGLE||'swiftshader'}`,'--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-port=9350',`--user-data-dir=${path.join(output,'capture-profile')}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let ws;const errors=[];
try{
  let tabs;for(let i=0;i<60;i++){try{tabs=await(await fetch('http://localhost:9350/json')).json();if(tabs.length)break;}catch{}await wait(200);}
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let id=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value||a.description).join(' '));};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const until=async expression=>{const start=Date.now();while(Date.now()-start<90000){if(await evaluate(expression))return;await wait(300);}throw Error('Timed out: '+expression);};
  const frames=()=>evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  const click=label=>evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent).includes(${JSON.stringify(label)}));if(!b||b.disabled)throw Error('Unavailable '+${JSON.stringify(label)});b.click();return true})()`);
  const shot=async(name,extra={})=>{await frames();const r=await call('Page.captureScreenshot',{format:'png',...extra});await writeFile(path.join(output,name+'.png'),Buffer.from(r.data,'base64'));console.log('Captured',name);};
  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await call('Page.navigate',{url:origin});
  await until("document.querySelector('canvas')?.dataset.carLoaded==='street'&&!document.querySelector('.showroom-loading')");await frames();await shot('main-menu');
  await click('GARAGE');await until("document.querySelectorAll('.car-picker button').length===8");
  for(const id of ['street','hyper','muscle','drift','rally','super','classic','electric']){
    await evaluate(`document.querySelector('[data-car=${id}]').click()`);await until(`document.querySelector('canvas')?.dataset.carLoaded==='${id}'&&!document.querySelector('.showroom-loading')`);await frames();
    await evaluate("document.querySelector('.game-ui').style.visibility='hidden'");
    const r=await call('Page.captureScreenshot',{format:'jpeg',quality:87,clip:{x:690,y:360,width:1140,height:620,scale:.35}});await writeFile(`game-assesment/public/previews/cars/${id}.jpg`,Buffer.from(r.data,'base64'));
    await evaluate("document.querySelector('.game-ui').style.visibility=''");
  }
  await evaluate("document.querySelectorAll('.car-preview').forEach(img=>img.src=img.src.split('?')[0]+'?review='+Date.now())");
  await click('Select GT Race Car');await until("document.querySelector('canvas')?.dataset.carLoaded==='street'");await shot('garage');
  for(const map of ['horizon-city','coastal-escape','mountain-rush']){
    if(map==='horizon-city')await click('SELECT CAR /');else{await click('SOLO RACE');await click('SELECT CAR /');}
    await until(`!!document.querySelector('[data-map=${map}]')`);await evaluate(`document.querySelector('[data-map=${map}]').click()`);await click('RACE SETTINGS');await click('START RACE');
    await until("!!document.querySelector('.speed-readout')&&!document.querySelector('.driving-load')&&!document.querySelector('.race-countdown')");await wait(1000);await shot(map);
    if(map==='horizon-city'){
      await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await shot('mobile-hud');
      await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await call('Emulation.setTouchEmulationEnabled',{enabled:false});
    }
    await click('Pause game');await shot(map==='horizon-city'?'pause':`${map}-pause`);await click('RETURN TO FESTIVAL');await until("!!document.querySelector('.cinematic-menu')");
  }
  assert.deepEqual(errors,[]);
  await writeFile(path.join(output,'capture-report.json'),JSON.stringify({passed:true,renderer:process.env.BROWSER_ANGLE||'swiftshader',realMobileDevice:false,errors,captures:['main-menu','garage','horizon-city','coastal-escape','mountain-rush','mobile-hud','pause'],carThumbnails:8},null,2));
}finally{ws?.close();chrome.kill();}
