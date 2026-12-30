/* Optional temporal antialiasing for the WebGL 2 world pass.
   Installed before combat/Workshop observers. Keep GPU history local to the
   context and never read game pixels back to the CPU. */
(() => {
  'use strict';
  if(location.protocol!=='https:' || !['kirka.io','www.kirka.io'].includes(location.hostname) ||
     window.__KS_RENDER_OBSERVER__)return;

  // One fullscreen triangle. Invert just at the three vertices. History is
  // resolved on a stable grid, so only the depth lookups need jitter offsets.
  const vertex=`#version 300 es
    uniform mat4 currentProjection, currentTile, lastProjection, lastTile;
    uniform bool useHistory;
    flat out mat4 toLast;
    void main(){
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(p*2.0-1.0,0.0,1.0);
      toLast=useHistory?lastProjection*lastTile*inverse(currentProjection*currentTile):mat4(1.0);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    precision highp sampler2D;
    flat in mat4 toLast;
    uniform sampler2D scene, history, depthNow, depthLast;
    uniform vec2 pixel, shift, previousShift;
    uniform bool useHistory, needDepth, lastDepth;
    out vec4 resolved;
    float luminance(vec3 c){return dot(c,vec3(0.25,0.65,0.10));}
    void main(){
      vec2 uv=gl_FragCoord.xy*pixel;
      vec4 c=texture(scene,uv);
      vec3 a=texture(scene,uv-vec2(pixel.x,0.)).rgb;
      vec3 b=texture(scene,uv+vec2(pixel.x,0.)).rgb;
      vec3 d=texture(scene,uv-vec2(0.,pixel.y)).rgb;
      vec3 e=texture(scene,uv+vec2(0.,pixel.y)).rgb;
      vec3 lo=min(c.rgb,min(min(a,b),min(d,e)));
      vec3 hi=max(c.rgb,max(max(a,b),max(d,e)));
      // The final clamp collapses to c on a uniform neighbourhood.
      // Avoid history and depth fetches there, including during camera turns.
      if(all(equal(lo,hi))){resolved=c;return;}
      float fine=luminance(min(abs(a-c.rgb),abs(b-c.rgb))+min(abs(d-c.rgb),abs(e-c.rgb)));
      vec3 prior=c.rgb;
      float weight=0.0,fast=0.0;
      if(useHistory){
        // With a fixed camera centre the projected screen position is
        // independent of depth, including pure camera rotation.
        float z=needDepth?textureLod(depthNow,uv,0.0).r:0.5;
        vec4 old=toLast*vec4((uv-shift)*2.0-1.0,z*2.0-1.0,1.0);
        vec3 q=0.5+0.5*old.xyz/max(old.w,0.000001);
        if(old.w>0.0 && all(greaterThanEqual(q,vec3(0.0))) && all(lessThanEqual(q,vec3(1.0)))){
          vec2 oldUV=q.xy+shift;
          float speed=length((oldUV-uv)/pixel);
          float dz=lastDepth?abs(textureLod(depthLast,q.xy+previousShift,0.0).r-q.z):0.;
          float threshold=max(0.000002,0.045*(1.0-q.z));
          float reject=smoothstep(threshold,threshold*3.0,dz);
          prior=clamp(textureLod(history,oldUV,0.0).rgb,lo,hi);
          // A moving subject can uncover the background even with a
          // stationary camera. Also catch colour changes at equal depth
          // without rejecting ordinary subpixel brightness variation.
          vec3 delta=prior-c.rgb;
          vec3 chroma=abs(delta-vec3(luminance(delta)));
          float reactive=smoothstep(0.10,0.44,max(chroma.r,max(chroma.g,chroma.b)));
          weight=mix(0.89,0.60,smoothstep(0.0,10.0,speed));
          if(!lastDepth)reactive=max(reactive,smoothstep(0.35,0.80,abs(luminance(delta))));
          weight*=1.0-max(reject,reactive);
          // A fast turn moves the same visible surface many pixels. Keep
          // its reprojected subpixel detail, but avoid trailing silhouettes.
          // Depth, chroma and visibility rejection above still take priority.
          fast=smoothstep(16.0,56.0,speed);
          weight*=1.0-0.15*fast;
        }
      }
      // Spatial coverage is also needed during cuts, disocclusion and fast
      // turns. Smooth stair steps along the edge without washing out flats.
      vec3 mean=(a+b+d+e)*0.25;
      float span=luminance(hi-lo);
      vec2 grad=abs(vec2(luminance(b-a),luminance(e-d)));
      float corner=min(grad.x,grad.y)/max(0.001,max(grad.x,grad.y));
      float edge=smoothstep(0.025,0.15,span);
      vec2 k=shift/pixel;
      vec3 across=abs(k.x)*((k.x<0.0?a:b)-c.rgb)+abs(k.y)*((k.y<0.0?d:e)-c.rgb);
      vec3 fresh=c.rgb+across*clamp(0.10+fine+0.60*(1.0-weight),0.10,0.85);
      float coverage=edge*clamp(0.10+0.48*corner+0.35*fine,0.0,0.65);
      fresh=mix(fresh,mean,coverage*(1.0-weight));
      vec3 base=mix(clamp(fresh,lo,hi),prior,weight);
      // Compensate for reprojection blur on isolated edges only. Keep the
      // neighbourhood bounds and never boost alternating subpixel lines.
      float contrast=0.18*fast*(1.0-smoothstep(0.015,0.22,fine));
      resolved=vec4(clamp(base+contrast*(base-mean),lo,hi),c.a);
    }`;
  // Sharpen the stable result for display only. The temporal history stays
  // unsharpened, so even 100% cannot accumulate over successive frames.
  const detail=`#version 300 es
    precision highp float;
    uniform highp sampler2D image;
    uniform vec2 pixel;
    uniform float clarity, radius;
    uniform bool halfGrid;
    out vec4 result;
    void main(){
      vec2 uv=gl_FragCoord.xy*pixel;
      // When rendering exactly twice the display dimensions, each
      // output pixel covers an aligned 2x2 quad of original scene samples.
      if(halfGrid)uv=(floor(gl_FragCoord.xy*0.5)+0.5)*pixel*2.;
      vec2 r=radius*pixel;
      vec4 c=texture(image,uv);
      if(clarity<=0.){result=c;return;}
      vec3 a=texture(image,uv-vec2(r.x,0.)).rgb;
      vec3 b=texture(image,uv+vec2(r.x,0.)).rgb;
      vec3 d=texture(image,uv-vec2(0.,r.y)).rgb;
      vec3 e=texture(image,uv+vec2(0.,r.y)).rgb;
      vec3 lo=min(c.rgb,min(min(a,b),min(d,e)));
      vec3 hi=max(c.rgb,max(max(a,b),max(d,e)));
      vec3 high=c.rgb-(a+b+d+e)*0.25;
      float span=max(hi.r-lo.r,max(hi.g-lo.g,hi.b-lo.b));
      float gain=1.95*(1.0-0.85*smoothstep(0.28,0.85,span));
      vec3 limit=min(vec3(0.095),0.44*(hi-lo));
      vec3 delta=clamp(high*gain,-limit,limit);
      result=vec4(clamp(c.rgb+clarity*delta,0.,1.),c.a);
    }`;
  // Eight centred subpixel samples, in units of 1/16 of a pixel.
  const offsets=[[-7,1],[1,-3],[-1,7],[5,-7],[-5,-5],[7,3],[-3,-1],[3,5]];
  const maxPixels=4096*4096; // Match the supersampling budget in game-resolution.cjs.

  function compactGrid(w,h){
    const ratio=window.__KS_OUTPUT_PIXEL_RATIO__;
    return (w&1)===0&&(h&1)===0&&ratio>0&&Math.abs(ratio-0.5)<0.0001;
  }
  function makeResolve(gl,w,h){
    const compact=compactGrid(w,h),rw=compact?w/2:w,rh=compact?h/2:h;
    const undo=[];
    function own(type){
      const o=gl['create'+type]();
      if(!o)throw Error('GPU allocation failed');
      undo.push(()=>gl['delete'+type](o));
      return o;
    }
    function dispose(){while(undo.length)undo.pop()();}
    const T=gl.TEXTURE_2D, F=gl.DRAW_FRAMEBUFFER;
    const texture=gl.getParameter(gl.TEXTURE_BINDING_2D);
    const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    try{
      function compile(fs){
        const program=own('Program');
        for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fs]]){
          const s=gl.createShader(type);
          if(!s)throw Error('Shader allocation failed');
          gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(program,s);gl.deleteShader(s);
        }
        gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
        return program;
      }
      const program=compile(fragment);
      const uniforms={};
      const inputs=['scene','history','depthNow','depthLast'];
      for(const key of [...inputs,'currentProjection','currentTile','lastProjection','lastTile','pixel','shift','previousShift','useHistory','needDepth','lastDepth'])
        uniforms[key]=gl.getUniformLocation(program,key);
      const vao=own('VertexArray');
      // WebGL multisample resolves require matching colour formats. An
      // opaque game canvas exposes RGB8, even on an RGBA swap chain.
      const colour=gl.getContextAttributes().alpha?gl.RGBA8:gl.RGB8;
      const textures=inputs.map((_,i)=>{
        const tex=own('Texture'),filter=i===1||(i===0&&compact)?gl.LINEAR:gl.NEAREST;
        gl.bindTexture(T,tex);
        gl.texStorage2D(T,1,i<2?colour:gl.DEPTH24_STENCIL8,i===1?rw:w,i===1?rh:h);
        gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,filter);
        gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,filter);
        gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        return tex;
      });
      const buffers=[2,3].map(i=>{
        const fb=own('Framebuffer');
        gl.bindFramebuffer(F,fb);
        gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,textures[0],0);
        gl.framebufferTexture2D(F,gl.DEPTH_STENCIL_ATTACHMENT,T,textures[i],0);
        if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete TAA buffer');
        return fb;
      });
      let history=own('Framebuffer');
      gl.bindFramebuffer(F,history);
      gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,textures[1],0);
      if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete TAA history');
      let next=null,filter=null,detailUnavailable=false;
      function initDetail(){
        const p=compile(detail);
        const tex=own('Texture'),fb=own('Framebuffer');
        gl.bindTexture(T,tex);
        gl.texStorage2D(T,1,colour,rw,rh);
        gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(F,fb);
        gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,tex,0);
        if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete sharpening buffer');
        gl.useProgram(p);
        gl.uniform1i(gl.getUniformLocation(p,'image'),0);
        gl.uniform1i(gl.getUniformLocation(p,'halfGrid'),compact?1:0);
        gl.uniform2f(gl.getUniformLocation(p,'pixel'),1/w,1/h);
        next={tex,fb};
        filter={p,gain:gl.getUniformLocation(p,'clarity'),radius:gl.getUniformLocation(p,'radius')};
      }
      const flags=[gl.BLEND,gl.CULL_FACE,gl.DEPTH_TEST,gl.STENCIL_TEST,gl.DITHER];
      const wasEnabled=[],bound=[],samplers=[];
      let parity=0,configured=false,depthBound=false,previousDepth=false,depthCopies=0;
      let lastCopy=-Infinity,depthReuses=0;
      const depthPose=new Float32Array(16);
      function reusable(now){
        // Only reuse a recent depth estimate at very high frame rates and
        // double render scale. Never cache colour or skip a TAA frame.
        if(!compact||now.time-lastCopy>=4)return false;
        const m=now.m;
        for(let i=0;i<15;i++){
          if(Math.abs(m[i]-depthPose[i])>(i>=12?0.035:0.002))return false;
        }
        return true;
      }
      function run(now,prev,blend,clarity){
        if(detailUnavailable)clarity=0;
        const needDepth=blend&&now.moved;
        const copyDepth=needDepth&&!reusable(now);
        const displayPass=compact||clarity>0;
        if(!blend)lastCopy=-Infinity;
        if(copyDepth){
          depthCopies++;
          depthPose.set(now.m);
          lastCopy=now.time;
        }else if(needDepth)depthReuses++;
        // Resolve colour and the packed D24S8 depth attachment together.
        // Capture *before* its depth-only clear, never after the weapon pass.
        gl.bindFramebuffer(F,buffers[parity]);
        try{
          gl.blitFramebuffer(0,0,w,h,0,0,w,h,copyDepth?gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT:gl.COLOR_BUFFER_BIT,gl.NEAREST);
        }finally{gl.bindFramebuffer(F,null);}
        {
          const savedProgram=gl.getParameter(gl.CURRENT_PROGRAM);
          const savedVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
          const active=gl.getParameter(gl.ACTIVE_TEXTURE);
          const write=gl.ksWrites.mask;
          let used=0,viewportChanged=false;
          for(let i=0;i<flags.length;i++){
            wasEnabled[i]=gl.isEnabled(flags[i]);
            if(wasEnabled[i])gl.disable(flags[i]);
          }
          try{
            if(write)gl.ksWrites.write(true,true,true,true);
            gl.useProgram(program);
            gl.bindVertexArray(vao);
            // Rotation alone projects without depth. Point the two inactive
            // samplers at the complete scene texture and leave the game's
            // texture/sampler bindings on units 2 and 3 untouched.
            const units=needDepth?4:2;
            for(let i=0;i<units;i++){
              gl.activeTexture(gl.TEXTURE0+i);
              bound[i]=gl.getParameter(gl.TEXTURE_BINDING_2D);
              samplers[i]=gl.getParameter(gl.SAMPLER_BINDING);
              used++;
              if(samplers[i])gl.bindSampler(i,null);
              gl.bindTexture(T,textures[i===2&&!copyDepth?3:i]);
            }
            if(!configured){
              gl.uniform1i(uniforms.scene,0);
              gl.uniform1i(uniforms.history,1);
              gl.uniform2f(uniforms.pixel,1/rw,1/rh);
              configured=true;
            }
            if(depthBound!==needDepth){
              gl.uniform1i(uniforms.depthNow,needDepth?2:0);
              gl.uniform1i(uniforms.depthLast,needDepth?3:0);
              depthBound=needDepth;
            }
            gl.uniform1i(uniforms.useHistory,blend?1:0);
            gl.uniform1i(uniforms.needDepth,needDepth?1:0);
            gl.uniform1i(uniforms.lastDepth,copyDepth&&previousDepth?1:0);
            previousDepth=copyDepth;
            if(blend){
              gl.uniformMatrix4fv(uniforms.currentProjection,false,now.p);
              gl.uniformMatrix4fv(uniforms.currentTile,false,now.m);
              gl.uniformMatrix4fv(uniforms.lastProjection,false,prev.p);
              gl.uniformMatrix4fv(uniforms.lastTile,false,prev.m);
            }
            gl.uniform2f(uniforms.shift,now.x,now.y);
            gl.uniform2f(uniforms.previousShift,prev.x,prev.y);
            if(displayPass){
              // Alternate history targets instead of reading back another
              // multisampled frame. A compact history must also be expanded
              // for the foreground pass when sharpening is off.
              if(!filter){
                const keep=undo.length;
                try{initDetail();}
                catch{
                  // A large render target may leave too little VRAM for an
                  // extra colour buffer. Keep TAA running at zero sharpening.
                  while(undo.length>keep)undo.pop()();
                  next=filter=null;
                  if(compact)throw Error('Insufficient memory for display-size history');
                  detailUnavailable=true;clarity=0;
                  gl.bindFramebuffer(F,null);
                }finally{gl.bindTexture(T,textures[units-1]);gl.useProgram(program);}
              }
              if(next)gl.bindFramebuffer(F,next.fb);
              if(compact){gl.viewport(0,0,rw,rh);viewportChanged=true;}
            }
            gl.drawArrays(gl.TRIANGLES,0,3);
            if(displayPass&&next){
              if(viewportChanged){gl.viewport(0,0,w,h);viewportChanged=false;}
              gl.bindFramebuffer(F,null);
              gl.useProgram(filter.p);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(T,next.tex);
              gl.uniform1f(filter.gain,clarity);
              const scale=Number(window.__KS_OUTPUT_PIXEL_RATIO__)||1;
              gl.uniform1f(filter.radius,Math.max(1,Math.min(2,1/scale)));
              gl.drawArrays(gl.TRIANGLES,0,3);
              const oldTex=textures[1],oldFB=history;
              textures[1]=next.tex;history=next.fb;
              next.tex=oldTex;next.fb=oldFB;
            }
          }finally{
            if(viewportChanged)gl.viewport(0,0,w,h);
            gl.bindFramebuffer(F,null);
            for(let i=0;i<used;i++){
              gl.activeTexture(gl.TEXTURE0+i);
              gl.bindTexture(T,bound[i]);
              if(samplers[i])gl.bindSampler(i,samplers[i]);
              bound[i]=samplers[i]=null;
            }
            gl.activeTexture(active);
            gl.bindVertexArray(savedVAO);
            gl.useProgram(savedProgram);
            if(write)gl.ksWrites.write(...write);
            for(let i=0;i<flags.length;i++)if(wasEnabled[i])gl.enable(flags[i]);
          }
        }
        if(!compact&&!clarity){
          gl.bindFramebuffer(F,history);
          try{gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);}
          finally{gl.bindFramebuffer(F,null);}
        }
        if(copyDepth){
          parity^=1;
          const old=textures[2];textures[2]=textures[3];textures[3]=old;
        }
      }
      return {run,dispose,w,h,compact,rw,rh,get depthCopies(){return depthCopies;},get depthReuses(){return depthReuses;},get detailUnavailable(){return detailUnavailable;}};
    }catch(error){dispose();throw error;}
    finally{gl.bindTexture(T,texture);gl.bindFramebuffer(F,target);}
  }

  // Kirka renames its uniforms between releases. Identify the projection by
  // its mathematical role and take camera motion from a static map tile.
  // Never rely on a weapon, player or sky transform for reprojection.
  function inspect(gl,program){
    for(const shader of gl.getAttachedShaders(program)||[]){
      if(gl.getShaderParameter(shader,gl.SHADER_TYPE)!==gl.VERTEX_SHADER)continue;
      const source=gl.getShaderSource(shader)||'';
      const role=source.match(/\bgl_Position\s*=\s*(\w+)\s*\*\s*(?:(\w+)\s*\*\s*vec4\s*\()?/);
      if(!role)return null;
      const names=[...source.matchAll(/\buniform\s+(?:(?:lowp|mediump|highp)\s+)?mat4\s+(\w+)/g)].map(m=>m[1]);
      if(!names.includes(role[1]))return null;
      // The match vertex shader, unlike the editor, stores the model-view
      // product in a local. Only accept that path for the block atlas.
      let model=role[2];
      if(names.length===2&&!model){
        const mv=source.match(/\bgl_Position\s*=\s*\w+\s*\*\s*(\w+)\s*;/)?.[1];
        const product=mv&&[...source.slice(0,role.index).matchAll(/\b(\w+)\s*=\s*(\w+)\s*\*\s*\1\s*;/g)]
          .find(m=>m[1]===mv&&names.includes(m[2]));
        if(product&&(gl.getAttachedShaders(program)||[]).some(s=>{
          if(gl.getShaderParameter(s,gl.SHADER_TYPE)!==gl.FRAGMENT_SHADER)return false;
          const fs=gl.getShaderSource(s)||'';
          return fs.includes('0.0625')&&fs.includes('texColor')&&fs.includes('fract(');
        }))model=product[2];
      }
      const terrain=names.length===2 && names.includes(model) && role[1]!==model;
      return {projection:role[1],model:terrain?model:null,location:null,ready:false,
        p:new Float32Array(16),m:terrain?new Float32Array(16):null,valid:false,shifted:false};
    }
    return null;
  }
  function frame(){return {p:new Float32Array(16),m:new Float32Array(16),vao:null,time:0,moved:false,x:0,y:0};}
  function compatible(a,b){
    if(a.vao!==b.vao || a.time-b.time>100 || Math.abs(a.p[5]-b.p[5])>0.015)return false;
    // Rigid tile-local camera positions (-R^T t) stay close while walking.
    // Reject a teleport, a cut or a reassigned chunk, even with a reused VAO.
    let distance=0,dot=0;
    for(let i=0;i<12;i+=4){
      const x=a.m,y=b.m;
      const d=(x[i]*x[12]+x[i+1]*x[13]+x[i+2]*x[14])-(y[i]*y[12]+y[i+1]*y[13]+y[i+2]*y[14]);
      distance+=d*d;
      dot+=x[i]*y[i]+x[i+1]*y[i+1]+x[i+2]*y[i+2];
    }
    a.moved=distance>1e-10;
    return distance<4 && dot>2.9;
  }
  window.__KS_INSTALL_TAA__=function install(context,canvas,sharpness,spatialTarget,writes){
    const input=spatialTarget?.inputSize||(size=>size);
    const mainTarget=fb=>!fb||!!spatialTarget?.isScene(fb);
    // Use the GL entry points observed before the game's other render hooks.
    // Internal fullscreen draws must never look like game geometry to them.
    const gl=Object.create(context);
    gl.ksWrites=writes;
    for(const key in WebGL2RenderingContext.prototype)
      if(typeof context[key]==='function')gl[key]=context[key].bind(context);
    const hooks=[];
    let programs,locations,program=null,world=false,previous=frame(),current=frame();
    let buffer=null,valid=false,phase=0,active=false,frames=0,resets=0,reason='',stopped=false;
    let spatial=0,boundVAO=null,clarity=0.25,feedbackActive=false;
    function setClarity(value){if(Number.isFinite(value))clarity=Math.min(100,Math.max(0,value))/100;}
    setClarity(sharpness);
    const shifted=new Float32Array(16);
    function reset(){
      world=valid=active=false;
      feedbackActive=!!gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE);
      program=null;phase=0;buffer=null;boundVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      programs=new WeakMap();locations=new WeakMap();
      previous.vao=current.vao=null;
      const attrs=gl.getContextAttributes();
      reason=attrs?.depth&&attrs.stencil&&gl.getParameter(gl.DEPTH_BITS)===24&&
        gl.getParameter(gl.STENCIL_BITS)===8?'':'unsupported';
    }
    function lost(){world=valid=active=false;buffer=null;reason='lost';}
    function invalidate(){valid=active=false;resets++;}
    function endMatch(){
      world=false;invalidate();
      previous.vao=current.vao=null;
      buffer?.dispose();buffer=null;
    }
    function hook(key,fn){
      const original=context[key];
      context[key]=fn;
      hooks.push(()=>{if(context[key]===fn)context[key]=original;});
    }
    function project(meta){
      if(!meta?.ready)return;
      const jitter=world&&valid;
      if(jitter){
        shifted.set(meta.p);
        shifted[8]-=2*current.x;
        shifted[9]-=2*current.y;
      }
      gl.uniformMatrix4fv(meta.location,false,jitter?shifted:meta.p);
      meta.shifted=jitter;
    }
    function start(){
      if(world)invalidate();
      world=true;
      const w=input(context.drawingBufferWidth),h=input(context.drawingBufferHeight);
      current.vao=null;
      current.time=performance.now();
      if(!w||!h||w*h>maxPixels || document.hidden ||
         (window.__KS_GAME_RUNTIME__ && window.__KS_GAME_RUNTIME__.scene!=='match')){
        world=false;invalidate();return;
      }
      if(buffer && (buffer.w!==w||buffer.h!==h||buffer.compact!==compactGrid(w,h))){
        buffer.dispose();buffer=null;invalidate();
      }
      if(valid && current.time-previous.time>100)invalidate();
      const sample=offsets[phase];
      current.x=valid?sample[0]/(16*w):0;
      current.y=valid?sample[1]/(16*h):0;
      if(valid)project(program);
    }
    function finish(){
      world=false;
      if(program?.shifted)project(program);
      const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      if(context.drawingBufferWidth===0||context.drawingBufferHeight===0 ||
         !mainTarget(read)||gl.getParameter(gl.READ_BUFFER)!==(read?gl.COLOR_ATTACHMENT0:gl.BACK)||
         gl.isEnabled(gl.SCISSOR_TEST)||gl.isEnabled(gl.RASTERIZER_DISCARD)||
         feedbackActive){
        invalidate();return;
      }
      const w=input(context.drawingBufferWidth),h=input(context.drawingBufferHeight);
      const v=gl.getParameter(gl.VIEWPORT);
      if(v[0]||v[1]||v[2]!==w||v[3]!==h||w*h>maxPixels){invalidate();return;}
      if(buffer&&(buffer.w!==w||buffer.h!==h)){buffer.dispose();buffer=null;invalidate();return;}
      if(!read)writes.beginFrame(w,h);
      buffer??=makeResolve(gl,w,h);
      const blend=valid&&!!current.vao&&compatible(current,previous);
      buffer.run(current,previous,blend,clarity);
      // At 2:1, submit the large world resolve before the foreground and
      // final spatial passes. Flush queues work without waiting for a fence.
      if(buffer.compact&&read&&spatialTarget)gl.flush();
      if(blend)frames++;else{spatial++;resets++;}
      valid=!!current.vao;active=blend;
      phase=(phase+1)%offsets.length;
      const swap=previous;previous=current;current=swap;
    }
    function fail(){
      world=false;invalidate();reason='unavailable';
      if(program?.shifted)project(program);
      buffer?.dispose();buffer=null;
    }
    reset();
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',reset);
    // ANGLE synchronizes with the GPU on TRANSFORM_FEEDBACK_ACTIVE. Track
    // this rare state change at its source, never in the per-frame resolve.
    for(const key of ['beginTransformFeedback','endTransformFeedback']){
      hook(key,function(){
        const out=Reflect.apply(gl[key],context,arguments);
        feedbackActive=!!gl.getParameter(gl.TRANSFORM_FEEDBACK_ACTIVE);
        return out;
      });
    }
    hook('linkProgram',function(p){
      const out=gl.linkProgram(p);
      if(!stopped&&!reason){
        try{programs.set(p,inspect(gl,p));}catch{programs.delete(p);}
      }
      return out;
    });
    hook('getUniformLocation',function(p,name){
      const u=gl.getUniformLocation(p,name),meta=programs.get(p);
      if(!stopped&&u&&meta&&(name===meta.projection||name===meta.model))
        locations.set(u,{meta,projection:name===meta.projection});
      return u;
    });
    hook('useProgram',function(p){
      gl.useProgram(p);
      if(stopped)return;
      program=programs.get(p);
      if(program?.shifted || (world&&valid))project(program);
    });
    hook('uniformMatrix4fv',function(u,transpose,data,offset=0,length=0){
      const loc=locations.get(u);
      if(!stopped&&program&&loc?.meta===program&&!transpose&&data&&(length||data.length-offset)===16){
        const dst=loc.projection?program.p:program.m;
        for(let i=0;i<16;i++)dst[i]=data[i+offset];
        if(loc.projection){
          program.ready=dst[11]===-1&&dst[15]===0&&dst[0]>0&&dst[5]>0&&dst[14]<0&&dst.every(Number.isFinite);
          program.location=u;program.shifted=false;
          if(world&&valid&&program.ready)return project(program);
        }else program.valid=dst[15]===1&&dst.every(Number.isFinite);
      }
      return Reflect.apply(gl.uniformMatrix4fv,context,arguments);
    });
    hook('bindVertexArray',function(vao){
      boundVAO=vao;
      return gl.bindVertexArray(vao);
    });
    for(const name of ['drawElements','drawArrays']){
      hook(name,function(mode){
        // Prefer the same visible tile across frames, even if draw order changes.
        if(!stopped&&world&&mode===gl.TRIANGLES&&program?.ready&&program.valid&&boundVAO&&
           (!current.vao||(current.vao!==previous.vao&&boundVAO===previous.vao))){
          const m=program.m;
          if(Math.abs(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]-1)<0.001){
            current.vao=boundVAO;
            current.p.set(program.p);current.m.set(m);
          }
        }
        return Reflect.apply(gl[name],context,arguments);
      });
    }
    hook('bindFramebuffer',function(target,fb){
      if(world && target!==gl.READ_FRAMEBUFFER && fb){
        world=false;invalidate();
        if(program?.shifted)project(program);
      }
      return gl.bindFramebuffer(target,fb);
    });
    hook('clear',function(mask){
      if(!stopped&&!reason&&mainTarget(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING))){
        try{
          if(mask&gl.COLOR_BUFFER_BIT)start();
          else if(world&&mask===gl.DEPTH_BUFFER_BIT){
            spatialTarget?.internalPass?.(true);
            try{finish();}finally{spatialTarget?.internalPass?.(false);}
          }
        }catch{fail();}
      }
      return gl.clear(mask);
    });
    return {
      status:()=>({active,frames,spatial,resets,reason,historyWidth:buffer?.rw,historyHeight:buffer?.rh,depthCopies:buffer?.depthCopies,depthReuses:buffer?.depthReuses,clarity:buffer?.detailUnavailable?0:clarity}),endMatch,setClarity,
      restore(){
        stopped=true;world=false;active=valid=false;
        if(program?.shifted)project(program);
        canvas.removeEventListener('webglcontextlost',lost);
        canvas.removeEventListener('webglcontextrestored',reset);
        for(const undo of hooks)undo();
        buffer?.dispose();buffer=null;
      }
    };
  };
})();
