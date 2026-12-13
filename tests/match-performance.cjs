'use strict';
// Run on an isolated local page in the shipped Windows runtime. Both revisions
// use the same GPU, Electron, input generator, HUD, canvas and drawing workload.
const {app, BrowserWindow, session, ipcMain} = require('electron');
const {execFile} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const appDir = path.resolve(__dirname, '../electron-app');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const output = process.env.KS_RESOLUTION_RESULT;
app.commandLine.appendSwitch('disable-frame-rate-limit');
app.on('window-all-closed',()=>{}); // A fresh preload is required for each revision.
const rows=[];
async function benchmark() {
  const local=session.fromPartition('match-fixture');
  local.protocol.handle('https',()=>new Response('<body><main class="game-interface"><canvas id="game" width="640" height="360"></canvas></main><div class="ui-cell kill"><span class="cell-value">0</span></div><aside>'+'<span>HUD</span>'.repeat(800)+'</aside></body>',{headers:{'Content-Type':'text/html'}}));
  let win;
  const run=js=>win.webContents.executeJavaScript(js,true);
  ipcMain.on('ks:early-bundle',event=>{event.returnValue='';});
  // Keep the old synchronous channels confined to the baseline window.
  let useBaseline=false;
  const clocks=[path.join(appDir,'frame-wait.cjs'),require.resolve('./baseline-frame-wait.cjs')].map((file,index)=>{
    let wake;
    require(file)({handle:(_,fn)=>{wake=fn;},on:ipcMain.on.bind(ipcMain)},()=>win,()=>index===Number(useBaseline));
    return wake;
  });
  ipcMain.handle('ks:frame-wake',(...args)=>clocks[Number(useBaseline)](...args));
  const localURL='https://kirka.io/games/performance-fixture';
  for(const hz of [125,250,500,1000,2000,4000]){
    const caps=hz===1000 || hz===4000 ? [0,180,280,360,600] : [0,180];
    for(const cap of caps){
      const versions=cap===180?['1.0.79','1.0.78']:['1.0.78','1.0.79'];
      for(const version of versions){
        const baseline=version==='1.0.78';
        useBaseline=baseline;
        const preload=baseline ? path.join(__dirname,'baseline-preload.cjs') : path.join(appDir,'preload.cjs');
        win=new BrowserWindow({width:800,height:580,show:true,webPreferences:{session:local,sandbox:true,preload}});
        const hwnd=win.getNativeWindowHandle().readBigUInt64LE().toString();
        if(!rows.length){
          await win.loadURL(localURL);
          await run("localStorage.setItem('token','offline-fixture')");
        }
        await win.loadURL(localURL);
        win.focus();
        for(const file of ['frame_pacer.js','game_runtime.js','integration_bootstrap.js']){
          const source=baseline?path.join(__dirname,'baseline-'+file):path.join(appDir,'overlay',file);
          await run(fs.readFileSync(source,'utf8'));
        }
        await run('window.__KS_FRAME_PACER__.setDisplaySync(false);window.__KS_FRAME_PACER__.setLimit('+cap+')');
        await run(`(async()=>{
          const canvas=document.getElementById('game'),gl=canvas.getContext('webgl2');
          if(!gl || !window.__KS_FRAME_CLOCK__)throw Error('Missing WebGL or sandboxed clock');
          await canvas.requestPointerLock();
          const score=document.querySelector('.cell-value'),marker=document.createElement('i');
          const gaps=[],input=[];let previous=0,frames=0,turn=0,checks=0,enabled=false;
          // A separate task source must keep running even when rAF looks steady.
          // This measures dispatch to JS, not network latency.
          const dispatch=[];
          const url=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(performance.timeOrigin+performance.now()),16)'],{type:'text/javascript'}));
          const producer=new Worker(url);
          URL.revokeObjectURL(url);
          producer.onmessage=e=>{
            if(enabled)dispatch.push(performance.timeOrigin+performance.now()-e.data);
          };
          const texture=gl.createTexture(),data=new Float32Array(256);
          gl.bindTexture(gl.TEXTURE_2D,texture);
          let lastTurn=0,movingFrames=0,pointerSamples=0,lastMotion;
          const ages=[];
          window.__KS_GAME_RUNTIME__.on('refresh',()=>{if(enabled)checks++;});
          document.addEventListener('pointermove',e=>{
            if(enabled && e.isTrusted && e.pointerType==='mouse')pointerSamples+=e.getCoalescedEvents?.().length||1;
          },{passive:true});
          document.addEventListener('mousemove',e=>{
            if(e.isTrusted && enabled){
              turn+=e.movementX;
              lastMotion=e.timeStamp;
              input.push(performance.now()-lastMotion);
            }
          },{passive:true});
          function draw(ts){
            if(lastMotion!==undefined){ages.push(performance.now()-lastMotion);lastMotion=undefined;}
            data[0]=Math.floor(frames/4);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,8,8,0,gl.RGBA,gl.FLOAT,data);
            gl.clearColor((Math.abs(turn)%256)/255,.25,.5,1);gl.clear(gl.COLOR_BUFFER_BIT);
            if(marker.isConnected)marker.remove();else document.body.append(marker);
            score.textContent=String(frames%100);
            if(enabled){
              frames++;
              if(lastTurn!==turn)movingFrames++;
              lastTurn=turn;
              if(previous)gaps.push(ts-previous);
              previous=ts;
            }
            requestAnimationFrame(draw);
          }
          requestAnimationFrame(draw);
          let start;
          window.startSample=()=>{start=performance.now();turn=0;enabled=true;};
          window.endSample=()=>{
            const duration=performance.now()-start;enabled=false;
            function pct(array,p){array.sort((a,b)=>a-b);return array[Math.floor((array.length-1)*p)];}
            gaps.sort((a,b)=>b-a);
            const low=f=>{
              const n=Math.ceil(gaps.length*f);
              return n?1000*n/gaps.slice(0,n).reduce((a,b)=>a+b,0):null;
            };
            const low1=low(.01),low01=low(.001);
            producer.terminate();
            return {low1,low01,p999:pct(gaps,.999),tasks:dispatch.length,dispatch95:pct(dispatch,.95),dispatchMax:pct(dispatch,1),
              eventsPerSec:1000*input.length/duration,glError:gl.getError(),fps:1000*frames/duration,p95:pct(gaps,.95),p99:pct(gaps,.99),input95:pct(input,.95),
              events:input.length,turn,drawAge95:pct(ages,.95),pointerSamplesPerSec:1000*pointerSamples/duration,
              framesWithMovementPerSec:1000*movingFrames/duration,
              precisionRecovery:window.__KS_FRAME_PACER__.getStats().precisionRecovery??false,checksPerSec:1000*checks/duration,locked:document.pointerLockElement===canvas};
          };
        })()`);
        let worker;
        const nativeInput=new Promise((resolve,reject)=>{
          worker=execFile('python',[path.join(__dirname,'motion-input-windows.py'),hwnd,String(hz)],
            {timeout:14000},(error,stdout)=>{if(error)reject(error);else{try{resolve(JSON.parse(stdout));}catch(e){reject(e);}}});
        });
        try{
          await pause(450);await run('startSample()');await pause(2550);
          const result=await run('endSample()');
          const swaps=await require(path.join(appDir,'compositor-sample.cjs')).capture(win.webContents,450);
          worker.stdin.end();
          const os=await nativeInput;
          const row={version,cap,...result,targetHz:hz,osHz:os.sentHz};
          if(!result.turn || !result.framesWithMovementPerSec || !result.pointerSamplesPerSec || os.targetHz!==hz || result.glError)
            throw Error('High-rate input did not reach the locked fixture '+JSON.stringify(row));
          if(!result.locked || !(result.tasks>0 && result.events>0 && result.fps>0 && result.p99>0 && os.sentHz>0))throw Error('Invalid run '+JSON.stringify(row));
          if(!baseline && (result.checksPerSec>2 || (cap && result.fps>cap*1.08+1)))throw Error('Match pacing out of bounds '+JSON.stringify(row));
          row.swapFPS=swaps?.fps??null;
          row.swapP95Ms=swaps?.p95Ms??null;
          rows.push(row);
        }finally{if(!worker.stdin.writableEnded)worker.stdin.end();}
        win.destroy();
      }
    }
  }
  assert.equal(rows.length,36);
  for(const cap of [180,280,360,600]){
    const before=rows.find(row=>row.version==='1.0.78'&&row.cap===cap&&row.targetHz===1000);
    const after=rows.find(row=>row.version==='1.0.79'&&row.cap===cap&&row.targetHz===1000);
    const capacity=rows.find(row=>row.version==='1.0.79'&&row.cap===0&&row.targetHz===1000).fps;
    const high=rows.find(row=>row.version==='1.0.79' && row.cap===cap && row.targetHz===4000);
    const highCapacity=rows.find(row=>row.version==='1.0.79' && !row.cap && row.targetHz===4000).fps;
    assert(high.fps>=.8*Math.min(cap,after.fps,highCapacity),'High-rate throughput lost under motion '+JSON.stringify({high,after,highCapacity}));
    assert(after.fps>=.88*Math.min(before.fps,cap,capacity),'Capped throughput lost under pointer motion '+JSON.stringify({before,after}));
    assert(after.p95<=Math.max(1000/cap*1.9,before.p95*1.5),'High frame-time tail under pointer motion '+JSON.stringify({before,after}));
  }
}
app.whenReady().then(benchmark).then(()=>{
  fs.writeFileSync(output,'Windows match fixture results (render loop, milliseconds, local input dispatch and compositor swaps)\n\n```json\n'+JSON.stringify(rows,null,2)+'\n```\n');
  app.exit(0);
}).catch(error=>{fs.writeFileSync(output,JSON.stringify(rows)+'\n'+error.stack);app.exit(1);});
