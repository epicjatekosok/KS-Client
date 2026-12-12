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
const rows=[];
async function benchmark() {
  const local=session.fromPartition('match-fixture');
  local.protocol.handle('https',()=>new Response('<body><main class="game-interface"><canvas id="game" width="640" height="360"></canvas></main><div class="ui-cell kill"><span class="cell-value">0</span></div><aside>'+'<span>HUD</span>'.repeat(800)+'</aside></body>',{headers:{'Content-Type':'text/html'}}));
  const win=new BrowserWindow({width:800,height:580,show:true,webPreferences:{session:local,sandbox:true,preload:path.join(appDir,'preload.cjs')}});
  const run=js=>win.webContents.executeJavaScript(js,true);
  ipcMain.on('ks:early-bundle',event=>{event.returnValue='';});
  require(path.join(appDir,'frame-wait.cjs'))(ipcMain,()=>win,()=>true);
  const localURL='https://kirka.io/games/performance-fixture';
  await win.loadURL(localURL);
  await run("localStorage.setItem('token','offline-fixture')");
  const hwnd=win.getNativeWindowHandle().readBigUInt64LE().toString();
  for(const hz of [1000,4000])for(const cap of [0,180,360,600]){
    const versions=cap===180?['1.0.74','1.0.65']:['1.0.65','1.0.74'];
    for(const version of hz===4000?['1.0.74']:versions){
      await win.loadURL(localURL);
      win.focus();
      for(const file of ['frame_pacer.js','game_runtime.js']){
        const source=version==='1.0.65'?path.join(__dirname,'baseline-'+file):path.join(appDir,'overlay',file);
        await run(fs.readFileSync(source,'utf8'));
      }
      await run('window.__KS_FRAME_PACER__.setDisplaySync(false);window.__KS_FRAME_PACER__.setLimit('+cap+')');
      if(hz===4000){
        await run(fs.readFileSync(path.join(appDir,'overlay','integration_bootstrap.js'),'utf8'));
      }
      await run(`(async()=>{
        const canvas=document.getElementById('game'),gl=canvas.getContext('webgl');
        if(!gl || !window.__KS_FRAME_CLOCK__)throw Error('Missing WebGL or sandboxed clock');
        await canvas.requestPointerLock();
        const score=document.querySelector('.cell-value'),marker=document.createElement('i');
        const gaps=[],input=[];let previous=0,frames=0,turn=0,checks=0,enabled=false;
        let lastTurn=0,movingFrames=0,pointerSamples=0;
        window.__KS_GAME_RUNTIME__.on('refresh',()=>{if(enabled)checks++;});
        document.addEventListener('pointermove',e=>{
          if(enabled && e.isTrusted && e.pointerType==='mouse')pointerSamples+=e.getCoalescedEvents?.().length||1;
        },{passive:true});
        document.addEventListener('mousemove',e=>{
          if(e.isTrusted){turn+=e.movementX;if(enabled)input.push(performance.now()-e.timeStamp);}
        },{passive:true});
        function draw(ts){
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
          return {fps:1000*frames/duration,p95:pct(gaps,.95),p99:pct(gaps,.99),input95:pct(input,.95),
            events:input.length,turn,pointerSamplesPerSec:1000*pointerSamples/duration,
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
        if(hz===4000 && (!result.turn || !result.framesWithMovementPerSec || os.targetHz!==hz))
          throw Error('High-rate input did not reach the locked fixture '+JSON.stringify(row));
        if(!result.locked || !(result.events>0 && result.fps>0 && result.p99>0 && os.sentHz>0))throw Error('Invalid run '+JSON.stringify(row));
        if(version==='1.0.74' && (result.checksPerSec>2 || (cap && result.fps>cap*1.08+1)))throw Error('Match pacing out of bounds '+JSON.stringify(row));
        row.swapFPS=swaps?.fps??null;
        row.swapP95Ms=swaps?.p95Ms??null;
        rows.push(row);
      }finally{if(!worker.stdin.writableEnded)worker.stdin.end();}
    }
  }
  assert.equal(rows.length,12);
  for(const cap of [180,360,600]){
    const before=rows.find(row=>row.version==='1.0.65'&&row.cap===cap);
    const after=rows.find(row=>row.version==='1.0.74'&&row.cap===cap&&row.targetHz===1000);
    const capacity=rows.find(row=>row.version==='1.0.74'&&row.cap===0&&row.targetHz===1000).fps;
    const high=rows.find(row=>row.cap===cap && row.targetHz===4000);
    const highCapacity=rows.find(row=>!row.cap && row.targetHz===4000).fps;
    assert(high.fps>=.8*Math.min(cap,after.fps,highCapacity),'High-rate throughput lost under motion '+JSON.stringify({high,after,highCapacity}));
    assert(after.fps>=.88*Math.min(before.fps,cap,capacity),'Capped throughput lost under pointer motion '+JSON.stringify({before,after}));
    assert(after.p95<=Math.max(1000/cap*1.9,before.p95*1.5),'High frame-time tail under pointer motion '+JSON.stringify({before,after}));
  }
}
app.whenReady().then(benchmark).then(()=>{
  fs.writeFileSync(output,'Windows match fixture results (render loop, milliseconds, local input dispatch and compositor swaps)\n\n```json\n'+JSON.stringify(rows,null,2)+'\n```\n');
  app.exit(0);
}).catch(error=>{fs.writeFileSync(output,JSON.stringify(rows)+'\n'+error.stack);app.exit(1);});
