// Native repaint opportunities are independent of renderer timer delivery.
// Exercise the same cap across many minutes, then force late timer delivery.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const code=fs.readFileSync(path.join(src,'overlay/frame_pacer.js'),'utf8');
function clock(sync,cap,bridge=true,platform='win32'){
  let time=0,serial=0,count=0,pending,focused=true;
  const paints=new Map(),layers=new Set(),events={},timers=new Map(),worker=[];
  const bindings={addEventListener:(name,fn)=>{events[name]=fn},removeEventListener(){}};
  const document={...bindings,hidden:false,pointerLockElement:{id:'game'},hasFocus:()=>focused,
    documentElement:{setAttribute(){},removeAttribute(){}},
    body:{appendChild(el){el.isConnected=true;layers.add(el)}},
    createElement:()=>({style:{},setAttribute(key){this.name=key},animate(){return {cancel(){}}},
      remove(){layers.delete(this);this.isConnected=false}})};
  const window={...bindings,__KS_RUNTIME__:{platform},requestAnimationFrame:fn=>(paints.set(++serial,fn),serial),
    cancelAnimationFrame:id=>paints.delete(id),
    __KS_FRAME_CLOCK__:{wake:delay=>({then:fn=>worker.push({due:time+delay,fn})})}};
  if(!bridge)delete window.__KS_FRAME_CLOCK__;
  vm.runInNewContext(code,{document,window,location:{protocol:'https:',hostname:'kirka.io'},
    localStorage:{getItem:()=>null},performance:{now:()=>time},
    setTimeout:(fn,delay)=>(timers.set(++serial,{fn,due:time+delay}),serial),clearTimeout:id=>timers.delete(id)});
  const p=window.__KS_FRAME_PACER__;
  p.setRefreshRate(144);p.setDisplaySync(sync);p.setLimit(cap);p.trackGameContext(null,true);
  function frame(t){assert.equal(t,time);count++;pending=window.requestAnimationFrame(frame)}
  pending=window.requestAnimationFrame(frame);
  function step(ms,late=0){
    const until=time+ms;
    while(worker.length&&worker[0].due<=until){
      const w=worker.shift();time=w.due;w.fn(true);
    }
    for(const [id,t] of timers)if(t.due+late<=until){
      time=Math.max(time,t.due+late);timers.delete(id);t.fn();
    }
    time=until;
    const batch=[...paints.values()];paints.clear();
    for(const fn of batch)fn(time);
  }
  return {p,step,canvas:document.pointerLockElement,count:()=>count,blur(){focused=false;events.blur()},
    animated:()=>[...layers].filter(el=>el.name==='data-ks-unlocked-paint').length,
    run(hz,seconds,late=0){
      const start=count;
      for(let i=0;i<seconds*hz;i++)step(1000/hz,late);
      assert.equal(p.getStats().requestCount,1);
      assert(paints.size<=1&&worker.length<=1&&timers.size<=2);
      return (count-start)/seconds;
    },
    cancel(){window.cancelAnimationFrame(pending);step(1000);step(1000);
      assert.equal(timers.size+paints.size+p.getStats().requestCount,0)}
  };
}
// Simulated driver: the host offers 2000 paints/s and queues work until
// the driver must drain 24 ms at once. These numbers aren't GPU benchmarks.
function burst(platform,duration,cap=0,broken=false){
  const c=clock(false,cap,true,platform);
  const markers=new Set();
  let t=0,busyUntil=0,markersMade=0,stalls=0,peak=0,worst=0,last=0;
  const canvas=c.canvas;canvas.isConnected=true;
  const gl={canvas,TIMEOUT_EXPIRED:1,ALREADY_SIGNALED:2,WAIT_FAILED:3,
    fenceSync(){const fence={end:busyUntil};markersMade++;markers.add(fence);assert(markers.size<=1);return fence;},
    deleteSync(f){assert(markers.delete(f));},
    clientWaitSync(f,flags,timeout){
      assert.equal(timeout,0);assert.equal(flags,0);assert(markers.has(f));
      return broken?gl.WAIT_FAILED:t<f.end?gl.TIMEOUT_EXPIRED:gl.ALREADY_SIGNALED;
    }};
  c.p.trackGameContext(platform==='darwin'?gl:null,true);
  while(t<3000){
    const hold=busyUntil-t>=24?busyUntil-t:0;
    if(hold)stalls++;
    const before=c.count();
    t+=.5+hold;c.step(.5+hold);
    if(c.count()!==before){
      busyUntil=Math.max(t,busyUntil)+duration;
      peak=Math.max(peak,busyUntil-t);
      worst=Math.max(worst,t-last);last=t;
    }
  }
  const report={stalls,peak,worst,frames:c.count(),markersMade,yields:c.p.getStats().gpuYields};
  c.p.setLimit(144);assert.equal(markers.size,0);
  c.cancel();
  return report;
}
const baseline=burst('linux',1),mac=burst('darwin',1);
console.log('Simulated driver without / with macOS guard',baseline,mac);
assert(baseline.stalls>0&&mac.stalls===0&&mac.worst<8&&mac.frames>=2990&&mac.yields>0);
const light=burst('darwin',.25);
assert.equal(light.frames,6000);assert.equal(light.yields,0);
assert(burst('darwin',.25,0,true).markersMade<=4);
for(const cap of [800,900]){
  const capped=burst('darwin',1,cap);
  assert.equal(capped.markersMade,0);
  assert(Math.abs(capped.frames-3*cap)<=1);
}
for(const cap of [60,100,120]){
  const c=clock(true,cap);
  const rates=[c.run(144,600),c.run(144,300,10),c.run(144,300,20)];
  console.log('144 Hz /',cap,'FPS, 10 min + two 5 min intervals with 10 and 20 ms timer lag',rates);
  for(const fps of rates)assert(Math.abs(fps-cap)<0.01);
  assert.equal(c.p.getStats().timerWakes,0);
  c.cancel();
}
for(const cap of [60,100,120,180,244,360,500,1000]){
  const c=clock(false,cap);
  assert(Math.abs(c.run(4000,10)-cap)<=0.2);
  assert.equal(c.animated(),Number(cap===1000));
  c.cancel();
}
for(const bridge of [true,false]){
  const c=clock(false,1000,bridge);
  assert.equal(c.animated(),1);
  c.step(1);
  // Two-ms resolves alternating with faster frames. Preserve phase even
  // if the high-resolution wake bridge is absent during initialization.
  for(let i=0;i<1000;i++){
    c.step(2);
    for(let j=0;j<4;j++)c.step(.5);
  }
  assert(Math.abs(c.count()-4001)<=1,String(c.count()));
  assert.equal(c.p.getStats().timerWakes,0);
  c.step(80);
  const before=c.count();
  for(let i=0;i<20;i++)c.step(.1);
  assert.equal(c.count()-before,2);
  c.cancel();
}
for(const transition of ['menu','blur','idle','timeout','reset','context','background']){
  const c=clock(false,120);
  c.step(1);c.step(26);
  assert.equal(c.animated(),0);
  c.step(26);assert.equal(c.animated(),1);
  if(transition==='menu')c.p.setMenuLimited(true);
  if(transition==='blur')c.blur();
  if(transition==='reset')c.p.setLimit(100);
  if(transition==='context')c.p.trackGameContext(null,false);
  if(transition==='background')c.p.setActivityLimit(30);
  if(transition==='timeout')c.run(4000,1);
  if(transition==='idle')c.cancel();
  assert.equal(c.animated(),0,transition);
  c.cancel();
}
console.log('PASS 8 active caps and bounded response to recurring late paints');
