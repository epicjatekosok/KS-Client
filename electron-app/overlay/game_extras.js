/* KS Client Beta 1.0.0 - optional, game-page-only integrations.
   All modules are visual/read-only and require no Node.js or page privileges.
   Features should never steal game input or consume pointer events.
*/
(() => {
  'use strict';
  // Additional HUD helpers only observe Kirka.io's existing DOM; no hidden
  // game state, WebGL geometry, network packets or automated inputs are read.
  if(window.__KS_GAME_EXTRAS__)return;
  if(location.protocol!=='https:' || !['kirka.io','www.kirka.io'].includes(location.hostname))return;
  const KEY='ksclient.settings.alpha';
  const match=()=>window.__KS_GAME_RUNTIME__ ? window.__KS_GAME_RUNTIME__.scene==='match' : /^\/(games\/|hub\/ranked)/.test(location.pathname);
  let cachedText, cachedSettings = {};
  function settings(){
    try {
      const text = localStorage.getItem(KEY);
      if(text!==cachedText){cachedSettings=JSON.parse(text||'{}');cachedText=text;}
      return cachedSettings;
    } catch { return {}; }
  }
  let state=settings();
  const root=document.createElement('div');
  root.id='ks-game-extras';
  root.style.cssText='position:fixed;inset:0;z-index:2147483640;pointer-events:none;contain:layout style;';
  const shadow=root.attachShadow({mode:'closed'});
  shadow.innerHTML='<style>:host{pointer-events:none} #keys{position:absolute;bottom:86px;left:18px;display:none;gap:6px;align-items:center;color:var(--ks-visual-text,#f8f8fa);font:760 calc(12px * var(--ks-visual-scale,1)) var(--ks-visual-font,"Segoe UI",Arial,sans-serif);pointer-events:none;filter:drop-shadow(0 6px 25px rgba(0,0,0,.38));} .key{display:grid;place-items:center;min-width:36px;height:36px;padding:0 6px;color:var(--ks-visual-text,#fff);background:var(--ks-visual-badge,rgba(14,13,13,.92));border:1px solid var(--ks-visual-border,rgba(255,157,24,.60));border-radius:var(--ks-visual-radius,10px);font:760 calc(12px * var(--ks-visual-scale,1))/1 var(--ks-visual-font,"Segoe UI",Arial,sans-serif);box-sizing:border-box;transition:background .12s ease,border-color .12s ease,color .12s ease,transform .12s ease;} .key.down{color:var(--ks-visual-accent-contrast,#17100a);background:var(--ks-visual-accent,#ff9500);border-color:var(--ks-visual-accent,#ffc146);transform:translateY(-1px);} @media(prefers-reduced-motion:reduce){.key{transition:none!important;}}</style><div id="keys"><span class="key" data-code="KeyW">W</span><span class="key" data-code="KeyA">A</span><span class="key" data-code="KeyS">S</span><span class="key" data-code="KeyD">D</span><span class="key" data-code="Space">⎵</span><span class="key" data-code="ShiftLeft">⇧</span></div>';
  let domReady=false;
  function install(){if(domReady||!document.body)return;domReady=true;document.body.appendChild(root);refresh();}
  const pressed=new Set();
  const keys=shadow.getElementById('keys');
  const nativeCursor=()=>Boolean(document.pointerLockElement);
  let lockErrors=0,relativeMoves=0;
  // The KS shadow tree is closed; direct shadowRoot inspection always fails.
  // Read the public, read-only settings state instead of capturing clicks under
  // a visible menu.
  function inGame(){return match() && window.__KS_CLIENT__?.isSettingsOpen?.()!==true;}
  function refresh(){
    state=settings();
    if(document.documentElement.hasAttribute('data-ks-ultra-low'))state={...state,gameKeystrokes:false};
    if(!state.gameKeystrokes && pressed.size){pressed.clear();for(const el of keyElements)el.classList.remove('down');}
    if(!domReady)return;
    if(document.body && root.parentNode!==document.body)document.body.appendChild(root);
    const visible=state.gameKeystrokes && inGame();
    keys.style.display=visible?'flex':'none';
    if(!visible)return;
    const pos=['bottom-left','bottom-right','top-left','top-right'].includes(state.gameKeysPosition)?state.gameKeysPosition:'bottom-left';
    const scale=Math.max(70,Math.min(170,Number(state.gameKeysScale)||100))/100;
    keys.style.left=pos.endsWith('left')?'18px':'auto';
    keys.style.right=pos.endsWith('right')?'18px':'auto';
    keys.style.bottom=pos.startsWith('bottom')?'86px':'auto';
    keys.style.top=pos.startsWith('top')?'95px':'auto';
    keys.style.transform='scale('+scale+')';
    keys.style.transformOrigin=pos.replace('-',' ');

  }
  const keyElements=Array.from(keys.querySelectorAll('[data-code]'));
  function updateKeys(){
    if(!state.gameKeystrokes)return;
    for(const el of keyElements)el.classList.toggle('down',pressed.has(el.dataset.code));
  }
  document.addEventListener('keydown',e=>{if(state.gameKeystrokes && !e.repeat){pressed.add(e.code);updateKeys();}},true);
  document.addEventListener('keyup',e=>{pressed.delete(e.code);updateKeys();},true);
  window.addEventListener('blur',()=>{pressed.clear();updateKeys();},true);
  window.addEventListener('ks-performance-mode',refresh);
  document.addEventListener('pointerlockchange',refresh,true);
  document.addEventListener('pointerlockerror',()=>{lockErrors++;},true);

  // Ordinary gameplay has no KS mousemove listener. During a requested sample
  // observe trusted relative movement without consuming, replaying or scaling it.
  let motionPending=false;
  function sampleLook() {
    if(motionPending || document.documentElement.hasAttribute('data-ks-ultra-low') || !window.__KS_FRAME_PACER__?.getFrameCount)return Promise.resolve(null);
    motionPending=true;
    return new Promise(resolve=>{
      const pacer=window.__KS_FRAME_PACER__;
      let timeout, recording=false, firstTime=0, lastTime=0, firstFrame=0, lastFrame=-1, movingFrames=0;
      let pointerSamples=0, firstPointer, lastPointer, lastMove;
      let releaseFrame, latestStamp=null;
      const gaps=[],dispatchAges=[],drawAges=[],drawGaps=[];
      let lastDraw=null;
      function frameStart(now){
        if(latestStamp===null)return;
        if(now>=latestStamp)drawAges.push(now-latestStamp);
        if(lastDraw!==null)drawGaps.push(now-lastDraw);
        lastDraw=now;
        latestStamp=null;
      }
      function p95(values){
        if(!values.length)return null;
        values.sort((a,b)=>a-b);
        return values[Math.ceil(values.length*.95)-1];
      }
      // Only count reports Chromium exposes during the requested five
      // seconds. One dispatch may include many samples at high polling rates.
      // Neither this count nor the moving frame rate measures the USB clock.
      const pointerEvent='onpointerrawupdate' in window?'pointerrawupdate':'pointermove';
      function countPointer(event){
        if(!event.isTrusted || event.pointerType!=='mouse')return;
        const samples=event.getCoalescedEvents?.();
        firstPointer??=samples?.[0]?.timeStamp??event.timeStamp;
        lastPointer=samples?.at(-1)?.timeStamp??event.timeStamp;
        pointerSamples+=samples?.length||1;
      }
      function finish() {
        clearTimeout(timeout);
        releaseFrame?.();
        document.removeEventListener(pointerEvent,countPointer,true);
        document.removeEventListener('mousemove',move,true);
        window.removeEventListener('ks-performance-mode',check);
        document.removeEventListener('pointerlockchange',check);
        document.removeEventListener('visibilitychange',check);
        window.removeEventListener('blur',finish);
        motionPending=false;
        if(movingFrames<3 || lastTime-firstTime<1000){resolve(null);return;}
        const seconds=(lastTime-firstTime)/1000;
        resolve({inputFramesPerSecond:(movingFrames-1)/seconds,frameRate:(lastFrame-firstFrame)/seconds,
          p95Gap:p95(drawGaps.length?drawGaps:gaps),relativeMoves,
          dispatch95:p95(dispatchAges),drawAge95:p95(drawAges),
          mouseEventsPerSecond:1000*(relativeMoves-1)/(lastMove-firstTime),
          sampleSource:firstPointer!==undefined?pointerEvent:'mousemove',
          browserSamplesPerSecond:lastPointer-firstPointer>=1000
            ? 1000*(pointerSamples-1)/(lastPointer-firstPointer) : 1000*(relativeMoves-1)/(lastMove-firstTime)});
      }
      function move(event) {
        if(!event.isTrusted || (!event.movementX && !event.movementY))return;
        relativeMoves++;
        const now=performance.now();
        lastMove=now; // Multiple reports can arrive in the same game frame.
        if(Number.isFinite(event.timeStamp) && now>=event.timeStamp){
          latestStamp=event.timeStamp;
          dispatchAges.push(now-latestStamp);
        }
        const frame=pacer.getFrameCount();
        if(frame===lastFrame)return;
        if(movingFrames)gaps.push(now-lastTime);
        else {firstTime=now;firstFrame=frame;}
        lastTime=now; lastFrame=frame; movingFrames++;
      }
      function check() {
        if(document.documentElement.hasAttribute('data-ks-ultra-low')){finish();return;}
        const lock=document.pointerLockElement, canvas=document.querySelector('canvas#game');
        if(document.hidden || !document.hasFocus()){finish();return;}
        if(!lock || !canvas || (lock!==canvas&&!lock.contains(canvas))){if(recording)finish();return;}
        if(recording)return;
        recording=true;relativeMoves=0;
        releaseFrame=pacer.observeFrameStart?.(frameStart);
        document.addEventListener(pointerEvent,countPointer,{capture:true,passive:true});
        document.addEventListener('mousemove',move,{capture:true,passive:true});
        clearTimeout(timeout);timeout=setTimeout(finish,5000);
      }
      window.addEventListener('ks-performance-mode',check);
      document.addEventListener('pointerlockchange',check);
      document.addEventListener('visibilitychange',check);
      window.addEventListener('blur',finish);
      timeout=setTimeout(finish,15000);
      check();
    });
  }
  window.__KS_GAME_EXTRAS__=Object.freeze({refresh,sampleLook,getStatus:()=>({
    pointerLocked:nativeCursor(),game:match(),lockErrors,relativeMoves,
    keystrokes:!!state.gameKeystrokes
  })});
  if(document.body)install();else document.addEventListener('DOMContentLoaded',install,{once:true});
  if(window.__KS_GAME_RUNTIME__)window.__KS_GAME_RUNTIME__.on('refresh',refresh);
  else setInterval(refresh,1200);
})();
