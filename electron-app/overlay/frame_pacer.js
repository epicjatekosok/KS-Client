/* Coalesce game requests on a native Chromium animation frame. A timer can
 * postpone requesting a frame, but never calls game code or invents timestamps. */
(() => {
  'use strict';
  if (location.protocol !== 'https:' || !['kirka.io', 'www.kirka.io'].includes(location.hostname)) return;
  if (window.__KS_FRAME_PACER__) return;
  const nativeRAF = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const valid = n => Number.isFinite(n) && n >= 0 && n <= 2000;
  let target = 0;
  // The Electron preload runs before Vue mounts the lobby and before the
  // Settings overlay can take over. Do not start that first scene uncapped.
  let startupLobby = window.__KS_RUNTIME__?.engine === 'Electron' &&
    !/^\/games(?:\/|$)/.test(location.pathname) && !document.pointerLockElement;
  let activityLimit = startupLobby ? 30 : 0, menuCap = 30, menuLimited = false;
  try {
    const prefs = JSON.parse(localStorage.getItem('ksclient.settings.alpha') || '{}') || {};
    const value = prefs.fpsLimit;
    if (valid(value)) target = value;
    if (startupLobby) {
      if (prefs.limitLobbyFPS === false) activityLimit = 0;
      else if (valid(prefs.lobbyCap) && prefs.lobbyCap >= 20) activityLimit = prefs.lobbyCap;
    }
  } catch {}
  let timer = null, paint = null, deadline = null, delivering = false;
  let wakeGeneration = 0, taskPending = false, wakeDelay = 0;
  let nativeWakes = 0, timerWakes = 0, nextId = 1, epoch = 0;
  let last = null, first = null, anchor = null, callbacks = 0, countSinceAnchor = 0;
  let completedFrames = 0, current = 0, frameMs = 0, sampling = false;
  let motionProbe=null;
  let squaredIntervals = 0, timeWeightedRate = 0;
  let count = 0, cursor = 0, refresh = 0, synced = true;
  const intervals = new Float64Array(4096);
  // The usual game loop has just one outstanding frame. Keep that callback
  // directly and allocate map entries only for additional requests.
  let firstCallback = null, firstId = 0;
  const queue = new Map();
  const hasRequests = () => firstCallback !== null || queue.size > 0;
  // An unlocked compositor can accept work much faster than a slow GPU
  // can finish it. Sample completion without a blocking read or gl.finish().
  // Software renderers and macOS hardware use different queue budgets.
  const mac=window.__KS_RUNTIME__?.platform==='darwin';
  let gameGL=null,probe=null,probeAt=0,probeFrame=0,nextProbe=0,gpuYields=0;
  let lockedGame=false,tightUntil=0;
  let burstStart=null,burstFrames=0,guardUntil=0;
  let quickFrames=0,backlogUntil=0,lastBurstStall=-Infinity;
  let nextSizeCheck=0,largeBuffer=false;
  const pendingGPU=[];
  function clearPendingGPU(){
    const gl=gameGL?.deref();
    for(const entry of pendingGPU){
      try{gl?.deleteSync(entry.fence);}catch(_){}
    }
    pendingGPU.length=0;
  }
  function discardProbe(){
    if(probe){
      try{gameGL?.deref()?.deleteSync(probe);}catch(_){}
      probe=null;
    }
    nextProbe=0;
  }
  function resetQueueGuard(){
    discardProbe();
    clearPendingGPU();
    burstStart=null;
    lastBurstStall=-Infinity;
    nextSizeCheck=0;
    largeBuffer=false;
    burstFrames=guardUntil=tightUntil=quickFrames=backlogUntil=0;
  }
  let hardwareGame=false,previousMacTick=null;
  function trackGameContext(gl, hardware=false){
    hardwareGame=hardware;
    clearPaintRecovery();
    syncUnlockedPaint();
    resetQueueGuard();
    gameGL=gl?.canvas?.id==='game' && typeof gl.fenceSync==='function' &&
      typeof gl.clientWaitSync==='function' ? new WeakRef(gl) : null;
    lockedGame=!!gameGL && document.pointerLockElement?.id==='game';
  }
  // Native macOS drivers normally pipeline a few frames. Probe one older
  // submission only during fast bursts. Don't block the JS thread, force
  // a flush or impose a fixed FPS limit on a GPU that keeps up.
  function macQueueBusy(now){
    const fast=previousMacTick!==null && now-previousMacTick<5;
    previousMacTick=now;
    if(!probe && now<nextProbe)return false;
    const gl=gameGL?.deref();
    if(!gl || !gl.canvas.isConnected || gl.canvas!==document.pointerLockElement){
      discardProbe();
      return false;
    }
    try{
      if(probe){
        const age=now-probeAt;
        if(age<2 || completedFrames-probeFrame<3)return false;
        const status=gl.clientWaitSync(probe,0,0);
        if(status===gl.TIMEOUT_EXPIRED && age<8){
          tightUntil=now+120;
          return true;
        }
        discardProbe();
        // Back off after an error or persistent timeout. Always make
        // progress even with a driver that never signals the marker.
        if(status===gl.WAIT_FAILED || status===gl.TIMEOUT_EXPIRED){
          nextProbe=now+(status===gl.WAIT_FAILED?1000:8);
          return false;
        }
        nextProbe=now+(now<tightUntil?0:3);
      }
      if(!probe && now>=nextProbe && fast){
        probe=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        if(!probe)nextProbe=now+1000;
        probeAt=now;
        probeFrame=completedFrames;
      }
    }catch(_){discardProbe();nextProbe=now+1000;}
    return false;
  }
  function gpuBehind(ts){
    // At game resolutions software rendering can queue seconds of work
    // without a single late callback. Inspect actual completion from the
    // start. Small surfaces retain the cheaper burst/stall detection.
    if(ts>=nextSizeCheck){
      const canvas=gameGL?.deref()?.canvas;
      largeBuffer=!!canvas && canvas.width*canvas.height>=960*540;
      nextSizeCheck=ts+250;
    }
    const gap=last===null?0:ts-last;
    if(gap>80 && quickFrames>=4){
      if(ts-lastBurstStall<2500)backlogUntil=ts+2500;
      lastBurstStall=ts;
    }
    quickFrames=gap>0 && gap<12?Math.min(4,quickFrames+1):0;
    if(largeBuffer || ts<backlogUntil){
      if(probe)discardProbe();
      const gl=gameGL?.deref();
      if(!gl || !gl.canvas.isConnected || gl.canvas!==document.pointerLockElement){
        trackGameContext(null);
        return false;
      }
      try{
        // Keep a rolling completion marker per frame. Waiting on one marker
        // for a whole batch would deliver alternating fast and slow frames.
        const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        if(!fence){resetQueueGuard();return false;}
        // The game is about to submit a real frame. Chromium flushes these
        // commands together, without splitting the command buffer per marker.
        pendingGPU.push({fence,waitingSince:null});
        return softwareBusy(gl,ts);
      }catch(_){trackGameContext(null);return false;}
    }
    if(pendingGPU.length)clearPendingGPU();
    if(ts>=guardUntil){
      if(probe)discardProbe();
      burstStart??=ts;
      if(ts-burstStart<20){burstFrames++;return false;}
      const fast=burstFrames*20>=(ts-burstStart)*24;
      burstFrames=0;
      burstStart=null;
      if(!fast)return false;
      guardUntil=ts+300;
    }
    if(!probe && ts<nextProbe)return false;
    if(probe && (completedFrames-probeFrame<3 || ts-probeAt<2))return false;
    const gl=gameGL?.deref();
    if(!gl || !gl.canvas.isConnected || gl.canvas!==document.pointerLockElement){
      trackGameContext(null);
      return false;
    }
    try{
      if(probe){
        const status=gl.clientWaitSync(probe,0,0);
        // Yield to input only when work submitted several frames ago is
        // still unfinished. Never wait indefinitely for a failed driver.
        if(status===gl.TIMEOUT_EXPIRED && ts-probeAt<24){
          tightUntil=ts+250;
          return true;
        }
        discardProbe();
        if(status===gl.WAIT_FAILED){
          nextProbe=ts+1000;
          return false;
        }
        nextProbe=ts+(ts<tightUntil?2:24);
        return false;
      }
      probe=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(!probe){nextProbe=ts+1000;return false;}
      gl.flush();
      probeAt=ts;
      probeFrame=completedFrames;
    }catch(_){trackGameContext(null);}
    return false;
  }
  function softwareBusy(gl,now){
    if(pendingGPU.length<3)return false;
    const entry=pendingGPU[0];
    const status=gl.clientWaitSync(entry.fence,0,0);
    if(status===gl.TIMEOUT_EXPIRED){
      // On a slow device the marker can already be several frame times old
      // when we first check it. Bound only time spent waiting on the marker.
      entry.waitingSince??=now;
      if(now-entry.waitingSince<96){
        backlogUntil=now+2500;
        return true;
      }
    }
    if(status===gl.WAIT_FAILED){
      resetQueueGuard();
      return false;
    }
    // Retire only the expired marker. Dropping every marker at once can
    // immediately build another burst when a slow device is catching up.
    gl.deleteSync(entry.fence);
    pendingGPU.shift();
    return false;
  }
  // Only for a known software renderer with unfinished work. Poll with a
  // zero timeout off the draw stack, leaving input and network tasks free.
  // A lost/stuck device cannot hold the next request indefinitely.
  function resumeWhenReady(){
    timer=null;
    if(!hasRequests() || paint!==null)return;
    const gl=gameGL?.deref(), now=performance.now();
    if(gl && lockedGame && pendingGPU.length){
      try{
        if(softwareBusy(gl,now)){
          timer=setTimeout(resumeWhenReady,2);
          return;
        }
      }catch(_){trackGameContext(null);}
    }
    requestPaint();
  }
  // Kirka keeps separate self-scheduling WebGL loops for the lobby,
  // inventory and podium. Only slow a loop that cleared a known preview and queued
  // itself again. Unrelated Vue callbacks keep their normal frame slots.
  const previews = new WeakMap();
  let budgetPreviews = false, lobbyCovered = false, panelCovered = false;
  let running = null, clearedPreview = null, requeued = false;
  function previewDue(fn, ts) {
    const record = previews.get(fn);
    if (!record || !record.canvas.isConnected || record.canvas.id === 'game') return true;
    const covered = panelCovered || (record.lobby && lobbyCovered);
    // A renderer may reuse a function across canvases. Never suppress
    // animation or simulation callbacks while the match owns input.
    if (document.pointerLockElement) return true;
    return !covered || ts - record.last >= 500;
  }
  function invoke(fn, ts) {
    if (budgetPreviews) { running = fn; requeued = false; clearedPreview = null; }
    try { fn.call(window, ts); } catch (error) { setTimeout(() => { throw error; }, 0); }
    // Some preview renderers request the next frame before clearing.
    // Identify a loop only after both events occur in the same callback.
    if (running && requeued && clearedPreview) {
      let record = previews.get(fn);
      if (!record || record.canvas !== clearedPreview) {
        record = {canvas:clearedPreview, lobby:clearedPreview.id === 'players-lobby'};
        previews.set(fn,record);
      }
      record.last = ts;
    }
    if (running) { running = null; clearedPreview = null; }
  }
  let effectiveCap=activityLimit ? Math.min(target||Infinity,activityLimit) : target;
  // On unlocked Chromium, mouse input between two scheduled paints can
  // leave a no-damage frame waiting ~17 ms. Invalidate an empty, offscreen
  // transform on input instead of spinning an unlimited compositor animation.
  // No event is consumed, changed, queued or re-dispatched to the game.
  let tickLayer = null, inputStep = 0;
  const inputEvents = ['pointerrawupdate','mousemove','pointerdown','pointerup','keydown','keyup'];
  const transforms = Array.from({length:31},(_,i)=>'translateX('+i+'px)');
  function inputTick() {
    if (tickLayer) tickLayer.style.transform = transforms[++inputStep % transforms.length];
  }
  // CSS opacity/transform transitions are not paced by requestAnimationFrame.
  // A single reward animation can otherwise present thousands of duplicate
  // frames/s. Sample only these short UI transitions on real game paints.
  const notices = new Map();
  let noticeFallback = null, nextNotice = 0, noticeCommit = null;
  // Cover a transition boundary or a delayed native paint and its commit.
  // Coalesce requests. Never start a free-running compositor animation.
  function requestCommit() {
    if (noticeCommit === null) noticeCommit = nativeRAF(() => {
      inputTick();
      noticeCommit = nativeRAF(() => {
        noticeCommit = null;
        inputTick();
      });
    });
  }
  function resumeNotice(effect) {
    try {
      if (effect.playState === 'paused' && effect.effect?.target?.isConnected) effect.play();
    } catch { /* The owning element or animation may have gone away. */ }
  }
  function releaseNotices() {
    if (noticeCommit !== null) nativeCancel(noticeCommit);
    noticeCommit = null;
    clearTimeout(noticeFallback);
    noticeFallback = null;
    for (const effect of notices.keys()) resumeNotice(effect);
    notices.clear();
  }
  function paceNotice(node, effect) {
    if (!tickLayer || effect.effect?.target !== node || effect.playState !== 'running' ||
        effect.playbackRate !== 1 || notices.has(effect)) return;
    const end = effect.effect.getComputedTiming().endTime;
    if (!(end > 0 && end <= 5000 && typeof effect.currentTime === 'number')) return;
    notices.set(effect,{node, start:performance.now()-effect.currentTime, end});
    effect.pause();
    requestCommit();
    // Let native playback resume if the game stops requesting frames.
    if (noticeFallback === null) noticeFallback = setTimeout(releaseNotices,150);
  }
  function noticeStarted(event) {
    const node = event.target;
    if (!node.matches?.('.game-interface :is(.animate-cont,.kill-bar-item,.hitmark,.death-cont),.damage-indicator-container svg.damage-svg > g.damage-group')) return;
    for (const effect of node.getAnimations({subtree:true})) paceNotice(node,effect);
  }
  function advanceNotices(now) {
    if (now < nextNotice) return;
    nextNotice = now + 1000/60;
    for (const [effect, info] of notices) {
      const elapsed = now-info.start;
      if (effect.playState !== 'paused' || !info.node.isConnected || effect.playbackRate !== 1) {
        resumeNotice(effect);
        notices.delete(effect);
      } else if (elapsed >= info.end) {
        effect.finish();
        requestCommit();
        notices.delete(effect);
      } else effect.currentTime = Math.max(0,elapsed);
    }
    clearTimeout(noticeFallback);
    noticeFallback = notices.size ? setTimeout(releaseNotices,150) : null;
  }
  // On an unlocked hardware canvas Chromium occasionally falls back to
  // a desktop-length interval between two fast callbacks (~17 ms). Keep
  // compositor work pending only during visible, pointer-locked play.
  // This empty element never draws game pixels or requests a JS frame.
  let unlockedLayer=null, unlockedMotion=null;
  // A fixed-rate game should sleep between frames. If two native requests
  // stall close together, keep the compositor active for a short window.
  // A single slow draw or a late worker reply is not a compositor stall.
  let lastLatePaint=-Infinity, recoveryTimer=null;
  function clearPaintRecovery(){
    lastLatePaint=-Infinity;
    if(recoveryTimer!==null)clearTimeout(recoveryTimer);
    recoveryTimer=null;
  }
  function latePaint(now){
    if(!hardwareGame || recoveryTimer!==null || effectiveCap<60 || effectiveCap>=1000)return;
    if(now-lastLatePaint>250){lastLatePaint=now;return;}
    lastLatePaint=-Infinity;
    recoveryTimer=setTimeout(()=>{
      recoveryTimer=null;
      syncUnlockedPaint();
    },500);
    syncUnlockedPaint();
  }
  // At a 1 ms frame budget the compositor can also drop into the desktop
  // cadence between worker wakes. Keep this limited to active hardware play.
  // Lower caps must retain their idle time and input-driven commits.
  function highRateMatch(){
    return hardwareGame && !synced && !activityLimit && !menuLimited &&
      effectiveCap === 1000;
  }
  function syncUnlockedPaint(){
    const needed=hardwareGame && !synced && (!effectiveCap || highRateMatch() || recoveryTimer!==null) && !menuLimited &&
      document.pointerLockElement?.id==='game' && !document.hidden &&
      document.hasFocus?.() && document.body;
    if(needed && unlockedLayer?.isConnected)return;
    unlockedMotion?.cancel();
    unlockedMotion=null;
    unlockedLayer?.remove();
    unlockedLayer=null;
    if(!needed)return;
    const layer=document.createElement('div');
    if(typeof layer.animate!=='function')return;
    layer.setAttribute('aria-hidden','true');
    layer.setAttribute('data-ks-unlocked-paint','');
    layer.style.cssText='position:fixed;left:-32px;top:-2px;width:1px;height:1px;will-change:transform;pointer-events:none!important';
    document.body.appendChild(layer);
    try{
      unlockedMotion=layer.animate([{transform:'translateX(0px)'},{transform:'translateX(22px)'}],
        {duration:533,iterations:Infinity,direction:'alternate'});
      unlockedLayer=layer;
    }catch{layer.remove();}
  }
  function syncCompositorTicks() {
    clearPaintRecovery();
    syncUnlockedPaint();
    // Software WebGL still uses Chromium's compositor. Without input damage
    // a capped match can fall back to ~19 ms per paint on WARP. The software
    // queue guard above is independent and only runs on uncapped draws.
    const needed = !synced && effectiveCap > 0 &&
      !activityLimit && !menuLimited && document.pointerLockElement &&
      !document.hidden && document.hasFocus?.() && document.body &&
      typeof window.__KS_FRAME_CLOCK__?.wake === 'function';
    if (needed && !tickLayer?.isConnected) {
      const layer = document.createElement('div');
      layer.setAttribute('aria-hidden','true');
      layer.setAttribute('data-ks-input-tick','');
      layer.style.cssText = 'position:fixed;left:-32px;top:-2px;width:1px;height:1px;will-change:transform;pointer-events:none!important';
      document.body.appendChild(layer);
      tickLayer = layer;
      document.documentElement.setAttribute('data-ks-paced-match','');
      for (const type of inputEvents) document.addEventListener(type,inputTick,{passive:true,capture:true});
      document.addEventListener('transitionrun',noticeStarted,true);
      document.addEventListener('animationstart',noticeStarted,true);
    } else if (!needed && tickLayer) {
      document.removeEventListener('transitionrun',noticeStarted,true);
      document.removeEventListener('animationstart',noticeStarted,true);
      for (const type of inputEvents) document.removeEventListener(type,inputTick,true);
      document.documentElement.removeAttribute('data-ks-paced-match');
      tickLayer.remove();
      tickLayer = null;
      releaseNotices();
    }
  }
  function cancel() {
    if(recoveryTimer!==null || lastLatePaint!==-Infinity){
      clearPaintRecovery();
      syncUnlockedPaint();
    }
    if (paint !== null) nativeCancel(paint);
    if (timer !== null) clearTimeout(timer);
    if(pendingGPU.length)clearPendingGPU();
    if(probe)discardProbe();
    paint = timer = null;
    taskPending = false;
    wakeGeneration++;
  }
  function clearSamples() {
    epoch++;
    first = last = anchor = null;
    callbacks = countSinceAnchor = count = cursor = current = frameMs = 0;
    squaredIntervals = timeWeightedRate = 0;
  }
  function reset() {
    resetQueueGuard();
    const cap=Math.min(target||Infinity,activityLimit||Infinity,menuLimited&&menuCap||Infinity);
    effectiveCap=Number.isFinite(cap)?cap:0;
    syncCompositorTicks();
    nativeLatency = 1;
    wakeDelay = 0;
    cancel();
    deadline = null;
    clearSamples();
    schedule();
  }
  let requestedAt = 0, nativeLatency = 1;
  function requestPaint() {
    requestedAt = performance.now();
    paint = nativeRAF(onPaint);
    // Apply the sample while requesting the paint. Updating the animation
    // inside the game callback would schedule a second, empty frame.
    if (notices.size) {
      try { advanceNotices(requestedAt); }
      catch { releaseNotices(); }
    }
  }
  function schedule() {
    if (!hasRequests() || paint !== null || timer !== null || taskPending) return;
    const cap = effectiveCap;
    if (!cap || deadline === null) {
      requestPaint();
      return;
    }
    const limitedUI = activityLimit || menuLimited;
    const period = 1000 / cap;
    // At 1000 FPS a timer (including a worker round trip) can consume the
    // entire frame. Use native repaint opportunities even without the bridge.
    if (highRateMatch() && document.pointerLockElement?.id === 'game' && !document.hidden) {
      requestPaint();
      return;
    }
    // At 100/120 FPS on a 144 Hz screen there is often only one
    // eligible repaint. A timer that wakes just after it costs a full
    // refresh. Stay on the native clock when the next few ticks matter.
    // The deadline below still decides whether to deliver game callbacks.
    if (synced && hardwareGame && !limitedUI && cap >= 60 && refresh && cap * 3 >= refresh &&
        document.pointerLockElement?.id === 'game' && !document.hidden) {
      requestPaint();
      return;
    }
    const now = performance.now();
    const clock = window.__KS_FRAME_CLOCK__;
    const match = !synced && !limitedUI && document.pointerLockElement && !document.hidden;
    const worker = match && typeof clock?.wake === 'function';
    // Reserve time for IPC delivery and one native repaint. The worker
    // carries the fractional deadline without holding the game's event loop.
    // A missed native repaint must not inflate the next lead to a whole
    // period. Otherwise a run of early empty requests can starve real draws.
    const lead = synced ? (refresh ? 1000 / refresh : 16.7) : limitedUI ? 0 :
      tickLayer ? 0.06 : Math.min(period, nativeLatency + wakeDelay);
    const remaining = deadline - now - lead;
    const precise = worker && remaining <= 32;
    let delay = remaining;
    if (!precise) delay = synced || cap >= 1000 ? Math.floor(remaining) : Math.ceil(remaining);
    // A round trip through main and the worker costs much of a 1 ms
    // budget. Let Chromium wake us early instead. onPaint still checks the
    // real deadline, and longer waits continue to use the async clock.
    const minSleep = precise ? 0.2 : synced ? 2 : 1;
    if (delay < minSleep || (!precise && !synced && remaining <= 0.35)) {
      requestPaint();
      return;
    }

    const due = now + delay;
    const token = ++wakeGeneration;
    function wake() {
      if (token !== wakeGeneration) return;
      timer = null;
      taskPending = false;
      if (!synced) {
        const late = Math.max(0, Math.min(1, period, performance.now() - due));
        wakeDelay += (late - wakeDelay) * 0.25;
      }
      timerWakes++;
      requestPaint();
    }
    if (!precise) {
      timer = setTimeout(wake, delay);
      return;
    }
    taskPending = true;
    // A stopped or busy worker must never strand a pending animation.
    // Invalidate late replies even when the frame already ran via timeout.
    function finish(ok) {
      if (token !== wakeGeneration || !taskPending) return;
      clearTimeout(timer);
      taskPending = false;
      const left = due - performance.now();
      if (!ok && left >= 1) timer = setTimeout(wake, left);
      else wake();
    }
    timer = setTimeout(() => finish(false), delay + 8);
    clock.wake(delay).then(finish, () => finish(false));
  }
  function onPaint(ts) {
    paint = null;
    nativeWakes++;
    if (!hasRequests()) return;
    if (last !== null && ts - last > 1500) { clearSamples(); deadline = null; }
    const cap = effectiveCap;
    if(!cap && lockedGame && !synced && !document.hidden && hardwareGame && mac){
      if(macQueueBusy(performance.now())){
        // Keep the original callback pending. The next native paint
        // supplies a fresh timestamp, including after cancellation.
        gpuYields++;
        requestPaint();
        return;
      }
    }else if(!cap && lockedGame && !synced && !document.hidden && !hardwareGame &&
       gpuBehind(ts)){
      // Always use this grant. Delay only the request for the next one.
      // An empty paint can send the compositor back to desktop cadence.
      gpuYields++;
      timer=setTimeout(resumeWhenReady,1);
    }
    // For a synchronized target at the display rate every native repaint
    // is usable, including an early one after a delayed frame.
    if (cap && !(synced && refresh && cap >= refresh - 0.5)) {
      const clock = synced ? ts : performance.now();
      const period = 1000 / cap;
      const tolerance = synced && refresh ? Math.min(period * 0.45, 450 / refresh) : 0.15;
      if (!synced) {
        if (tickLayer && clock - requestedAt > 8) {
          if (cap > 60) requestCommit();
          if (clock - requestedAt < 32) latePaint(clock);
        }
        const latency = Math.max(0, Math.min(2 * period, clock - requestedAt));
        nativeLatency += (latency - nativeLatency) * 0.25;
      }
      const canSkip = synced || activityLimit || menuLimited ||
        (highRateMatch() && document.pointerLockElement?.id==='game') ||
        (document.pointerLockElement && typeof window.__KS_FRAME_CLOCK__?.wake === 'function');
      if (canSkip && deadline !== null && clock + tolerance < deadline) {
        inputTick();
        schedule();
        return;
      }
      // Tolerance admits an early paint. It must not also count a FUTURE
      // deadline as missed. A late paint can still be followed by an
      // on-time repaint. Never carry a queue of missed frames after a stall.
      if (hardwareGame && !activityLimit && !menuLimited && document.pointerLockElement?.id==='game') {
        // A short AA resolve may consume two repaint opportunities. Keep
        // one frame of phase, but discard debt after a real stall.
        const late = clock - deadline;
        if (deadline === null || late >= period) {
          deadline = !synced && cap >= 500 && deadline !== null && late < 2*period ?
            clock - period : clock;
        }
        deadline += period;
      } else {
        if (!synced && deadline !== null && clock - deadline >= period) deadline = clock;
        deadline ??= clock;
        deadline += Math.max(1, Math.floor((clock + tolerance - deadline) / period) + 1) * period;
      }
    }
    if (last !== null) {
      frameMs = ts - last;
      callbacks++;
      if (sampling && frameMs > 0) {
        intervals[cursor] = frameMs;
        cursor = (cursor + 1) % intervals.length;
        count = Math.min(count + 1, intervals.length);
      }
    }
    if (anchor === null) anchor = ts;
    else {
      countSinceAnchor++;
      squaredIntervals += frameMs * frameMs;
    }
    if (ts - anchor >= 1000) {
      current = Math.round(countSinceAnchor * 1000 / (ts - anchor));
      // Weight intervals by the time they occupy. A burst of fast frames
      // cannot mask a stall as it can in the simple callback count.
      timeWeightedRate = squaredIntervals ? 1000 * (ts - anchor) / squaredIntervals : 0;
      squaredIntervals = 0;
      countSinceAnchor = 0; anchor = ts;
    }
    first ??= ts;
    last = ts;
    completedFrames++;
    delivering = true;
    if(motionProbe){
      try{motionProbe(performance.now());}catch{motionProbe=null;}
    }
    const end = nextId - 1;
    if (firstCallback !== null && (!budgetPreviews || previewDue(firstCallback,ts))) {
      const fn = firstCallback;
      firstCallback = null;
      invoke(fn, ts);
    }
    if (queue.size) for (const [id, fn] of queue) {
      if (id > end) break;
      if (budgetPreviews && !previewDue(fn,ts)) continue;
      queue.delete(id);
      invoke(fn, ts);
    }
    delivering = false;
    if (!hasRequests()) {
      deadline = null;
      if(probe || pendingGPU.length)resetQueueGuard();
      if (paint !== null || timer !== null || taskPending || recoveryTimer!==null || lastLatePaint!==-Infinity) cancel();
    } else {
      schedule();
    }
  }
  window.requestAnimationFrame = function(callback) {
    if (typeof callback !== 'function') throw new TypeError('Expected an animation callback');
    if (running === callback) requeued = true;
    const id = nextId++;
    if (!hasRequests()) { firstId = id; firstCallback = callback; }
    else queue.set(id, callback);
    // Games often request their next frame before rendering the current one.
    // Forward that request immediately on Unlimited, just as native rAF does.
    if (!effectiveCap && paint === null && timer === null) paint=nativeRAF(onPaint);
    else schedule();
    return id;
  };
  window.cancelAnimationFrame = function(id) {
    if (firstCallback !== null && firstId === id) firstCallback = null;
    else if (!queue.delete(id)) return;
    if (!hasRequests() && !delivering) { cancel(); deadline = null; }
  };
  document.addEventListener('visibilitychange', reset);
  window.addEventListener?.('blur',syncCompositorTicks);
  window.addEventListener?.('focus',syncCompositorTicks);
  document.addEventListener('pointerlockchange',()=>{
    lockedGame=!!gameGL && document.pointerLockElement?.id==='game';
    budgetPreviews = (lobbyCovered || panelCovered) && !document.pointerLockElement;
    if(startupLobby && document.pointerLockElement){startupLobby=false;activityLimit=0;}
    reset();
  });
  Object.defineProperty(window, '__KS_FRAME_PACER__', {value: Object.freeze({
    trackGameContext,
    paceOverlayAnimation(effect) {
      // Programmatic animations inside KS's shadow root have no CSS
      // animationstart event on the document. Handle only the live symbol.
      const el = effect?.effect?.target;
      if (tickLayer && el?.getRootNode?.().host?.id === 'ks-client-root') paceNotice(el,effect);
    },
    setLimit(n) { if (!valid(n)) return false; if (n !== target) { target = n; reset(); } return true; },
    setDisplaySync(value) {
      if (synced !== value) { synced = value; reset(); }
    },
    setRefreshRate(hz) { if (valid(hz) && hz !== refresh) { refresh = hz; reset(); } },
    setActivityLimit(n) { startupLobby=false; if (valid(n) && n !== activityLimit) { activityLimit = n; reset(); } },
    setPreviewCoverage(lobby, panel) {
      lobbyCovered = lobby; panelCovered = panel;
      budgetPreviews = (lobby || panel) && !document.pointerLockElement;
    },
    previewCleared(canvas) { if (running) clearedPreview = canvas; },
    setMenuLimited(enabled, cap = 30) {
      if (valid(cap) && (menuLimited !== enabled || menuCap !== cap)) { menuLimited = enabled; menuCap = cap; reset(); }
    },
    setSampling(value) { if (sampling !== value) { sampling = value; count = cursor = 0; } },
    getFrameCount: () => completedFrames,
    observeFrameStart(fn){
      if(typeof fn!=='function' || motionProbe)return null;
      motionProbe=fn;
      return ()=>{if(motionProbe===fn)motionProbe=null;};
    },
    getIntervals: () => Array.from({length: count}, (_, i) => intervals[(cursor - count + i + intervals.length) % intervals.length]),
    getStats() {
      const recent = last !== null && performance.now() - last < 1500;
      return { target, effectiveLimit: effectiveCap, menuLimited, activityLimit, nativeWakes, timerWakes, gpuYields, epoch,
        completedFrames, requestCount: queue.size + Number(firstCallback !== null), averageCallbackFPS: recent && last - first >= 1000 ? Math.round(callbacks * 1000 / (last - first)) : 0,
        estimatedCallbackFPS: recent ? current : 0, estimatedCallbackFrameMs: recent ? frameMs : 0,
        timeWeightedCallbackFPS: recent ? timeWeightedRate : 0,
        note: 'Page rAF batch rate, measured at native Chromium animation callbacks' };
    },
    nativeRequestAnimationFrame: nativeRAF, nativeCancelAnimationFrame: nativeCancel
  })});
})();
