/* WebGL 2 match target and final colour processing. The game draws its
   world and first-person pass into one target. No GPU readback or extra
   animation loop. The UI lives outside this canvas. */
(()=>{
  'use strict';
  if(window.__KS_RENDER_OBSERVER__)return;
  const smaa=window.__KS_SMAA__;
  delete window.__KS_SMAA__;
  const vertex=`#version 300 es
    void main(){
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(p*2.0-1.0,0.0,1.0);
    }`;
  const head=`#version 300 es
    precision highp float;
    precision highp int;
    uniform sampler2D image0,image1,image2;
    uniform vec4 metrics;
    uniform float strength;
    out vec4 result;
  `;
  // Contrast-adaptive negative lobes. Limit the gain using both the dark
  // and light headroom and the local cross and diagonal extrema.
  const cas=`
    void main(){
      vec2 uv=gl_FragCoord.xy*metrics.xy;
      vec4 c=texture(image0,uv);
      vec3 l=textureOffset(image0,uv,ivec2(-1,0)).rgb;
      vec3 r=textureOffset(image0,uv,ivec2(1,0)).rgb;
      vec3 b=textureOffset(image0,uv,ivec2(0,-1)).rgb;
      vec3 t=textureOffset(image0,uv,ivec2(0,1)).rgb;
      vec3 a=textureOffset(image0,uv,ivec2(-1,-1)).rgb;
      vec3 d=textureOffset(image0,uv,ivec2(-1,1)).rgb;
      vec3 e=textureOffset(image0,uv,ivec2(1,-1)).rgb;
      vec3 f=textureOffset(image0,uv,ivec2(1,1)).rgb;
      vec3 mn=min(c.rgb,min(min(l,r),min(t,b)));
      vec3 mx=max(c.rgb,max(max(l,r),max(t,b)));
      mn+=min(mn,min(min(a,d),min(e,f)));
      mx+=max(mx,max(max(a,d),max(e,f)));
      vec3 room=clamp(min(mn,2.0-mx)/max(mx,vec3(0.0001)),0.0,1.0);
      vec3 w=-sqrt(room)*strength/(8.0-3.0*strength);
      result=vec4(clamp((c.rgb+w*(l+r+b+t))/(1.0+4.0*w),0.,1.),c.a);
    }`;
  // AMD FidelityFX FSR 1, adapted to WebGL 2 from ffx_fsr1.h.
  // Copyright (c) 2021 Advanced Micro Devices, Inc. MIT, see THIRD_PARTY_NOTICES.md.
  const fetchPixel=`
    vec4 pixel(ivec2 p){
      return texelFetch(image0,clamp(p,ivec2(0),textureSize(image0,0)-1),0);
    }
  `;
  const easu=fetchPixel+`
    float lum(vec4 c){return c.g+0.5*(c.r+c.b);}
    void edge(inout vec2 dir,inout float len,float w,float t,float l,float c,float r,float b){
      vec2 slope=vec2(r-l,b-t);
      vec2 span=max(abs(vec2(r,b)-c),abs(vec2(l,t)-c));
      vec2 rate=min(abs(slope)/max(span,vec2(0.00001)),vec2(1.));
      dir+=w*slope;
      len+=w*dot(rate,rate);
    }
    void tap(inout vec4 total,vec2 delta,vec2 dir,vec2 scale,float lob,vec4 color){
      vec2 axis=vec2(dot(delta,dir),dot(delta,vec2(-dir.y,dir.x)))*scale;
      float d=min(dot(axis,axis),1./lob);
      float a=lob*d-1.,b=.4*d-1.;
      total+=vec4(color.rgb,1.)*((1.5625*b*b-.5625)*a*a);
    }
    void main(){
      vec2 pos=gl_FragCoord.xy*metrics.xy*vec2(textureSize(image0,0))-.5;
      ivec2 p=ivec2(floor(pos));
      vec2 sub=fract(pos),rev=1.-sub;
      vec4 b=pixel(p+ivec2(0,-1)),c=pixel(p+ivec2(1,-1));
      vec4 e=pixel(p+ivec2(-1,0)),f=pixel(p),g=pixel(p+ivec2(1,0)),h=pixel(p+ivec2(2,0));
      vec4 i=pixel(p+ivec2(-1,1)),j=pixel(p+ivec2(0,1)),k=pixel(p+ivec2(1,1)),l=pixel(p+ivec2(2,1));
      vec4 n=pixel(p+ivec2(0,2)),o=pixel(p+ivec2(1,2));
      vec4 base=mix(mix(f,g,sub.x),mix(j,k,sub.x),sub.y);
      vec3 lo=min(min(f,g),min(j,k)).rgb,hi=max(max(f,g),max(j,k)).rgb;
      if(all(lessThan(hi-lo,vec3(.0039)))){result=base;return;}
      vec2 dir=vec2(0.);
      float len=0.;
      edge(dir,len,rev.x*rev.y,lum(b),lum(e),lum(f),lum(g),lum(j));
      edge(dir,len,sub.x*rev.y,lum(c),lum(f),lum(g),lum(h),lum(k));
      edge(dir,len,rev.x*sub.y,lum(f),lum(i),lum(j),lum(k),lum(n));
      edge(dir,len,sub.x*sub.y,lum(g),lum(j),lum(k),lum(l),lum(o));
      dir=dot(dir,dir)<1./32768.?vec2(1.,0.):normalize(dir);
      len=.25*len*len;
      float stretch=1./max(abs(dir.x),abs(dir.y));
      vec2 scale=vec2(mix(1.,stretch,len),1.-.5*len);
      float lob=.5-.29*len;
      vec4 total=vec4(0.);
      tap(total,vec2(0,-1)-sub,dir,scale,lob,b);
      tap(total,vec2(1,-1)-sub,dir,scale,lob,c);
      tap(total,vec2(-1,0)-sub,dir,scale,lob,e);
      tap(total,vec2(0,0)-sub,dir,scale,lob,f);
      tap(total,vec2(1,0)-sub,dir,scale,lob,g);
      tap(total,vec2(2,0)-sub,dir,scale,lob,h);
      tap(total,vec2(-1,1)-sub,dir,scale,lob,i);
      tap(total,vec2(0,1)-sub,dir,scale,lob,j);
      tap(total,vec2(1,1)-sub,dir,scale,lob,k);
      tap(total,vec2(2,1)-sub,dir,scale,lob,l);
      tap(total,vec2(0,2)-sub,dir,scale,lob,n);
      tap(total,vec2(1,2)-sub,dir,scale,lob,o);
      vec3 color=clamp(total.rgb/max(total.a,.0001),lo,hi);
      // Reconstruct the four neighbours directly from the same 12 EASU
      // samples. RCAS-style contrast limits keep the detail gain bounded
      // without a second full-resolution texture and fullscreen pass.
      vec3 up=mix(mix(b,c,sub.x),mix(f,g,sub.x),sub.y).rgb;
      vec3 down=mix(mix(j,k,sub.x),mix(n,o,sub.x),sub.y).rgb;
      vec3 left=mix(mix(e,f,sub.x),mix(i,j,sub.x),sub.y).rgb;
      vec3 right=mix(mix(g,h,sub.x),mix(k,l,sub.x),sub.y).rgb;
      vec3 mn=min(min(left,right),min(up,down)),mx=max(max(left,right),max(up,down));
      vec3 limit=max(-mn/max(4.*mx,vec3(.0001)),(1.-mx)/min(4.*mn-4.,vec3(-.0001)));
      float w=strength*clamp(max(max(limit.r,limit.g),limit.b),-.1875,0.);
      vec3 enhanced=(color+w*(up+down+left+right))/(1.+4.*w);
      vec3 margin=min(vec3(.045),(hi-lo)*.15);
      result=vec4(clamp(enhanced,lo-margin,hi+margin),base.a);
    }`;
  const edgePass=`void main(){
    vec2 uv=gl_FragCoord.xy*metrics.xy;
    vec4 o[3]; SMAAEdgeDetectionVS(uv,o);
    result=vec4(SMAAColorEdgeDetectionPS(uv,o,image0),0.,1.);
  }`;
  const weightPass=`void main(){
    vec2 uv=gl_FragCoord.xy*metrics.xy;
    vec4 o[3];vec2 pix;SMAABlendingWeightCalculationVS(uv,pix,o);
    result=SMAABlendingWeightCalculationPS(uv,pix,o,image0,image1,image2,vec4(0.0));
  }`;
  const blendPass=`void main(){
    vec2 uv=gl_FragCoord.xy*metrics.xy;
    vec4 o; SMAANeighborhoodBlendingVS(uv,o);
    result=SMAANeighborhoodBlendingPS(uv,o,image0,image1);
  }`;
  function displayGrid(w,h){
    return !(w&1)&&!(h&1)&&Math.abs(window.__KS_OUTPUT_PIXEL_RATIO__-0.5)<0.0001;
  }
  function make(gl,w,h,requested,useSMAA,useCAS,ratio=1){
    const outputW=w,outputH=h,fsr=ratio>1;
    if(fsr){
      w=Math.max(1,Math.round(w/ratio));h=Math.max(1,Math.round(h/ratio));
      useSMAA=useCAS=false;
    }
    const undo=[];
    const T=gl.TEXTURE_2D,F=gl.FRAMEBUFFER,R=gl.RENDERBUFFER,D=gl.DRAW_FRAMEBUFFER,B=gl.READ_FRAMEBUFFER;
    const attrs=gl.getContextAttributes();
    if(fsr&&attrs.antialias)throw Error("FSR requires a single-sample output");
    const grid=displayGrid(w,h),compact=useSMAA&&grid&&!attrs.antialias;
    const width=compact?w/2:outputW,height=compact?h/2:outputH;
    const colour=attrs.alpha?gl.RGBA8:gl.RGB8;
    const depth=gl.DEPTH24_STENCIL8;
    const saved=[gl.getParameter(gl.TEXTURE_BINDING_2D),gl.getParameter(gl.RENDERBUFFER_BINDING),
      gl.getParameter(gl.CURRENT_PROGRAM),gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)];
    const unpack=[gl.PIXEL_UNPACK_BUFFER_BINDING,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
      gl.UNPACK_ALIGNMENT,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS];
    const unpackValues=useSMAA?unpack.map(key=>gl.getParameter(key)):null;
    let samples=0,target=null;
    function own(type){
      const o=gl['create'+type]();
      if(!o)throw Error('GPU allocation failed');
      undo.push(()=>gl['delete'+type](o));return o;
    }
    function dispose(){while(undo.length)undo.pop()();}
    function check(){
      if(gl.checkFramebufferStatus(F)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete graphics target');
    }
    function multisample(){
      const counts=fmt=>gl.getInternalformatParameter(R,fmt,gl.SAMPLES);
      const colorCounts=counts(colour),depthCounts=counts(depth);
      const allowed=[2,4,8].filter(n=>colorCounts.includes(n)&&depthCounts.includes(n));
      const count=allowed.filter(n=>n<=requested).pop()||allowed[0];
      if(!count)return;
      target=own('Framebuffer');
      gl.bindFramebuffer(F,target);
      for(const [format,point] of [[colour,gl.COLOR_ATTACHMENT0],[depth,gl.DEPTH_STENCIL_ATTACHMENT]]){
        gl.bindRenderbuffer(R,own('Renderbuffer'));
        gl.renderbufferStorageMultisample(R,count,format,w,h);
        samples=gl.getRenderbufferParameter(R,gl.RENDERBUFFER_SAMPLES);
        if(samples!==count)throw Error('Unsupported MSAA sample count');
        gl.framebufferRenderbuffer(F,point,R,gl.getParameter(gl.RENDERBUFFER_BINDING));
      }
      check();
    }
    function texture(format,width=w,height=h){
      const tex=own('Texture');
      gl.bindTexture(T,tex);gl.texStorage2D(T,1,format,width,height);
      gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      return tex;
    }
    function lookup(data,format,layout,width,height,rows){
      const t=texture(format,width,height);
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      gl.texSubImage2D(T,0,0,0,width,rows,layout,gl.UNSIGNED_BYTE,bytes);
      return t;
    }
    function surface(format,x=width,y=height){
      const fb=own('Framebuffer'),tex=texture(format,x,y);
      gl.bindFramebuffer(F,fb);
      gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,tex,0);
      check();return {fb,tex};
    }
    const passes=[];
    function pass(code,inputs,out=null){
      const p=own('Program');
      const lib=code===cas||fsr?'':'\n#define SMAA_GLSL_3 1\n#define SMAA_PRESET_HIGH 1\n#define SMAA_RT_METRICS metrics\n'+smaa.source+'\n';
      for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,head+lib+code]]){
        const s=gl.createShader(type);
        try{
          gl.shaderSource(s,src);gl.compileShader(s);
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
          gl.attachShader(p,s);
        }finally{gl.deleteShader(s);}
      }
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      gl.useProgram(p);
      const loc=k=>gl.getUniformLocation(p,k);
      gl.uniform4f(loc('metrics'),1/width,1/height,width,height);
      inputs.forEach((v,i)=>gl.uniform1i(loc('image'+i),i));
      passes.push({p,inputs,out,strength:loc('strength'),clear:code===edgePass,blend:code===blendPass,cas:code===cas});
    }
    try{
      if(requested&&!attrs.antialias)multisample();
      const scene=fsr||useSMAA||useCAS?surface(colour,w,h):null;
      // Single-sample post processing can read the original scene texture
      // directly. Keep a packed depth attachment for TAA and foreground.
      const direct=!!scene&&!target&&!attrs.antialias;
      if(direct){
        target=scene.fb;
        gl.bindRenderbuffer(R,own('Renderbuffer'));
        gl.renderbufferStorage(R,depth,w,h);
        gl.framebufferRenderbuffer(F,gl.DEPTH_STENCIL_ATTACHMENT,R,gl.getParameter(gl.RENDERBUFFER_BINDING));
        check();
      }
      const vao=scene?own('VertexArray'):null;
      // Only a precise 2:1 mapping has aligned 2x2 footprints. Process
      // those four samples once per visible pixel, after drawing both
      // world and foreground at the full requested resolution.
      const input=compact?surface(colour):scene;
      let source=input,blended=null;
      if(useSMAA){
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
        for(let i=1;i<unpack.length;i++)gl.pixelStorei(unpack[i],i===3?1:0);
        const area=lookup(smaa.area,gl.RG8,gl.RG,160,560,80);
        const search=lookup(smaa.search,gl.R8,gl.RED,64,16,16);
        const edges=surface(gl.RG8),weights=surface(gl.RGBA8);
        pass(edgePass,[input.tex],edges.fb);
        pass(weightPass,[edges.tex,area,search],weights.fb);
        blended=source=compact||useCAS?surface(colour):null;
        pass(blendPass,[input.tex,weights.tex],source?.fb);
      }
      if(fsr)pass(easu,[scene.tex]);
      if(useCAS)pass(cas,[source.tex],compact?input.fb:null);
      const flags=[gl.BLEND,gl.CULL_FACE,gl.DEPTH_TEST,gl.STENCIL_TEST,gl.DITHER,gl.RASTERIZER_DISCARD,gl.SAMPLE_COVERAGE,gl.SAMPLE_ALPHA_TO_COVERAGE];
      const was=[],bound=[],samplers=[],zero=new Float32Array(4);
      function render(amount){
        const p=gl.getParameter(gl.CURRENT_PROGRAM),v=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
        const active=gl.getParameter(gl.ACTIVE_TEXTURE),viewport=gl.getParameter(gl.VIEWPORT);
        const mask=gl.ksWrites.mask;
        const n=useSMAA?3:1;
        for(let i=0;i<flags.length;i++)if(was[i]=gl.isEnabled(flags[i]))gl.disable(flags[i]);
        for(let i=0;i<n;i++){
          gl.activeTexture(gl.TEXTURE0+i);
          bound[i]=gl.getParameter(gl.TEXTURE_BINDING_2D);samplers[i]=gl.getParameter(gl.SAMPLER_BINDING);
          if(samplers[i])gl.bindSampler(i,null);
        }
        try{
          gl.bindVertexArray(vao);gl.viewport(0,0,width,height);
          if(mask)gl.ksWrites.write(true,true,true,true);
          for(const step of passes){
            if(step.cas&&!amount)continue;
            gl.bindFramebuffer(D,step.blend&&!compact&&!amount?null:step.out);
            if(step.clear)gl.clearBufferfv(gl.COLOR,0,zero);
            gl.useProgram(step.p);
            if(step.strength)gl.uniform1f(step.strength,amount);
            for(let i=0;i<step.inputs.length;i++){
              gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(T,step.inputs[i]);
            }
            gl.drawArrays(gl.TRIANGLES,0,3);
          }
        }finally{
          for(let i=0;i<n;i++){
            gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(T,bound[i]);
            if(samplers[i])gl.bindSampler(i,samplers[i]);
            bound[i]=samplers[i]=null;
          }
          gl.activeTexture(active);gl.bindVertexArray(v);gl.useProgram(p);
          gl.viewport(...viewport);
          if(mask)gl.ksWrites.write(...mask);
          for(let i=0;i<flags.length;i++)if(was[i])gl.enable(flags[i]);
        }
      }
      function present(amount){
        const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
        const scissor=gl.isEnabled(gl.SCISSOR_TEST);
        if(scissor)gl.disable(gl.SCISSOR_TEST);
        try{
          if(!target&&!scene)return;
          const post=fsr||useSMAA||(useCAS&&amount>0);
          if(!direct||!post){
            gl.bindFramebuffer(B,target);
            gl.bindFramebuffer(D,post?scene.fb:null);
            gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
          }else gl.bindFramebuffer(B,null);
          if(compact){
            gl.bindFramebuffer(B,scene.fb);gl.bindFramebuffer(D,input.fb);
            gl.blitFramebuffer(0,0,w,h,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.LINEAR);
          }
          if(post)render(amount);
          if(compact){
            gl.bindFramebuffer(B,useCAS&&amount?input.fb:blended.fb);gl.bindFramebuffer(D,null);
            gl.blitFramebuffer(0,0,width,height,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
          }
        }finally{
          gl.bindFramebuffer(B,read===target?null:read);
          gl.bindFramebuffer(D,draw===target?null:draw);
          if(scissor)gl.enable(gl.SCISSOR_TEST);
        }
      }
      return {target,samples,present,dispose,w,h,width,height,grid,outputW,outputH,fsr};
    }catch(err){dispose();throw err;}
    finally{
      gl.bindFramebuffer(D,null);gl.bindFramebuffer(B,saved[3]);
      gl.bindRenderbuffer(R,saved[1]);gl.bindTexture(T,saved[0]);gl.useProgram(saved[2]);
      if(useSMAA){
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,unpackValues[0]);
        for(let i=1;i<unpack.length;i++)gl.pixelStorei(unpack[i],unpackValues[i]);
      }
    }
  }
  // Brief user-triggered calibration in a disposable context. Profile actual
  // target dimensions, including depth, mipmapped surfaces and MSAA resolve.
  // Never run the synchronous readback against Kirka's own context.
  window.__KS_GRAPHICS_PROBE__=async function probe(width,height,progress,filterLevel=0){
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,stencil:true});
    if(!gl)throw Error('WebGL 2 unavailable');
    const finish=gl.getExtension('WEBGL_lose_context');
    let frame=null;
    try{
      gl.ksWrites={mask:null};
      const prog=gl.createProgram();
      // Grid geometry in batches, with oblique textured layers and partial
      // occlusion. Changing phase every frame prevents reusing a fixed image.
      const grid=`#version 300 es
        uniform float phase,layer;
        out vec2 uv;
        void main(){
          int cell=gl_VertexID/6,tri=gl_VertexID%6;
          vec2 offset=vec2(tri==1||tri==4||tri==5,tri==2||tri==3||tri==5);
          vec2 pos=(vec2(cell%96,cell/96)+offset)/vec2(96.,54.);
          float z=sin(pos.x*30.+phase)*cos(pos.y*36.-phase);
          uv=vec2(pos.x*4.,pos.y*(1.+8.*pos.y))+vec2(layer*.08,phase*.01);
          gl_Position=vec4(pos*2.-1.,.65-layer*.30+z*.04,1.);
        }`;
      const workload=`#version 300 es
        precision highp float;
        in vec2 uv;
        uniform sampler2D tile;
        uniform float phase,layer;
        out vec4 result;
        void main(){
          vec3 a=texture(tile,uv).rgb;
          vec3 b=texture(tile,uv*1.6+a.xy*.002).rgb;
          vec3 n=normalize(a+vec3(.04,.1,.3));
          float diffuse=max(dot(n,normalize(vec3(.4,.8,.2))),0.);
          float gloss=pow(max(n.z,0.),12.);
          result=vec4(mix(a,b,.4)*diffuse+gloss*.25,1.);
        }`;
      for(const [type,src] of [[gl.VERTEX_SHADER,grid],[gl.FRAGMENT_SHADER,workload]]){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,src);gl.compileShader(shader);
        gl.attachShader(prog,shader);gl.deleteShader(shader);
      }
      gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('Probe shader unavailable');
      const phase=gl.getUniformLocation(prog,'phase'),layer=gl.getUniformLocation(prog,'layer');
      const pixel=new Uint8Array(4),texture=new Uint8Array(512*512*4);
      for(let i=0;i<texture.length;i++)texture[i]=(i*37^(i>>6)^(i>>10))&255;
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,texture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      const ext=gl.getExtension('EXT_texture_filter_anisotropic');
      if(ext&&[2,4,8,16].includes(filterLevel))
        gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(filterLevel,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      const scores=[],aspect=width/height;
      const candidates=[[720,0],[1080,0],[1080,2],[1080,4],[1440,0],[1440,2],[1440,4]];
      const maxDim=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
      let tick=0;
      for(const [index,[h,samples]] of candidates.entries()){
        if(!progress(index,candidates.length))return null;
        const w=Math.round(h*aspect);
        if(!w||Math.max(w,h)>maxDim||w*h>8192*1024)continue;
        canvas.width=w;canvas.height=h;
        if(gl.drawingBufferWidth!==w||gl.drawingBufferHeight!==h)continue;
        frame=make(gl,w,h,samples,false,false);
        if(frame.samples!==samples){frame.dispose();frame=null;continue;}
        gl.enable(gl.DEPTH_TEST);
        const times=[];
        for(let i=0;i<15;i++){
          await new Promise(resolve=>setTimeout(resolve,10));
          if(!progress(index,candidates.length))return null;
          const start=performance.now();
          gl.bindFramebuffer(gl.FRAMEBUFFER,frame.target);
          gl.viewport(0,0,w,h);
          gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
          gl.useProgram(prog);
          gl.uniform1f(phase,++tick*.07);
          for(let k=0;k<4;k++){
            gl.uniform1f(layer,k);
            for(let strip=0;strip<18;strip++){
              gl.drawArrays(gl.TRIANGLES,strip*1728,1728);
            }
          }
          if(frame.target)frame.present(0);
          gl.readPixels(w>>1,h>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          const elapsed=performance.now()-start;
          if(gl.isContextLost()||gl.getError()||!pixel[3])throw Error('GPU test failed');
          if(i>=3)times.push(elapsed);
          // Don't keep raising the load on a machine already struggling.
          if(i>=5&&times.slice(-3).every(t=>t>65))break;
        }
        times.sort((a,b)=>a-b);
        scores.push({samples,w,h,ms:times[Math.floor(times.length/2)],p90:times[Math.ceil(times.length*.9)-1]});
        frame.dispose();frame=null;
        if(scores.at(-1).ms>65)break;
      }
      if(!scores.length)throw Error('No supported resolution');
      return scores;
    }finally{
      frame?.dispose();finish?.loseContext();
    }
  };

  window.__KS_INSTALL_SPATIAL__=function install(context,canvas,requested,useSMAA,useCAS,strength,writes,ratio=1){
    const gl=Object.create(context);
    gl.ksWrites=writes;
    for(const key in WebGL2RenderingContext.prototype)
      if(typeof context[key]==='function')gl[key]=context[key].bind(context);
    const hooks=[];
    let active=false,stopped=false,frames=0,reason='',buffer=null,amount=0.35;
    function setAmount(value){if(Number.isFinite(value))amount=Math.max(0,Math.min(1,value/100));}
    setAmount(ratio>1&&!Number.isFinite(strength)?75:strength);
    function hook(k,fn){
      const base=context[k];context[k]=fn;
      hooks.push(()=>{if(context[k]===fn)context[k]=base;});
    }
    // The game addresses the logical output. Only its main 3D framebuffer
    // uses reduced dimensions. Shadow maps and other offscreen FBOs stay native.
    const upscale=[1.3,1.5,1.7,2].includes(ratio);
    let scaled=false,internal=false,view,clip;
    function box(fn,v){
      if(!scaled)return fn(...v);
      const sx=buffer.w/buffer.outputW,sy=buffer.h/buffer.outputH;
      const x=Math.round(v[0]*sx),y=Math.round(v[1]*sy);
      return fn(x,y,Math.round((v[0]+v[2])*sx)-x,Math.round((v[1]+v[3])*sy)-y);
    }
    function scaleScene(next){
      if(next===scaled)return;
      // SCISSOR_BOX can force a synchronous round trip to the GPU process.
      // Read once, then track the game's logical rectangles through its calls.
      if(next){view??=gl.getParameter(gl.VIEWPORT);clip??=gl.getParameter(gl.SCISSOR_BOX);}
      scaled=next;
      box(gl.viewport,view);box(gl.scissor,clip);
    }
    if(upscale){
      hook('viewport',function(x,y,w,h){
        if(internal||w<0||h<0||arguments.length<4)return gl.viewport(...arguments);
        view=[x|0,y|0,w|0,h|0];box(gl.viewport,view);
      });
      hook('scissor',function(x,y,w,h){
        if(internal||w<0||h<0||arguments.length<4)return gl.scissor(...arguments);
        clip=[x|0,y|0,w|0,h|0];box(gl.scissor,clip);
      });
    }
    function endMatch(){scaleScene(false);active=false;buffer?.dispose();buffer=null;reason='';writes.resetQueue();}
    function lost(){scaled=internal=active=false;buffer=null;reason='lost';}
    function restored(){view=clip=null;reason='';}
    function fail(err){
      endMatch();reason=String(err?.message||err).slice(0,180);
    }
    function isScene(fb){return !fb || (active&&fb===buffer?.target);}
    function present(){
      if(!active)return;
      active=false;
      try{
        scaleScene(false);
        if(buffer.outputW!==context.drawingBufferWidth||buffer.outputH!==context.drawingBufferHeight){endMatch();return;}
        buffer.present(amount);
        frames++;
      }catch(err){fail(err);}
    }
    // A microtask runs after the complete game callback (including weapons)
    // and before the browser presents this frame, even on the uncapped path.
    hook('clear',function(mask){
      if((upscale||requested||useSMAA||(useCAS&&amount>0))&&!stopped&&!reason&&!active&&(mask&gl.COLOR_BUFFER_BIT)&&!document.hidden&&
          (!window.__KS_GAME_RUNTIME__||window.__KS_GAME_RUNTIME__.scene==='match')&&
          !gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)&&!gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)){
        const w=context.drawingBufferWidth,h=context.drawingBufferHeight;
        if(w&&h&&w*h<=4096*4096){
          try{
            if(buffer&&(buffer.outputW!==w||buffer.outputH!==h||(useSMAA&&buffer.grid!==displayGrid(w,h))))endMatch();
            if(!buffer){
              try{buffer=make(gl,w,h,requested,useSMAA,useCAS,upscale?ratio:1);}
              catch(err){
                // If a post-process shader fails, still draw the game with MSAA.
                if(!useSMAA&&!useCAS&&!upscale)throw err;
                buffer=make(gl,w,h,requested,false,false);
                buffer.fallback=String(err?.message||err).slice(0,180);
              }
            }
            if(buffer.target){
              writes.beginFrame(buffer.w,buffer.h);
              if(buffer.fsr)scaleScene(true);
              gl.bindFramebuffer(gl.FRAMEBUFFER,buffer.target);
            }
            active=true;queueMicrotask(present);
          }catch(err){fail(err);}
        }
      }
      return gl.clear(mask);
    });
    hook('bindFramebuffer',function(target,fb){
      if(active&&buffer?.fsr&&!internal&&target!==gl.READ_FRAMEBUFFER)
        scaleScene(fb===null||fb===buffer.target);
      return gl.bindFramebuffer(target,active&&fb===null&&buffer?.target?buffer.target:fb);
    });
    const output=[gl.COLOR_ATTACHMENT0];
    hook('drawBuffers',function(values){
      return gl.drawBuffers(active&&buffer?.target&&values?.length===1&&values[0]===gl.BACK&&
        gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)===buffer.target?output:values);
    });
    hook('readBuffer',function(value){
      return gl.readBuffer(active&&buffer?.target&&value===gl.BACK&&
        gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===buffer.target?gl.COLOR_ATTACHMENT0:value);
    });
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',restored);
    return {isScene,endMatch,setAmount,
      // Temporal resolution runs at the input grid before upscaling.
      internalPass(value){internal=value;},
      inputSize:upscale?(size)=>buffer?.fallback||reason?size:Math.max(1,Math.round(size/ratio)):null,

      status:()=>({requested,samples:buffer?.samples||0,frames,reason:reason||buffer?.fallback||'',
        fsr:!!buffer?.fsr,fsrSharpness:buffer?.fsr?amount:0,inputWidth:buffer?.w,inputHeight:buffer?.h,postWidth:buffer?.width,postHeight:buffer?.height,
        smaa:!!buffer&&!buffer.fallback&&useSMAA,cas:!!buffer&&!buffer.fallback&&useCAS&&amount>0}),
      restore(){
        stopped=true;endMatch();
        canvas.removeEventListener('webglcontextlost',lost);
        canvas.removeEventListener('webglcontextrestored',restored);
        for(const undo of hooks)undo();
      }
    };
  };
})();
