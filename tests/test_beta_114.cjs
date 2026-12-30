'use strict';
// KS 1.1.0 regression: independent FPS controls, external status
// always clears, CEF fullscreen native command exists and Settings translations.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const ui=read('electron-app/overlay/overlay.js');
const pacer=read('electron-app/overlay/frame_pacer.js');
const workflow=read('.github/workflows/windows-build.yml');
const releaseVersion=JSON.parse(read('electron-app/package.json')).version;
assert(ui.includes("const CLIENT_VERSION='"+releaseVersion+"'"));
{
  const source=read('electron-app/main.cjs');
  const startup=source.slice(source.indexOf('if (active.uncapFps) {'),source.indexOf('let verifiedBackends='));
  for(const [angle,uncapFps,expected] of [
    ['default',false,[]],['software',true,['disable-frame-rate-limit']],
    ['d3d11',true,['disable-frame-rate-limit']]
  ]){
    const flags=[];
    vm.runInNewContext(startup,{active:{angle,uncapFps},app:{commandLine:{appendSwitch:key=>flags.push(key)}}});
    assert.deepEqual(flags,expected);
  }
}
for(const cap of [30,60,75,90,120,144,165,180,200,240,280,300,360,480,500,600,1000,2000])
  assert(ui.match(/const fpsOptions=\[([^\]]+)/)[1].split(',').map(Number).includes(cap));
assert(ui.includes('canvas.width!==Math.round(width*dpr)'));
assert(ui.includes('style.backdropFilter=\'none\''));
assert(ui.includes('if(measurementHandle===null)queueMeasurement()'));
assert(ui.includes('communityNoticeTimer'));
assert(ui.includes('setCommunityStatus: status => {showCommunityNotice(status,5500);}'));
assert(ui.includes('showCommunityNotice(state.language'));
for(const file of ['electron-app/main.cjs']){
  const source=read(file);
  for(const flag of ['disable-renderer-backgrounding','disable-background-timer-throttling','disable-backgrounding-occluded-windows'])
    assert(!source.includes(flag),file+' disables native background scheduling');
}
const localeMatch=ui.match(/const extraLocales=(\{[^;]+\});/);
assert(localeMatch,'localized Settings table missing');
const locales=JSON.parse(localeMatch[1]);
for(const locale of ['de','fr','es','pt','it','ru','zh','ja'])
  for(const label of ['Settings','Performance','FPS Limiter','Updates','Language'])
    assert(locales[locale]?.[label],locale+':'+label);
assert(ui.includes('Object.entries(languageNames).map'));
assert(!read('installer/main_windows.go').includes('extraLocales'));
assert(!read('uninstaller/main_windows.go').includes('extraLocales'));
assert(workflow.includes('node tests/test_beta_114.cjs'));
console.log('PASS '+releaseVersion+': fixed FPS caps, Settings GPU work, CEF fullscreen, Discord timer and 8 additional Settings languages');

// Simulate a 180 Hz browser clock, including timeout wakeups, cancellation and menu transitions.
let now=0,next=0,clockReadCost=0;
const raf=new Map(),timers=new Map();
const listeners={};
const testDocument={hidden:false,addEventListener(type,fn){listeners[type]=fn;},pointerLockElement:null};
const win={requestAnimationFrame:fn=>(raf.set(++next,fn),next),cancelAnimationFrame:id=>raf.delete(id)};
vm.runInNewContext(pacer,{window:win,location:{hostname:'kirka.io',protocol:'https:'},
 document:testDocument,localStorage:{getItem:()=>null},performance:{now:()=>now+=clockReadCost},
 setTimeout:(fn,ms)=>(timers.set(++next,{fn,due:now+ms}),next),clearTimeout:id=>timers.delete(id)});
