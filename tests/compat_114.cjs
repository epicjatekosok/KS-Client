// Real WebGL, synthetic texture pixels. Exercise the minimum scale on a VITA
// skin and invalidate that association when the engine recycles the texture.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');

// Simulate native paints, with the same foreground transitions as Electron.
function pacing(){
 const vm=require('node:vm'),fs=require('node:fs');
 let now=0,id=0,focused=true;
 const events={},raf=new Map(),layers=new Set(),timers=new Map(),replies=[];
 const doc={
   hidden:false,pointerLockElement:{id:'game'},hasFocus:()=>focused,
   addEventListener:(key,fn)=>events[key]=fn,removeEventListener:()=>{},
   documentElement:{setAttribute(){},removeAttribute(){}},
   body:{appendChild(el){el.isConnected=true;layers.add(el)}},
   createElement(){return {style:{},setAttribute(name){this.kind=name},
     animate(){return {cancel(){}}},remove(){this.isConnected=false;layers.delete(this)}}}
 };
 const win={addEventListener:doc.addEventListener,
   requestAnimationFrame:fn=>(raf.set(++id,fn),id),
   cancelAnimationFrame:key=>raf.delete(key),
   __KS_FRAME_CLOCK__:{wake:ms=>({then:fn=>replies.push({due:now+ms,fn})})}
 };
 vm.runInNewContext(fs.readFileSync(path.join(src,'overlay/frame_pacer.js'),'utf8'),{
   window:win,document:doc,location:{protocol:'https:',hostname:'kirka.io'},
   localStorage:{getItem:()=>null},performance:{now:()=>now},
   setTimeout:(fn,delay)=>(timers.set(++id,{fn,delay}),id),clearTimeout:i=>timers.delete(i)
 });
 const p=win.__KS_FRAME_PACER__;
 const animated=()=>[...layers].filter(el=>el.kind==='data-ks-unlocked-paint').length;
 p.setDisplaySync(false);p.trackGameContext(null,true);
 for(const limit of [60,280,360,500,600,1000,2000,0,1000]){
   p.setLimit(limit);assert.equal(animated(),Number(limit===1000||limit===0));
 }
 p.setMenuLimited(true,30);assert.equal(animated(),0);
 p.setMenuLimited(false);p.setActivityLimit(60);assert.equal(animated(),0);
 p.setActivityLimit(0);assert.equal(animated(),1);
 focused=false;events.blur();assert.equal(animated(),0);
 focused=true;events.focus();assert.equal(animated(),1);
 doc.hidden=true;events.visibilitychange();assert.equal(animated(),0);
 doc.hidden=false;events.visibilitychange();
 doc.pointerLockElement=null;events.pointerlockchange();assert.equal(layers.size,0);
 doc.pointerLockElement={id:'game'};events.pointerlockchange();assert.equal(animated(),1);
 p.trackGameContext(null,false);assert.equal(animated(),0);
 p.trackGameContext(null,true);p.setDisplaySync(true);assert.equal(animated(),0);
 p.setDisplaySync(false);
 let calls=0,next;
 const native=new Set();
 function loop(ts){assert(native.has(ts));calls++;next=win.requestAnimationFrame(loop)}
 next=win.requestAnimationFrame(loop);
 // 4,000 native opportunities in one second. A graphics hint may not
 // bypass the limit, synthesize timestamps, or turn the lobby into a match.
 for(let i=0;i<4000;i++){
   now=i/4;
   while(replies.length&&replies[0].due<=now)replies.shift().fn(true);
   const batch=[...raf.values()];raf.clear();native.add(now);
   for(const fn of batch)fn(now);
 }
 assert.equal(calls,1000);
 assert.equal(p.getStats().timerWakes,0);
 win.cancelAnimationFrame(next);
 for(const {fn} of replies)fn(true);
 assert.equal(raf.size,0);assert.equal(timers.size,0);
 console.log('PASS 1,000 FPS pacing, actual native timestamps, cancellation and compositor scope');
}
pacing();

async function vita(){
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',r=>r.request().url().endsWith('.webp')?
   r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="blue"/></svg>'}):
   r.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="game"></canvas>'}));
  await page.goto('https://kirka.io/');
  await page.evaluate(()=>{
   window.__KS_GAME_RUNTIME__={scene:'match'};
   const source='https://kirka.io/assets/img/texture.b2a49027.webp';
   localStorage.setItem('ksclient.webgl.v114',JSON.stringify({enabled:true,
    weaponPoses:[{source,auto:true,name:'VITA',scale:50}],assetURL:source,original:true,hue:110}));
  });
  for(const name of ['integration_bootstrap','webgl_cosmetics'])await page.addScriptTag({path:path.join(src,'overlay',name+'.js')});
  const result=await page.evaluate(async()=>{
    const canvas=document.querySelector('#game'),gl=canvas.getContext('webgl2');
    Object.defineProperty(document,'pointerLockElement',{value:canvas,configurable:true});
    const p=gl.createProgram();
    function shader(type,text){
      const s=gl.createShader(type);
      gl.shaderSource(s,text);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);
    }
    shader(gl.VERTEX_SHADER,'#version 300 es\nuniform mat4 modelViewMatrix;out float v;void main(){v=modelViewMatrix[0][0];gl_PointSize=3.;gl_Position=vec4(0.,0.,0.,1.);}');
    shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;uniform sampler2D map;in float v;out vec4 col;void main(){col=vec4(v,texture(map,vec2(.5)).gb,1.);}');
    gl.linkProgram(p);gl.useProgram(p);
    const loc=gl.getUniformLocation(p,'modelViewMatrix');
    gl.uniform1i(gl.getUniformLocation(p,'map'),2);
    const mat=new Float32Array(20);for(let i=4;i<20;i+=5)mat[i]=1;
    const skin=gl.createTexture(),dynamic=gl.createTexture();
    const image=new Image();image.src='/assets/img/texture.27b557f7.webp';await image.decode();
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,skin);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    const data=new Uint8Array(16);
    const numeric=()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2,2,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    function draw(mask){
      gl.clear(mask);gl.uniformMatrix4fv(loc,false,mat,4,16);gl.drawArrays(gl.POINTS,0,1);
      const pixel=new Uint8Array(4);gl.readPixels(150,75,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return pixel[0];
    }
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dynamic);
    // Repeated numeric uploads to an unrelated unit must never clear the weapon binding.
    for(let i=0;i<120;i++)numeric();
    const world=draw(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT),weapon=draw(gl.DEPTH_BUFFER_BIT);
    const restored=gl.getUniform(p,loc)[0];
    gl.activeTexture(gl.TEXTURE2);numeric();
    draw(gl.COLOR_BUFFER_BIT);const recycled=draw(gl.DEPTH_BUFFER_BIT);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,2,2,gl.RGBA,gl.UNSIGNED_BYTE,data);
    draw(gl.COLOR_BUFFER_BIT);const overwritten=draw(gl.DEPTH_BUFFER_BIT);
    const status=__KS_WEBGL_COSMETICS__.getStatus();
    return {world,weapon,restored,recycled,overwritten,poses:status.matrixTransforms,tints:status.textureReplacements,error:gl.getError()};
  });
  assert(Math.abs(result.weapon-127.5)<=0.5);
  assert.deepEqual(result,{world:255,weapon:result.weapon,restored:1,recycled:255,overwritten:255,poses:1,tints:2,error:0});
  assert.deepEqual(errors,[]);
  console.log('PASS 50% VITA, world pass, tint, matrix restoration and recycled textures');
 }finally{await browser.close()}
}
vita().catch(e=>{console.error(e);process.exitCode=1});
