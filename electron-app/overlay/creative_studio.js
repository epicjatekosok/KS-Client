/* Workshop. Kirka renders the native preview. Local WebGL is only used for imported files. */
(() => {
'use strict';
const wrap=window.__KS_SKIN_WRAP__;
const resolution=wrap.size;
delete window.__KS_SKIN_WRAP__;
const readModel=window.__KS_READ_MODEL__;
delete window.__KS_READ_MODEL__;
// Only the confirmed Inventory Inspect canvas. Its renderer caches WebGL
// bindings between frames, so replacing an upload or waiting for the next
// bind would miss already-loaded skins. Borrow the diffuse sampler only for
// each draw, never read or write the game's texture or the match canvas.
function studioMaterial(canvas,needLayout){
  const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
  if(!gl||gl.isContextLost())return null;
  const tex=gl.createTexture();
  if(!tex)return null;
  const target=gl.TEXTURE_2D,units=new WeakMap(),bindings=new Map(),undo=[];
  const sweep={},effects=new WeakMap();
  let sweepRate=0;
  let active=gl.getParameter(gl.ACTIVE_TEXTURE),program=gl.getParameter(gl.CURRENT_PROGRAM);
  let width=0,height=0,disposed=false,layout=null,attempted=!needLayout;
  const activate=gl.activeTexture.bind(gl),bind=gl.bindTexture.bind(gl);
  function hook(name,wrap){
    const base=gl[name],own=Object.hasOwn(gl,name);
    const fn=wrap(base.bind(gl));
    gl[name]=fn;
    undo.push(()=>{if(gl[name]===fn){if(own)gl[name]=base;else delete gl[name];}});
  }
  hook('useProgram',base=>p=>{base(p);program=p;});
  hook('activeTexture',base=>unit=>{base(unit);active=unit;});
  hook('bindTexture',base=>(kind,value)=>{
    base(kind,value);
    if(kind===target)bindings.set(active,value);
  });
  // Paint picks use a private buffer containing only UV coordinates. The
  // renderer supplies its current pose. No game artwork enters the editor.
  let coords=null,ids=null,wantPick=false,blend=null;
  function pickMap(base,args){
    if(!ids){
      // Ten bits per axis. The low two bits of each coordinate ride in blue.
      const xy=new Uint8Array(1024*1024*4);
      for(let y=0,i=0;y<1024;y++)for(let x=0;x<1024;x++){
        xy[i++]=x>>2;xy[i++]=y>>2;xy[i++]=240+(x&3)+((y&3)<<2);xy[i++]=255;
      }
      ids=gl.createTexture();bind(target,ids);
      gl.texImage2D(target,0,gl.RGBA,1024,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,xy);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(target,k,gl.NEAREST);
    }
    const w=Math.min(1024,gl.drawingBufferWidth),h=Math.min(1024,gl.drawingBufferHeight);
    if(!w||!h)return;
    const fb=gl.createFramebuffer(),color=gl.createTexture(),depth=gl.createRenderbuffer();
    const old=gl.getParameter(gl.FRAMEBUFFER_BINDING),rb=gl.getParameter(gl.RENDERBUFFER_BINDING);
    const viewport=gl.getParameter(gl.VIEWPORT),clear=gl.getParameter(gl.COLOR_CLEAR_VALUE);
    try{
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      bind(target,color);
      gl.texImage2D(target,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,color,0);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return;
      gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      bind(target,ids);Reflect.apply(base,null,args);
      const data=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);coords={w,h,data};
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,old);gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
      gl.viewport(...viewport);gl.clearColor(...clear);
      gl.deleteRenderbuffer(depth);gl.deleteTexture(color);gl.deleteFramebuffer(fb);
    }
  }
  // Inspect's model-view name can change between game builds. Locate the
  // affine input once, and refresh its value only when the viewer writes it.
  const transforms=new WeakMap(),posed=new Float32Array(16);
  const setMatrix=gl.uniformMatrix4fv.bind(gl);
  let pose=null;
  hook('uniformMatrix4fv',base=>function(){
    const t=program&&transforms.get(program);
    if(t)t.dirty=true;
    return Reflect.apply(base,null,arguments);
  });
  function transform(){
    let t=transforms.get(program);
    if(t===undefined){
      t=null;
      for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
        const u=gl.getActiveUniform(program,i);
        if(u.type!==gl.FLOAT_MAT4||u.size!==1)continue;
        const loc=gl.getUniformLocation(program,u.name),value=loc&&gl.getUniform(program,loc);
        if(value?.[15]===1){t={loc,value};break;}
      }
      transforms.set(program,t);
    }
    if(!t)return null;
    if(t.dirty){t.value=gl.getUniform(program,t.loc);t.dirty=false;}
    if(!t.value||t.value[15]!==1)return null;
    const m=window.__KS_WEBGL_COSMETICS__.posedMatrix(t.value,pose,posed);
    setMatrix(t.loc,false,m);
    return t;
  }
  function draw(base){
    return function(){
      if(disposed||(attempted&&!sweepRate&&!width&&!pose&&(!wantPick||coords))||!program)return Reflect.apply(base,null,arguments);
      let unit=units.get(program);
      if(unit===undefined){
        const loc=gl.getUniformLocation(program,'map');
        unit=loc===null?null:gl.TEXTURE0+gl.getUniform(program,loc);
        units.set(program,unit);
      }
      if(unit===null)return Reflect.apply(base,null,arguments);
      if(!attempted&&arguments[0]===gl.TRIANGLES){
        attempted=true;
        try{layout=wrap.project(gl,program,()=>Reflect.apply(base,null,arguments));}catch{layout=null;}
      }
      const prior=pose?transform():null;
      let fx=null;
      try{
        if(sweepRate&&arguments[0]===gl.TRIANGLES){
          if(!effects.has(program))effects.set(program,gl.getUniformLocation(program,'ksWeaponFx'));
          fx=effects.get(program);
          if(fx)window.__KS_WEBGL_COSMETICS__.startSweep(gl,program,sweep,fx,(performance.now()*sweepRate/120000)%1);
        }
        if(!width&&!wantPick)return Reflect.apply(base,null,arguments);
        if(unit!==active)activate(unit);
        if(!bindings.has(unit))bindings.set(unit,gl.getParameter(gl.TEXTURE_BINDING_2D));
        const original=bindings.get(unit);
        if(unit!==active)activate(active);
        // The untouched material supplies the background under transparent paint.
        const result=Reflect.apply(base,null,arguments);
        if(!blend)blend={
          on:gl.isEnabled(gl.BLEND),depth:gl.getParameter(gl.DEPTH_FUNC),
          factors:[gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(k=>gl.getParameter(k))
        };
        if(unit!==active)activate(unit);
        try{
          if(wantPick&&!coords)pickMap(base,arguments);
          if(width){
            bind(target,tex);
            if(!blend.on)gl.enable(gl.BLEND);
            gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
            gl.depthFunc(gl.LEQUAL);
            Reflect.apply(base,null,arguments);
          }
          return result;
        }finally{
          if(width){
            gl.depthFunc(blend.depth);gl.blendFuncSeparate(...blend.factors);
            if(!blend.on)gl.disable(gl.BLEND);
          }
          bind(target,original);
          if(unit!==active)activate(active);
        }
      }finally{
        if(fx)gl.uniform4f(fx,0,0,0,0);
        if(prior)setMatrix(prior.loc,false,prior.value);
      }
    };
  }
  hook('drawElements',draw);hook('drawArrays',draw);
  return {
    get layout(){return layout;},
    sweep(rate){sweepRate=rate;},
    pose(value){
      pose=value&&window.__KS_WEBGL_COSMETICS__?.posedMatrix&&
        (value.scale!==100||value.x||value.y||value.z||value.rx||value.ry||value.rz)?
        {scale:value.scale,x:value.x/100,y:value.y/100,z:value.z/100,angles:[value.rx,value.ry,value.rz].map(a=>a*Math.PI/180)}:null;
    },
    picking(enable){
      if(wantPick!==enable)coords=null;
      wantPick=enable;
    },
    pick(u,v){
      if(!coords||u<0||u>=1||v<0||v>=1)return null;
      const {w,h,data}=coords,i=((h-1-Math.floor(h*v))*w+Math.floor(w*u))*4;
      const bits=data[i+2];
      return bits>=240?[(data[i]*4+(bits&3)+.5)/1024,(data[i+1]*4+((bits>>2)&3)+.5)/1024]:null;
    },
    upload(image){
      if(!image){width=0;return;}
      if(disposed||gl.isContextLost())return;
      if(!bindings.has(active))bindings.set(active,gl.getParameter(gl.TEXTURE_BINDING_2D));
      const resize=width!==image.width||height!==image.height;
      const mipmap=!!gl.texStorage2D||(!(image.width&(image.width-1))&&!(image.height&(image.height-1)));
      try{
        bind(target,tex);
        if(resize){
          gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,mipmap?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
          gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
          width=image.width;height=image.height;
        }else gl.texSubImage2D(target,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
        if(mipmap)gl.generateMipmap(target);
      }finally{bind(target,bindings.get(active));}
    },
    dispose(){
      disposed=true;
      if(ids)gl.deleteTexture(ids);coords=null;
      for(const remove of undo)remove();
      gl.deleteTexture(tex);
    }
  };
}
function viewer(canvas){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(type,text){
    const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,[
    'attribute vec3 p,n,uv;uniform vec4 view,ksWeaponPlane;varying vec3 light,coord;varying highp float ksWeaponAlong;',
    'void main(){float c=cos(view.x),s=sin(view.x),a=cos(view.y),b=sin(view.y);',
    'ksWeaponAlong=dot(ksWeaponPlane,vec4(p,1.));',
    'mat3 r=mat3(1.,0.,0.,0.,a,b,0.,-b,a)*mat3(c,0.,-s,0.,1.,0.,s,0.,c);',
    'vec3 t=r*p; light=r*n;coord=uv; gl_Position=vec4(t.xy*view.z*vec2(1.,view.w),-t.z*.09,1.-t.z*.041);}'
  ].join('\n'));
  const fragment=[
    'precision highp float;varying vec3 light,coord;uniform sampler2D map;uniform bool picking;',
    'void main(){if(picking){',
    'vec2 u=floor(clamp(coord.xy,0.,1.)*4095.+.5);',
    'gl_FragColor=vec4(floor(u/16.),mod(u.x,16.)*16.+mod(u.y,16.),255.)/255.;return;}',
    'vec2 uv=coord.xy;vec4 texelColor=texture2D(map,uv);',
    'vec3 c=mix(vec3(.22,.22,.22),texelColor.rgb,texelColor.a);',
    'vec3 n=normalize(light);float l=dot(n,normalize(vec3(-.4,.9,.6)));',
    'float spec=pow(max(0.,dot(n,normalize(vec3(-.18,.44,.88)))),22.);',
    'gl_FragColor=vec4(c*(.73+.43*l)+vec3(.36,.44,.55)*(spec+.2*pow(1.-abs(n.z),3.)),1.);}'
  ].join('\n');
  shader(gl.FRAGMENT_SHADER,window.__KS_WEBGL_COSMETICS__?.animatedMaterial?.(fragment,true)||fragment);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const buffer=gl.createBuffer(),texture=gl.createTexture(),view=gl.getUniformLocation(program,'view');
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [i,name] of ['p','n','uv'].entries()){
    const k=gl.getAttribLocation(program,name);
    gl.vertexAttribPointer(k,3,gl.FLOAT,false,36,i*12);gl.enableVertexAttribArray(k);
  }
  const picking=gl.getUniformLocation(program,'picking'),fx=gl.getUniformLocation(program,'ksWeaponFx');
  const plane=gl.getUniformLocation(program,'ksWeaponPlane');
  let last=null,count=0,pixels=null,layout=null,pose='';
  // Render the visible UVs only on the first brush press after a change of view.
  // Single-sample color prevents unrelated UVs from blending along silhouettes.
  function readUV(){
    const w=canvas.width,h=canvas.height;
    const fb=gl.createFramebuffer(),depth=gl.createRenderbuffer(),map=gl.createTexture();
    try{
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.bindTexture(gl.TEXTURE_2D,map);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;
      gl.disable(gl.DITHER);gl.uniform1i(picking,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,count);
      const data=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.uniform1i(picking,0);gl.enable(gl.DITHER);
      gl.deleteTexture(map);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(fb);
    }
  }
  return {draw(image,yaw,pitch,zoom,model,motion,t){
    const id=model,current=[yaw,pitch,zoom].join();
    if(last!==id||pose!==current){pixels=null;pose=current;}
    if(last!==id){
      const data=model.vertices;gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      last=id;count=data.length/9;
      if(plane){
        const [long,side]=[0,1,2].sort((a,b)=>model.extent[b]-model.extent[a]);
        const size=model.extent[long]+.32*model.extent[side],axis=new Float32Array(4);
        axis[long]=1/size;axis[side]=-.32/size;axis[3]=.5;gl.uniform4fv(plane,axis);
      }
      layout=wrap.project(gl,program,()=>gl.drawArrays(gl.TRIANGLES,0,count),true,model.extent[2]>model.extent[0]);
    }
    if(image)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const aspect=canvas.width/canvas.height;
    const scale=Math.min(1.7,1.52/(aspect*Math.max(.1,model.extent[1])));
    gl.uniform4f(view,yaw,pitch,scale*zoom,aspect);
    if(fx){
      const angle=t*2*Math.PI;
      if(motion==='cycle')gl.uniform4f(fx,1,Math.cos(angle),Math.sin(angle),0);
      else if(motion==='pulse')gl.uniform4f(fx,2,1+.5*Math.sin(angle),0,0);
      else if(motion==='sweep')gl.uniform4f(fx,3,t,0,1);
      else gl.uniform4f(fx,0,0,0,0);
    }
    gl.drawArrays(gl.TRIANGLES,0,count);
  },get layout(){return layout;},pick(x,y){
    if(!count||x<0||y<0||x>=1||y>=1)return null;
    pixels??=readUV();
    const w=canvas.width,h=canvas.height,i=4*((h-1-Math.floor(y*h))*w+Math.floor(x*w));
    if(pixels?.[i+3]!==255)return null;
    return [(pixels[i]*16+(pixels[i+2]>>4))/4095,(pixels[i+1]*16+(pixels[i+2]&15))/4095];
  },dispose(){
    pixels=last=null;
    gl.deleteBuffer(buffer);gl.deleteTexture(texture);gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }};
}