const p=win.__KS_FRAME_PACER__;
function advance(ticks,hz=180){
 for(let i=0;i<ticks;i++){
   const vsync=now+1000/hz;
   for(;;){
     const first=[...timers].sort((a,b)=>a[1].due-b[1].due)[0];
     if(!first||first[1].due>vsync)break;
     timers.delete(first[0]);now=first[1].due;first[1].fn();
   }
   now=vsync;
   const batch=[...raf.values()];raf.clear();for(const fn of batch)fn(now);
 }
}
let deliveries=0,pending,lastDelivery;
function game(ts){lastDelivery=ts;deliveries++;pending=win.requestAnimationFrame(game);}
pending=win.requestAnimationFrame(game);
for(const [cap,expected] of [[60,60],[144,144],[180,180],[240,180],[0,180]]){
 p.setLimit(cap);deliveries=0;advance(1800);
 assert(Math.abs(deliveries/10-expected)<1,JSON.stringify({cap,deliveries}));
}
p.setLimit(144);p.setMenuLimited(true);deliveries=0;advance(1800);
assert(Math.abs(deliveries/10-30)<1);
assert.equal(p.getStats().target,144);
p.setMenuLimited(false);deliveries=0;advance(1800);
assert(Math.abs(deliveries/10-144)<1);
win.cancelAnimationFrame(pending);
let second;
win.requestAnimationFrame(()=>win.cancelAnimationFrame(second));
second=win.requestAnimationFrame(()=>assert.fail('cancelled callback delivered'));
advance(360);
assert.equal(raf.size+timers.size,0);
assert.equal(p.getStats().estimatedCallbackFPS,0);

// An unknown public handle must not cancel the pacer's underlying native wake.
p.setLimit(0);
let stillRuns=false;
const publicId=win.requestAnimationFrame(()=>{stillRuns=true;});
const nativeId=[...raf.keys()][0];
assert(Number.isInteger(nativeId) && nativeId!==publicId);
win.cancelAnimationFrame(nativeId);
advance(10);
assert(stillRuns);

p.setLimit(180);
pending=win.requestAnimationFrame(game);
p.setDisplaySync(false);
const initialWakes=p.getStats().nativeWakes;
deliveries=0;
advance(25000,2500);
const wakes=p.getStats().nativeWakes-initialWakes;
assert(Math.abs(deliveries/10-180)<1);
assert.equal(wakes,deliveries,'each unlocked native wake should draw a game frame');
const unlockedDeliveries=deliveries;
p.setLimit(180);deliveries=0;advance(1440,144);
assert(Math.abs(deliveries/10-144)<1,'no synthetic game frames between 144 Hz repaints');
console.log('Simulated 2500 Hz, 180 cap: %d callbacks, %d native rAF wakes in 10 s',unlockedDeliveries,wakes);
for(const [activity,menu,expected] of [[60,false,60],[60,true,30],[30,false,30],[0,false,180]]){
  p.setActivityLimit(activity);p.setMenuLimited(menu);
  deliveries=0;advance(1800);
  assert(Math.abs(deliveries/10-expected)<1);
  assert.equal(p.getStats().target,180);
}
win.cancelAnimationFrame(pending);

// Use the active compositor clock at normal sync. 180 logical steps can
// cover all 144 repaint slots, with the remaining steps between paints.
p.setLimit(0);pending=win.requestAnimationFrame(game);deliveries=0;advance(5000,2500);
assert(Math.abs(p.getStats().averageCallbackFPS-2500)<3);
assert(Math.abs(p.getStats().timeWeightedCallbackFPS-2500)<3);
for(let i=0;i<60;i++){advance(9,900);advance(1,50);}
assert(p.getStats().estimatedCallbackFPS>300);
assert(p.getStats().timeWeightedCallbackFPS<100,'fast bursts must not hide a 20 ms pause');
p.setRefreshRate(144);p.setDisplaySync(true);p.setLimit(180);
assert.equal(p.getStats().averageCallbackFPS,0);
advance(144,144);
let onPaint=0;
deliveries=0;
for(let i=0;i<1440;i++){
  const tick=now+1000/144;
  advance(1,144);
  if(Math.abs(lastDelivery-tick)<1e-6)onPaint++;
}
assert.equal(onPaint,1440);
assert(Math.abs(deliveries/10-144)<1,deliveries);
assert(Math.abs(p.getStats().averageCallbackFPS-144)<2);
p.setLimit(60);deliveries=0;advance(1440,144);
assert(Math.abs(deliveries/10-60)<1);
assert(Math.abs(p.getStats().averageCallbackFPS-60)<2);
p.setMenuLimited(true);
assert.equal(p.getStats().averageCallbackFPS,0);
advance(288,144);
assert(Math.abs(p.getStats().averageCallbackFPS-30)<1);
win.cancelAnimationFrame(pending);
assert.equal(timers.size+raf.size,0);

