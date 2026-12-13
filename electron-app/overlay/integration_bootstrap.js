/* KS Client – single early Kirka WebGL context registry (Electron and CEF).
   Tracks game-owned WebGL contexts and never consumes
   game input. Subscribers can attach to contexts created before they loaded. */
(() => {
  'use strict';
  if (location.protocol !== 'https:' || !['kirka.io', 'www.kirka.io'].includes(location.hostname)) return;
  if (window.__KS_RENDER_OBSERVER__) return;

  const proto = HTMLCanvasElement.prototype;
  const original = proto.getContext;
  let saved={};
  try{saved=JSON.parse(localStorage.getItem('ksclient.settings.alpha')||'{}')||{};}catch(_){}
  document.documentElement?.toggleAttribute('data-ks-visuals-off',saved.customVisualsEnabled===false);
  let lookMode=saved.lookInputMode==='raw4k'?'raw':saved.lookInputMode||'game';
  const powerPreference=['high-performance','low-power'].includes(saved.gpuPreference)?saved.gpuPreference:null;
  const filterLevels={Medium:2,High:4,Ultra:8};
  function qualityLevel(profile,smooth,filtering){
    if(smooth!==true||['Native','Ultra Low','Low','Performance'].includes(profile))return 0;
    return [0,2,4,8].includes(filtering)?filtering:(filterLevels[profile]??8);
  }
  let enableAA=saved.smoothGameEdges===true;
  let filterLevel=qualityLevel(saved.qualityProfile,enableAA,saved.textureFiltering);
  let forceNoAA=['Ultra Low','Low','Performance'].includes(saved.qualityProfile)||
    (!saved.qualityProfile&&saved.smoothGameEdges===false&&saved.performancePreset==='Low');
  const lockPrototype = window.Element?.prototype;
  const originalLock = lockPrototype?.requestPointerLock;
  function gameLock(options) {
    const canvas = document.querySelector('canvas#game');
    const isMatch = window.__KS_GAME_RUNTIME__?.scene === 'match' || /^\/(games\/|hub\/ranked)/.test(location.pathname);
    if (!canvas || (this !== canvas && !(isMatch && this.contains(canvas)))) {
      return Reflect.apply(originalLock, this, arguments);
    }
    // Respect an explicit choice by the game. With no preference use
    // unaccelerated pointer lock at every polling rate. Leave Windows
    // acceleration available to users who deliberately select it.
    if(lookMode==='game' && options?.unadjustedMovement!==undefined)
      return Reflect.apply(originalLock,this,arguments);
    const raw = lookMode !== 'standard';
    const args = [{...options, unadjustedMovement:raw}];
    const fallback = error => {
      if (!raw || error?.name !== 'NotSupportedError') throw error;
      return Reflect.apply(originalLock, this, [{...options, unadjustedMovement:false}]);
    };
    let result;
    try { result = Reflect.apply(originalLock, this, args); }
    catch (error) { return fallback(error); }
    return raw && result?.catch ? result.catch(fallback) : result;
  }
  function setLookMode(mode) {
    lookMode = ['raw','standard'].includes(mode) ? mode : 'game';
    if (!originalLock) return;
    if (lockPrototype.requestPointerLock === originalLock) lockPrototype.requestPointerLock = gameLock;
  }
  setLookMode(lookMode);
  // Kirka sends position and orientation to Web Audio on every video
  // frame. Batch only these listener updates during pointer lock. Sound
  // playback, the individual sources and camera input are never delayed.
  let releaseListener=null;
  function syncListener(){
    const proto=window.AudioListener?.prototype;
    if(!proto || document.hidden || document.pointerLockElement?.id!=='game'){
      releaseListener?.();
      releaseListener=null;
      return;
    }
    if(releaseListener)return;
    // Both parts of a listener pose usually arrive in the same game tick.
    // Share a trailing task and avoid resending stationary coordinates.
    const undo=[],pending=new Set();
    let timer=null;
    function drain(){
      timer=null;
      const now=performance.now();
      for(const deliver of pending){
        pending.delete(deliver);
        deliver(now);
      }
    }
    for(const [name,size] of [['setPosition',3],['setOrientation',6]]){
      const original=proto[name];
      if(typeof original!=='function')continue;
      let owner=null,last=-Infinity;
      const latest=new Array(size),sent=new Array(size);
      function deliver(now){
        last=now;
        original.apply(owner,latest);
        for(let i=0;i<size;i++)sent[i]=latest[i];
      }
      function update(){
        if(arguments.length!==size || !(this instanceof window.AudioListener) ||
           (owner && this!==owner))return original.apply(this,arguments);
        let changed=false;
        for(let i=0;i<size;i++){
          if(!Number.isFinite(arguments[i]))return original.apply(this,arguments);
          if(arguments[i]!==sent[i])changed=true;
        }
        owner=this;
        const now=performance.now(),remaining=1000/360-(now-last);
        // A move back to the last delivered pose also cancels a stale tail.
        // Periodic resync covers external changes to the Web Audio parameters.
        if(!changed && now-last<100){
          if(pending.size)pending.delete(deliver);
          return;
        }
        for(let i=0;i<size;i++)latest[i]=arguments[i];
        if(remaining<=0){
          if(pending.size)pending.delete(deliver);
          return deliver(now);
        }
        pending.add(deliver);
        // A continuous stream delivers on the first update after the deadline.
        // Leave one trailing wake as a fallback if the stream stops.
        if(timer===null)timer=setTimeout(drain,8);
      }
      try{proto[name]=update;}catch(_){continue;}
      undo.push(()=>{
        if(proto[name]===update)proto[name]=original;
      });
    }
    releaseListener=()=>{
      if(timer!==null)clearTimeout(timer);
      for(const restore of undo)restore();
      drain();
    };
  }
  document.addEventListener('pointerlockchange',syncListener);
  document.addEventListener('visibilitychange',syncListener);
  syncListener();
  // The match updates the same tiny floating-point data textures thousands
  // of times a second. Only reuse storage allocated by this context, for
  // the exact same format, level and source. Always upload changed values.
  const uploadHooks=new WeakMap();
  function trackSoftwareQueue(gl){
    // Native GPU drivers already manage frames in flight. A fence that is
    // pending on them does not by itself indicate a rendering problem.
    // Keep only the software/hardware decision, never the device string.
    let software=false;
    try{
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      software=!!info && /SwiftShader|llvmpipe|Software Adapter|Microsoft Basic Render Driver|\bWARP\b/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    }catch(_){}
    window.__KS_FRAME_PACER__?.trackGameContext?.(software?gl:null);
  }
  function streamGameTextures(gl,canvas){
    if(uploadHooks.has(gl) || !gl.RGBA32F || typeof gl.texSubImage2D!=='function')return;
    const image=gl.texImage2D,sub=gl.texSubImage2D;
    let sources=null,active=true;
    const renderTargets=new WeakSet();
    // An 8x8 data texture can be resubmitted unchanged for hundreds of
    // consecutive frames. Compare bits, including signed zero and NaN payloads.
    // Keep at most one snapshot per live texture and never read GPU pixels.
    function snapshot(data){
      const words=new Uint32Array(data.buffer,data.byteOffset,256);
      return {data,words,previous:words.slice()};
    }
    function unchanged(record){
      const {words,previous}=record;
      for(let i=0;i<256;i++){
        if(words[i]!==previous[i])return false;
      }
      return true;
    }
    let unpackBuffer=false;
    const unpackState=new Map();
    // Nonzero row/skip offsets can move an otherwise identical upload outside
    // this view. Leave validation and error reporting to WebGL in that case.
    const offsets=new Set([gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS]);
    const reset=()=>{sources=null;};
    function resetContext(){
      reset();
      unpackBuffer=false;
      unpackState.clear();
    }
    const hooks=[];
    function replace(key,fn){
      const native=gl[key];
      if(typeof native!=='function')return;
      gl[key]=fn;
      hooks.push(()=>{if(gl[key]===fn)gl[key]=native;});
    }
    function upload(target,level,internal,width,height,border,format,type,data){
      if(!active || this!==gl)return image.apply(this,arguments);
      if(arguments.length===9 && target===gl.TEXTURE_2D && level===0 &&
         internal===gl.RGBA32F && width===8 && height===8 && border===0 &&
         format===gl.RGBA && type===gl.FLOAT && data instanceof Float32Array && data.length===256){
        const texture=gl.getParameter(gl.TEXTURE_BINDING_2D);
        if(texture){
          if(unpackBuffer || unpackState.size || renderTargets.has(texture) ||
             data.buffer.resizable || !(data.buffer instanceof ArrayBuffer)){
            sources?.delete(texture);
            return image.apply(gl,arguments);
          }
          const record=sources?.get(texture);
          if(record?.data===data){
            if(unchanged(record))return;
            const result=sub.call(gl,target,0,0,0,width,height,format,type,data);
            record.previous.set(record.words);
            return result;
          }
          const result=image.apply(gl,arguments);
          sources??=new WeakMap();
          sources.set(texture,snapshot(data));
          return result;
        }
      }
      // Another definition could change a previously tracked target.
      if(sources && target===gl.TEXTURE_2D && level===0)
        sources.delete(gl.getParameter(gl.TEXTURE_BINDING_2D));
      return image.apply(gl,arguments);
    }
    function restore(){
      active=false;
      reset();
      for(const undo of hooks)undo();
      canvas.removeEventListener('webglcontextlost',resetContext);
      canvas.removeEventListener('webglcontextrestored',resetContext);
      uploadHooks.delete(gl);
    }
    try{
      // A render target can change without another texture upload. Other
      // writers and changes to unpack state invalidate the CPU snapshot.
      const attach=gl.framebufferTexture2D;
      replace('framebufferTexture2D',function(target,attachment,face,texture){
        if(this===gl && texture && typeof texture==='object'){
          renderTargets.add(texture);
          sources?.delete(texture);
        }
        return attach.apply(this,arguments);
      });
      const pixelStore=gl.pixelStorei;
      replace('pixelStorei',function(parameter,value){
        const result=pixelStore.apply(this,arguments);
        if(this===gl){
          if(offsets.has(parameter)){
            if(value)unpackState.set(parameter,true);
            else unpackState.delete(parameter);
          }
          // A change in the interpretation of the source must be observed.
          // PACK state and 1/2/4/8 alignment cannot affect 128-byte rows.
          if(parameter===gl.UNPACK_FLIP_Y_WEBGL || parameter===gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL){
            if(!!value!==unpackState.has(parameter))reset();
            if(value)unpackState.set(parameter,true);
            else unpackState.delete(parameter);
          }
        }
        return result;
      });
      const bind=gl.bindBuffer;
      replace('bindBuffer',function(target,buffer){
        if(this===gl && target===gl.PIXEL_UNPACK_BUFFER){
          unpackBuffer=!!buffer;
          reset();
        }
        return bind.apply(this,arguments);
      });
      for(const name of ['copyTexImage2D','compressedTexImage2D','texStorage2D',
                         'copyTexSubImage2D','compressedTexSubImage2D','texSubImage2D']){
        const original=gl[name];
        replace(name,function(target){
          if(this===gl && sources && target===gl.TEXTURE_2D)
            sources.delete(gl.getParameter(gl.TEXTURE_BINDING_2D));
          return original.apply(this,arguments);
        });
      }
      replace('texImage2D',upload);
      canvas.addEventListener('webglcontextlost',resetContext);
      canvas.addEventListener('webglcontextrestored',resetContext);
      uploadHooks.set(gl,restore);
    }catch(_){restore();}
  }
  const contexts = new WeakSet();
  function trackMenuCanvas(canvas, gl) {
    const pacer = window.__KS_FRAME_PACER__;
    if (!pacer?.previewCleared || typeof gl.clear !== 'function' ||
        !canvas.matches('canvas#players-lobby,canvas.leaders-canvas,canvas.player-lobby')) return;
    // Attribute the render to the current rAF without inspecting pixels,
    // modifying draw arguments, or wrapping the match context.
    const clear = gl.clear;
    gl.clear = function(mask) {
      if (this === gl && canvas.id !== 'game') pacer.previewCleared(canvas);
      return Reflect.apply(clear, this, arguments);
    };
  }
  const known = new Set();
  function liveContexts(){
    const result=[];
    for(const entry of known){
      const gl=entry.gl.deref(),canvas=entry.canvas.deref();
      if(gl && canvas)result.push([gl,{canvas,kind:entry.kind}]);else known.delete(entry);
    }
    return result;
  }
  const mipmapHooks=new WeakMap();
  const textureLimits=new WeakMap();
  function anisotropyLimit(gl){
    if(!textureLimits.has(gl)){
      const extension=gl.getExtension('EXT_texture_filter_anisotropic');
      textureLimits.set(gl,extension?{
        parameter:extension.TEXTURE_MAX_ANISOTROPY_EXT,
        maximum:gl.getParameter(extension.MAX_TEXTURE_MAX_ANISOTROPY_EXT)
      }:null);
    }
    return textureLimits.get(gl);
  }
  function improveTextureSampling(gl){
    if(!filterLevel || mipmapHooks.has(gl) || typeof gl.generateMipmap!=='function')return;
    const originalMipmap=gl.generateMipmap;
    function generateMipmap(target){
      const result=Reflect.apply(originalMipmap,this,arguments);
      if(!filterLevel || this!==gl || target!==gl.TEXTURE_2D || gl.isContextLost())return result;
      // Sample only on mipmap creation. Leave nearest-neighbour pixel art,
      // explicit stronger settings and textures rendered without mipmaps alone.
      if(gl.getParameter(gl.TEXTURE_BINDING_2D)){
        const filter=gl.getTexParameter(target,gl.TEXTURE_MIN_FILTER);
        if(filter===gl.LINEAR_MIPMAP_LINEAR || filter===gl.LINEAR_MIPMAP_NEAREST){
          const limit=anisotropyLimit(gl);
          // Blend adjacent mip levels to avoid an abrupt texture change
          // when a camera turn moves a surface across a mip boundary.
          if(filter===gl.LINEAR_MIPMAP_NEAREST)gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          if(!limit)return result;
          const level=Math.min(filterLevel,limit.maximum);
          const anisotropy=limit.parameter;
          if(gl.getTexParameter(target,anisotropy)<level)gl.texParameterf(target,anisotropy,level);
        }
      }
      return result;
    }
    gl.generateMipmap=generateMipmap;
    mipmapHooks.set(gl,{originalMipmap,generateMipmap});
  }
  function setQuality(profile,smooth,filtering){
    const next=qualityLevel(profile,smooth,filtering);
    enableAA=smooth===true;
    forceNoAA=['Ultra Low','Low','Performance'].includes(profile);
    if(next===filterLevel)return;
    filterLevel=next;
    for(const [gl,{canvas}] of liveContexts()){
      if(canvas.id!=='game')continue;
      if(next){try{improveTextureSampling(gl);}catch(_){}}
      else{
        const hook=mipmapHooks.get(gl);
        if(hook&&gl.generateMipmap===hook.generateMipmap){
          gl.generateMipmap=hook.originalMipmap;
          mipmapHooks.delete(gl);
        }
      }
    }
  }
  const subscribers = new Set();
  let selected = null;
  const seen = { webgl: 0, webgl2: 0, contextLost: 0, restored: 0, lastCanvas: '', notifications: 0, subscriberErrors: 0 };
  let installed = false;

  function publish(canvas, kind, gl, receiver = null) {
    if (!gl || canvas.id !== 'game') return;
    if(!receiver){
      trackSoftwareQueue(gl);
      if(kind==='webgl2')streamGameTextures(gl,canvas);
      try{improveTextureSampling(gl);}catch(_){/* Optional GPU extension. */}
      window.__KS_NATIVE__?.post?.({type:'game-buffer-ready'});
    }
    for (const subscriber of receiver ? [receiver] : subscribers) {
      try { subscriber(gl, canvas, kind); seen.notifications++; }
      catch (_) { seen.subscriberErrors++; }
    }
  }
  function track(canvas, kind, gl) {
    if (!gl || contexts.has(gl)) return;
    contexts.add(gl);
    canvas.addEventListener('webglcontextrestored',()=>textureLimits.delete(gl));
    liveContexts();
    known.add({gl:new WeakRef(gl),canvas:new WeakRef(canvas),kind});
    if (kind === 'webgl2') seen.webgl2++; else seen.webgl++;
    seen.lastCanvas = String(canvas.id || '(unnamed)').slice(0, 64);
    try {
      const attrs = gl.getContextAttributes?.();
      const requested = canvas.__ksLastWebGLAttrs ?? null;
      const previous=selected?.gl.deref()?.canvas;
      if (!previous || canvas.id==='game' || (!previous.isConnected && canvas.isConnected) ||
          (previous.id!=='game' && canvas.width*canvas.height >= previous.width*previous.height)) {
        // Diagnostics must not retain an unmounted canvas and its GPU resources.
        selected = { gl:new WeakRef(gl), kind, asked: requested?.antialias ?? null,
          reported: typeof attrs?.antialias === 'boolean' ? attrs.antialias : null };
      }
    } catch (_) { }
    publish(canvas, kind, gl);
    if (canvas.id !== 'game') trackMenuCanvas(canvas,gl);
    // Some game revisions assign the canvas ID after creating the context.
    if (canvas.id !== 'game') {
      try {
        const idObserver = new MutationObserver(() => {
          if (canvas.id === 'game') { idObserver.disconnect(); publish(canvas, kind, gl); }
        });
        idObserver.observe(canvas, { attributes: true, attributeFilter: ['id'] });
        canvas.addEventListener('webglcontextlost', () => idObserver.disconnect(), { once: true });
      } catch (_) { }
    }
  }
  function wrappedGetContext(kind, ...args) {
    const webGL=['webgl','webgl2','experimental-webgl'].includes(kind);
    const gameGL=this.id==='game' && webGL;
    const previewGL=webGL && forceNoAA && this.matches?.('canvas#players-lobby,canvas.leaders-canvas,canvas.player-lobby');
    const requestAA=gameGL && !forceNoAA && enableAA && args[0]?.antialias===false;
    let options=args;
    if((gameGL && forceNoAA) || previewGL)options=[{...(args[0] || {}),antialias:false},...args.slice(1)];
    if(requestAA)options=[{...args[0],antialias:true},...args.slice(1)];
    if(gameGL && powerPreference)options=[{...(options[0]||{}),powerPreference},...options.slice(1)];
    let gl=Reflect.apply(original,this,[kind,...options]);
    if(!gl && options!==args){options=args;gl=Reflect.apply(original,this,[kind,...args]);}
    if (kind === 'webgl' || kind === 'experimental-webgl' || kind === 'webgl2') {
      try {
        if (!this.__ksLastWebGLAttrs && args.length && args[0] && typeof args[0] === 'object') {
          // Only keep a boolean snapshot, never retain game-owned option objects.
          this.__ksLastWebGLAttrs = { antialias: typeof options[0].antialias === 'boolean' ? options[0].antialias : null };
        }
        track(this, kind, gl);
      } catch (_) { seen.subscriberErrors++; }
    }
    return gl;
  }
  try { proto.getContext = wrappedGetContext; installed = proto.getContext === wrappedGetContext; }
  catch (_) { installed = false; }
  if (!installed) return;

  function contextLost(e){
    seen.contextLost++;
    if(e.target.id!=='game')return;
    // Allow Chromium to restore a lost WebGL context. Never suppress the
    // game's own loss handler or interfere with a menu preview.
    if(e.cancelable)e.preventDefault();
    window.__KS_FRAME_PACER__?.trackGameContext?.(null);
    window.__KS_NATIVE__?.post?.({type:'game-context-lost'});
  }
  function contextRestored(e){
    seen.restored++;
    if(e.target.id!=='game')return;
    // The game's target listeners rebuild GPU objects during this event.
    // Notify the host after they have finished, not in the capture phase.
    const canvas=e.target;
    setTimeout(()=>{
      const gl=selected?.gl.deref();
      if(canvas.isConnected && canvas.id==='game' && gl?.canvas===canvas && !gl.isContextLost?.()){
        trackSoftwareQueue(gl);
        window.__KS_NATIVE__?.post?.({type:'game-context-restored'});
      }
    },0);
  }
  document.addEventListener('webglcontextlost',contextLost,true);
  document.addEventListener('webglcontextrestored',contextRestored,true);
  window.__KS_RENDER_OBSERVER__ = Object.freeze({
    setLookMode,setQuality,
    onContext: callback => {
      if (typeof callback !== 'function') return () => {};
      subscribers.add(callback);
      // Replay is crucial when native injection is later than game initialization;
      // replaying never calls getContext or creates additional GPU contexts.
      for (const [gl, info] of liveContexts()) publish(info.canvas, info.kind, gl, callback);
      return () => subscribers.delete(callback);
    },
    getGameBufferHeight: () => {
      const gl=selected?.gl.deref();
      return gl?.canvas.id==='game' && gl.canvas.isConnected ? gl.drawingBufferHeight : 0;
    },
    getStats: () => {
      const gl=selected?.gl.deref();
      return gl ? {
        antialiasRequested: selected.asked, antialiasReported: selected.reported,
        canvasWidth: Number(gl.drawingBufferWidth || gl.canvas.width || 0),
        canvasHeight: Number(gl.drawingBufferHeight || gl.canvas.height || 0),
        contextType: selected.kind
      } : null;
    },
    getStatus: () => ({ ...seen, installed: proto.getContext === wrappedGetContext,
      mode: 'passive', trackedContexts: liveContexts().length, subscribers: subscribers.size }),
    restore: () => {
      if(originalLock && lockPrototype.requestPointerLock===gameLock)lockPrototype.requestPointerLock=originalLock;
      window.__KS_FRAME_PACER__?.trackGameContext?.(null);
      document.removeEventListener('pointerlockchange',syncListener);
      document.removeEventListener('visibilitychange',syncListener);
      releaseListener?.();
      releaseListener=null;
      document.removeEventListener('webglcontextlost',contextLost,true);
      document.removeEventListener('webglcontextrestored',contextRestored,true);
      if (proto.getContext === wrappedGetContext) proto.getContext = original;
      for(const [gl] of liveContexts()){
        uploadHooks.get(gl)?.();
        const hook=mipmapHooks.get(gl);
        if(hook && gl.generateMipmap===hook.generateMipmap)gl.generateMipmap=hook.originalMipmap;
      }
      subscribers.clear();
      known.clear();selected=null;
    }
  });
  window.dispatchEvent(new Event('ks-render-observer-ready'));
})();