const css=`
#ks-creative{color:var(--ks-text);font-size:14px;line-height:1.45;container-type:inline-size}
#ks-creative *{box-sizing:border-box;min-width:0}
#ks-creative :is(button,input,select){font:inherit;color:inherit;min-height:34px;background:var(--ks-control,#292b35);border:1px solid var(--ks-visual-border,#51515a);border-radius:8px;padding:6px 10px;max-width:100%}
#ks-creative button{font-weight:600;cursor:pointer;line-height:1.25}
#ks-creative button:hover{border-color:var(--ks-accent)}
#ks-creative :disabled{opacity:.42;cursor:default}
#ks-creative button[aria-pressed=true],#ks-creative .go{color:var(--ks-accent-contrast,#101014);background:var(--ks-accent);border-color:transparent}
#ks-creative .rail{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:16px}
#ks-creative .rail button{display:flex;align-items:center;text-align:left;gap:9px;min-height:45px;padding:9px 13px}
#ks-creative svg{flex:none}
#ks-creative .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#ks-creative .row>*{flex:1 1 auto}
#ks-creative .brush-settings{gap:10px 24px}#ks-creative .brush-settings>div{flex:1 1 155px}#ks-creative output{white-space:nowrap;color:var(--ks-accent)}
#ks-creative .pair{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(245px,1fr);gap:14px;align-items:start}
#ks-creative .box{border:1px solid var(--ks-visual-border);border-radius:14px;padding:16px;background:var(--ks-soft)}
#ks-creative .stack{display:grid;gap:12px}
#ks-creative select{color-scheme:dark;background:var(--ks-panel);width:100%;text-overflow:ellipsis}
#ks-creative h3{margin:0;color:var(--ks-text);font-size:17px}
#ks-creative p{margin:0;color:var(--ks-muted);font-size:13px;overflow-wrap:anywhere}
#ks-creative .eyebrow{font-size:11px;text-transform:uppercase;letter-spacing:1.4px;font-weight:700;color:var(--ks-accent)}
#ks-creative label{display:flex;align-items:center;justify-content:space-between;gap:8px}
#ks-creative input[type=text]{width:100%}#ks-creative .row>label{white-space:nowrap}#ks-creative .sizes{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px}
#ks-creative input[type=color]{height:32px;width:42px;padding:2px;cursor:pointer;flex:none}
#ks-creative input[type=range]{width:100%;accent-color:var(--ks-accent);padding:0;cursor:pointer}
#ks-creative input[type=checkbox]{accent-color:var(--ks-accent);min-height:18px;width:18px}
#ks-creative .stage{position:relative;overflow:hidden;border:1px solid #ffffff1c;border-radius:12px;background:radial-gradient(ellipse at 50% 40%,#29354a80,transparent 74%),linear-gradient(90deg,#ffffff06 1px,transparent 1px) 0 0/24px 24px,linear-gradient(#ffffff06 1px,transparent 1px) 0 0/24px 24px,#0b0f16}
#ks-creative .stage canvas{display:block;width:100%;height:auto;cursor:grab;touch-action:none}
#ks-creative .stage canvas:active{cursor:grabbing}
#ks-creative [data-id=model-label]{overflow-wrap:anywhere}
#ks-creative [hidden]{display:none!important}
#ks-creative .import{padding-top:12px;border-top:1px solid var(--ks-visual-border)}
#ks-creative .stage b{position:absolute;top:10px;left:13px;pointer-events:none;color:#b9c9de;font:600 11px/1.3 monospace;letter-spacing:1px}
#ks-creative .receiving .stage,#ks-creative .receiving .pick{outline:2px solid var(--ks-accent);outline-offset:2px}
#ks-creative [data-id=dropzone] .pick{background:var(--ks-control);font-weight:600;cursor:pointer}
#ks-creative [data-id=wrap-panel]{padding:12px;background:var(--ks-control);border-radius:8px}
#ks-creative [data-id=wrap-panel]{border-radius:12px;padding:12px;border:1px solid var(--ks-accent);background:var(--ks-panel)}
#ks-creative [data-id=art-preview]{display:block;width:100%;height:auto;max-height:160px;border-radius:6px;cursor:move;touch-action:none}
#ks-creative .placing .box:nth-child(2)>:not([data-id=dropzone]),#ks-creative .placing [data-do=paint-3d],#ks-creative .placing .box>.import,#ks-creative .placing [data-do=switch-model],#ks-creative .placing [data-do=compare]{display:none}
#ks-creative .stage .mode-badge{position:absolute;right:10px;top:10px;z-index:2;display:flex;align-items:center;gap:7px;pointer-events:none;color:#b1dcff;background:#0d1524ed;border:1px solid currentColor;border-radius:20px;padding:5px 11px;font-size:12px;font-weight:700;letter-spacing:.3px}
#ks-creative .stage[data-mode=paint] .mode-badge{color:var(--ks-accent-contrast,#101014);background:var(--ks-accent);border-color:#ffffff75}
#ks-creative .stage[data-mode=paint]{border-color:var(--ks-accent)}
#ks-creative .stage[data-mode=rotate]{border-color:#86c9ff}
#ks-creative .stage[data-mode=rotate] .brush-glyph,#ks-creative .stage[data-mode=paint] .orbit-glyph{display:none}
#ks-creative .mode-bar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;padding:4px;border-radius:11px;background:var(--ks-panel);border:1px solid var(--ks-visual-border)}
#ks-creative .mode-bar button[aria-pressed=true]:before{content:'✓';margin-right:7px}
#ks-creative .mode-bar [data-do=rotate-3d][aria-pressed=true]{color:#102235;background:#a5d7ff}
#ks-creative .mode-bar button:not([aria-pressed=true]){background:transparent;border-color:transparent;color:var(--ks-muted)}
#ks-creative .mode-bar button:hover{border-color:var(--ks-text)}
#ks-creative .undo-bar{gap:6px}
#ks-creative .undo-bar button{display:inline-flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;font-size:13px}
#ks-creative .undo-bar kbd{font-size:11px;color:var(--ks-muted);font-family:inherit}
#ks-creative .palette{border:1px solid var(--ks-visual-border);border-radius:11px;padding:12px;gap:10px}
#ks-creative .palette [data-id=hex]{width:90px;flex:1 1 88px;font-family:monospace;text-transform:uppercase}
#ks-creative .palette [aria-invalid=true]{border-color:#ff7462}
#ks-creative .palette [data-do=save-color]{flex:1 1 auto}
#ks-creative .palette .palette-title{font-size:13px}
#ks-creative .palette-title [data-id=palette-count]{color:var(--ks-muted)}
#ks-creative .palette-title button{font-size:12px;min-height:26px;padding:3px 8px;flex:0 1 auto}
#ks-creative .favorites{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
#ks-creative .favorites button{min-height:30px;padding:2px;box-shadow:inset 0 0 0 1px #ffffff38}
#ks-creative .favorites button:after{content:attr(data-key);padding:1px 5px;background:#000a;border-radius:5px;font:600 11px monospace;color:#fff}
#ks-creative [data-color][aria-pressed=true]{outline:2px solid var(--ks-text);outline-offset:1px}
#ks-creative [data-id=palette-status]{font-size:12px}
#ks-creative .tools [data-do=swap]{grid-column:1/-1}
#ks-creative .stack.replace{gap:5px}
#ks-creative .shelf{border:1px solid var(--ks-visual-border);border-radius:11px;background:var(--ks-panel);padding:12px;gap:8px}
#ks-creative .shelf strong{font-size:15px}
#ks-creative .shelf [data-id=count]{text-align:right;color:var(--ks-accent);font-weight:600}
#ks-creative .shelf [data-id=copies]{gap:7px}
#ks-creative .shelf [data-do=save-copy]{min-height:38px;flex:0 1 auto;padding-inline:16px}
#ks-creative .shelf [data-id=library-info]{font-size:12px}
#ks-creative .row>[data-id=skin-name]{flex:1 1 105px;min-width:0}
#ks-creative [data-id=layout]{width:auto}
#ks-creative [data-id=transform] .row{gap:20px}
#ks-creative .pick{display:block;position:relative;padding:9px;text-align:center;border:1px dashed var(--ks-muted);border-radius:9px;overflow:hidden}
#ks-creative .pick input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
#ks-creative .pick:hover,#ks-creative .pick:focus-within{border-color:var(--ks-accent)}
#ks-creative .sound select{margin-top:5px;min-width:0}#ks-creative .sound>div{min-width:0}#ks-creative .sound{display:grid;grid-template-columns:minmax(140px,1.3fr) minmax(125px,1fr) minmax(100px,1fr) auto;gap:14px;align-items:center}
#ks-creative .tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
#ks-creative .tools button{padding-inline:3px;overflow-wrap:anywhere}
#ks-creative .paints button{min-height:25px;border:1px solid #ffffff36;flex:1 1 16px;padding:0}
#ks-creative .paints button:hover{outline:2px solid var(--ks-text)}
#ks-creative .stage[data-painting]{touch-action:none;cursor:crosshair}
#ks-creative .stage[data-painting] [data-id=native]{pointer-events:none}
#ks-creative .stage[data-painting]::after{content:'';position:absolute;inset:0;cursor:crosshair}
#ks-creative .stage{aspect-ratio:840/452;isolation:isolate}
#ks-creative .stage [data-id=native]{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) scale(var(--fit,1));transform-origin:center;cursor:grab}
#ks-creative .stage [data-id=native]:active{cursor:grabbing}
#ks-creative slot::slotted([slot="ks-weapon-view"]){position:relative!important;inset:auto!important;display:flex!important;pointer-events:auto!important;touch-action:none!important;width:100%!important;height:100%!important;overflow:visible!important;margin:0!important;cursor:inherit!important}
#ks-creative .stage [data-id=feedback]{position:absolute;inset:22px;display:grid;place-content:center;justify-items:center;text-align:center;gap:14px}
#ks-creative .stage [data-id=feedback] p{max-width:38ch;color:#c5cfdf}
#ks-creative .stage b{z-index:1}
@container(min-width:641px){
  #ks-creative .pair>.box:has(>.stage):not(:has(details[open])){position:sticky;top:8px}
}
#ks-creative .preset{display:flex;align-items:center;text-align:left;gap:12px;padding:8px;width:100%}
#ks-creative .preset canvas{width:80px;height:50px;border-radius:5px}
#ks-creative .preset small{display:block;color:var(--ks-muted);font-weight:500;margin-top:3px}
#ks-creative .import summary{color:var(--ks-muted);cursor:pointer;font-weight:600}
#ks-creative .import[open] summary{margin-bottom:12px}
#ks-creative [data-id=local-controls]{display:grid;gap:10px}
#ks-creative .stage canvas{height:100%}
@container(max-width:800px){#ks-creative .sound{grid-template-columns:1fr 1fr}}
@container(max-width:640px){#ks-creative .pair{grid-template-columns:1fr}#ks-creative .rail{grid-template-columns:repeat(2,1fr)}}
`;
window.__KS_CREATE_STUDIO__=api=>{
  const {get,esc,L,commit}=api;
  const tr=(en,hu)=>get().language==='hu'?hu:L(en);
  const names=()=>[tr('3D Weapon Viewer','3D fegyvernézet'),tr('Skin Editor','Skin szerkesztése'),tr('Custom Sound Studio','Hangstúdió')];
  const icons=['M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10','M3 21l5-1L21 7l-4-4L4 16z M14 6l4 4','M3 10v4M7 6v12M12 2v20M17 7v10M21 10v4'];
  const button=(id,label,primary=false)=>'<button type="button" data-do="'+id+'" class="'+(primary?'go':'')+'">'+esc(label)+'</button>';
  const pick=(key,label,accept,multiple=false)=>'<label class="pick">'+esc(label)+'<input data-id="'+key+'" type="file" accept="'+accept+'"'+(multiple?' multiple':'')+'></label>';
  const option=(value,label,current)=>'<option value="'+esc(value)+'" '+(current===value?'selected':'')+'>'+esc(label)+'</option>';
  const color=(key,label,value)=>'<input type="color" data-id="'+key+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" value="'+esc(value)+'">';
  const range=(key,label,value,min,max,unit='%')=>'<div><label>'+esc(label)+'<output data-val="'+key+'">'+value+unit+'</output></label><input aria-label="'+esc(label)+'" type="range" min="'+min+'" max="'+max+'" value="'+value+'" data-id="'+key+'" data-unit="'+unit+'"></div>';
  const clamp=(n,min,max,fallback)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
  const surface=(width=256,height=256)=>Object.assign(document.createElement('canvas'),{width,height});
  const wk=()=>window.__KS_WORKSHOP__;
  function download(blob,name){
    if(!blob)return;
    const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(blob);
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  let index=0,root,stop,version=0,source='',draft;
  const q=key=>root.querySelector('[data-id="'+key+'"]');
  const message=text=>{if(root)root.querySelector('[role=status]').textContent=text;};
  function unmount(){
    version++;stop?.();stop=null;
    if(root){root.replaceChildren();root=null;}
  }
  function mount(el){
    unmount();root=el;
    const v=version;
    const rail=names().map((name,i)=>'<button data-tool="'+i+'" aria-pressed="'+(index===i)+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>'+esc(name)+'</button>').join('');
    root.innerHTML='<style>'+css+'</style><div class="rail">'+rail+'</div><p role="status" class="message"></p><div class="work"></div>';
    const node=root.querySelector('.work');
    root.querySelector('.rail').onclick=e=>{
      const b=e.target.closest('button');
      if(!b||+b.dataset.tool===index)return;
      index=+b.dataset.tool;mount(el);el.closest('#ks-body').scrollTop=0;
    };
    const alive=()=>v===version&&root?.isConnected;
    const guard=fn=>async e=>{
      try{await fn(e);}catch(error){if(alive())message(error.message||String(error));}
    };
    root.oninput=e=>{
      const field=e.target;
      if(field.type==='range')root.querySelector('[data-val="'+field.dataset.id+'"]').textContent=field.value+field.dataset.unit;
    };
    const studio=index===2?sound:weapons;
    try{stop=studio(node,alive,guard);}
    catch(err){message(err.message);}
  }

  const drafts=new Map(),libraryWrites=new Map();
  let brush='#ffad25',radius=12,tool='pen',opacity=100,mirror=false;
  // Project the existing Inspect widget into the viewer's slot. Kirka owns
  // rendering and input. Only the custom paint layer belongs to the editor.
  const closing=new WeakSet();
  let openedInventory=false,returnTimer=0,pendingClose=false;
  function releaseCard(card){
    const button=card.querySelector(':scope > .close');
    if(button&&!closing.has(card)){closing.add(card);button.click();}
  }
  // An Inspect click can still be mounting when the user changes weapons.
  // Wait briefly for that specific card before issuing another command.
  function finishOpening(find,matches){
    const until=performance.now()+1200;
    pendingClose=done;
    function done(event){
      if(event?.target?.id==='ks-client-root')return;
      if(pendingClose===done)pendingClose=false;
      document.removeEventListener('pointerdown',done,true);
    }
    function check(){
      if(pendingClose!==done)return;
      const card=find();
      if(card&&matches(card)){done();releaseCard(card);return;}
      if(performance.now()>=until)return done();
      setTimeout(check,40);
    }
    document.addEventListener('pointerdown',done,true);check();
  }
  function returnInventory(){
    clearTimeout(returnTimer);
    if(!openedInventory)return;
    const until=performance.now()+2200;
    function leave(){
      if(!openedInventory)return;
      const panel=document.querySelector('#inspect-modal .container-card');
      const inventory=document.querySelector('#view .inventory');
      if((pendingClose||!inventory||panel&&closing.has(panel))&&performance.now()<until){
        returnTimer=setTimeout(leave,120);return;
      }
      openedInventory=false;
      if(!panel&&inventory&&location.pathname==='/inventory'&&!document.querySelector('.wrapper-modal')){
        inventory.closest('.container')?.querySelector(':scope > .top-bar > .close')?.click();
      }
    }
    returnTimer=setTimeout(leave,150);
  }
  function gamePreview(target,alive,onView,needLayout=true){
    clearTimeout(returnTimer);
    const stage=q('native'),host=stage.getRootNode().host;
    const feedback=q('feedback'),status=q('preview-status'),retry=feedback.querySelector('button');
    const weapon=target.weapon||target.name.split(' · ')[0];
    const skin=target.name.startsWith(weapon+' · ')?target.name.slice(weapon.length+3):target.name;
    const scene=()=>window.__KS_GAME_RUNTIME__?.scene;
    const inMatch=()=>scene()==='match'||/^\/games(?:\/|$)/.test(location.pathname)||document.pointerLockElement;
    const findCard=()=>document.querySelector('#inspect-modal > .container-card');
    const matches=card=>{
      const title=card?.querySelector('.name')?.firstChild?.textContent?.trim()||'';
      return title===skin||title.replace(/^[^:：]+[:：]\s*/,'')===skin;
    };
    let stopped=false,owned=null,widget=null,original=null,timer=0,zoom=1,requested=false;
    let material=null,image=null,view=null,picking=false,pose=null,sweepRate=0;
    // Animate the visible canvas in the compositor. The menu can keep its
    // own low rendering budget without quantizing hue or brightness.
    let effect=null,effectKey='';
    function appearance(filters,mode,speed){
      if(!view)return;
      sweepRate=mode==='sweep'?speed:0;material?.sweep(sweepRate);
      const base=filterCSS(filters),key=base+'|'+mode+'|'+speed;
      if(key===effectKey)return;
      effect?.cancel();effect=null;effectKey=key;
      if(base==='none'&&mode!=='cycle'&&mode!=='pulse')return;
      const prefix=base==='none'?'':base+' ';
      const frames=mode==='cycle'?[0,360].map(x=>({filter:prefix+'hue-rotate('+x+'deg)'})):
        mode==='pulse'?Array.from({length:25},(_,i)=>({filter:prefix+'brightness('+(1+.5*Math.sin(i*Math.PI/12))+')'})):
        [{filter:base},{filter:base}];
      effect=view.animate(frames,{duration:120000/speed,iterations:Infinity});
      effect.currentTime=performance.now()%(120000/speed);
      if(mode!=='cycle'&&mode!=='pulse')effect.pause();
    }
    function resetMaterial(){
      material?.dispose();material=null;
    }
    function resumeMaterial(){if(alive()&&!stopped)project();}
    function project(){
      if(!widget||stopped)return;
      try{
        if(!view||view!==widget.querySelector('canvas#canvas'))return;
        material??=studioMaterial(view,needLayout);
        if(!material)throw Error();
        material.pose(pose);material.picking(picking);material.sweep(sweepRate);material.upload(image);
      }catch{
        resetMaterial();
        message(tr('Cannot display this skin in Kirka 3D. Reopen the preview.','A skin nem jeleníthető meg. Nyisd meg újra a Kirka 3D nézetet.'));
      }
    }
    const resize=new ResizeObserver(fit);
    // Debounce selection changes before starting a new game renderer.
    const start=performance.now(),until=start+6500;
    const missing=tr('No unique Inspect view for this item. Open the matching skin in Inventory, then try again.',
      'Nincs egyértelmű előnézet. Nyisd meg a megfelelő skint a leltárban, majd próbáld újra.');
    function fit(){
      if(!widget)return;
      const frame=stage.parentElement;
      const scale=Math.min(frame.clientWidth/stage.offsetWidth,frame.clientHeight/stage.offsetHeight);
      if(Number.isFinite(scale)&&scale>0)stage.style.setProperty('--fit',String(scale*zoom));
    }
    function display(text,failed=false){
      stage.hidden=true;feedback.hidden=false;status.textContent=text;retry.hidden=!failed;
    }
    function move(parent,child,before=null){
      if(parent.moveBefore&&parent.isConnected&&child.isConnected)parent.moveBefore(child,before);
      else parent.insertBefore(child,before);
    }
    function restore(){
      view?.removeEventListener('webglcontextlost',resetMaterial);
      view?.removeEventListener('webglcontextrestored',resumeMaterial);
      effect?.cancel();effect=null;effectKey='';view=null;resetMaterial();
      resize.disconnect();watch.disconnect();
      if(widget){
        if(widget.parentElement===host){
          if(original.slot==null)widget.removeAttribute('slot');else widget.slot=original.slot;
          const {parent,after}=original;
          move(parent,widget,after?.parentNode===parent?after:null);
        }
        widget=null;if(!stopped&&alive())onView();
      }
      if(owned?.isConnected&&owned===findCard()&&matches(owned))releaseCard(owned);
      else if(requested&&!owned)finishOpening(findCard,matches);
      owned=null;requested=false;
    }
    function fail(text){
      clearTimeout(timer);restore();
      if(alive()&&!stopped)display(text,true);
    }
    const watch=new MutationObserver(()=>{
      if(widget&&(!original.parent.isConnected||!widget.isConnected))fail(missing);
    });
    function attach(card,cont){
      const w=cont.offsetWidth,h=cont.offsetHeight;
      if(!w||!h)return false;
      stage.style.width=w+'px';stage.style.height=h+'px';
      original={parent:card,after:cont.nextSibling,slot:cont.getAttribute('slot')};
      widget=cont;view=cont.querySelector('canvas#canvas');
      view.addEventListener('webglcontextlost',resetMaterial);
      view.addEventListener('webglcontextrestored',resumeMaterial);
      widget.slot='ks-weapon-view';
      move(host,widget);
      if(widget.assignedSlot!==stage.querySelector('slot'))throw Error('Missing view slot');
      stage.hidden=false;feedback.hidden=true;
      resize.observe(stage.parentElement);fit();project();onView();
      const wrapper=card.closest('.vm--container')||card.parentElement;
      watch.observe(wrapper,{childList:true,subtree:true});
      if(wrapper.parentElement)watch.observe(wrapper.parentElement,{childList:true});
      return true;
    }
    function check(){
      if(stopped||!alive())return;
      if(inMatch())return fail(tr('Open the preview from the lobby.','A főmenüben nyisd meg az előnézetet.'));
      if(pendingClose){timer=setTimeout(run,60);return;}
      const card=findCard();
      if(card&&!closing.has(card)){
        if(matches(card)){
          if(requested)owned=card;
          const cont=card.querySelector(':scope > #cont');
          if(cont?.querySelector('canvas#canvas')&&attach(card,cont))return;
        }else if(!requested&&card.querySelector('.name')?.textContent.trim()){
          return fail(tr('Close the other Inspect view in Kirka first.','Először zárd be a másik előnézetet a Kirkában.'));
        }
      }else if(!card&&!requested&&!document.querySelector('#inspect-modal')){
        const available=[...document.querySelectorAll('#app .inventory .subject.weapon-skin')].filter(el=>
          el.getClientRects().length&&!el.closest('[hidden],[inert]')&&el.querySelector('.item-name')?.textContent?.trim()===skin&&
          weapon&&!/\s/.test(weapon)&&el.classList.contains(weapon));
        if(available.length>1)return fail(missing);
        const inspect=available[0]?.querySelector('.inspect-btn:not([disabled]):not([aria-disabled=true])');
        if(inspect&&performance.now()-start>=140){requested=true;inspect.click();}
      }
      if(performance.now()>until)return fail(missing);
      timer=setTimeout(run,90);
    }
    function run(){try{check();}catch{fail(missing);}}
    const off=window.__KS_GAME_RUNTIME__?.on?.('scene',()=>{
      if(inMatch()&&!stopped)fail(tr('Preview paused during the match.','Meccs közben az előnézet szünetel.'));
    });
    display(tr('Opening Kirka 3D…','Kirka 3D betöltése…'));
    if(!/^(www\.)?kirka\.io$/.test(location.hostname)||inMatch()){
      fail(tr('Open the preview from the lobby.','A főmenüben nyisd meg az előnézetet.'));
    }else{
      const inv=document.querySelector('#app #left-icons .icon-btn.INVENTORY');
      if(!openedInventory&&location.pathname==='/'&&inv?.getClientRects().length&&!document.querySelector('#inspect-modal,.inventory,.wrapper-modal')){
        openedInventory=true;inv.click();
      }
      run();
    }
    return {
      appearance,
      get ready(){return !!view;},
      get layout(){return material?.layout;},
      pose(value){pose=value;material?.pose(value);},
      painting(on){picking=on;material?.picking(on);},
      bounds(){return view?.getBoundingClientRect();},
      pick(x,y,r){
        if(!r||!material)return null;
        return material.pick((x-r.left)/r.width,(y-r.top)/r.height);
      },
      update(layer){image=layer;project();},
      zoom(value){zoom=value;fit();},
      stop(){stopped=true;clearTimeout(timer);if(typeof off==='function')off();restore();returnInventory();}
    };
  }
  // One clock for both editors. Speed controls cycle duration independently
  // of refresh rate. An inactive or hidden preview has no animation loop.
  function clock(alive,tick){
    let frame=0,playing=false,previous=-Infinity;
    function next(now){
      frame=0;
      if(!alive()||!playing||document.hidden)return;
      if(now-previous>=1000/120-0.5){previous=now;tick(now);}
      frame=requestAnimationFrame(next);
    }
    function sync(){
      if(frame)cancelAnimationFrame(frame);
      frame=playing&&!document.hidden?requestAnimationFrame(next):0;
    }
    document.addEventListener('visibilitychange',sync);
    return {
      start(on){playing=!!on;sync();},
      stop(){playing=false;sync();document.removeEventListener('visibilitychange',sync);}
    };
  }
  function filterCSS({hue=0,saturation=100,brightness=100}){
    return hue||saturation!==100||brightness!==100?
      'hue-rotate('+hue+'deg) saturate('+saturation+'%) brightness('+brightness+'%)':'none';
  }
  const phase=(now,speed)=>(now*speed/120000)%1;
  // Weapon Studio and the editor take turns hosting the same Inspect widget.
  function mountPreview(el,target){
    unmount();root=el;
    const v=version,alive=()=>version===v&&el.isConnected;
    el.innerHTML='<style>'+css.replaceAll('#ks-creative','#ks-studio-3d')+'</style>'+
      '<div class="stack"><p class="message" role="status"></p><div class="stage">'+
      '<div data-id="native" hidden><slot name="ks-weapon-view"></slot></div>'+
      '<div data-id="feedback"><p role="status" data-id="preview-status"></p>'+button('retry',tr('Retry','Újra'))+'</div>'+
      '<b>'+esc(target.name)+'</b></div><div class="row"><p>'+tr('Drag to rotate. Scroll to zoom.','Forgatás húzással, nagyítás görgővel.')+
      '</p>'+button('reset',tr('Reset zoom','Nagyítás visszaállítása'))+'</div>'+
      range('zoom',tr('Zoom','Nagyítás'),100,55,220)+'</div>';
    const stage=q('native'),slider=q('zoom');
    let native,pose,layer=null,style={},mode='off',speed=100,job=0,last=null;
    function refresh(){
      if(!native)return;
      native.pose(pose);
      if(native.ready){native.appearance(style,mode,speed);native.update(layer);}
    }
    function start(){
      native?.stop();native=null;
      native=gamePreview(target,alive,refresh,false);refresh();
    }
    function resize(n){
      slider.value=n;native.zoom(slider.value/100);
      el.querySelector('output').textContent=slider.value+'%';
    }
    slider.oninput=()=>resize(slider.value);
    stage.parentElement.onwheel=e=>{e.preventDefault();resize(+slider.value+(e.deltaY<0?10:-10));};
    el.querySelector('[data-do=reset]').onclick=()=>resize(100);
    el.querySelector('[data-do=retry]').onclick=()=>{start();resize(slider.value);};
    stop=()=>{job++;native?.stop();};
    start();
    return {
      adjust(value,filters){
        pose=value;style=filters;native.pose(value);
        native.appearance(style,mode,speed);
      },
      async skin(url,ink,animation,rate){
        const id=++job;
        mode=animation||'off';speed=clamp(rate,25,200,100);
        if(last&&url===last.url&&ink===last.ink){refresh();return;}
        last=null;layer=null;refresh();message('');
        if(!url)return;
        try{
          const load=async src=>{
            const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
            img.src=src;await img.decode();return img;
          };
          const [image,paint]=await Promise.all([load(url),ink?load(ink):null]);
          if(!alive()||id!==job)return;
          const scale=Math.min(1,resolution/Math.max(image.width,image.height));
          layer=surface(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
          const ctx=layer.getContext('2d');
          ctx.drawImage(image,0,0,layer.width,layer.height);
          if(paint)ctx.drawImage(paint,0,0,layer.width,layer.height);
          last={url,ink};refresh();
        }catch{
          if(alive()&&id===job)message(tr('Unable to preview this image.','Ez a kép nem jeleníthető meg.'));
        }
      }
    };
  }
  function weapons(node,alive,guard){
    const targets=wk()?.creativeTargets?.()||[];
    if(!targets.length){message(tr('Open the Workshop on Kirka.io.','Nyisd meg a Műhelyt a Kirka.io oldalán.'));return;}
    const config=api.graphics(),target=targets.find(t=>t.source===wk().studioTarget())||targets.find(t=>t.source===(source||config.lastTarget))||targets[0];
    source=target.source;api.chooseWeapon(source);
    const slot={...wk().skinSlot(config,source)};
    const filters=row=>({hue:clamp(row.hue,0,360,0),saturation:clamp(row.saturation,20,300,100),brightness:clamp(row.brightness,20,250,100)});
    draft=drafts.get(source);
    if(!draft){
      // Keep at most one full undo chain. Other unfinished textures remain editable.
      for(const row of drafts.values()){row.undo=[];row.redo=[];}
      if(drafts.size>=32){message(tr('Save a weapon before opening another texture.','Ments el egy fegyvert egy újabb textúra megnyitása előtt.'));return;}
      const texture=surface(resolution,resolution);
      draft={texture,filters:filters(slot),ink:surface(resolution,resolution),base:null,baseURL:'',marked:false,undo:[],redo:[],mode:slot.motion||'off',speed:clamp(slot.speed,25,200,100),changed:false,loaded:false,dirty:false};
      drafts.set(source,draft);
    }
    const d=draft,texture=d.texture;
    const top='<div class="row"><h3>'+esc(tr('Weapon or item','Fegyver vagy tárgy'))+'</h3><select style="flex:3 1 190px;width:auto" aria-label="'+esc(tr('Weapon','Fegyver'))+'" data-id="weapon">'+
        targets.map(t=>option(t.source,t.name,source)).join('')+'</select></div>';
    const modeBadge=index!==1?'':'<span class="mode-badge" role="status">'+
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+
      '<path class="orbit-glyph" d="M21 5v6h-6M3 19v-6h6M4 8a9 9 0 0 1 17 3M3 13a9 9 0 0 0 17 3"/>'+
      '<path class="brush-glyph" d="M9 14 19 3a2 2 0 0 1 3 3L11 16m-2-2c-4-1-3 5-7 6 6 2 11 0 9-4Z"/></svg>'+
      '<span data-id="mode-name"></span></span>';
    const modeBar=index!==1?'':'<div class="mode-bar">'+button('rotate-3d',tr('Rotate','Forgatás'))+button('paint-3d',tr('Paint','Festés'))+'</div>'+
      '<div class="row undo-bar">'+button('undo',tr('Undo','Visszavonás'))+button('redo',tr('Redo','Mégis'))+'</div>';
    const view='<div class="stage"><div data-id="native" hidden><slot name="ks-weapon-view"></slot></div>'+
      '<canvas data-id="local" hidden width="840" height="452" tabindex="0" aria-label="'+esc(target.name)+'"></canvas>'+
      '<div data-id="feedback"><p role="status" data-id="preview-status"></p>'+button('retry',tr('Retry','Újra'))+'</div>'+
      '<b>'+esc(target.name)+'</b>'+modeBadge+'</div>'+modeBar+
      '<div class="row">'+button('reset',tr('Reset zoom','Nagyítás visszaállítása'))+
      button('compare',tr('Show original','Eredeti megtekintése'))+button('switch-model',tr('Kirka 3D','Kirka 3D'))+'</div>'+
      range('zoom',tr('Zoom','Nagyítás'),100,55,220)+
      '<div data-id="local-controls" hidden>'+button('flip',tr('Other side','Másik oldal'))+'</div>'+
      '<p data-id="hint"></p>';
    const importer='<details class="import"><summary>'+tr('Import a custom model','Saját modell betöltése')+'</summary><div class="stack"><div class="row">'+
      pick('model',tr('Open 3D model','3D modell megnyitása'),'.obj,.glb,.gltf,.bin,.png,.jpg,.jpeg,.webp',true)+
      button('remove-model',tr('Remove model','Modell eltávolítása'))+'</div>'+
      button('use-map',tr('Use model texture','A modell textúrájának használata'))+
      '<p data-id="model-info" aria-live="polite" hidden></p>'+
      '<p>'+tr('Select a static OBJ, GLB or glTF with UVs and any matching BIN and image files together (24 MiB total). The model is saved locally for this preview only.',
      'Jelöld ki együtt a statikus, UV-térképes OBJ, GLB vagy glTF modellt, a hozzá tartozó BIN-fájlt és képet (összesen 24 MiB). A modell helyben marad, csak az előnézetben látszik.')+'</p></div></details>';
    const tools={pen:tr('Brush','Ecset'),erase:tr('Eraser','Radír'),pipette:tr('Pick','Pipetta'),line:tr('Line','Vonal'),rect:tr('Rectangle','Téglalap'),circle:tr('Ellipse','Ellipszis'),swap:tr('Replace color','Színcsere')};
    const swatch=(hex,key='')=>'<button type="button" aria-label="'+hex+'" title="'+hex+(key?' · '+key:'')+'" data-color="'+hex+'" style="background:'+hex+'"></button>';
    const palette='<section class="stack palette">'+
      '<div class="row">'+color('ink',tr('Paint','Festék'),brush)+
      '<input data-id="hex" type="text" spellcheck="false" maxlength="7" aria-label="'+tr('Hex color code','Hexadecimális színkód')+'" value="'+brush.toUpperCase()+'">'+
      button('save-color',tr('Save color','Szín mentése'))+'</div>'+
      '<div class="row paints">'+['#ffac00','#ff7100','#191b22','#fcf6df','#788697','#31ccc8','#d64964'].map(hex=>swatch(hex)).join('')+'</div>'+
      '<div class="row palette-title"><strong>'+tr('My colors','Saját színek')+'</strong><span data-id="palette-count"></span>'+
      button('remove-color',tr('Remove color','Szín kivétele'))+'</div>'+
      '<div class="favorites" data-id="colors"></div><p data-id="palette-status" aria-live="polite"></p></section>';
    const animation='<details class="import" '+(d.mode==='off'?'':'open')+'><summary>'+tr('Skin animation','Skin animációja')+'</summary><div class="stack"><select data-id="motion" aria-label="'+tr('Motion','Animáció')+'">'+
      [['off',tr('Static','Állókép')],['cycle',tr('Hue cycle','Színváltás')],['sweep',tr('Light sweep','Fénycsík')],['pulse',tr('Pulse','Pulzálás')]].map(([key,title])=>option(key,title,d.mode)).join('')+'</select>'+
      range('speed',tr('Speed','Sebesség'),d.speed,25,200)+'</div></details>';
    const library='<section class="stack shelf" data-id="library">'+
      '<div class="row"><strong>'+tr('My skins','Saját skinek')+'</strong><span data-id="count"></span></div>'+
      '<div class="row"><input data-id="skin-name" type="text" maxlength="48" placeholder="'+tr('Skin name (optional)','Skin neve (opcionális)')+'" aria-label="'+tr('Skin name','Skin neve')+'">'+
      button('save-copy',tr('Save skin','Skin mentése'),true)+'</div>'+
      '<div class="stack" data-id="copies" hidden><select data-id="saved" aria-label="'+tr('Saved skins','Mentett skinek')+'"></select>'+
      '<div class="row">'+button('use-copy',tr('Equip skin','Skin használata'))+button('delete-copy',tr('Delete skin','Skin törlése'))+'</div></div>'+
      '<p data-id="library-info" aria-live="polite"></p></section>';
    const editorImage='<div class="stack" data-id="dropzone">'+
      pick('upload',tr('Wrap image on weapon','Kép illesztése a fegyverre'),'image/webp,image/png,image/jpeg')+
      '<p>'+tr('Choose or drop an image. Preview both sides and edges before applying.','Válassz képet vagy húzd a modellre. Alkalmazás előtt mindkét oldalt és az éleket is megnézheted.')+'</p>'+
      '<div data-id="wrap-panel" class="stack" hidden><strong>'+tr('Position the image','Kép elhelyezése')+'</strong>'+
      '<canvas data-id="art-preview"></canvas><p>'+tr('Drag the image above to move the pattern. Turn the model to check the fit.','Húzd a fenti képet a minta mozgatásához. Forgasd meg a modellt az ellenőrzéshez.')+'</p>'+
      '<label>'+tr('Placement','Illesztés')+
      '<select data-id="layout">'+[['cover',tr('Fill sides','Felület kitöltése')],['fit',tr('Full image','Teljes kép')],['tile',tr('Repeat material','Ismétlődő minta')],['stretch',tr('Stretch','Nyújtás')]].map(([key,title])=>option(key,title,'cover')).join('')+'</select></label>'+
      '<div data-id="transform" class="stack">'+range('art-scale',tr('Pattern scale','Mintaméret'),100,50,300)+
      '<div class="row">'+range('art-x',tr('Horizontal','Vízszintes'),0,-50,50)+range('art-y',tr('Vertical','Függőleges'),0,-50,50)+'</div></div>'+
      '<div class="row">'+button('rotate-art',tr('Rotate 90°','Forgatás 90°'))+button('cancel-art',tr('Cancel','Mégse'))+button('fix-art',tr('Place on weapon','Ráhelyezés'),true)+'</div></div></div>';
    const edit=editorImage+
      palette+
      '<div class="tools">'+Object.entries(tools).map(([id,title])=>button(id,title)).join('')+'</div>'+
      '<div class="stack replace" hidden data-id="replace-options">'+range('tolerance',tr('Color tolerance','Színtűrés'),12,0,60)+
      '<p>'+tr('Click a color on your custom skin to replace its matching shades with the selected color.','Kattints egy színre a saját skinen. A hasonló árnyalatokat is lecseréli a kiválasztott színre.')+'</p></div>'+
      '<div class="row brush-settings">'+range('size',tr('Brush size','Ecsetméret'),radius,1,80,' px')+range('opacity',tr('Opacity','Fedés'),opacity,5,100)+'</div>'+
      '<div class="row"><label><input type="checkbox" data-id="mirror" '+(mirror?'checked':'')+'>'+tr('Both sides','Mindkét oldal')+'</label>'+button('fill',tr('Fill paint layer','Réteg kitöltése'))+'</div>'+
      '<div data-id="paint" hidden></div>'+
      button('clear',tr('Clear paint','Festés törlése'))+
      animation+button('export',tr('Export PNG','PNG mentése'));
    const next='<h3>'+esc(target.name)+'</h3><p>'+tr('Rotate the weapon here or choose another item above.','Itt forgathatod a fegyvert. A fenti listában válthatsz másikra.')+'</p>'+button('paint',names()[1]);
    const gun=target.weapon||target.name.split(' · ')[0];
    node.innerHTML='<div class="stack">'+top+'<div class="pair"><div class="box stack"><strong data-id="model-label"></strong>'+view+importer+'</div><div class="box stack">'+
      library+'<button type="button" class="preset" data-do="ks-finish"><canvas aria-hidden="true" width="120" height="75"></canvas><span>KS Apex · '+esc(gun)+'<small>'+
      esc(tr('Try this finish','Skin kipróbálása'))+'</small></span></button>'+
      button('factory',tr('Restore factory skin','Gyári skin visszaállítása'))+
      '<p data-id="caption"'+(index===0?' hidden':'')+'></p>'+(index===1?edit:next)+
      button('apply',tr('Apply to weapon','Alkalmazás a fegyverre'),true)+
      '<p data-id="info"></p><p>'+tr('Preview changes here instantly. For matches, enable Custom visuals and restart KS Client after saving.','A változásokat itt azonnal látod. Meccshez kapcsold be az Egyéni látványelemeket, és mentés után indítsd újra a klienst.')+'</p></div></div></div>';
    const thumbnail=node.querySelector('.preset canvas');
    const previewLogo=()=>{if(alive())thumbnail.getContext('2d').drawImage(wrap.apex(gun,null,true),0,0,120,75);};
    if(!wrap.branded(gun)||wrap.logo.complete)previewLogo();else wrap.logo.addEventListener('load',previewLogo,{once:true});
    const canvas=q('local'),tint=surface();
    let render=null,native=null,local=false,model=null,painting=false,modelJob=0,controller=null;
    let compare=false,loadingBase=false;
    const painted=()=>!!d.base||d.marked;
    const refresh=()=>{
      const toggle=node.querySelector('[data-do=compare]');
      toggle.hidden=local||(!painted()&&d.mode==='off'&&!d.filters.hue&&d.filters.saturation===100&&d.filters.brightness===100);
      toggle.setAttribute('aria-pressed',String(compare));
      toggle.textContent=compare?tr('Show my skin','Saját skin megtekintése'):tr('Show original','Eredeti megtekintése');
      const apply=node.querySelector('[data-do=apply]');apply.disabled=!d.dirty||apply.hasAttribute('aria-busy');
      q('caption').textContent=(!painted()?tr('Original','Eredeti'):d.changed?tr('Edited texture','Szerkesztett textúra'):d.fromModel?tr('Model texture','Modelltextúra'):tr('Saved texture','Mentett textúra'))+' · '+texture.width+' × '+texture.height;
      q('info').textContent=d.dirty?tr('Unsaved changes','Mentetlen módosítások'):'';
      if(index===1)node.querySelector('[data-do=clear]').disabled=!d.marked;
      if(index===1)for(const id of ['undo','redo'])node.querySelector('[data-do='+id+']').disabled=!d[id].length;
    };
    const action=id=>node.querySelector('[data-do="'+id+'"]');
    function modelControls(){
      q('model-label').textContent=local?model.name+' · '+model.vertices.length/27+' '+tr('triangles','háromszög'):'Kirka 3D';
      action('remove-model').hidden=!model;
      action('use-map').hidden=!model?.image;
      action('switch-model').hidden=!model;
      action('switch-model').textContent=local?'Kirka 3D':tr('My model','Saját modell');
      q('local-controls').hidden=!local;
      action('reset').textContent=local?tr('Reset view','Alaphelyzet'):tr('Reset zoom','Nagyítás visszaállítása');
      if(index===1){
        q('native').parentElement.dataset.mode=painting?'paint':'rotate';
        q('mode-name').textContent=painting?tr('Paint','Festés')+' · '+tools[tool]:tr('Rotate','Forgatás');
        const b=action('paint-3d');b.disabled=local?!render:!native?.ready;
        q('native').parentElement.toggleAttribute('data-painting',painting&&!local);
        b.setAttribute('aria-pressed',String(painting));
        action('rotate-3d').setAttribute('aria-pressed',String(!painting));
      }
      canvas.style.cursor=painting?'crosshair':'';
      q('hint').textContent=painting?tr('Draw on the weapon. Choose Rotate to turn it.','Rajzolj a fegyverre. A Forgatás gombbal fordíthatod el.'):
        tr('Drag to rotate. Scroll to zoom.','Forgatás húzással, nagyítás görgővel.');
    }
    function preview(useLocal){
      if(!alive())return;
      native?.stop();native=null;
      local=Boolean(model&&useLocal);paintDirty=true;painting=index===1;
      canvas.hidden=!local;q('native').hidden=true;q('feedback').hidden=true;
      if(local){
        render??=viewer(canvas);
        if(!render)message(tr('WebGL is unavailable.','A WebGL nem érhető el.'));
      }else{
        native=gamePreview(target,alive,()=>{modelControls();timing();});
        native.painting(painting);
      }
      compare=false;resetView();modelControls();refresh();timing();
    }
    let yaw=-.49,pitch=.21,zoom=1,spin,frame=0,dirty=true,paintDirty=true,io=0;
    const draw=(now=performance.now())=>{
      frame=0;if(!alive()||document.hidden)return;
      if(local?(!render||!model):!native?.ready)return;
      if(!local){
        const original=!painted()&&!previewArt;
        native.appearance(compare?{}:d.filters,compare?'off':d.mode,d.speed);
        if(compare||original){native.update(null);dirty=false;return;}
      }
      if(paintDirty){
        const active=previewArt||texture;
        if(tint.width!==active.width)tint.width=active.width;
        if(tint.height!==active.height)tint.height=active.height;
        const c=tint.getContext('2d');
        c.clearRect(0,0,tint.width,tint.height);
        c.filter=local?filterCSS(d.filters):'none';
        c.drawImage(active,0,0);paintDirty=false;
      }
      if(local)render.draw(dirty?tint:null,yaw,pitch,zoom,model,d.mode,phase(now,d.speed));
      else if(dirty)native.update(tint);
      dirty=false;
    };
    const request=(image=false)=>{
      dirty||=image;
      if(!frame&&alive()&&(local||native))frame=requestAnimationFrame(draw);
    };
    const animate=clock(alive,now=>{if(!frame)draw(now);});
    const timing=()=>{
      request(true);
      animate.start(!compare&&local&&render&&d.mode!=='off');
    };
    function update(refreshControls=true){
      paintDirty=true;
      if(compare){compare=false;timing();}else request(true);
      if(refreshControls)refresh();
    }
    const resize=val=>{
      q('zoom').value=String(Math.round(val));
      q('zoom').dispatchEvent(new Event('input',{bubbles:true}));
    };
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);spin={x:e.clientX,y:e.clientY,yaw,pitch};};
    canvas.onpointermove=e=>{if(spin){yaw=spin.yaw+(e.clientX-spin.x)*.014;pitch=spin.pitch+(e.clientY-spin.y)*.014;request();}};
    canvas.onlostpointercapture=canvas.onpointerup=()=>{spin=null;};
    q('native').parentElement.onwheel=e=>{e.preventDefault();resize(zoom*100+(e.deltaY<0?10:-10));};
    canvas.onkeydown=e=>{
      if(!e.key.startsWith('Arrow'))return;e.preventDefault();
      yaw+=e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0;
      pitch+=e.key==='ArrowDown'?.2:e.key==='ArrowUp'?-.2:0;request();
    };
    function snapshot(){
      const ink=surface(d.ink.width,d.ink.height);
      if(d.marked)ink.getContext('2d').drawImage(d.ink,0,0);
      return {mode:d.mode,speed:d.speed,filters:d.filters,base:d.base,baseURL:d.baseURL,ink,marked:d.marked,changed:d.changed,loaded:d.loaded,fromModel:d.fromModel};
    }
    function push(){
      loadingBase=false;io++;d.undo.push(snapshot());if(d.undo.length>(d.ink.width*d.ink.height>512*512?8:14))d.undo.shift();d.redo=[];
      d.changed=d.dirty=true;
    }
    function compose(first=true){
      if(texture.width!==d.ink.width)texture.width=d.ink.width;
      if(texture.height!==d.ink.height)texture.height=d.ink.height;
      const ctx=texture.getContext('2d');
      ctx.clearRect(0,0,texture.width,texture.height);
      if(d.base)ctx.drawImage(d.base,0,0);
      if(d.marked)ctx.drawImage(d.ink,0,0);
      update(first);
    }
    function write(img,w,h,layer,url=''){
      d.baseURL=img?url:'';
      d.base=img?surface(w,h):null;
      if(img){
        const ctx=d.base.getContext('2d');
        ctx.imageSmoothingEnabled=img.width>=w;
        ctx.drawImage(img,0,0,w,h);
      }
      d.ink=surface(w,h);d.marked=!!layer;
      if(layer)d.ink.getContext('2d').drawImage(layer,0,0,w,h);
      compose();
    }
    function history(key){
      if(loadingBase)return;
      const f=d[key].pop();if(!f)return;
      io++;d[key==='undo'?'redo':'undo'].push(snapshot());
      Object.assign(d,f,{dirty:true});compose();syncMotion();
    }
    function resetView(){
      yaw=model&&model.extent[2]>model.extent[0]?Math.PI/2:0;
      pitch=0;resize(100);
    }
    function writeMap(image,edit){
      const scale=resolution/Math.max(image.width,image.height);
      if(edit)push();d.fromModel=!edit;
      write(image,Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
    }
    async function openMap(file){
      const id=io,image=await createImageBitmap(file);
      try{if(alive()&&id===io)writeMap(image,true);}finally{image.close();}
    }
    function modelStatus(status){
      const label=q('model-info');label.hidden=!status;label.textContent=status;
      if(status)label.closest('details').open=true;
    }
    // undefined restores the per-item preview. null explicitly removes it.
    async function changeModel(files){
      const job=++modelJob,revision=io,current=()=>alive()&&job===modelJob;
      controller?.abort();controller=new AbortController();
      let next,image;
      if(files!==undefined)modelStatus(files?tr('Reading model…','Modell beolvasása…'):'');
      try{
        if(files===undefined){
          next=await api.modelAsset(target.source);
          if(!next){if(current())preview(false);return;}
        }else next=files?await readModel(files,controller.signal):null;
        if(!current())return;
        if(next){
          const {vertices,extent,name}=next;
          if(!(vertices instanceof Float32Array)||!vertices.length||vertices.length%27||vertices.length>27*120000||
             !Array.isArray(extent)||extent.length!==3||!extent.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||
             typeof name!=='string')throw Error('invalid');
          if(next.image){
            if(!(next.image instanceof Blob)||next.image.size>8*1024*1024)throw Error('invalid');
            if(files||(!slot.skinURL&&!d.loaded&&!d.changed))image=await createImageBitmap(next.image);
          }
        }
        if(!current())return;
        if(files!==undefined)await api.modelAsset(target.source,next);
        if(!current())return;
        model=next;
        if(io===revision&&!d.loaded&&!d.changed&&!slot.skinURL){
          if(image)writeMap(image,false);
          else if(d.fromModel){d.fromModel=false;write(null,resolution,resolution);}
        }
        preview(!!model);
        if(files!==undefined)modelStatus('');
      }catch(err){
        if(!current())return;
        if(files===undefined)preview(false);
        const errors={
          local:tr('Select all local dependencies together. Remote URLs cannot be opened.','Jelöld ki együtt a szükséges fájlokat. Távoli URL nem használható.'),
          uv:tr('This model has no UV coordinates.','A modellről hiányoznak az UV-koordináták.'),
          atlas:tr('Use one shared color texture.','Használj egy közös színtextúrát.'),
          size:tr('Limit: 24 MiB, 120,000 triangles, 8 MiB per image.','Legfeljebb 24 MiB, 120 000 háromszög és 8 MiB képenként.'),
          select:tr('Select one OBJ, GLB or glTF model.','Egyetlen OBJ, GLB vagy glTF modellt válassz.'),
          format:tr('Use an uncompressed static mesh with a PNG, JPEG or WebP texture.','Tömörítetlen statikus modell és PNG, JPEG vagy WebP textúra szükséges.'),
          QuotaExceededError:tr('Insufficient local storage.','Kevés a helyi tárhely.')
        };
        const key=err.name==='QuotaExceededError'?err.name:err.message;
        modelStatus(Object.hasOwn(errors,key)?errors[key]:tr('Could not open this model or its texture.','A modell vagy a hozzá tartozó kép nem nyitható meg.'));
      }finally{image?.close();}
    }
    const paletteKey='ksclient.studio.colors.v1';
    const validColor=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
    let colors=[];
    if(index===1){
      try{
        const saved=JSON.parse(localStorage.getItem(paletteKey)||'[]');
        if(Array.isArray(saved))colors=[...new Set(saved.filter(validColor).map(c=>c.toLowerCase()))].slice(0,10);
      }catch{}
    }
    function showColors(note=''){
      if(index!==1)return;
      const key=i=>String((i+1)%10);
      const group=q('colors');
      group.hidden=!colors.length;
      if(group.dataset.list!==colors.join()){
        group.dataset.list=colors.join();
        group.innerHTML=colors.map((c,i)=>swatch(c,key(i))).join('');
        Array.from(group.children).forEach((b,i)=>b.dataset.key=key(i));
      }
      q('palette-count').textContent=colors.length+' / 10';
      for(const b of node.querySelectorAll('[data-color]'))b.setAttribute('aria-pressed',String(b.dataset.color===brush));
      action('save-color').disabled=colors.includes(brush)||colors.length>=10;
      action('remove-color').disabled=!colors.includes(brush);
      q('palette-status').textContent=note||(colors.length?
        tr('Keys 1–9 and 0 select saved colors.','Az 1–9 és a 0 billentyűvel válthatsz színt.'):
        tr('Save a color to use it on any weapon.','A mentett színeket minden fegyveren használhatod.'));
    }
    function changePalette(add){
      const next=add?[...colors,brush]:colors.filter(c=>c!==brush);
      if(next.length>10||new Set(next).size!==next.length)return;
      try{localStorage.setItem(paletteKey,JSON.stringify(next));}
      catch{return showColors(tr('Could not save your palette.','A színeket nem sikerült menteni.'));}
      colors=next;showColors();
    }
    function setBrush(hex,typing=false){
      if(!validColor(hex))return;
      brush=q('ink').value=hex.toLowerCase();
      if(!typing)q('hex').value=brush.toUpperCase();
      q('hex').removeAttribute('aria-invalid');
      showColors();
      if(tool==='erase'||tool==='pipette')choose('pen');
      mode(true);
    }
    let finishStroke=null;
    function shortcuts(e){
      if(!alive()||index!==1||!node.getClientRects().length||e.isComposing||e.altKey||artwork||loadingBase)return;
      const focused=e.composedPath()[0];
      if(focused?.matches?.('input[type=text],textarea,select,[contenteditable=true]'))return;
      const key=e.key.toLowerCase();
      let cmd;
      if(e.ctrlKey||e.metaKey){
        if(key==='z')cmd=e.shiftKey?'redo':'undo';
        else if(key==='y')cmd='redo';
      }else if(!e.shiftKey){
        if(/^\d$/.test(key)){
          const value=colors[(Number(key)+9)%10];
          if(value){e.preventDefault();e.stopImmediatePropagation();finishStroke?.();setBrush(value);}
          return;
        }
        cmd=({b:'pen',e:'erase',i:'pipette',r:'swap',h:'rotate-3d',m:'mirror','[':'smaller',']':'bigger'})[key];
      }
      if(!cmd)return;
      e.preventDefault();e.stopImmediatePropagation();
      finishStroke?.();
      if(cmd==='mirror')q('mirror').click();
      else if(cmd==='smaller'||cmd==='bigger'){
        q('size').value=radius+(cmd==='smaller'?-1:1);
        q('size').dispatchEvent(new Event('input',{bubbles:true}));
      }else action(cmd)?.click();
    }
    if(index===1){
      showColors();
      for(const [id,key] of [['undo','Ctrl+Z'],['redo','Ctrl+Y'],['pen','B'],['erase','E'],['pipette','I'],['swap','R'],['rotate-3d','H']]){
        const b=action(id);b.title=b.textContent+' ('+key+')';
        if(id==='undo'||id==='redo'){
          const hint=document.createElement('kbd');hint.textContent=key;b.append(hint);
        }
      }
      window.addEventListener('keydown',shortcuts,true);
    }
    function choose(key){
      tool=key;
      q('replace-options').hidden=key!=='swap';
      q('size').disabled=key==='swap'||key==='pipette';
      q('mirror').disabled=key==='swap'||key==='pipette';
      for(const btn of node.querySelectorAll('.tools button'))btn.setAttribute('aria-pressed',String(btn.dataset.do===key));
    }
    // The source bitmap is private to this editor session. Only a fitted
    // paint texture gets saved. Repositioning is one undoable operation.
    let artwork=null,angle=0,artFrame=0,fileJob=0,previewArt=null,wasPainting=false;
    const placement=()=>local?render?.layout:native?.layout;
    const waitForModel=()=>tr('Wait for a 3D model with UVs to load.','Várd meg a 3D modell betöltését. UV-térképes modell szükséges.');
    function positionArt(final=false){
      if(artFrame)cancelAnimationFrame(artFrame);
      artFrame=0;
      if(!alive()||!artwork||!placement())return;
      const mode=q('layout').value;
      q('transform').hidden=mode==='stretch';
      const fitted=wrap.wrap(placement(),artwork,mode,+q('art-scale').value,+q('art-x').value,+q('art-y').value,angle,q('art-preview'),final!==true);
      if(final===true)return fitted;
      previewArt=fitted;
      if(d.marked)previewArt.getContext('2d').drawImage(d.ink,0,0,fitted.width,fitted.height);
      update(false);
      return fitted;
    }
    function finishArt(accept=false){
      fileJob++;
      if(!artwork)return;
      const fitted=accept&&positionArt(true);
      if(artFrame)cancelAnimationFrame(artFrame);
      artFrame=0;artwork.close();artwork=previewArt=null;q('wrap-panel').hidden=true;
      node.classList.remove('placing');
      mode(wasPainting);
      if(fitted){
        push();d.fromModel=false;
        write(fitted,resolution,resolution,d.marked?d.ink:null);
      }else update();
    }
    async function importArt(file){
      if(!file)return;
      if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>12*1024*1024)throw Error(tr('Use PNG, JPEG or WebP up to 12 MiB.','Legfeljebb 12 MiB méretű PNG, JPEG vagy WebP szükséges.'));
      if(!placement())throw Error(waitForModel());
      const job=++fileJob,revision=io;
      let img;
      try{img=await createImageBitmap(file);}catch{throw Error(tr('Cannot open this image.','A kép nem nyitható meg.'));}
      if(!alive()||job!==fileJob||revision!==io||!placement()){img.close();return;}
      if(img.width*img.height>33554432||img.width>8192||img.height>8192){img.close();throw Error(tr('Image too large.','A kép túl nagy.'));}
      finishArt();wasPainting=painting;mode(false);compare=false;node.classList.add('placing');
      artwork=img;angle=0;q('layout').value='cover';
      q('wrap-panel').hidden=false;
      for(const name of ['art-scale','art-x','art-y']){
        const field=q(name);field.value=name==='art-scale'?100:0;
        node.querySelector('[data-val="'+name+'"]').textContent=field.value+'%';
      }
      positionArt();message('');q('wrap-panel').scrollIntoView({block:'nearest'});
    }
    if(index===1){
      const pad=q('art-preview');
      let dragImage=null;
      pad.onpointerdown=e=>{
        if(e.button!==0||q('layout').value==='stretch')return;
        pad.setPointerCapture(e.pointerId);
        dragImage={x:e.clientX,y:e.clientY,h:+q('art-x').value,v:+q('art-y').value,rect:pad.getBoundingClientRect()};
      };
      pad.onpointermove=e=>{
        if(!dragImage||!pad.hasPointerCapture(e.pointerId))return;
        const {x,y,h,v,rect}=dragImage;
        q('art-x').value=h+100*(e.clientX-x)/rect.width;
        q('art-y').value=v+100*(e.clientY-y)/rect.height;
        for(const name of ['art-x','art-y'])q(name).dispatchEvent(new Event('input',{bubbles:true}));
      };
      pad.onlostpointercapture=pad.onpointerup=()=>{dragImage=null;};
      node.ondragover=e=>{
        if(!Array.from(e.dataTransfer.types).includes('Files'))return;
        e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';node.classList.add('receiving');
      };
      node.ondragleave=e=>{if(!node.contains(e.relatedTarget))node.classList.remove('receiving');};
      node.ondrop=guard(e=>{
        e.preventDefault();e.stopPropagation();node.classList.remove('receiving');
        return importArt(e.dataTransfer.files[0]);
      });
    }
    function mode(paint){
      painting=index===1&&paint;
      if(painting&&compare){compare=false;refresh();timing();}
      native?.painting(painting);modelControls();
    }
    if(index===1){
      // A detached canvas stores the layers. Only the model is interactive.
      texture.className='paint';texture.hidden=true;q('paint').append(texture);choose(tool);
      let prev,stroke,start,side,origin,last,sideJob=0;
      function projectStroke(final){
        sideJob=0;
        if(!alive()||!side)return;
        const ink=d.ink.getContext('2d');
        ink.clearRect(0,0,texture.width,texture.height);
        ink.drawImage(d.undo.at(-1).ink,0,0);
        ink.save();if(tool==='erase')ink.globalCompositeOperation='destination-out';
        ink.drawImage(wrap.bake(placement(),side,false,null,final?resolution:resolution/2),0,0,texture.width,texture.height);
        ink.restore();compose(final);
      }
      const stage=q('native').parentElement;
      stage.tabIndex=0;
      const point=(e,rect)=>{
        const uv=local?render?.pick((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height):native?.pick(e.clientX,e.clientY,rect);
        if(!uv)return null;
        return {x:Math.min(texture.width-.5,uv[0]*texture.width),y:Math.min(texture.height-.5,uv[1]*texture.height)};
      };
      function replaceColor(point){
        const {width:w,height:h}=texture;
        const map=texture.getContext('2d').getImageData(0,0,w,h).data;
        const i=(Math.floor(point.y)*w+Math.floor(point.x))*4;
        if(!map[i+3])return message(tr('Pick a color from your custom layer.','Válassz színt a saját rétegedről.'));
        const dst=d.ink.getContext('2d'),layer=dst.getImageData(0,0,w,h),pixels=layer.data;
        const color=parseInt(brush.slice(1),16),r=color>>16,g=color>>8&255,b=color&255;
        const tolerance=+q('tolerance').value*2.55,limit=tolerance*tolerance*3;
        let touched=false;
        for(let j=0;j<map.length;j+=4){
          if(!map[j+3])continue;
          const dr=map[j]-map[i],dg=map[j+1]-map[i+1],db=map[j+2]-map[i+2];
          const distance=dr*dr+dg*dg+db*db;
          if(distance>limit)continue;
          // Feather the outer 25% of the range to keep soft edges on the stripe.
          const f=opacity*.01*(limit?Math.min(1,4*(1-distance/limit)):1);
          if(f<=0)continue;
          pixels[j]=map[j]+(r-map[j])*f;
          pixels[j+1]=map[j+1]+(g-map[j+1])*f;
          pixels[j+2]=map[j+2]+(b-map[j+2])*f;
          pixels[j+3]=map[j+3];touched=true;
        }
        if(!touched)return;
        push();d.marked=true;dst.putImageData(layer,0,0);compose();
      }
      function paint(e,first){
        if(loadingBase||compare||first&&e.button!==0)return;
        if(first)finishArt();
        const rect=local?e.currentTarget.getBoundingClientRect():native?.bounds();
        const here=point(e,rect);
        if(!here){prev=null;last={x:e.clientX,y:e.clientY};return;}
        if(tool==='swap')return replaceColor(here);
        if(tool==='pipette'){
          const rgb=texture.getContext('2d').getImageData(here.x,here.y,1,1).data;
          if(!rgb[3])return message(tr('Pick a color from your custom layer.','Válassz színt a saját rétegedről.'));
          setBrush('#'+Array.from(rgb.slice(0,3),v=>v.toString(16).padStart(2,'0')).join(''));return;
        }
        const layout=mirror&&placement();
        if(first){
          if(!d.marked&&tool==='erase')return;
          if(mirror&&!layout)return message(waitForModel());
          origin=last={x:e.clientX,y:e.clientY};prev=null;push();stroke=e.pointerId;e.currentTarget.setPointerCapture(stroke);
          side=layout?surface(Math.round(1024*Math.min(1,layout.ratio)),Math.round(1024*Math.min(1,1/layout.ratio))):null;
        }
        const shape=['line','rect','circle'].includes(tool);
        const ink=d.ink.getContext('2d'),c=side?side.getContext('2d'):ink;
        const {width:w,height:h}=c.canvas;
        let {x,y}=here;
        if(side){
          const k=Math.floor(y/texture.height*resolution)*resolution+Math.floor(x/texture.width*resolution);
          x=layout.u[k]*w/65536;y=layout.v[k]*h/65536;
        }
        if(first)start={x,y};
        if(shape&&!side){
          ink.clearRect(0,0,texture.width,texture.height);
          ink.drawImage(d.undo.at(-1).ink,0,0);
        }else if(side&&shape)c.clearRect(0,0,w,h);
        const a=shape?start:prev||{x:x-.01,y};
        c.save();c.lineWidth=radius;c.lineCap=c.lineJoin='round';c.strokeStyle=brush;c.globalAlpha=opacity/100;
        if(tool==='erase'&&!side)c.globalCompositeOperation='destination-out';
        c.beginPath();
        if(side){
          if(tool==='rect')c.rect(a.x,a.y,x-a.x,y-a.y);
          else if(tool==='circle')c.ellipse((a.x+x)/2,(a.y+y)/2,Math.abs(a.x-x)/2,Math.abs(a.y-y)/2,0,0,2*Math.PI);
          else{c.moveTo(a.x,a.y);c.lineTo(x,y);}
        }else{
          // Trace in screen space, breaking the stroke across gaps and UV seams.
          // Connecting only the UV endpoints would paint unrelated parts.
          const X=e.clientX,Y=e.clientY;
          if(shape)prev=null;
          const segment=(x0,y0,x1,y1)=>{
            const steps=Math.min(1536,Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0))));
            for(let i=0;i<=steps;i++){
              const pt=point({clientX:x0+(x1-x0)*i/steps,clientY:y0+(y1-y0)*i/steps},rect);
              if(pt){
                if(!prev||Math.hypot((pt.x-prev.x)/w,(pt.y-prev.y)/h)>.04)c.moveTo(pt.x-.01,pt.y);
                else if(!i)c.moveTo(prev.x,prev.y);
                c.lineTo(pt.x,pt.y);
              }
              prev=pt;
            }
          };
          const {x:x0,y:y0}=shape?origin:last;
          if(tool==='rect'){
            segment(x0,y0,X,y0);segment(X,y0,X,Y);segment(X,Y,x0,Y);segment(x0,Y,x0,y0);
          }else if(tool==='circle'){
            const cx=(X+x0)/2,cy=(Y+y0)/2,rx=X-cx,ry=Y-cy;
            let px=X,py=cy;
            for(let i=1;i<=64;i++){
              const nx=cx+rx*Math.cos(i*Math.PI/32),ny=cy+ry*Math.sin(i*Math.PI/32);
              segment(px,py,nx,ny);px=nx;py=ny;
            }
          }else segment(x0,y0,X,Y);
          last={x:X,y:Y};
        }
        c.stroke();c.restore();
        d.marked=true;prev={x,y};
        if(!side)compose(first);
        else if(!sideJob)sideJob=requestAnimationFrame(()=>projectStroke(false));
      }
      const rotate=canvas.onpointerdown,drag=canvas.onpointermove;
      canvas.onpointerdown=e=>painting?paint(e,true):rotate(e);
      canvas.onpointermove=e=>{if(e.pointerId===stroke)paint(e,false);else drag(e);};
      stage.onpointerdown=e=>{if(painting&&!local){e.preventDefault();stage.focus({preventScroll:true});paint(e,true);}};
      stage.onpointermove=e=>{if(painting&&!local&&e.pointerId===stroke)paint(e,false);};
      const release=()=>{
        if(side){cancelAnimationFrame(sideJob);projectStroke(true);}
        prev=spin=stroke=start=side=origin=last=null;
      };
      finishStroke=()=>{if(stroke!=null)release();};
      stage.onpointerup=stage.onlostpointercapture=canvas.onpointerup=canvas.onlostpointercapture=release;
    }
    // The local library is independent of the active loadout. Keep editable
    // paint and base layers separate. Never serialize the Inspect material.
    const load=url=>new Promise((resolve,reject)=>{
      const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
      img.onload=()=>resolve(img);img.onerror=()=>reject(Error(tr('Unable to open skin.','A skin nem nyitható meg.')));img.src=url;
    });
    async function serialize(localCopy=false){
      if(loadingBase)throw Error(tr('Loading skin…','Skin betöltése…'));
      const hasBase=!!d.base,paintOnly=!hasBase&&d.marked;
      const row={...d.filters,motion:d.mode,speed:d.speed,paintOnly};
      const reuse=d.baseURL&&(!localCopy||!d.baseURL.startsWith('https://'));
      const [base,ink]=await Promise.all([!hasBase?'':reuse?d.baseURL:wk().encodeSkin(d.base),d.marked?wk().encodeSkin(d.ink):'']);
      return {...row,skinURL:base||ink,inkURL:base?ink:''};
    }
    function syncMotion(){
      if(index===1){
        q('motion').value=d.mode;q('speed').value=d.speed;
        node.querySelector('[data-val="speed"]').textContent=d.speed+'%';
        if(d.mode!=='off')q('motion').closest('details').open=true;
      }
      timing();
    }
    function equip(row,reset=false){
      if(!reset&&api.hasPendingSkin())throw Error(tr('Apply your unsaved 3D skin in Weapon Studio first.','Előbb alkalmazd a Fegyverstúdióban függőben lévő 3D skint.'));
      wk().saveCreative(target.source,row.skinURL,row.motion,row.speed,row);
      Object.assign(slot,row);api.savedWeapon(target.source,reset);
    }
    function saved(){
      d.loaded=painted();d.dirty=d.changed=false;compare=false;
      syncMotion();refresh();message(tr('Saved. Restart KS Client for matches.','Mentve. Meccshez indítsd újra a klienst.'));
    }
    function replace(row,img=null,layer=null,reset=false){
      equip(row,reset);push();d.fromModel=false;
      d.filters=filters(row);d.mode=row.motion;d.speed=row.speed;
      const scale=img?resolution/Math.max(img.width,img.height):1;
      write(row.paintOnly?null:img,img?Math.max(1,Math.round(img.width*scale)):resolution,img?Math.max(1,Math.round(img.height*scale)):resolution,row.paintOnly?img:layer,row.skinURL);
      saved();
    }
    const note=text=>{q('library-info').textContent=text;};
    let copies=[],pending=false,removing='';
    function libraryState(preferred=''){
      removing='';q('copies').hidden=!copies.length;
      q('count').textContent=target.name+'  ·  '+copies.length+' / 32';
      q('saved').replaceChildren(...copies.map(row=>new Option(row.name,row.name)));
      if(preferred)q('saved').value=preferred;
      action('delete-copy').textContent=tr('Delete skin','Skin törlése');
      note(copies.length?tr('Saved on this device for ','Ezen az eszközön · ')+target.name:
        tr('No skins saved yet. Your designs will appear here.','Még nincs mentett skin. A mentett mintáid itt jelennek meg.'));
    }
    async function manage(id){
      if(pending)return;
      let name=q('skin-name').value.trim();const key=q('saved').value;
      const selected=copies.find(s=>s.name===key),rev=io;
      pending=true;
      for(const b of q('library').querySelectorAll('button'))b.disabled=true;
      try{
        if(id==='init'){
          const writing=libraryWrites.get(target.source);
          copies=(await (writing||api.skinLibrary(target.source)))||[];
          if(alive())libraryState();
          return;
        }
        if(id==='save-copy'){
          if(!name){
            let i=1;
            do{name=gun+' '+i++;}while(copies.some(row=>row.name.toLowerCase()===name.toLowerCase()));
          }
          note(tr('Saving…','Mentés…'));
          // An explicit save belongs to the selected weapon even if the
          // editor is unmounted while the browser is compressing the WebP.
          const write=serialize(true).then(row=>{
            if(!row.skinURL&&row.motion==='off'&&!row.hue&&row.brightness===100&&row.saturation===100)
              throw Error(tr('Customize your weapon first.','Előbb módosítsd a fegyver kinézetét.'));
            return api.skinLibrary(target.source,{add:{...row,name}});
          });
          libraryWrites.set(target.source,write);
          try{copies=await write;}
          finally{libraryWrites.delete(target.source);}
          if(!alive())return;
          q('skin-name').value='';libraryState(name);
          note(tr('Saved on this device · ','Helyben mentve · ')+name);
        }else if(selected&&id==='delete-copy'){
          if(removing!==key){
            removing=key;action(id).textContent=tr('Confirm deletion','Törlés megerősítése');
            return note(tr('Only this saved copy will be removed.','Csak ez a mentett példány törlődik.'));
          }
          copies=await api.skinLibrary(target.source,{remove:key});
          if(alive())libraryState();
        }else if(selected&&id==='use-copy'){
          const [image,layer]=await Promise.all([selected.skinURL?load(selected.skinURL):null,selected.inkURL?load(selected.inkURL):null]);
          if(!alive()||rev!==io||artwork)return;
          replace(selected,image,layer);libraryState(key);
          note(tr('Equipped. Restart for matches.','Alkalmazva. Meccshez indítsd újra a klienst.'));
        }
      }catch(err){
        if(alive())note(err.name==='QuotaExceededError'?tr('Insufficient local storage.','Kevés a helyi tárhely.'):err.message);
      }finally{
        pending=false;
        if(alive())for(const b of q('library').querySelectorAll('button'))b.disabled=false;
      }
    }
    if(api.skinLibrary)manage('init');else q('library').hidden=true;
    q('skin-name').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();action('save-copy').click();}};
    node.oninput=e=>{
      const id=e.target.dataset.id,value=e.target.value;
      if(id==='zoom'){zoom=Number(value)/100;native?.zoom(zoom);request();}
      if(artwork&&(id==='layout'||id?.startsWith('art-'))&&!artFrame)artFrame=requestAnimationFrame(positionArt);
      if(id==='ink')setBrush(value);
      if(id==='hex'){
        const hex=value.startsWith('#')?value:'#'+value;
        if(validColor(hex))setBrush(hex,true);
        else{q('hex').setAttribute('aria-invalid','true');action('save-color').disabled=true;}
      }
      if(id==='size')radius=+value;
      if(id==='opacity')opacity=+value;
      if(id==='mirror')mirror=e.target.checked;
      if(id==='motion'||id==='speed'){d.dirty=true;d[id==='motion'?'mode':id]=id==='speed'?+value:value;refresh();timing();}
    };
    node.onchange=guard(async e=>{
      if(e.target===q('hex')){
        const value=e.target.value.replace(/^#/,'');
        const hex='#'+(value.length===3?value.replace(/./g,'$&$&'):value);
        setBrush(validColor(hex)?hex:brush);return;
      }
      if(e.target===q('saved')){libraryState(e.target.value);return;}
      if(e.target===q('weapon')){api.chooseWeapon(e.target.value);mount(root);return;}
      if(e.target===q('model')){
        finishArt();const files=Array.from(e.target.files);e.target.value='';
        if(files.length)return changeModel(files);
        return;
      }
      if(e.target!==q('upload'))return;
      const file=e.target.files[0];e.target.value='';if(!file)return;
      await importArt(file);
    });
    node.onclick=guard(async e=>{
      const id=e.target.closest('button')?.dataset.do;
      if(id==='rotate-art'&&artwork){angle=(angle+90)%360;positionArt();return;}
      if(id==='fix-art'||id==='cancel-art'){finishArt(id==='fix-art');return;}
      if(['retry','switch-model','ks-finish','remove-model','use-map','undo','redo','factory','fill','apply','export','clear'].includes(id))finishArt();
      if(id==='retry')return preview(false);
      if(id==='switch-model')return preview(!local);
      if(id==='compare'){compare=!compare;refresh();timing();}
      if(id==='reset')resetView();
      if(id==='ks-finish'){
        const layout=placement();
        if(!layout)return message(waitForModel());
        if(wrap.branded(gun)&&!wrap.logo.naturalWidth)return message(tr('Loading logo…','Logó betöltése…'));
        writeMap(wrap.apex(gun,layout),true);if(index===1){choose('pen');modelControls();}
      }
      if(id==='paint-3d'||id==='rotate-3d')mode(id==='paint-3d');
      if(id==='remove-model')return changeModel(null);
      if(id==='use-map'&&model?.image)return openMap(model.image);
      if(id==='flip'){yaw+=Math.PI;request();}
      if(id==='paint'){index=1;mount(root);return;}
      if(Object.hasOwn(tools,id)){choose(id);mode(true);}
      if(id==='save-color'||id==='remove-color')return changePalette(id==='save-color');
      if(e.target.dataset.color)return setBrush(e.target.dataset.color);
      if(id==='undo'||id==='redo')history(id);
      if(id==='clear'){push();d.marked=false;d.ink.getContext('2d').clearRect(0,0,texture.width,texture.height);compose();}
      if(id==='factory'){
        replace({skinURL:'',inkURL:'',paintOnly:false,motion:'off',speed:100,...filters({})},null,null,true);
        if(local)preview(false);
        q('info').textContent=tr('Factory skin restored.','Gyári skin visszaállítva.');
        return;
      }
      if(id?.endsWith('-copy'))return manage(id);
      if(id==='fill'&&loadingBase)return message(tr('Loading skin…','Skin betöltése…'));
      if(id==='fill'){
        push();d.marked=true;const c=d.ink.getContext('2d');
        c.save();c.fillStyle=brush;c.globalAlpha=opacity/100;c.fillRect(0,0,texture.width,texture.height);c.restore();compose();
      }
      if(id==='export')texture.toBlob(blob=>download(blob,'KS-skin.png'));
      if(id==='apply'){
        const revision=io;
        action('apply').disabled=true;action('apply').setAttribute('aria-busy','true');
        let row;
        try{row=await serialize();}
        finally{if(alive()){action('apply').removeAttribute('aria-busy');refresh();}}
        if(!alive()||io!==revision||row.motion!==d.mode||row.speed!==d.speed)return;
        equip(row);
        if(d.base)d.baseURL=row.skinURL;
        saved();
      }
    });
    if(!d.changed&&!d.loaded&&slot.skinURL&&/^(https:\/\/|data:image\/webp;base64,)/.test(slot.skinURL)){
      const id=++io;loadingBase=true;
      Promise.all([load(slot.skinURL),slot.inkURL?.startsWith('data:image/webp;base64,')?load(slot.inkURL):null]).then(([img,layer])=>{
        if(!alive()||io!==id)return;
        const scale=resolution/Math.max(img.width,img.height);
        loadingBase=false;d.loaded=true;write(slot.paintOnly?null:img,Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)),slot.paintOnly?img:layer,slot.skinURL);
      }).catch(()=>{if(alive()&&io===id){loadingBase=false;message(tr('The saved texture could not be opened.','A mentett textúra nem nyitható meg.'));}});
    }
    modelControls();refresh();timing();document.addEventListener('visibilitychange',timing);
    if(api.modelAsset)guard(()=>changeModel(undefined))();
    else preview(false);
    return ()=>{
      window.removeEventListener('keydown',shortcuts,true);
      animate.stop();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',timing);
      cancelAnimationFrame(artFrame);artwork?.close();
      native?.stop();controller?.abort();model=null;render?.dispose();
      if(!d.dirty)drafts.delete(target.source);
    };
  }

  function sound(node,alive,guard){
    const labels={
      menuSound:tr('Open KS settings','Beállítások megnyitása'),closeSound:tr('Close KS settings','Beállítások bezárása'),
      tabSound:tr('Switch settings tab','Lapváltás'),startSound:tr('Enter match','Belépés a meccsbe'),
      endSound:tr('Match results','Meccseredmény'),weaponSound:tr('Switch weapon','Fegyverváltás'),
      hitSound:tr('Hitmarker','Találat'),killSound:tr('Elimination','Ölés'),
      streakSound:tr('Next kill within 4 seconds','Újabb ölés 4 másodpercen belül'),deathSound:tr('Death','Halál')
    };
    const pack={menuSound:'Bubble',closeSound:'Blip',tabSound:'Tap',startSound:'Ignite',endSound:'Signal',
      weaponSound:'Latch',hitSound:'Prism',killSound:'Impact',streakSound:'Echo',deathSound:'Core'};
    let audio;
    const stopAudio=()=>{if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null;}};
    node.innerHTML='<div class="stack"><h3>'+names()[2]+'</h3><p>'+
      tr('MP3, WAV, Ogg or M4A up to 3 MB and 10 seconds. Hit sounds follow Kirka’s visible hitmarker. These cues play alongside the game audio.','MP3, WAV, Ogg vagy M4A, legfeljebb 3 MB és 10 másodperc. A találati hanghoz kapcsold be a Kirka találatjelzőjét. A jelzések a játék hangjaival együtt szólnak.')+
      '</p>'+(api.cues.length?'<div class="row">'+button('pack',tr('Use KS sound pack','KS hangcsomag bekapcsolása'),true)+button('mute',tr('Mute all custom cues','Egyedi hangok némítása'))+'</div>':'')+Object.entries(labels).map(([k,label])=>{
        const ready=!!api.clipURL(k),cue=get()[k+'Cue'];
        const sources='<select aria-label="'+esc(label)+'" data-id="'+k+'Cue">'+option('',api.assetMeta[k]||tr('Choose a sound','Válassz hangot'),cue)+api.cues.map(n=>option(n,'KS · '+n,cue)).join('')+'</select>';
        return '<div class="box sound" data-clip="'+k+'"><div><label><strong>'+esc(label)+'</strong><input type="checkbox" data-id="'+k+'Enabled" '+(get()[k+'Enabled']?'checked':'')+(ready?'':' disabled')+'></label><p>'+
          sources+'</p></div>'+
          pick(k,tr('Choose clip','Hang kiválasztása'),'audio/mpeg,audio/wav,audio/ogg,audio/mp4')+range(k+'Volume',tr('Volume','Hangerő'),clamp(get()[k+'Volume'],0,100,40),0,100)+
          '<div class="row">'+button('play',tr('Test','Próba'))+(api.assetURLs[k]?button('remove',tr('Delete upload','Saját hang törlése')):'')+'</div></div>';
      }).join('')+'<p>'+tr('Changes save automatically on this device.','A módosítások automatikusan mentődnek ezen a gépen.')+'</p></div>';
    for(const row of node.querySelectorAll('[data-clip]'))if(!api.clipURL(row.dataset.clip))for(const b of row.querySelectorAll('button'))b.disabled=true;
    node.oninput=e=>{if(audio&&e.target.type==='range'&&audio.dataset.key===e.target.closest('[data-clip]').dataset.clip)audio.volume=+e.target.value/100;};
    node.onchange=guard(async e=>{
      const field=e.target,key=field.dataset.id;
      if(key?.endsWith('SoundCue')){
        const id=key.slice(0,-3);
        if(!Object.hasOwn(labels,id)||field.value&&!api.cues.includes(field.value))return;
        stopAudio();
        commit({[key]:field.value,[id+'Enabled']:!!(field.value||api.assetURLs[id])});
        if(alive())mount(root);
        return;
      }
      if(field.type==='file'){
        const file=field.files[0];field.value='';if(!file)return;
        const bad=tr('Choose a playable clip up to 10 seconds and 3 MB.','Válassz lejátszható, legfeljebb 10 másodperces, 3 MB-os hangot.');
        if(file.size>3000000||!file.size||!/^audio\/(mpeg|wav|ogg|mp4)$/.test(file.type))throw Error(bad);
        const url=URL.createObjectURL(file),test=new Audio();
        field.disabled=true;
        try{
          await new Promise((ok,fail)=>{
            const timeout=setTimeout(()=>fail(Error(bad)),6000);
            test.onloadedmetadata=()=>{clearTimeout(timeout);test.duration>0&&test.duration<=10?ok():fail(Error(bad));};
            test.onerror=()=>{clearTimeout(timeout);fail(Error(bad));};
            test.src=url;
          });
          if(!alive())return;
          await api.saveSound(key,file);
          if(alive()){mount(root);message(tr('Saved locally.','Helyben mentve.'));}
        }finally{field.disabled=false;URL.revokeObjectURL(url);}
      }else if(field.type==='range'||field.type==='checkbox'){
        commit({[key]:field.type==='range'?+field.value:field.checked});
        if(!field.checked&&field.type==='checkbox')stopAudio();
      }
    });
    node.onclick=guard(async e=>{
      const btn=e.target.closest('button');if(!btn)return;
      stopAudio();
      if(['pack','mute'].includes(btn.dataset.do)){
        const patch={};
        for(const [id,cue] of Object.entries(pack)){
          if(btn.dataset.do==='pack')patch[id+'Cue']=cue;
          patch[id+'Enabled']=btn.dataset.do==='pack';
        }
        commit(patch);if(alive())mount(root);return;
      }
      const key=btn.closest('[data-clip]').dataset.clip;
      if(btn.dataset.do==='remove'){await api.saveSound(key,null);if(alive())mount(root);return;}
      audio=new Audio(api.clipURL(key));audio.dataset.key=key;
      audio.volume=+q(key+'Volume').value/100;await audio.play();
    });
    return stopAudio;
  }
  function reset(){
    unmount();drafts.clear();source='';draft=null;
  }
  return {mount,mountPreview,unmount,reset,select(i){if([0,1,2].includes(i))index=i;}};
};
})();