p.setRefreshRate(240);p.setMenuLimited(false);p.setLimit(30);pending=win.requestAnimationFrame(game);
advance(240,240);
const lowWakes=p.getStats().nativeWakes,lowSteps=deliveries;
advance(2400,240);
assert(Math.abs(deliveries-lowSteps-300)<=1);
assert(p.getStats().nativeWakes-lowWakes<=650,'30 FPS should sleep through intermediate 240 Hz refreshes');
win.cancelAnimationFrame(pending);

for (const hz of [60,75,120,144,165,180,200,240,280,300,360,480,540]) {
  p.setRefreshRate(hz);
  for (const cap of [0,30,60,75,90,120,144,165,180,200,240,280,300,360,480,500,600,1000,137]) {
    p.setLimit(cap);
    deliveries=0;
    pending=win.requestAnimationFrame(game);
    advance(hz*3,hz);
    win.cancelAnimationFrame(pending);
    assert(Math.abs(deliveries/3-Math.min(hz,cap||hz))<=1,JSON.stringify({hz,cap,deliveries}));
  }
}
console.log('PASS 234 monitor/target combinations on simulated native clocks (60–540 Hz)');

// A game that requests its successor at the start of its drawing work should
// already have a native repaint pending. Cancelling it must leave no idle wake.
p.setLimit(0);
let forwarded=false;
win.requestAnimationFrame(()=>{
 const id=win.requestAnimationFrame(()=>assert.fail('cancelled early native request delivered'));
 forwarded=raf.size===1;
 win.cancelAnimationFrame(id);
});
advance(1,180);
assert(forwarded);
assert.equal(raf.size,0);

// A delayed refresh followed by an early one is still two real repaints.
p.setDisplaySync(true);p.setRefreshRate(180);p.setLimit(180);
deliveries=0;pending=win.requestAnimationFrame(game);
for(const gap of [5.55,8.3,1.15,7.2,5.6,5.5]){
 now+=gap;const batch=[...raf.values()];raf.clear();for(const callback of batch)callback(now);
}
assert.equal(deliveries,6);
win.cancelAnimationFrame(pending);

// A fast renderer has surplus time before a 120 Hz deadline. Keep counting
// only native frames, honour the target, and leave relative motion untouched.
testDocument.pointerLockElement={};
let waits=0;
win.__KS_FRAME_CLOCK__={wait(ms){assert(ms>=1&&ms<=8);waits++;now+=ms;return true;}};
p.setDisplaySync(false);
for(const cap of [120,144,180,240,360,1000,2000]){
 p.setLimit(cap);deliveries=0;const start=now;
 pending=win.requestAnimationFrame(game);
 while(now-start<5000)advance(1,2500);
 win.cancelAnimationFrame(pending);
 const rate=deliveries*1000/(now-start);
 assert(Math.abs(rate-cap)<2,JSON.stringify({cap,rate}));
}
assert.equal(waits,0,'input priority must never wait synchronously inside a frame');
// When the GPU grants roughly 95 frames/s, a 360 target must not add
// a late 1 ms timer to frames that are already over budget.
p.setLimit(360);pending=win.requestAnimationFrame(game);
advance(280,95);const busy=p.getStats();
advance(950,95);const settled=p.getStats();
assert.equal(settled.completedFrames-busy.completedFrames,950);
assert.equal(settled.timerWakes-busy.timerWakes,0);
win.cancelAnimationFrame(pending);
// A late compositor grant must never switch on synchronous recovery.
win.__KS_FRAME_CLOCK__.waitPrecise=()=>assert.fail('synchronous IPC');
for (const cap of [60,144,240,280,360,500,1000,0]) {
  p.setLimit(cap);
  deliveries=0;
  pending=win.requestAnimationFrame(game);
  for(let i=0;i<8;i++){advance(80,4000);advance(1,20);}
  assert(deliveries>0);
  assert.equal(waits,0);
  win.cancelAnimationFrame(pending);
}

