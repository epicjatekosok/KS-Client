'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {capture} = require('./compositor-sample.cjs');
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
    let held=false, position=0, previous=-1, frames=0, changes=0, events=0;
    window.motionCase='';
    window.motionSnapshot=()=>({time:performance.now(),frames,changes,events});
    document.addEventListener('keydown',e=>{if(e.code==='KeyW'&&e.isTrusted)held=true;});
    document.addEventListener('keyup',()=>{held=false;});
    document.addEventListener('mousemove',e=>{
      if(window.motionCase==='turn'&&e.isTrusted&&e.movementX){position+=e.movementX;events++;}
    },{passive:true});
    function draw() {
      frames++;
      if(held)position+=2;
      const x=((Math.round(position)%600)+600)%600;
      if(x!==previous){
        changes++;previous=x;
        if(gl){
          gl.disable(gl.SCISSOR_TEST);gl.clearColor(.12,.14,.16,1);gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.SCISSOR_TEST);gl.scissor(x,0,32,360);
          gl.clearColor(.85,.73,.45,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.SCISSOR_TEST);
        }else{ctx.fillStyle='#202428';ctx.fillRect(0,0,640,360);ctx.fillStyle='#dbb966';ctx.fillRect(x,0,32,360);}
      }
      requestAnimationFrame(draw);
    }
    window.__KS_FRAME_PACER__.setLimit(180);
    draw();
  })()`);
  const lock = await web.executeJavaScript("document.querySelector('#game').requestPointerLock().then(()=>true,()=>false)",true);
  const results=[];
  for(const kind of ['walk','turn']){
    await run("window.motionCase="+JSON.stringify(kind));
    let timer, sample;
    if(kind==='walk')web.sendInputEvent({type:'keyDown',keyCode:'W'});
    else {
      if(lock)sample=run('window.__KS_GAME_EXTRAS__.sampleLook()');
      let x=60;
      timer=setInterval(()=>{
        x=60+(x-60+4)%400;
        web.sendInputEvent({type:'mouseMove',x,y:120,movementX:4,movementY:0});
      },4);
    }
    try {
      await delay(500);
      const start=await run('motionSnapshot()');
      const swaps=await capture(web,2500);
      await delay(2400);
      const end=await run('motionSnapshot()');
      const seconds=(end.time-start.time)/1000;
      const result={kind,locked:lock,framesPerSecond:(end.frames-start.frames)/seconds,
        changedViewsPerSecond:(end.changes-start.changes)/seconds,
        mouseEvents:end.events-start.events,swapsPerSecond:swaps?.fps,swapP95Ms:swaps?.p95Ms,
        input:sample ? await sample : null};
      if(result.changedViewsPerSecond<=0)throw Error('No visible movement in '+kind+': '+JSON.stringify(result));
      results.push(result);
    } finally {
      clearInterval(timer);
      if(kind==='walk')web.sendInputEvent({type:'keyUp',keyCode:'W'});
    }
  }
  return results;
};
