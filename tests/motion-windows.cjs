'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {capture} = require('./compositor-sample.cjs');
const {execFile} = require('node:child_process');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

module.exports = async function measureMotion(win) {
  const web = win.webContents;
  const run = code => web.executeJavaScript(code);
  win.focus();
  await run("cancelAnimationFrame(window.pendingFrame);document.querySelector('canvas').id='game'");
  await run(fs.readFileSync(path.join(__dirname,'game_extras.js'),'utf8'));
  await run(`(() => {
    const canvas=document.querySelector('#game'), gl=canvas.getContext('webgl');
    const ctx=gl ? null : canvas.getContext('2d');
    let lastX=null, held=false, position=0, previous=-1, frames=0, changes=0, events=0;
    window.motionCase='';
    window.motionSnapshot=()=>({time:performance.now(),frames,changes,events});
    document.addEventListener('keydown',e=>{if(e.code==='KeyW'&&e.isTrusted)held=true;});
    document.addEventListener('keyup',()=>{held=false;});
    document.addEventListener('mousemove',e=>{
      if(window.motionCase!=='turn'||!e.isTrusted)return;
      const delta=document.pointerLockElement ? e.movementX : (lastX===null ? 0 : e.clientX-lastX);
      lastX=e.clientX;
      if(delta){position+=delta;events++;}
    },{passive:true});
    function draw() {
      frames++;
      if(held)position+=2;
      const travel=canvas.width-32;
      const x=((Math.round(position)%travel)+travel)%travel;
      if(x!==previous){changes++;previous=x;}
      {
        if(gl){
          gl.disable(gl.SCISSOR_TEST);gl.clearColor(.12,.14,.16,1);gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.SCISSOR_TEST);gl.scissor(x,0,32,360);
          gl.clearColor(.85,.73,.45,1);gl.clear(gl.COLOR_BUFFER_BIT);
          gl.scissor(frames%travel,0,8,8);gl.clearColor(.4,.8,.4,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);
        }else{ctx.fillStyle='#202428';ctx.fillRect(0,0,640,360);ctx.fillStyle='#dbb966';ctx.fillRect(x,0,32,360);ctx.fillStyle='#6c6';ctx.fillRect(frames%travel,0,8,8);}
      }
      requestAnimationFrame(draw);
    }
    window.__KS_FRAME_PACER__.setLimit(180);
    draw();
  })()`);
  const lock = await web.executeJavaScript("document.querySelector('#game').requestPointerLock().then(()=>true,()=>false)",true);
  const results=[];
  async function measure(kind,source,mode,limit=180,inputHz=250) {
    await run('window.__KS_FRAME_PACER__.setLimit('+limit+')');
    await run("window.motionCase="+JSON.stringify(kind));
    let timer, sample, nativeInput, helper;
    const locked=await run('!!document.pointerLockElement');
    if(kind==='walk')web.sendInputEvent({type:'keyDown',keyCode:'W'});
    else if(source==='Windows relative input'){
      sample=run('window.__KS_GAME_EXTRAS__.sampleLook()');
      const hwnd=win.getNativeWindowHandle().readBigUInt64LE().toString();
      nativeInput=new Promise(resolve=>{
        helper=execFile('python',[path.join(__dirname,'motion-input-windows.py'),hwnd,String(inputHz)],{timeout:22000},
          (error,stdout)=>resolve(error?{error:error.message}:JSON.parse(stdout)));
      });
    }else{
      let x=60;
      timer=setInterval(()=>{
        x=60+(x-60+4)%400;
        web.sendInputEvent({type:'mouseMove',x,y:120,movementX:4,movementY:0});
      },4);
    }
    try {
      await delay(500);
      const start=await run('motionSnapshot()');
      // Trace collection can briefly pause the renderer on attachment or during
      // transfer. Keep it outside both the input and game timing windows.
      await delay(5200);
      const end=await run('motionSnapshot()');
      const input=sample ? await sample : null;
      // Short high-rate traces keep Viz's event buffer and transfer within budget.
      let swaps=await capture(web,inputHz>=1000 ? 420 : 1100);
      if(!swaps && inputHz>=1000)swaps=await capture(web,220);
      const seconds=(end.time-start.time)/1000;
      const width=await run("document.querySelector('#game').width");
      const result={kind,source,mode,limit,locked,width,framesPerSecond:(end.frames-start.frames)/seconds,
        changedViewsPerSecond:(end.changes-start.changes)/seconds,mouseEvents:end.events-start.events,
        browserMouseHz:(end.events-start.events)/seconds,
        swapsPerSecond:swaps?.fps,swapP95Ms:swaps?.p95Ms,input};
      helper?.stdin.end();
      if(nativeInput)result.osInput=await nativeInput;
      results.push(result);
      return result;
    } finally {
      if(helper&&!helper.stdin.writableEnded)helper.stdin.end();
      clearInterval(timer);
      if(kind==='walk')web.sendInputEvent({type:'keyUp',keyCode:'W'});
    }
  }
  const walk=await measure('walk','Electron keyboard','default');
  let turn=lock ? await measure('turn','Windows relative input','default') : null;
  if(lock){
    // Updating options on the already locked element need not release the mouse.
    const raw=await web.executeJavaScript("document.querySelector('#game').requestPointerLock({unadjustedMovement:true}).then(()=>true,()=>false)",true);
    if(raw){
      const rawTurn=await measure('turn','Windows relative input','raw');
      if(rawTurn.changedViewsPerSecond>0)turn=rawTurn;
      for(const test of [{hz:1000,width:640},{hz:1250,width:640},{hz:1250,width:192}]){
        const hz=test.hz;
        if(test.width===192){
          win.setContentSize(224,160);
          await run("const c=document.querySelector('#game');c.width=192;c.height=128");
          await delay(500);
        }
        const compared=[];
        for(const target of [1000,2000,0]){
          const high=await measure('turn','Windows relative input','raw',target,hz);
          compared.push(high);
          if(!high.input || !(high.osInput?.sentHz >= (hz===1250 ? 1000 : 930)) ||
             !(high.swapsPerSecond>0 && high.changedViewsPerSecond>0 && high.browserMouseHz>0) ||
             high.changedViewsPerSecond < .75*Math.min(high.framesPerSecond,high.browserMouseHz) ||
             (target && high.framesPerSecond>target*1.03))
            throw Error('High-rate input or rendering check failed: '+JSON.stringify(high));
        }
        const baseline=compared[2].framesPerSecond;
        for(const capped of compared.slice(0,2)){
          if(capped.framesPerSecond < .75*Math.min(capped.limit,baseline))
            throw Error('Capped mouse turn lost throughput versus unlimited: '+JSON.stringify(compared));
        }
      }
    }
  }
  if(!results.some(x=>x.limit===2000 && x.osInput?.sentHz>=1000))
    throw Error('No 2000 FPS target test with at least 1000 Windows input events per second');
  if(!turn?.changedViewsPerSecond){
    await run("document.exitPointerLock()");
    await delay(200);
    turn=await measure('turn','Electron window coordinates','unlocked pointer');
  }
  if(!(walk.changedViewsPerSecond>0 && turn.changedViewsPerSecond>0))
    throw Error('No visible movement: '+JSON.stringify(results));
  for(const sample of results.filter(x=>x.kind==='turn'&&x.limit===180&&x.osInput?.sent>0&&x.input)){
    const changes=Math.min(walk.framesPerSecond,sample.mouseEvents/5.2);
    if(sample.changedViewsPerSecond<changes*.75)
      throw Error('Pointer-locked turn dropped too many view updates: '+JSON.stringify(results));
  }
  return results;
};