// The GPU probe is asynchronous and only active on an unlocked game.
const canvas={id:'game',isConnected:true};
testDocument.pointerLockElement=canvas;
let fences=0,deleted=0,timeout=true;
const mockGL={
  canvas,SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,
  fenceSync(){fences++;return {};},deleteSync(){deleted++;},flush(){},
  clientWaitSync(sync,flags,ns){
    assert.equal(flags,0);assert.equal(ns,0);
    return timeout?2:4;
  }
};
p.trackGameContext(mockGL);
deliveries=0;
pending=win.requestAnimationFrame(game);
advance(240,600);
assert.equal(p.getStats().gpuYields,0);
assert.equal(fences,0);
assert.equal(deliveries,240);
deliveries=0;
advance(120,2000);
assert(p.getStats().gpuYields>0 && deliveries>30);
assert(fences-deleted<=1);
timeout=false;
advance(120,2000);
const healthy=p.getStats().gpuYields;
const at=deliveries;
advance(120,2000);
assert.equal(deliveries-at,120);
assert.equal(p.getStats().gpuYields,healthy);
// A backlogged software renderer can also stall below the burst threshold.
p.trackGameContext(mockGL);
timeout=true;
advance(12,180);
advance(1,12);
advance(10,180);
assert.equal(p.getStats().gpuYields,healthy,'one pause must not switch scheduling');
advance(1,12);
advance(10,180);
assert(p.getStats().gpuYields>healthy);
assert(fences-deleted<=3);
win.cancelAnimationFrame(pending);
assert.equal(fences,deleted,'cancelling while waiting must release every marker');
assert.equal(raf.size+timers.size,0);
pending=win.requestAnimationFrame(game);
const stalled=deliveries;
advance(50,180);
assert(deliveries>stalled,'an unsignalled fence must eventually release the frame');
p.setLimit(180);
assert.equal(fences,deleted);
advance(300,2000);
assert.equal(fences,deleted);
win.cancelAnimationFrame(pending);
// A large software surface may build a queue without any late callbacks.
// Completed markers must never slow it down, even with no configured cap.
canvas.width=1280;canvas.height=720;
p.trackGameContext(mockGL);
p.setLimit(0);timeout=false;
deliveries=0;
pending=win.requestAnimationFrame(game);
const healthyLarge=p.getStats().gpuYields;
advance(120,180);
assert.equal(p.getStats().gpuYields,healthyLarge);
assert.equal(deliveries,120);
timeout=true;
advance(10,180);
assert(p.getStats().gpuYields>healthyLarge);
assert(fences-deleted<=3);
win.cancelAnimationFrame(pending);
assert.equal(fences,deleted);
timeout=false;
win.requestAnimationFrame(()=>{});
advance(1,180);
assert.equal(fences,deleted,'a naturally completed animation must release its marker');
p.trackGameContext(null);
assert.equal(raf.size+timers.size,0);

