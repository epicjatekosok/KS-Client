// KS Client licensing terms are in LICENSE and LICENSE.MIT.
// Offline regression, with no external requests or player data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const overlay=name=>path.join(src,'overlay',name);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']});
 try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(4500);
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><div id="app"><div id="view"><div class="hub-container"><div class="market"><div class="subject"><span class="name-skin">Echo</span></div></div></div></div></div><canvas id="game"></canvas>'}));
 await page.goto('https://kirka.io/');
 const inject=file=>page.addScriptTag({path:overlay(file+'.js')});
 await page.evaluate(()=>{
  window.nativeClicks=0;
  window.__KS_PUBLIC_STATS__={get:async()=>({data:[{name:'Ice',type:'LAR',average:200}],stamp:1})};
  document.documentElement.setAttribute('data-ks-game-theme','');
  localStorage.setItem('ksclient.settings.alpha',JSON.stringify({qualityProfile:'Custom',smoothGameEdges:false,textureFiltering:8,shotStyle:'Laser',shotColor:'#ff0000',shotSecondColor:'#ff0000',trailStyle:'Solid',trailColor:'#00ffff',holeStyle:'Minimal',holeColor:'#ff00ff'}));
 });
 await page.addStyleTag({content:'html{--ks-visual-bg:#111217;--ks-visual-card:#333333;--ks-visual-input:#181818;--ks-visual-panel:#161616;--ks-visual-control:#222222;--ks-visual-surface-light:0%;--ks-visual-bar:#111111} body{--test-1:#2f3957;--test-2:#37477c;--test-3:#202639;--test-4:#3c4b68;--test-5:#3b4975;--test-6:#26335b} .subject,.offer-item,.inv-item{display:inline-block;width:122px;height:80px}.trade-overlay{position:fixed;inset:120px}.inv-item{background:var(--test-5)}'});
 await page.addStyleTag({path:overlay('lobby_theme.css')});
 await inject('kirka_menu_scope'); await inject('kirka_stats');
 const card=page.locator('#ks-public-card-actions button');
 await card.first().waitFor();
 await page.evaluate(()=>document.querySelector('.market').insertAdjacentHTML('beforeend','<div class="input"><div class="selected open"></div><div class="items"></div></div>'));
 await card.first().waitFor({state:'hidden'});
 await page.evaluate(()=>document.querySelector('.input').remove());
 await card.first().waitFor();
 await page.evaluate(()=>{
   document.body.insertAdjacentHTML('beforeend','<section class="vm--container"><div class="vm--overlay"></div><div class="vm--modal"><div class="trade-overlay"><div class="trade-window"><div class="trade-inv"><div class="inv-item" draggable="true"><span class="ii-name">Ice</span></div></div><div class="offer-panel"><div class="offer-item"><span class="oi-name">Fire</span></div></div></div></div></div></section>');
   document.querySelector('.inv-item').onclick=()=>nativeClicks++;
 });
 const ice=page.locator('[title="Skin details · Ice"]');
 await ice.waitFor();
 assert.equal(await page.locator('#ks-public-card-actions button:visible').count(),2);
 const [b,c]=await Promise.all([ice.boundingBox(),page.locator('.inv-item').boundingBox()]);
 assert(b.x>=c.x && b.y>=c.y && b.x+b.width<=c.x+c.width && b.y+b.height<=c.y+c.height,JSON.stringify({b,c}));
 assert.equal(await page.locator('.trade-window').evaluate(n=>getComputedStyle(n).getPropertyValue('--test-1').trim()),'#333333');
 await ice.click();await page.getByRole('heading',{name:'Ice',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>nativeClicks),0);
 await page.keyboard.press('Escape');
 await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<div class="vm--container confirm"><div class="vm--modal">Confirm</div></div>'));
 await ice.waitFor({state:'hidden'});
 await page.evaluate(()=>document.querySelector('.confirm').remove());
 await ice.waitFor();
 await page.evaluate(()=>document.querySelector('.vm--container').remove());
 await ice.waitFor({state:'detached'});
 console.log('PASS theme, private trade anchors, item lookup, click isolation, confirmations and Market dropdown');
 await inject('integration_bootstrap');await inject('combat_graphics');
 const result=await page.evaluate(()=>{
  const gl=document.querySelector('#game').getContext('webgl2',{premultipliedAlpha:false});
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  const levels=[];
  for(const n of [0,2,4,8,16]){
   __KS_RENDER_OBSERVER__.setQuality('Custom',false,n);
   for(const filter of [9986,9984,9985,9987]){
    const t=gl.createTexture();gl.bindTexture(3553,t);
    gl.texImage2D(3553,0,gl.RGBA,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(3553,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(3553,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.generateMipmap(3553);
    const an=gl.getTexParameter(3553,ext.TEXTURE_MAX_ANISOTROPY_EXT);
    const mag=gl.getTexParameter(3553,gl.TEXTURE_MAG_FILTER);
    const min=gl.getTexParameter(3553,gl.TEXTURE_MIN_FILTER);
    if(an!==(n&&filter!==9984?Math.min(n,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1)||mag!==9728||min!==(n&&filter!==9984?9987:filter))throw Error(JSON.stringify({n,filter,mag,min,an}));
    levels.push(an);gl.deleteTexture(t);
   }
  }
  // Player skin/hand (nearest mip), weapon (linear mip) and unrelated HUD.
  const sample=(src,filter)=>{
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   const c=document.createElement('canvas');c.width=c.height=64;c.src=src;
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.generateMipmap(gl.TEXTURE_2D);return t;
  };
  const skin=sample('data:image/png;base64,fixture',9984);
  const remote=sample('https://api2.kirka.io/api/skin-texture/fixture/v1.webp',9984);
  const weapon=sample('',9986),hud=sample('https://kirka.io/icon.png',9984);
  for(const n of [16,2,0,8]){
   gl.bindTexture(gl.TEXTURE_2D,hud);
   __KS_RENDER_OBSERVER__.setQuality('Custom',false,n);
   if(gl.getParameter(gl.TEXTURE_BINDING_2D)!==hud)throw Error('changed active texture');
   for(const t of [skin,remote,weapon,hud]){
    gl.bindTexture(gl.TEXTURE_2D,t);
    const af=gl.getTexParameter(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT);
    const min=gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER);
    const expected=t===weapon?(n?9987:9986):n&&t!==hud?9986:9984;
    if(af!==(n&&t===weapon?Math.min(n,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1)
       ||min!==expected||gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER)!==gl.NEAREST)
      throw Error('model filter switch '+[n,af,min]);
   }
  }
  for(const t of [skin,remote,weapon,hud])gl.deleteTexture(t);
  function program(vertex,frag){
   const p=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);gl.attachShader(p,sh)
   }
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   gl.useProgram(p);return p;
  }
  const pixels=[];
  for(const entry of ['main','fxMain']){
   const p=program('attribute vec2 point; attribute float waveOffset; varying float vAlpha; void alignXToDir(){} void main(){float age=0.1;float t=point.x*0.5+0.5;float s=1.0;float trailFade=1.0-t;float lifeAlpha=1.0;gl_Position=vec4(point*4.0,0.,4.0);vAlpha=lifeAlpha * 0.035 * s * trailFade;}',
    'precision highp float; varying float vAlpha; /* void main() {} */ void '+entry+'(){gl_FragColor=vec4(1.0,1.0,1.0,vAlpha);}'+(entry==='main'?'':'void main(){fxMain();}'));
   const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   const loc=gl.getAttribLocation(p,'point');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
   gl.drawArrays(gl.TRIANGLES,0,3);
   for(const x of [270,60]){
    const px=new Uint8Array(4);gl.readPixels(x,60,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);pixels.push([...px]);
   }
  }
  return {levels,pixels,error:gl.getError()};
 });
 for(let i=0;i<4;i+=2){
  const [head,tail]=result.pixels.slice(i,i+2);
  assert(head[0]>220&&head[1]<15&&head[2]<15&&head[3]>160,JSON.stringify(result));
  assert(tail[0]<10&&tail[1]>200&&tail[2]>200&&tail[3]>20,JSON.stringify(result));
 }
 assert.equal(result.error,0);console.log('PASS baseline and wrapped bullet and trail colors, filtering without AA',result);
 const impact=await page.evaluate(() => {
          const gl=document.getElementById('game').getContext('webgl2',{premultipliedAlpha:false});
          const p=gl.createProgram();
          const vs=`#version 300 es
#define varying out
#define attribute in
#define USE_INSTANCING
#ifdef USE_INSTANCING
attribute mat4 instanceMatrix;
#endif
attribute vec3 position;
void main(){ vec3 transformed = vec3( position );gl_Position=vec4(transformed*2.0,1.0);}`;
          const fs=`#version 300 es
#define varying in
precision highp float;uniform vec3 diffuse;uniform float opacity;out vec4 color;
void fxMain(){vec4 diffuseColor=vec4(diffuse,opacity);color=diffuseColor;}
void main(){fxMain();}`;
          for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
            const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(p,s);
          }
          gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
          gl.useProgram(p);
          const position=gl.getAttribLocation(p,'position');
          const vertex=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
          gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),gl.STATIC_DRAW);
          gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,3,gl.FLOAT,false,0,0);
          const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,2,3,0]),gl.STATIC_DRAW);
          const diffuse=gl.getUniformLocation(p,'diffuse'),alpha=gl.getUniformLocation(p,'opacity');
          gl.uniform1f(alpha,.7);
          function sample(instances){
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,instances);
            const px=new Uint8Array(4);gl.readPixels(150,75,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [...px];
          }
          const hole=sample(20),other=sample(19);
          gl.uniform3f(diffuse,1,1,1);
          return [hole,other,sample(20), gl.getError()];
        });
 assert(impact[0][0]>245&&impact[0][2]>245&&impact[0][1]<5&&impact[0][3]>=172&&impact[0][3]<=184);
 assert.deepEqual(impact[1].slice(0,3),[0,0,0]);
 assert.deepEqual(impact[2].slice(0,3),[255,255,255]);
 assert.equal(impact[3],0);
 console.log('PASS impact opacity and material isolation',impact);
 await page.goto('https://kirka.io/');
 await page.evaluate(()=>{window.__KS_NATIVE__={post:()=>{}}});
 await inject('overlay');
 await page.evaluate(()=>window.__KS_CLIENT__.open());
 await page.locator('[data-group="Updates"]').click();
 await page.locator('.ks-subtab[data-tab="Version History"]').click();
 const first=page.locator('.ks-release').first();
 assert((await first.locator('summary').innerText()).includes('KS Client '+require(path.join(src,'package.json')).version));
 const version=require(path.join(src,'package.json')).version;
 const previous=Array.from({length:Number(version.split('.')[2])},(_,i)=>'1.1.'+i).reverse();
 for(const [i,v] of [...previous,'1.0.87','1.0.86'].entries())
   assert((await page.locator('.ks-release summary').nth(i+1).innerText()).includes(v));
 assert(await first.evaluate(el=>el.open));
 const notes=require('node:fs').readFileSync(path.resolve(__dirname,'../RELEASE_'+version.replaceAll('.','')+'_EN.md'),'utf8');
 const lines=notes.split(/\r?\n/).filter(s=>s.startsWith('- ')).map(s=>s.slice(2));
 assert(lines.length>0);
 assert.deepEqual(await first.locator('li').allTextContents(),lines);
 assert.deepEqual(errors,[]);
 console.log('PASS KS Settings Update History');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
