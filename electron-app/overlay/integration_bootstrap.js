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
    const raw = lookMode === 'raw';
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
    if (lookMode === 'game') {
      if (lockPrototype.requestPointerLock === gameLock) lockPrototype.requestPointerLock = originalLock;
    } else if (lockPrototype.requestPointerLock === originalLock) lockPrototype.requestPointerLock = gameLock;
  }
  setLookMode(lookMode);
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

  document.addEventListener('webglcontextlost', e => { seen.contextLost++; if(e.target.id==='game')window.__KS_NATIVE__?.post?.({type:'game-context-lost'}); }, true);
  document.addEventListener('webglcontextrestored', e => { seen.restored++; if(e.target.id==='game')window.__KS_NATIVE__?.post?.({type:'game-context-restored'}); }, true);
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
      setLookMode('game');
      if (proto.getContext === wrappedGetContext) proto.getContext = original;
      for(const [gl] of liveContexts()){
        const hook=mipmapHooks.get(gl);
        if(hook && gl.generateMipmap===hook.generateMipmap)gl.generateMipmap=hook.originalMipmap;
      }
      subscribers.clear();
      known.clear();selected=null;
    }
  });
  window.dispatchEvent(new Event('ks-render-observer-ready'));
})();
