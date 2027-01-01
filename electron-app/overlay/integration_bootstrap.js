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
    // Explicit sampling applies independently of context antialiasing.
    // Older profiles that lack this field keep their previous defaults.
    if([0,2,4,8,16].includes(filtering))return filtering;
    if(smooth!==true||['Native','Ultra Low','Low','Performance'].includes(profile))return 0;
    return filterLevels[profile]??8;
  }
  let enableAA=saved.smoothGameEdges===true;
  const temporal=new WeakMap();
  // COLOR_WRITEMASK queries during a draw can synchronise ANGLE with the
  // GPU. Track game writes once, sharing the mask between both passes.
  const writeStates=new WeakMap();
  function trackWrites(gl,canvas){
    if(writeStates.has(gl))return writeStates.get(gl);
    const original=gl.colorMask;
    const state={mask:null,write:original.bind(gl),restore,beginFrame,resetQueue,get congested(){return pressure;}};
    let fence=null,started=0,next=0,pending=0,pressure=false,previous=0;
    let stride=0,untilCheck=0,relaxAt=0,fastFrames=0,clearProbes=0;
    function resetQueue(){
      if(fence)gl.deleteSync(fence);
      fence=null;pressure=false;pending=next=previous=0;
      stride=untilCheck=relaxAt=fastFrames=clearProbes=0;
    }
    // At native resolution too, MSAA + TAA can queue hundreds of frames
    // ahead of Viz. A high rAF rate alone is not proof of smooth presentation.
    // Check an older GPU marker with zero timeout. Only under actual pressure
    // revalidate ANGLE state. Start gradually at native resolution. At 4K
    // or above, even a brief burst can fill the queue. Require evidence
    // that two frames finish quickly before backing off on those targets.
    function beginFrame(w,h){
      const large=w*h>=3840*2160||(w*h>=1920*1080&&window.__KS_OUTPUT_PIXEL_RATIO__<1);
      if(!large&&document.pointerLockElement!==canvas){
        if(fence||previous||pressure)resetQueue();
        return;
      }
      const now=performance.now();
      if(previous&&now-previous>=120)resetQueue();
      fastFrames=previous&&now-previous<5?Math.min(4,fastFrames+1):0;
      previous=now;
      if(!large&&!fastFrames&&!fence&&!pressure)return;
      if(fence)pending++;
      const recovery=pressure&&large&&stride===1;
      if(fence&&(recovery?pending>=2:pending>=4&&now-started>=8)){
        const result=now-started<45?gl.clientWaitSync(fence,0,0):null;
        gl.deleteSync(fence);fence=null;
        // A brief resolve spike should not force synchronous state queries
        // for seconds. Require four consecutive completed markers per step.
        // Keep the conservative recovery for large/supersampled surfaces.
        clearProbes=pressure&&!large&&(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED)?
          clearProbes+1:0;
        if(result===gl.TIMEOUT_EXPIRED){
          stride=large?1:stride?Math.max(1,stride/2):4;
          untilCheck=0;relaxAt=now+1200;pressure=true;
        }else if(pressure&&(clearProbes>=4||now>=relaxAt)){
          stride=stride>=4?0:stride*2;
          pressure=!!stride;relaxAt=now+800;clearProbes=0;
        }
      }
      if(pressure&&--untilCheck<=0){
        readMask();untilCheck=stride;
      }
      if(!fence&&now>=next&&(large||fastFrames===4||pressure)&&gl.fenceSync){
        started=now;pending=0;
        fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        next=now+(pressure?12:20);
      }
    }
    function update(r,g,b,a){
      state.mask=r&&g&&b&&a?null:[!!r,!!g,!!b,!!a];
    }
    function readMask(){
      const current=gl.getParameter(gl.COLOR_WRITEMASK);
      if(current)update(...current);else state.mask=null;
    }
    function reset(){fence=null;resetQueue();readMask();}
    function colorMask(r,g,b,a){
      const result=Reflect.apply(original,this,arguments);
      if(this===gl)update(r,g,b,a);
      return result;
    }
    function restore(){
      resetQueue();
      if(gl.colorMask===colorMask)gl.colorMask=original;
      canvas.removeEventListener('webglcontextrestored',reset);
      writeStates.delete(gl);
    }
    reset();
    canvas.addEventListener('webglcontextrestored',reset);
    gl.colorMask=colorMask;
    writeStates.set(gl,state);
    return state;
  }
  const spatial=new WeakMap(),installSpatial=window.__KS_INSTALL_SPATIAL__;
  delete window.__KS_INSTALL_SPATIAL__;
  const fsrRatio=[1.3,1.5,1.7,2].includes(saved.fsrMode)&&!(saved.supersampling>100)&&
    !/^ss\d+$/.test(saved.gameResolution)?saved.fsrMode:1;
  const useFSR=fsrRatio>1;
  const useCAS=!useFSR&&saved.casEnabled===true;
  const requestedSamples=enableAA?([2,4,8].includes(saved.msaaSamples)?saved.msaaSamples:4):0;
  const useSpatial=typeof installSpatial==='function'&&!!(useFSR||requestedSamples||useCAS);
  const installTAA=window.__KS_INSTALL_TAA__;
  delete window.__KS_INSTALL_TAA__;
  const useTAA=saved.temporalAA===true && typeof installTAA==='function';
  let releaseTAA=null;
  let filterLevel=qualityLevel(saved.qualityProfile,enableAA,saved.textureFiltering);
  const validBias=value=>Number.isFinite(value)&&value>=0&&value<=1?value:0;
  let mapBias=validBias(saved.mipmapLODBias);
  let forceNoAA=['Ultra Low','Low','Performance'].includes(saved.qualityProfile)||
    (!saved.qualityProfile&&saved.smoothGameEdges===false&&saved.performancePreset==='Low');
  const lockPrototype = window.Element?.prototype;
  const originalLock = lockPrototype?.requestPointerLock;
  function gameLock(options) {
    const canvas = document.querySelector('canvas#game');
    const isMatch = window.__KS_GAME_RUNTIME__?.scene === 'match' || /^\/games(?:\/|$)/.test(location.pathname);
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
  function trackGameQueue(gl){
    // macOS also checks for submissions piling up during Unlimited play.
    // Keep only the software/hardware decision, never the device string.
    let software=false;
    try{
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      software=!!info && /SwiftShader|llvmpipe|Software Adapter|Microsoft Basic Render Driver|\bWARP\b/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    }catch(_){}
    const watch=software||window.__KS_RUNTIME__?.platform==='darwin';
    window.__KS_FRAME_PACER__?.trackGameContext?.(watch?gl:null,!software);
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
    // Kirka repeats the same four unpack settings before each 8×8 float
    // upload. Remember only legal primitive values observed on this context.
    // Unknown inputs still go through WebGL conversion and validation.
    let flip, premultiply, alignment, conversion;
    // Nonzero row/skip offsets can move an otherwise identical upload outside
    // this view. Leave validation and error reporting to WebGL in that case.
    const offsets=new Set([gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS]);
    const reset=()=>{sources=null;};
    function resetContext(){
      reset();
      unpackBuffer=false;
      unpackState.clear();
      flip=premultiply=alignment=conversion=undefined;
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
        if(this!==gl)return pixelStore.apply(this,arguments);
        if(!Number.isInteger(parameter) || parameter<0 || parameter>0xffffffff ||
           (typeof value!=='boolean' && (!Number.isInteger(value) || value<-2147483648 || value>2147483647))){
          // WebIDL can coerce objects or strings (including '0') differently
          // from JS truthiness. Read back only on this exceptional path.
          const result=pixelStore.apply(this,arguments);
          reset();
          flip=premultiply=alignment=conversion=undefined;
          unpackState.clear();
          for(const key of [...offsets,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]){
            if(gl.getParameter(key))unpackState.set(key,true);
          }
          return result;
        }
        if(arguments.length===2){
          if(parameter===gl.UNPACK_FLIP_Y_WEBGL || parameter===gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL){
            const bit=value===true||value===1 ? 1 : value===false||value===0 ? 0 : undefined;
            if(parameter===gl.UNPACK_FLIP_Y_WEBGL){
              if(bit!==undefined && flip===bit)return;
              flip=bit;
            }else{
              if(bit!==undefined && premultiply===bit)return;
              premultiply=bit;
            }
          }else if(parameter===gl.UNPACK_ALIGNMENT){
            if(alignment===value && value!==undefined)return;
            alignment=value===1||value===2||value===4||value===8 ? value : undefined;
          }else if(parameter===gl.UNPACK_COLORSPACE_CONVERSION_WEBGL){
            if(conversion===value && value!==undefined)return;
            conversion=value===gl.NONE||value===gl.BROWSER_DEFAULT_WEBGL ? value : undefined;
          }
        }else{
          flip=premultiply=alignment=conversion=undefined;
        }
        const result=pixelStore.apply(this,arguments);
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
  // The PBR wrapper reads a local from fxMain() in a separate main().
  // Pass through the actual computed fog amount, including the game's
  // existing fog guards. Never substitute a constant for enabled fog.
  const glowHooks=new WeakMap();
  function guardGlow(gl){
    if(glowHooks.has(gl)||!gl.shaderSource)return;
    const source=gl.shaderSource;
    function shaderSource(shader,text){
      if(this===gl&&typeof text==='string'&&text.includes('pbrGlow')&&text.includes('tFxPic')){
        const fx=text.search(/\bvoid\s+fxMain\s*\(\s*\)\s*\{/);
        const main=text.search(/\bvoid\s+main\s*\(\s*\)\s*\{/);
        const mix=/gl_FragColor\.rgb\s*=\s*mix\([^\n;]+,\s*fogFactor\s*\);/;
        const glow=/\bpbrGlow\s*\*=\s*1\.0\s*-\s*fogFactor\s*;/;
        if(fx>=0&&main>fx&&text.search(mix)>fx&&text.search(mix)<main&&text.search(glow)>main&&
           /\bfloat\s+fogFactor\s*=/.test(text.slice(fx,main))&&/\bfxMain\s*\(\s*\)\s*;/.test(text.slice(main))){
          text=(text.slice(0,fx)+'highp float ksSurfaceFog=0.0;\n'+text.slice(fx))
            .replace(mix,'$& ksSurfaceFog=fogFactor;').replace(glow,'pbrGlow *= 1.0 - ksSurfaceFog;');
        }
        return source.call(gl,shader,text);
      }
      return source.apply(this,arguments);
    }
    gl.shaderSource=shaderSource;
    glowHooks.set(gl,()=>{if(gl.shaderSource===shaderSource)gl.shaderSource=source;});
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
    const originalMipmap=gl.generateMipmap,upload=gl.texImage2D,sub=gl.texSubImage2D;
    const T=gl.TEXTURE_2D, MIN=gl.TEXTURE_MIN_FILTER;
    const avatars=new WeakSet(),records=new WeakMap(),refs=new Set();
    // A texture upload during a match must not drain a long GPU queue.
    // Track WebGL defaults and valid filter writes from creation. Textures
    // created before installation still use the driver's current values.
    const params=new WeakMap(),create=gl.createTexture;
    const setInt=gl.texParameteri,setFloat=gl.texParameterf;
    const MAG=gl.TEXTURE_MAG_FILTER, AF=anisotropyLimit(gl)?.parameter;
    function createTexture(){
      const tex=Reflect.apply(create,this,arguments);
      if(tex&&this===gl)params.set(tex,{min:gl.NEAREST_MIPMAP_LINEAR,mag:gl.LINEAR,af:1});
      return tex;
    }
    function trackParameter(set){
      return function(target,key,value){
        const out=Reflect.apply(set,this,arguments);
        if(this!==gl||target!==T||(key!==MIN&&key!==MAG&&key!==AF))return out;
        const tex=gl.getParameter(gl.TEXTURE_BINDING_2D),state=params.get(tex);
        if(!state)return out;
        if(key===AF){
          if(Number.isFinite(value)&&value>=1)state.af=Math.min(value,anisotropyLimit(gl).maximum);
          else params.delete(tex);
        }else if(value===gl.LINEAR||value===gl.NEAREST||
                 (key===MIN&&Number.isInteger(value)&&value>=gl.NEAREST_MIPMAP_NEAREST&&value<=gl.LINEAR_MIPMAP_LINEAR)){
          if(key===MIN)state.min=value;else state.mag=value;
        }else params.delete(tex);
        return out;
      };
    }
    const parameteri=trackParameter(setInt),parameterf=trackParameter(setFloat);
    let sharpModels=false;
    const prune=new FinalizationRegistry(ref=>refs.delete(ref));
    function avatarUpload(args,partial){
      if(args.length!==(partial?7:6)&&args.length!==9)return;
      const img=args[args.length-1];
      if(img?.width!==64||img.height!==64)return;
      const at=partial?4:3;
      if(args.length===9&&(args[at]!==64||args[at+1]!==64))return;
      const url=img.currentSrc||img.src||'';
      const tex=gl.getParameter(gl.TEXTURE_BINDING_2D);
      if(tex){
        if(img.dataset?.ksPlayerAtlas==='1'||/^data:image\//i.test(url)||
            /^https:\/\/(?:api2?\.kirka\.io\/api\/skin-texture\/[^/?#]+\/v\d+\.webp|(?:www\.)?kirka\.io\/assets\/img\/texture\.[\da-f]+\.png)(?:[?#]|$)/i.test(url))
          avatars.add(tex);
        else avatars.delete(tex);
      }
    }
    function texImage2D(target,l){
      const result=Reflect.apply(upload,this,arguments);
      if(this===gl&&target===T&&l===0)avatarUpload(arguments,false);
      return result;
    }
    function texSubImage2D(target,l,x,y){
      const result=Reflect.apply(sub,this,arguments);
      if(this===gl&&target===T&&l===0&&!x&&!y)avatarUpload(arguments,true);
      return result;
    }
    function apply(tex,quality){
      const state=params.get(tex);
      const min=state?.min??gl.getTexParameter(T,MIN);
      const nearest=min===gl.NEAREST_MIPMAP_NEAREST&&avatars.has(tex);
      if(!nearest&&min!==gl.NEAREST_MIPMAP_LINEAR&&min!==gl.LINEAR_MIPMAP_LINEAR&&min!==gl.LINEAR_MIPMAP_NEAREST)return;
      const limit=anisotropyLimit(gl);
      const af=limit?(state?.af??gl.getTexParameter(T,limit.parameter)):1;
      let r=records.get(tex);
      if(!r){
        const ref=new WeakRef(tex);
        refs.add(ref);prune.register(tex,ref);
        r={min,af};records.set(tex,r);
      }
      // Respect any subsequent texture reconfiguration by the game.
      if(min!==r.lastMin)r.min=min;
      if(af!==r.lastAf)r.af=af;
      // On ANGLE hardware AF can force bilinear magnification even with
      // MAG_FILTER=NEAREST. Keep pixel skins sharp and interpolate only
      // between mip levels at distance, never across adjacent face pixels.
      const pixelSkin=avatars.has(tex)&&(state?.mag??gl.getTexParameter(T,MAG))===gl.NEAREST;
      const protect=pixelSkin&&!sharpModels;
      r.lastMin=quality&&protect?gl.NEAREST_MIPMAP_LINEAR:
        quality&&(limit||r.min===gl.LINEAR_MIPMAP_NEAREST)?gl.LINEAR_MIPMAP_LINEAR:r.min;
      r.lastAf=limit&&!protect?Math.max(r.af,Math.min(quality,limit.maximum)):r.af;
      if(min!==r.lastMin)gl.texParameteri(T,MIN,r.lastMin);
      if(limit&&af!==r.lastAf)gl.texParameterf(T,limit.parameter,r.lastAf);
    }
    function generateMipmap(target){
      const result=Reflect.apply(originalMipmap,this,arguments);
      if(filterLevel&&this===gl&&target===T&&!gl.isContextLost()){
        const tex=gl.getParameter(gl.TEXTURE_BINDING_2D);
        if(tex)apply(tex,filterLevel);
      }
      return result;
    }
    function update(quality){
      if(!refs.size||gl.isContextLost())return;
      const saved=gl.getParameter(gl.TEXTURE_BINDING_2D);
      try{
        for(const ref of refs){
          const tex=ref.deref();
          if(!tex||!gl.isTexture(tex)){refs.delete(ref);continue;}
          gl.bindTexture(T,tex);
          apply(tex,quality);
        }
      }finally{gl.bindTexture(T,saved);}
    }
    if(create&&setInt&&setFloat){
      gl.createTexture=createTexture;
      gl.texParameteri=parameteri;
      gl.texParameterf=parameterf;
    }
    gl.texImage2D=texImage2D;
    if(sub)gl.texSubImage2D=texSubImage2D;
    gl.generateMipmap=generateMipmap;
    const resetModels=()=>{sharpModels=false;refs.clear();};
    gl.canvas?.addEventListener?.('webglcontextrestored',resetModels);
    mipmapHooks.set(gl,{update,modelsReady(){
      if(sharpModels)return;
      sharpModels=true;
      update(filterLevel);
    },restore(){
      gl.canvas?.removeEventListener?.('webglcontextrestored',resetModels);
      update(0);refs.clear();
      if(gl.createTexture===createTexture)gl.createTexture=create;
      if(gl.texParameteri===parameteri)gl.texParameteri=setInt;
      if(gl.texParameterf===parameterf)gl.texParameterf=setFloat;
      if(gl.texImage2D===texImage2D)gl.texImage2D=upload;
      if(gl.texSubImage2D===texSubImage2D)gl.texSubImage2D=sub;
      if(gl.generateMipmap===generateMipmap)gl.generateMipmap=originalMipmap;
    }});
  }
  // The world uses a non-mipmapped 16 x 16 atlas. A mip chain on the
  // original image would blend neighbouring blocks into visible seams.
  // Instead, split it once on the GPU into independently mipmapped layers.
  const terrain=new WeakMap();
  function filterTerrain(gl,canvas){
    if(terrain.has(gl)||!gl.texStorage3D)return;
    const split=!!filterLevel&&!window.__KS_NO_TEXTURE__?.enabled()&&gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)>=256;
    const T=gl.TEXTURE_2D_ARRAY,F=gl.READ_FRAMEBUFFER,unit=15;
    const upload=gl.texImage2D,link=gl.linkProgram,use=gl.useProgram;
    const originalSource=gl.shaderSource,source=originalSource.bind(gl),create=gl.createShader.bind(gl);
    let array=null,programs=new WeakMap(),revision=0,level=0,linked=0,failed=0,recovered=0;
    const sample=/\bvec4\s+texColor\s*=\s*texture2D\(\s*(\w+)\s*,\s*(\w+)\s*\)\s*;/;
    const cutout=/\bif\s*\([^)]*\.a\s*[<>][^)]*\)\s*\{?\s*discard\b/;
    function terrainVarying(text){
      if(!text?.includes('0.0625')||!sample.test(text)||text.includes('#version'))return null;
      const v=text.match(/fract\(\s*(\w+)\.z\s*\)/)?.[1];
      return v&&text.includes(v+'.w')?v:null;
    }
    // ANGLE may persist the linked executable using the sources attached
    // when the program is first drawn. Give each sampler layout its own
    // source identity BEFORE compiling, including the native fallbacks.
    const nativeKey='\n// KS block atlas 2D v2\n',arrayKey='\n// KS block array v7\n';
    const modelTap=/\bvec4\s+texelColor\s*=\s*texture2D\(\s*map\s*,\s*(\w+)\s*\)\s*;/;
    const modelSources=new WeakMap();
    function shaderSource(shader,text){
      // The first-person arms and the other players share a 64x64 skin
      // sampler. Snap magnified samples to texel centres, but feed the
      // original (continuous) derivatives to the anisotropic sampler.
      // Larger weapon textures keep their original UVs.
      if(this===gl&&filterLevel&&typeof text==='string'&&text.startsWith('#version 300 es')&&
         /uniform\s+(?:(?:lowp|mediump|highp)\s+)?sampler2D\s+map\s*;/.test(text)&&modelTap.test(text)&&
         gl.getShaderParameter(shader,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER){
        const adapted=text.replace(modelTap,(_,uv)=>`
          highp vec2 ksModelUV=${uv};
          highp vec2 ksModelX=dFdx(ksModelUV),ksModelY=dFdy(ksModelUV);
          if(all(equal(textureSize(map,0),ivec2(64)))){
            highp float ksSpan=4096.0*max(dot(ksModelX,ksModelX),dot(ksModelY,ksModelY));
            highp vec2 ksCentre=(floor(ksModelUV*64.0)+0.5)/64.0;
            ksModelUV=mix(ksCentre,ksModelUV,smoothstep(0.36,1.44,ksSpan));
          }
          vec4 texelColor=textureGrad(map,ksModelUV,ksModelX,ksModelY);`);
        modelSources.set(shader,text);
        return source(shader,adapted);
      }
      if(this===gl)modelSources.delete(shader);
      if(this!==gl||typeof text!=='string'||!terrainVarying(text))return originalSource.apply(this,arguments);
      return source(shader,text+(split&&!cutout.test(text)?arrayKey:nativeKey));
    }
    function register(p,filtered){
      const sampler=gl.getUniformLocation(p,'ksTiles');
      if(!sampler)return false;
      const enable=gl.getUniformLocation(p,'ksUseTiles');
      const bias=filtered?gl.getUniformLocation(p,'ksLodBias'):null;
      const screen=filtered?gl.getUniformLocation(p,'ksScreenSpan'):null;
      const ratio=filtered?gl.getUniformLocation(p,'ksMinRatio'):null;
      programs.set(p,{sampler,enable,filtered,bias,screen,ratio,revision:-1});
      return true;
    }
    function nativeLink(p){
      const out=link.call(gl,p);
      // Recover profiles with a pre-fix cached 2D-array executable. Even
      // with the array disabled, two sampler types on unit 0 reject a draw.
      if(gl.getProgramParameter(p,gl.LINK_STATUS)&&register(p,false))recovered++;
      return out;
    }
    function configure(){
      const limit=anisotropyLimit(gl);
      if(limit)gl.texParameterf(T,limit.parameter,Math.max(1,Math.min(filterLevel,limit.maximum)));
      level=limit?gl.getTexParameter(T,limit.parameter):1;
    }
    function build(){
      const original=gl.getParameter(gl.TEXTURE_BINDING_2D);
      if(!original)return;
      const active=gl.getParameter(gl.ACTIVE_TEXTURE),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      const fb=gl.createFramebuffer();
      if(!fb)return;
      try{
        gl.bindFramebuffer(F,fb);
        gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,original,0);
        if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)return;
        gl.activeTexture(gl.TEXTURE0+unit);
        if(gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)!==array||gl.getParameter(gl.SAMPLER_BINDING))return;
        if(!array){
          array=gl.createTexture();
          if(!array)return;
          gl.bindTexture(T,array);
          gl.texStorage3D(T,5,gl.RGBA8,16,16,256);
          gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        }
        for(let i=0;i<256;i++)
          gl.copyTexSubImage3D(T,0,0,0,i,(i%16)*16,(i>>4)*16,16,16);
        gl.generateMipmap(T);
        configure();
        revision++;
        sync(gl.getParameter(gl.CURRENT_PROGRAM));
      }finally{
        gl.activeTexture(active);
        gl.bindFramebuffer(F,read);
        gl.deleteFramebuffer(fb);
      }
    }
    function texImage2D(target,l,format){
      const result=Reflect.apply(upload,this,arguments);
      if(this===gl && target===gl.TEXTURE_2D && !l && arguments.length===6 &&
          (format===gl.RGBA8||format===gl.RGBA) && arguments[3]===gl.RGBA && arguments[4]===gl.UNSIGNED_BYTE){
        const img=arguments[5];
        if(img?.width===256 && img.height===256 && /\/__texture-blocks__(?:\.[\w-]+)?\.png(?:[?#]|$)/i.test(img.src)){
          try{build();}catch{level=0;revision++;failed++;}
        }
      }
      return result;
    }
    function linkProgram(p){
      programs.delete(p);
      const shaders=gl.getAttachedShaders(p)||[];
      const fs=shaders.find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER);
      const text=fs&&gl.getShaderSource(fs);
      if(fs&&modelSources.has(fs)){
        if(!gl.getShaderParameter(fs,gl.COMPILE_STATUS)){
          source(fs,modelSources.get(fs));modelSources.delete(fs);gl.compileShader(fs);
          return link.call(gl,p);
        }
        const result=link.call(gl,p);
        if(gl.getProgramParameter(p,gl.LINK_STATUS))mipmapHooks.get(gl)?.modelsReady();
        return result;
      }
      const v=terrainVarying(text);
      if(!v)return link.call(gl,p);
      // Foliage and fences use a binary cutout. Filtering their transparent
      // texels into neighbours both stains the edge and changes the silhouette.
      if(!split||!text.endsWith(arrayKey)||shaders.length!==2||
         shaders.some(s=>gl.getShaderParameter(s,gl.DELETE_STATUS)))return nativeLink(p);
      // Derivatives must be taken BEFORE fract() wraps the coordinates.
      // Otherwise the GPU selects a very coarse mip on each block boundary.
      const frag=text.replace(sample,(_,sampler,uv)=>
        'highp vec2 ksTile='+uv+'*16.0;\n'+
        'highp vec2 ksFlow=vec2(-'+v+'.z,'+v+'.w);\n'+
        'highp vec3 ksUV=vec3(fract(ksTile),dot(floor(ksTile),vec2(1.,16.)));\n'+
        'highp vec2 ksDx=dFdx(ksFlow),ksDy=dFdy(ksFlow);\n'+
        // Work in display pixels. At 2x supersampling raw gradients alone
        // underestimate the visible footprint by a factor of two.
        'highp float ksSpan=256.*max(dot(ksDx,ksDx),dot(ksDy,ksDy));\n'+
        'vec4 texColor=textureLod('+sampler+','+uv+',0.0);\n'+
        // A 16 px tile can span hundreds of pixels. Integrate just the
        // texel boundaries, leaving magnified pixel interiors untouched.
        // On oblique surfaces widen the short footprint only up to the
        // level allowed by the actual anisotropy setting.
        `if(ksUseTiles&&texColor.a>=0.999){
          highp float ksDisplay=ksSpan*ksScreenSpan;
          highp float ksSpanPx=sqrt(ksDisplay);
          highp float ksVisible=sqrt(ksScreenSpan);
          highp vec2 ksWX=ksDx*ksVisible,ksWY=ksDy*ksVisible;
          if(ksDisplay<1.5625){
            highp vec2 ksGrid=ksUV.xy*16.;
            highp vec2 ksNear=fract(ksGrid)-0.5;
            highp vec2 ksWidth=16.*(abs(ksWX)+abs(ksWY));
            ksWidth=max(ksWidth,vec2(ksSpanPx*ksMinRatio));
            ksWidth*=1.+ksLodBias*smoothstep(0.06,0.42,ksSpanPx);
            ksWidth=clamp(ksWidth,vec2(0.0001),vec2(0.5));
            highp vec2 ksOffset=abs(ksNear)-0.5;
            if(any(lessThan(abs(ksOffset),ksWidth*0.5))){
              highp vec2 ksBlend=sign(ksNear)*max(vec2(0.),.5-(.5-abs(ksNear))/ksWidth);
              highp vec2 ksPoint=(floor(ksGrid)+.5+ksBlend)/16.;
              vec4 ksEdge=textureLod(ksTiles,vec3(ksPoint,ksUV.z),0.);
              if(ksEdge.a>=0.999)texColor=ksEdge;
            }
          }
          if(ksDisplay>0.25){
            vec4 ksBase=texColor;
            if(ksLodBias<1.0&&ksDisplay>0.5625){
              vec4 ksTap=textureGrad(ksTiles,ksUV,ksWX,ksWY);
              if(ksTap.a>=0.999)ksBase=mix(texColor,ksTap,smoothstep(0.5625,1.5625,ksDisplay));
            }
            if(ksLodBias>0.){
              highp vec2 ksLong=ksWX,ksShort=ksWY;
              if(dot(ksWY,ksWY)>dot(ksWX,ksWX)){ksLong=ksWY;ksShort=ksWX;}
              highp vec2 ksN=vec2(-ksLong.y,ksLong.x)*inversesqrt(dot(ksLong,ksLong));
              highp float ksAcross=dot(ksShort,ksN);
              highp float ksFloor=min(1.,ksSpanPx)/16.;
              ksShort+=ksN*(ksAcross<0.?-1.:1.)*max(0.,ksFloor-abs(ksAcross));
              vec4 ksSoft=textureGrad(ksTiles,ksUV,2.*ksLong,2.*ksShort);
              if(ksSoft.a>=0.999)texColor=mix(texColor,ksSoft,smoothstep(0.25,0.75,ksDisplay));
            }
            texColor=mix(ksBase,texColor,ksLodBias);
          }
        }
        `);
      const replacements=[];
      let ok=false;
      try{
        for(const s of shaders){
          const shader=create(gl.getShaderParameter(s,gl.SHADER_TYPE));
          if(!shader)break;
          const code=s===fs?'#define varying in\nout highp vec4 ksFrag;\n#define gl_FragColor ksFrag\n'+
            'uniform highp sampler2DArray ksTiles;\nuniform bool ksUseTiles;\nuniform highp float ksLodBias,ksScreenSpan,ksMinRatio;\n'+frag:
            '#define attribute in\n#define varying out\n'+gl.getShaderSource(s);
          source(shader,'#version 300 es\n#define texture2D texture\n'+code);
          gl.compileShader(shader);
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);break;}
          gl.detachShader(p,s);gl.attachShader(p,shader);
          replacements.push([s,shader]);
        }
        if(replacements.length===2){
          link.call(gl,p);
          ok=gl.getProgramParameter(p,gl.LINK_STATUS);
        }
      }finally{
        for(const [s,shader] of replacements){
          gl.detachShader(p,shader);gl.attachShader(p,s);gl.deleteShader(shader);
        }
      }
      if(!ok){failed++;return nativeLink(p);}
      if(register(p,true))linked++;else failed++;
    }
    function useProgram(p){
      use.call(gl,p);
      sync(p);
    }
    function sync(p){
      const item=programs.get(p);
      if(item && item.revision!==revision){
        gl.uniform1i(item.sampler,unit);
        if(item.enable)gl.uniform1i(item.enable,item.filtered&&filterLevel&&level?1:0);
        if(item.ratio)gl.uniform1f(item.ratio,1/Math.max(1,level));
        if(item.bias)gl.uniform1f(item.bias,mapBias);
        if(item.screen)gl.uniform1f(item.screen,Math.min(2,Math.max(1,1/(Number(window.__KS_OUTPUT_PIXEL_RATIO__)||1)))**2);
        item.revision=revision;
      }
    }
    function reset(){
      array=null;programs=new WeakMap();level=linked=failed=recovered=0;revision++;
    }
    canvas.addEventListener('webglcontextrestored',reset);
    if(split)gl.texImage2D=texImage2D;
    gl.shaderSource=shaderSource;gl.linkProgram=linkProgram;gl.useProgram=useProgram;
    terrain.set(gl,{
      status:()=>({level:linked&&filterLevel?level:0,bias:linked&&filterLevel&&level?mapBias:0,linked,failed,recovered}),
      outputChanged(){
        if(gl.isContextLost())return;
        revision++;
        if(array)sync(gl.getParameter(gl.CURRENT_PROGRAM));
      },
      update(){
        if(!array)return;
        const active=gl.getParameter(gl.ACTIVE_TEXTURE);
        gl.activeTexture(gl.TEXTURE0+unit);
        try{if(gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)===array)configure();else level=0;}
        finally{gl.activeTexture(active);revision++;}
        sync(gl.getParameter(gl.CURRENT_PROGRAM));
      },
      restore(){
        canvas.removeEventListener('webglcontextrestored',reset);
        if(gl.texImage2D===texImage2D)gl.texImage2D=upload;
        // Linked programs still need their two sampler types on different units.
        if(!linked&&!recovered&&gl.useProgram===useProgram)gl.useProgram=use;
        if(gl.shaderSource===shaderSource)gl.shaderSource=originalSource;
        if(gl.linkProgram===linkProgram)gl.linkProgram=link;
        if(array)gl.deleteTexture(array);
        array=null;level=0;revision++;
        sync(gl.getParameter(gl.CURRENT_PROGRAM));
      }
    });
  }
  let casApplied=useCAS;
  function setQuality(profile,smooth,filtering,sharpness,bias=mapBias,casAmount,casEnabled=casApplied){
    const next=qualityLevel(profile,smooth,filtering);
    // On a CAS-capable context the user can turn it off and adjust TAA
    // immediately. Do not mask the slider with the flag from page load.
    const switched=useCAS&&casApplied!==casEnabled;
    if(switched||useCAS&&Number.isFinite(casAmount)&&casAmount!==saved.casStrength){
      casApplied=casEnabled;
      if(Number.isFinite(casAmount))saved.casStrength=casAmount;
      for(const [gl] of liveContexts())spatial.get(gl)?.setAmount(casApplied?(saved.casStrength??35):0);
    }
    if((useFSR||useCAS&&casApplied)&&useSpatial)sharpness=0;
    if(useTAA && Number.isFinite(sharpness) && (switched||saved.taaSharpness!==sharpness)){
      saved.taaSharpness=sharpness;
      for(const [gl] of liveContexts())temporal.get(gl)?.setClarity(sharpness);
    }
    enableAA=smooth===true;
    forceNoAA=['Ultra Low','Low','Performance'].includes(profile);
    const filterChanged=next!==filterLevel;
    if(!filterChanged&&mapBias===validBias(bias))return;
    mapBias=validBias(bias);
    filterLevel=next;
    for(const [gl,{canvas}] of liveContexts()){
      if(canvas.id!=='game')continue;
      terrain.get(gl)?.update();
      if(!filterChanged)continue;
      mipmapHooks.get(gl)?.update(next);
      if(next){try{improveTextureSampling(gl);}catch(_){}}
    }
  }
  const subscribers = new Set();
  let selected = null;
  const seen = { webgl: 0, webgl2: 0, contextLost: 0, restored: 0, lastCanvas: '', notifications: 0, subscriberErrors: 0 };
  let installed = false;

  function publish(canvas, kind, gl, receiver = null) {
    if (!gl || canvas.id !== 'game') return;
    if(!receiver){
      trackGameQueue(gl);
      guardGlow(gl);
      if(kind==='webgl2')streamGameTextures(gl,canvas);
      try{improveTextureSampling(gl);}catch(_){/* Optional GPU extension. */}
      if((useTAA||useSpatial) && kind==='webgl2'){
        releaseTAA??=window.__KS_GAME_RUNTIME__?.on?.('match-view-leave',()=>{
          for(const [ctx] of liveContexts()){
            temporal.get(ctx)?.endMatch();spatial.get(ctx)?.endMatch();writeStates.get(ctx)?.resetQueue();
          }
        });
        if(useSpatial&&!spatial.has(gl)&&(!forceNoAA||useFSR)){
          try{spatial.set(gl,installSpatial(gl,canvas,requestedSamples,false,useCAS,useFSR?saved.fsrSharpness:casApplied?saved.casStrength:0,trackWrites(gl,canvas),fsrRatio));}catch(_){seen.subscriberErrors++;}
        }
        if(useTAA&&!temporal.has(gl)){
          try{temporal.set(gl,installTAA(gl,canvas,(useFSR||useCAS&&casApplied)&&spatial.has(gl)?0:saved.taaSharpness,spatial.get(gl),trackWrites(gl,canvas)));}catch(_){seen.subscriberErrors++;}
        }
      }
      if(kind==='webgl2')try{filterTerrain(gl,canvas);}catch{seen.subscriberErrors++;}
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
          reported: typeof attrs?.antialias === 'boolean' ? attrs.antialias : null,
          preserved: attrs?.preserveDrawingBuffer === true };
      }
    } catch (_) { }
    publish(canvas, kind, gl);
    if (canvas.id !== 'game') trackMenuCanvas(canvas,gl);
    if(canvas.id==='canvas'&&canvas.parentElement?.id==='cont'){
      try{window.__KS_WEBGL_COSMETICS__?.observeInspection?.(gl,canvas);}catch{}
    }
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
  // Kirka draws the world and then clears depth for the first-person pass.
  // After presentation a discardable buffer can turn black on a depth-only
  // update. Retain the colour buffer across gaps on the capped direct path.
  // Resolve the current match limit when the game creates its canvas, since
  // it can change in the lobby. A menu-only limit must not enable retention.
  function retainMatchColour(attrs) {
    if (useSpatial || useTAA || attrs?.antialias !== false || attrs.alpha !== false ||
        attrs.preserveDrawingBuffer || attrs.depth === false) return false;
    const target = window.__KS_FRAME_PACER__?.getStats?.()?.target;
    if (Number.isFinite(target)) return target > 0;
    return saved.fpsMode === 'monitor' || saved.fpsLimit > 0;
  }
  function wrappedGetContext(kind, ...args) {
    const webGL=['webgl','webgl2','experimental-webgl'].includes(kind);
    const gameGL=this.id==='game' && webGL;
    const previewGL=webGL && forceNoAA && this.matches?.('canvas#players-lobby,canvas.leaders-canvas,canvas.player-lobby');
    const requestAA=gameGL && !forceNoAA && enableAA && args[0]?.antialias===false;
    let options=args;
    if((gameGL && forceNoAA) || previewGL)options=[{...(args[0] || {}),antialias:false},...args.slice(1)];
    if(requestAA)options=[{...args[0],antialias:true},...args.slice(1)];
    // Keep hardware edge coverage (including the foreground weapon) when
    // requested. Packed depth can resolve together with the scene colour.
    if((useTAA||useSpatial) && gameGL && kind==='webgl2' && args[0]?.depth!==false)
      options=[{...options[0],antialias:!useSpatial&&enableAA&&!forceNoAA,stencil:true},...options.slice(1)];
    if(gameGL && powerPreference)options=[{...(options[0]||{}),powerPreference},...options.slice(1)];
    let gl;
    if (gameGL && retainMatchColour(options[0])) {
      gl=Reflect.apply(original,this,[kind,{...options[0],preserveDrawingBuffer:true},...options.slice(1)]);
    }
    if (!gl) gl=Reflect.apply(original,this,[kind,...options]);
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
        trackGameQueue(gl);
        window.__KS_NATIVE__?.post?.({type:'game-context-restored'});
      }
    },0);
  }
  document.addEventListener('webglcontextlost',contextLost,true);
  document.addEventListener('webglcontextrestored',contextRestored,true);
  window.__KS_RENDER_OBSERVER__ = Object.freeze({
    setLookMode,setQuality,
    setFSRSharpness(value){
      if(!useFSR||!Number.isFinite(value))return;
      saved.fsrSharpness=value;
      for(const [gl] of liveContexts())spatial.get(gl)?.setAmount(value);
    },
    outputChanged(){for(const [gl] of liveContexts())terrain.get(gl)?.outputChanged();},
    onContext: callback => {
      if (typeof callback !== 'function') return () => {};
      subscribers.add(callback);
      // Replay is crucial when native injection is later than game initialization;
      // replaying never calls getContext or creates additional GPU contexts.
      for (const [gl, info] of liveContexts()) publish(info.canvas, info.kind, gl, callback);
      return () => subscribers.delete(callback);
    },
    getGameBufferWidth: () => {
      const gl=selected?.gl.deref();
      return gl?.canvas.id==='game' && gl.canvas.isConnected ? gl.drawingBufferWidth : 0;
    },
    getGameBufferHeight: () => {
      const gl=selected?.gl.deref();
      return gl?.canvas.id==='game' && gl.canvas.isConnected ? gl.drawingBufferHeight : 0;
    },
    getStats: () => {
      const gl=selected?.gl.deref();
      return gl ? {
        antialiasRequested: spatial.has(gl)?!!requestedSamples:selected.asked,
        antialiasReported: spatial.has(gl)?!!spatial.get(gl).status().samples:selected.reported,
        preserveDrawingBuffer: selected.preserved,
        spatialAA: spatial.get(gl)?.status(),
        temporalAA: temporal.get(gl)?.status() ?? {active:false},
        mapFilter: terrain.get(gl)?.status() ?? {level:0},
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
      releaseTAA?.();
      document.removeEventListener('webglcontextlost',contextLost,true);
      document.removeEventListener('webglcontextrestored',contextRestored,true);
      if (proto.getContext === wrappedGetContext) proto.getContext = original;
      for(const [gl] of liveContexts()){
        terrain.get(gl)?.restore();
        temporal.get(gl)?.restore();
        spatial.get(gl)?.restore();
        writeStates.get(gl)?.restore();
        mipmapHooks.get(gl)?.restore();
        uploadHooks.get(gl)?.();
        glowHooks.get(gl)?.();
      }
      subscribers.clear();
      known.clear();selected=null;
    }
  });
  window.dispatchEvent(new Event('ks-render-observer-ready'));
})();
