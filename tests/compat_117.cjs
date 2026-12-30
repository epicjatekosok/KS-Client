// Offline. Optional KS_TRACER_CAPTURE points to a local shader capture.
// KS_TRAIL_BENCH=1 also times interleaved batches on the same GPU context.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const names=['Fire','Plasma','Toxic','Lightning','Cryo','Void','Explosive','Laser','Christmas','Santa','Easter','Halloween'].map(s=>s+' VFX');
const fixture=[`#version 300 es
#define varying out
layout(location=0) in vec3 point;
uniform float time;
varying float vAlpha;
mat3 alignXToDir(vec3 dir){return mat3(1.0);}
void main(){
  float age=time, waveOffset=0.0, s=1.0, trailFade=1.0;
  float t=point.x, lifeAlpha=clamp(1.0-age/0.65,0.0,1.0);
  vec3 startPos=vec3(-2.7,float(gl_InstanceID-2)*0.45,-4.0);
  vec3 dir=vec3(1.,0.,0.);
  mat4 view=mat4(1.0), proj=mat4(1.0);
  proj[1][1]=1.77; proj[2][2]=0.; proj[3][3]=4.;
  vec3 posThree=point;
  posThree.yz*=0.55+age;
  vec3 world=startPos+vec3(t*5.4,posThree.yz);
  gl_Position=proj*view*vec4(world,1.0);
  vAlpha=lifeAlpha * 0.035 * s * trailFade;
}`,`#version 300 es
#define varying in
precision highp float;
varying float vAlpha;
out vec4 color;
void fxMain(){ color=vec4(1.0,1.0,1.0,vAlpha); }
void main(){fxMain();}`];

function link({style,fixture,capture,shots}){
  const gl=document.querySelector('#game').getContext('webgl2',{antialias:false});
  const draw=gl.drawElementsInstanced;
  const inputs=JSON.parse(localStorage.getItem('ksclient.settings.alpha'));
  function compile(pair){
    const program=gl.createProgram();
    const sources=[];
    for (const [i,type] of [gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].entries()){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,pair[i]);gl.compileShader(shader);gl.attachShader(program,shader);
    }
    // Capture the replacement sources to use on the shared benchmark context.
    const compileShader=gl.compileShader;
    gl.compileShader=function(shader){
      compileShader.call(gl,shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(style+' '+gl.getShaderInfoLog(shader));
      sources.push(gl.getShaderSource(shader));
    };
    gl.linkProgram(program);
    gl.compileShader=compileShader;
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    if(style!=='Game'){
      const stage=__KS_COMBAT_GRAPHICS__.status(shots?'shot':'trail',inputs,{});
      if(stage!=='Resource applied'||sources.length!==2)throw Error(style+' '+stage+' '+sources.length);
    }
    if(gl.drawElementsInstanced!==draw)throw Error('Trail changed draw path');
    return sources.length?sources:pair;
  }
  const test=compile(fixture);
  return capture?compile(capture):test;
}

