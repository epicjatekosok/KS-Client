/* Coalesce game requests on a native Chromium animation frame. A timer can
 * postpone requesting a frame, but never calls game code or invents timestamps. */
(() => {
  'use strict';
  if (location.protocol !== 'https:' || !['kirka.io', 'www.kirka.io'].includes(location.hostname)) return;
  if (window.__KS_FRAME_PACER__) return;
  const nativeRAF = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const valid = n => Number.isFinite(n) && n >= 0 && n <= 2000;
  let target = 0, prioritizeInput = true;
  // The Electron preload runs before Vue mounts the lobby and before the
  // Settings overlay can take over. Do not start that first scene uncapped.
  let startupLobby = window.__KS_RUNTIME__?.engine === 'Electron' &&
    !/^\/(games|hub\/ranked)(?:\/|$)/.test(location.pathname) && !document.pointerLockElement;
  let activityLimit = startupLobby ? 30 : 0, menuCap = 30, menuLimited = false;
  try {
    const prefs = JSON.parse(localStorage.getItem('ksclient.settings.alpha') || '{}') || {};
    const value = prefs.fpsLimit;
    prioritizeInput = prefs.prioritizeMatchInput !== false;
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
  // Only software renderers are registered by the game integration.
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
  function trackGameContext(gl){
    resetQueueGuard();
    gameGL=gl?.canvas?.id==='game' && typeof gl.fenceSync==='function' &&
      typeof gl.clientWaitSync==='function' ? new WeakRef(gl) : null;
    lockedGame=!!gameGL && document.pointerLockElement?.id==='game';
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
  let running = null, clearedPreview = null, runningTime = 0;
  function previewDue(fn, ts) {
    const record = previews.get(fn);
    if (!record || !record.canvas.isConnected || record.canvas.id === 'game') return true;
    const covered = panelCovered || (record.lobby && lobbyCovered);
    // Keep an occasional update for changes to the hidden scene. A pending
    // callback retains its original cancellation handle and resumes on reveal.
    if(covered && document.pointerLockElement?.id==='game')return false;
    return !covered || ts - record.last >= 500;
  }
  function invoke(fn, ts) {
    if (budgetPreviews) { running = fn; runningTime = ts; clearedPreview = null; }
    try { fn.call(window, ts); } catch (error) { setTimeout(() => { throw error; }, 0); }
    if (running) { running = null; clearedPreview = null; }
  }
  let effectiveCap=activityLimit ? Math.min(target||Infinity,activityLimit) : target;
  function cancel() {
    if (paint !== null) nativeCancel(paint);
    if (timer !== null) clearTimeout(timer);
    if(pendingGPU.length)clearPendingGPU();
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
    nativeLatency = 1;
    precisionRecovery = false; lateWakes = 0; lastLateWake = -Infinity; delayedPaint = false;
    skippedHighFrameAt = null;
    keepHighFrameProductive = false;
    wakeDelay = 0;
    cancel();
    deadline = null;
    clearSamples();
    schedule();
  }
  let requestedAt = 0, nativeLatency = 1;
  let skippedHighFrameAt = null, keepHighFrameProductive = false;
  function requestPaint() {
    requestedAt = performance.now();
    paint = nativeRAF(onPaint);
  }
  let clockUnavailable=false, precisionRecovery=false, delayedPaint=false;
  let lateWakes=0, lastLateWake=-Infinity;
  function observeLateFrame(cap,ts){
    // Some unlocked Windows compositors return to desktop cadence whenever
    // a delayed request leaves no native repaint pending during mouse input.
    // The trigger is missed paint deadlines. Neither mouse polling rate
    // nor the pointer-lock acceleration preference changes this policy.
    if(!prioritizeInput || precisionRecovery || (!delayedPaint && cap<1000) || synced || cap<30 ||
       !document.pointerLockElement || document.hidden || activityLimit || menuLimited || last===null)return;
    if(ts-last<Math.max(12,2000/cap))return;
    if(ts-lastLateWake>600)lateWakes=0;
    lastLateWake=ts;
    if(++lateWakes>=2)precisionRecovery=true;
  }
  function useFrameClock(cap) {
    return (!prioritizeInput || precisionRecovery) && !synced && cap>=30 && ((cap>=120 && cap<1000) || typeof window.__KS_FRAME_CLOCK__?.waitPrecise==='function') && !activityLimit && !menuLimited && !document.hidden &&
      document.pointerLockElement && !clockUnavailable && typeof window.__KS_FRAME_CLOCK__?.wait==='function';
  }
  // When Chromium falls back to desktop cadence, it needs a productive
  // frame on every grant. A synchronous wait between mouse dispatch and
  // the game callback makes that input a frame old. Let Chromium submit
  // the draw first, then pace the next grant in a separate task.
  function paceAfterDraw(cap) {
    return precisionRecovery && prioritizeInput && cap>=120 && cap<1000 &&
      typeof window.scheduler?.postTask==='function' &&
      typeof window.__KS_FRAME_CLOCK__?.waitPrecise==='function' && useFrameClock(cap);
  }
  function queueDeadline(){
    const token=wakeGeneration,frame=completedFrames;
    const until=deadline-.28;
    if(until<=performance.now())return;
    window.scheduler.postTask(()=>{
      if(token!==wakeGeneration || frame!==completedFrames || paint===null ||
         !hasRequests() || document.hidden || !document.pointerLockElement)return;
      const remaining=Math.min(8,until-performance.now());
      if(remaining>0 && !window.__KS_FRAME_CLOCK__.waitPrecise(remaining))clockUnavailable=true;
    },{priority:'user-blocking'}).catch(()=>{if(token===wakeGeneration)clockUnavailable=true;});
  }
  function schedule() {
    if (!hasRequests() || paint !== null || timer !== null || taskPending) return;
    const cap = effectiveCap;
    // In unlocked Chromium an empty native frame can put the compositor back
    // on its idle cadence. Request one productive native frame near its deadline.
    // At 1000 FPS and above the entire frame budget is at most one millisecond.
    if (!cap) { paint = nativeRAF(onPaint); return; }
    const precise = useFrameClock(cap);
    if ((!synced && cap >= 1000 && !prioritizeInput) || (precise && (cap>=120 || deadline===null || deadline-performance.now()<=8))) { requestPaint(); return; }
    // Following a delayed native grant, do not treat that outlier as spare time
    // on every subsequent frame. Wake before the deadline without blocking input.
    // A long Vue mount is not a prediction of future timer latency. In
    // menus, sleep up to the deadline instead of issuing a burst of paints.
    const limitedUI = activityLimit || menuLimited;
    const lead = synced ? (refresh ? 1000 / refresh : 16.7) : limitedUI ? 0 :
      Math.min(1000 / cap, nativeLatency + (precisionRecovery ? Math.min(wakeDelay, 1) : wakeDelay));
    const remaining = cap && deadline !== null ? deadline - performance.now() - lead - (precise ? 2 : 0) : 0;
    // Sub-millisecond targets can share a millisecond of timer resolution.
    // Carry fractional deadlines forward instead of blocking inside a repaint.
    const shortPeriod = !synced && prioritizeInput && cap >= 1000;
    const sleep = synced || shortPeriod ? Math.floor(remaining) :
      remaining > 0.35 ? Math.ceil(remaining) : 0;
    if (sleep >= (synced ? 2 : 1)) {
      const due = performance.now() + sleep;
      const wake = () => {
        timer = null;
        taskPending = false;
        if (!synced) {
          const late = Math.max(0, Math.min(1000 / cap, performance.now() - due));
          wakeDelay += (late - wakeDelay) * 0.25;
        }
        timerWakes++;
        delayedPaint=true;
        requestPaint();
      };
      if (!synced && sleep<=32 && document.pointerLockElement && typeof window.__KS_FRAME_CLOCK__?.wake==='function' && !clockUnavailable) {
        const token = wakeGeneration;
        taskPending = true;
        const finishWake = ok => {
          if (token !== wakeGeneration) return;
          const timeLeft = due - performance.now();
          if (!ok && timeLeft > 0) timer = setTimeout(wake, timeLeft);
          else wake();
        };
        window.__KS_FRAME_CLOCK__.wake(sleep).then(finishWake, () => finishWake(false));
      } else if (!synced && cap >= 60 && document.pointerLockElement && window.scheduler?.postTask) {
        // A short repaint request competes with continuous input on the main
        // thread. Only the request is prioritized. The game still runs in rAF.
        const token = wakeGeneration;
        taskPending = true;
        window.scheduler.postTask(() => { if (token === wakeGeneration) wake(); },
          {priority:'user-blocking', delay:sleep}).catch(() => {
            if (token === wakeGeneration && taskPending) wake();
          });
      } else timer = setTimeout(wake, sleep);
    } else requestPaint();
  }
  function onPaint(ts) {
    paint = null;
    nativeWakes++;
    if (!hasRequests()) return;
    if (last !== null && ts - last > 1500) { clearSamples(); deadline = null; }
    const cap = effectiveCap;
    if(!cap && lockedGame && !synced && !document.hidden &&
       gpuBehind(ts)){
      // Always use this grant. Delay only the request for the next one.
      // An empty paint can send the compositor back to desktop cadence.
      gpuYields++;
      timer=setTimeout(resumeWhenReady,1);
    }
    if(cap)observeLateFrame(cap,ts);
    delayedPaint=false;
    // For a synchronized target at the display rate every native repaint
    // is usable, including an early one after a delayed frame.
    if (cap && !(synced && refresh && cap >= refresh - 0.5)) {
      let clock = synced ? ts : performance.now();
      const grantTime = clock;
      if (deadline !== null && useFrameClock(cap) && !paceAfterDraw(cap)) {
        const precise=typeof window.__KS_FRAME_CLOCK__.waitPrecise === 'function';
        const wait=Math.min(8,precise ? deadline-clock : Math.floor(deadline-clock));
        if(wait>0) {
          // Sleeping inside the granted frame keeps a continuous sequence of
          // productive repaints during pointer input. Never spin or replay input.
          if(!(precise ? window.__KS_FRAME_CLOCK__.waitPrecise(wait) : window.__KS_FRAME_CLOCK__.wait(wait))) clockUnavailable=true;
          clock=performance.now();
          if(!precise && !clockUnavailable && clock + 1 < deadline) { schedule(); return; }
        }
      }
      const period = 1000 / cap;
      const tolerance = synced && refresh ? Math.min(period * 0.45, 450 / refresh) : 0.15;
      if (!synced) {
        const latency = Math.max(0, Math.min(2 * period, grantTime - requestedAt));
        nativeLatency += (latency - nativeLatency) * 0.25;
      }
      // Some unlocked compositors fall back to desktop cadence after a skipped
      // repaint. Detect that on this window before paying any precision cost.
      if (!prioritizeInput && !synced && cap >= 1000 && skippedHighFrameAt !== null) {
        if (clock - skippedHighFrameAt > Math.max(4, 4 * period)) keepHighFrameProductive = true;
        skippedHighFrameAt = null;
      }
      if (!prioritizeInput && !synced && cap >= 1000 && keepHighFrameProductive && document.pointerLockElement &&
          !document.hidden && deadline !== null && clock + tolerance < deadline) {
        // Keep this native grant when its target is less than one frame away.
        // Bound both elapsed time and reads for low-resolution or frozen clocks.
        const until = Math.min(deadline - tolerance, clock + period);
        for (let reads = 0; reads < 32768 && clock < until; reads++) clock = performance.now();
      }
      if ((synced || activityLimit || menuLimited || (!prioritizeInput && cap >= 1000)) && deadline !== null && clock + tolerance < deadline) {
        if (!synced && cap >= 1000) skippedHighFrameAt = clock;
        schedule();
        return;
      }
      // After a missed deadline a short catch-up interval can follow a long
      // hitch. Rebase after a complete miss, retaining fractional phase normally.
      if (!synced && deadline !== null && clock - deadline >= period) deadline = clock;
      deadline ??= clock;
      deadline += Math.max(1, Math.floor((clock + tolerance - deadline) / period) + 1) * period;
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
      if (paint !== null || timer !== null || taskPending) cancel();
    } else {
      schedule();
      if(cap && deadline!==null && paint!==null && paceAfterDraw(cap))queueDeadline();
    }
  }
  window.requestAnimationFrame = function(callback) {
    if (typeof callback !== 'function') throw new TypeError('Expected an animation callback');
    if (running === callback && clearedPreview) {
      let record = previews.get(callback);
      if (!record || record.canvas !== clearedPreview) {
        record = {canvas:clearedPreview, lobby:clearedPreview.id === 'players-lobby'};
        previews.set(callback,record);
      }
      record.last = runningTime;
    }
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
  document.addEventListener('pointerlockchange',()=>{
    lockedGame=!!gameGL && document.pointerLockElement?.id==='game';
    if(startupLobby && document.pointerLockElement){startupLobby=false;activityLimit=0;}
    clockUnavailable=false;reset();
  });
  window.addEventListener?.('focus',()=>{clockUnavailable=false;});
  Object.defineProperty(window, '__KS_FRAME_PACER__', {value: Object.freeze({
    trackGameContext,
    setLimit(n) { if (!valid(n)) return false; if (n !== target) { target = n; reset(); } return true; },
    setInputPriority(value) { if (typeof value === 'boolean' && value !== prioritizeInput) { prioritizeInput = value; reset(); } },
    setDisplaySync(value) { if (synced !== value) { synced = value; reset(); } },
    setRefreshRate(hz) { if (valid(hz) && hz !== refresh) { refresh = hz; reset(); } },
    setActivityLimit(n) { startupLobby=false; if (valid(n) && n !== activityLimit) { activityLimit = n; reset(); } },
    setPreviewCoverage(lobby, panel) {
      lobbyCovered = lobby; panelCovered = panel;
      budgetPreviews = lobby || panel;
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
      return { target, precisionRecovery, clockUnavailable, effectiveLimit: effectiveCap, menuLimited, activityLimit, nativeWakes, timerWakes, gpuYields, epoch,
        completedFrames, requestCount: queue.size + Number(firstCallback !== null), averageCallbackFPS: recent && last - first >= 1000 ? Math.round(callbacks * 1000 / (last - first)) : 0,
        estimatedCallbackFPS: recent ? current : 0, estimatedCallbackFrameMs: recent ? frameMs : 0,
        timeWeightedCallbackFPS: recent ? timeWeightedRate : 0,
        note: 'Page rAF batch rate, measured at native Chromium animation callbacks' };
    },
    nativeRequestAnimationFrame: nativeRAF, nativeCancelAnimationFrame: nativeCancel
  })});
})();