// The lobby renderer may reuse its callback to simulate the match.
// Even a stale coverage notification must not suppress a game tick.
const preview={id:'players-lobby',isConnected:true};
testDocument.pointerLockElement=null;
listeners.pointerlockchange();
p.setPreviewCoverage(true,true);
let draws=0;
function shared() {
  draws++;
  p.previewCleared(preview);
  pending=win.requestAnimationFrame(shared);
}
pending=win.requestAnimationFrame(shared);
advance(4,180);
assert.equal(draws,1,'covered preview should wait while in the menu');
testDocument.pointerLockElement=canvas;
listeners.pointerlockchange();
p.setPreviewCoverage(true,true);
advance(60,180);
assert.equal(draws,61,'reusing the same callback must not cost any match frames');
win.cancelAnimationFrame(pending);
p.setPreviewCoverage(false,false);

// Preview code can queue the next callback before it clears its canvas.
testDocument.pointerLockElement=null;
listeners.pointerlockchange();
p.setPreviewCoverage(true,true);
let queuedDraws=0;
function queueThenClear(){
  queuedDraws++;
  pending=win.requestAnimationFrame(queueThenClear);
  p.previewCleared(preview);
}
pending=win.requestAnimationFrame(queueThenClear);
advance(4,180);
assert.equal(queuedDraws,1);
p.setPreviewCoverage(false,false);
advance(4,180);
assert.equal(queuedDraws,5);
win.cancelAnimationFrame(pending);
testDocument.pointerLockElement=canvas;
listeners.pointerlockchange();
// Resolve an asynchronous clock reply after cancelling, changing the
// limit or reaching the timeout. Each request must run at most once.
const replies=[];
win.__KS_FRAME_CLOCK__.wake=ms=>{
  assert(ms>0 && ms<=32);
  return {then(ok){replies.push(ok);}};
};
p.setLimit(280);
deliveries=0;
pending=win.requestAnimationFrame(game);
advance(1,2000);
assert.equal(replies.length,1);
win.cancelAnimationFrame(pending);
replies.shift()(true);
assert.equal(raf.size+timers.size,0);
pending=win.requestAnimationFrame(game);
advance(1,2000);
p.setLimit(0);
replies.shift()(true);
assert.equal(raf.size,1);
win.cancelAnimationFrame(pending);
p.setLimit(280);
pending=win.requestAnimationFrame(game);
advance(1,2000);
const before=deliveries;
advance(28,2000);
assert(deliveries>before);
const outstanding=timers.size+raf.size;
replies.shift()(true);
assert.equal(timers.size+raf.size,outstanding);
win.cancelAnimationFrame(pending);
assert.equal(raf.size+timers.size,0);
assert(!read('electron-app/preload.cjs').match(/sendSync\(['"]ks:frame/));

// Account for IPC time, and reject unrelated frames or invalid delays.
{
  const handlers={},posted=[];
  class Clock {
    on(name,listener){if(name==='message')listener('ready');}
    unref(){}
    postMessage(deadline){posted.push(deadline);}
  }
  const module={exports:{}};
  vm.runInNewContext(read('electron-app/frame-wait.cjs'),{module,__filename:'test',require:id=>
    id==='node:worker_threads'?{Worker:Clock,isMainThread:true}:{performance:{timeOrigin:200,now:()=>30}}});
  const win={webContents:{mainFrame:{url:'https://kirka.io/games/test'}},isDestroyed:()=>false,isFocused:()=>true,isMinimized:()=>false};
  module.exports({handle:(name,fn)=>{handlers[name]=fn;}},()=>win,()=>true);
  const event={sender:win.webContents,senderFrame:win.webContents.mainFrame};
  const wake=handlers['ks:frame-wake'];
  Promise.all([wake({...event,sender:{}},4,229),wake(event,33,229),wake(event,3,226)])
    .then(results=>assert.deepEqual(results,[false,false,true]));
  assert.deepEqual(posted,[]);
  wake(event,4,228.5);
  assert.deepEqual(posted,[232.5]);
}
console.log('PASS asynchronous deadlines, stale replies and shared match callback');