function exercise({pairs,bench,captured,shots}){
  const gl=document.querySelector('#game').getContext('webgl2',{antialias:false});
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
  const verts=[],indices=[],sides=8,segments=22;
  for(let i=0;i<=segments;i++)for(let j=0;j<sides;j++){
    const a=2*Math.PI*j/sides,k=i*sides+j,l=i*sides+(j+1)%sides;
    verts.push(captured?i/segments*.1-.05:i/segments,0.05*Math.cos(a),0.05*Math.sin(a));
    if(i<segments)indices.push(k,l,k+sides,l,l+sides,k+sides);
  }
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const programs=pairs.map(([style,sources])=>{
    const program=gl.createProgram();
    for(const [i,type] of [gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].entries()){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,sources[i]);gl.compileShader(shader);gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const attr=(name,data,divisor)=>{
      const location=gl.getAttribLocation(program,name);
      if(location<0)throw Error('Missing fixture attribute '+name);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      gl.vertexAttribPointer(location,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(location);
      gl.vertexAttribDivisor(location,divisor);
    };
    if(captured){
      const [,projection,view]=sources[0].match(/gl_Position\s*=\s*(\w+)\s*\*\s*(\w+)\s*\*\s*vec4/);
      gl.uniformMatrix4fv(gl.getUniformLocation(program,projection),false,
        [1,0,0,0,0,1.77,0,0,0,0,0,-1,0,0,0,0]);
      gl.uniformMatrix4fv(gl.getUniformLocation(program,view),false,
        [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
      attr(sources[0].match(/vec3\s+posThree\s*=\s*(\w+);/)[1],verts,0);
      const offsets=[-2,-1,0,1,2];
      attr('startPos',offsets.flatMap(i=>[-2.7,.45*i,-4]),1);
      attr('endPos',offsets.flatMap(i=>[2.7,.45*i,-4-Math.abs(i)]),1);
    }else attr('point',verts,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    const time=gl.getUniformLocation(program,captured?'uTime':'time');
    return {style,program,time,vao,times:[]};
  });
  const draw=()=>gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,5);
  const px=new Uint8Array(4),pixels=new Uint8Array(gl.drawingBufferWidth*4*32);
  function image(age,time){
    gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(time,age);draw();
    gl.readPixels(0,gl.drawingBufferHeight/2-16,gl.drawingBufferWidth,32,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let hash=0,n=0;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]){
      n++;hash=(Math.imul(hash,31)+pixels[i]+pixels[i+1]*257+pixels[i+2]*65537)|0;
    }
    return {n,hash};
  }
  const signatures=new Set();
  for(const {style,program,time,vao} of programs){
    gl.useProgram(program);gl.bindVertexArray(vao);
    const a=image(shots ? .041:.17,time),b=image(shots ? .083:.31,time);
    if(!a.n||!b.n||image(.66,time).n)throw Error(style+' failed lifetime');
    if(style.endsWith(' VFX')){
      if(a.hash===b.hash||signatures.has(a.hash))throw Error(style+' static or duplicate');
      signatures.add(a.hash);
    }
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
  if(!bench)return {gpu,distinct:signatures.size};
  const count=400;
  for(let block=0;block<15;block++){
    for(let i=0;i<programs.length;i++){
      const p=programs[(block*3+i)%programs.length];
      gl.useProgram(p.program);gl.bindVertexArray(p.vao);gl.uniform1f(p.time,.18);
      gl.clear(gl.COLOR_BUFFER_BIT);draw();
      gl.readPixels(720,450,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      const start=performance.now();
      for(let j=0;j<count;j++){gl.uniform1f(p.time,shots ? .021+(j%80)*.001:.095+j*.001);draw();}
      gl.readPixels(720,450,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      if(block>=2)p.times.push(1000*(performance.now()-start)/count);
    }
  }
  return {gpu,distinct:signatures.size,medianMicrosecondsPerBatchOfFive:Object.fromEntries(
    programs.map(p=>[p.style,p.times.sort((a,b)=>a-b)[6].toFixed(2)]))};
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,
    args:['--enable-gpu','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
      '<!doctype html><body><main id="app"><canvas id="game" width="1600" height="900"></canvas></main>'}));
    const inject=file=>page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
    const locales=require(path.join(src,'effects-locales.json'));
    for(const lang of Object.values(locales))for(const style of names)assert(lang[style]);
    let capture;
    if(process.env.KS_TRACER_CAPTURE){
      const shaders=JSON.parse(fs.readFileSync(process.env.KS_TRACER_CAPTURE,'utf8')).shaders;
      const index=shaders.findIndex(s=>s.includes('alignXToDir'));
      assert(index>=0);capture=shaders.slice(index,index+2);
    }
    const shots=process.env.KS_SHOTS==='1'||process.env.KS_SHOTS==='both';
    const pairs=[];
    for(const style of ['Game',shots?'Fire':'Fire Trail',...names]){
      await page.goto('https://kirka.io/');
      await page.evaluate(settings=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify(settings)),{
        trailStyle:shots?(process.env.KS_SHOTS==='both'&&style.endsWith(' VFX')?style:'Game'):style,
        shotStyle:shots?style:'Game',reduceMotion:true,language:'hu',trailColor:'#12aa55'
      });
      await inject('integration_bootstrap');await inject('combat_graphics');
      pairs.push([style,await page.evaluate(link,{style,fixture,capture,shots})]);
    }
    await page.goto('https://kirka.io/');
    const result=await page.evaluate(exercise,{pairs,shots,bench:process.env.KS_TRAIL_BENCH==='1',captured:!!capture});
    assert.equal(result.distinct,names.length);
    console.log('PASS animated WebGL2',shots?'bullets':'trails','expiry and native draw path',capture?'including captured Kirka shader':'',result);
    if(shots)return;
    await page.evaluate(l=>{window.__KS_LOCALES__=l;window.__KS_NATIVE__={post:()=>{}};},locales);
    await inject('combat_graphics');await inject('overlay');
    await page.evaluate(()=>__KS_CLIENT__.open());
    await page.locator('#ks-sidebar-groups [data-group=Effects]').click();
    await page.locator('.ks-subtab[data-tab="Bullet Trail"]').click();
    const buttons=page.locator('.ks-trail-picks button');
    assert.deepEqual(await buttons.allTextContents().then(labels=>labels.map(v=>v.trim())),names.map(k=>locales.hu[k]));
    assert.equal(await page.locator('[data-material-style][data-painted]').count(),27);
    for(const [index,name] of names.entries()){
      await buttons.nth(index).click();
      const key='trail'+name.split(' ')[0]+'Color';
      assert.equal(await buttons.nth(index).getAttribute('aria-pressed'),'true');
      const field=page.locator('[data-setting="'+key+'"]');
      await field.fill('#c0ffee');
      const ok=await page.evaluate(({key,name})=>{
        const settings=JSON.parse(localStorage.getItem('ksclient.settings.alpha'));
        const canvas=document.createElement('canvas');canvas.width=460;canvas.height=120;
        const render=s=>{
          if(!__KS_EFFECT_PREVIEW__(canvas,'trail',{...settings,shotOpacity:0,shotStyle:'Fire',...s},.18))throw Error(name);
          return canvas.toDataURL();
        };
        const blank=canvas.toDataURL(),live=render({});
        return settings[key]==='#c0ffee' && settings.trailStyle===name && settings.trailColor==='#12aa55' &&
          live!==blank && live!==render({trailAnimation:0}) && live!==render({[key]:'#ff0011'}) &&
          live!==render({trailWidth:25}) && live!==render({trailLength:10}) && render({trailOpacity:0})===blank;
      },{key,name});
      assert(ok,name);
    }
    await buttons.first().click();
    assert.equal(await page.locator('[data-setting=trailFireColor]').inputValue(),'#c0ffee');
    await page.locator('#ks-cancel').click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')).trailStyle),'Halloween VFX');
    assert.deepEqual(errors,[]);
    console.log('PASS all presets, controls, independent colors, legacy colors, cancel and translations');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
