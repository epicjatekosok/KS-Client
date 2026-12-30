// Optional WebGL stress comparison. Use the same context and work for both
// modes. Resolve once per batch, never in the application render loop.
const {chromium}=require('playwright');

const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-gpu']});
 try{
 const page=await browser.newPage();
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><canvas width="1600" height="900" id="game"></canvas>'}));
 await page.goto('https://kirka.io/');
 await page.evaluate(()=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify({shotStyle:'Fire',trailStyle:'Fire Trail',holeStyle:'Burn',smoothGameEdges:false})));
 for(const file of ['integration_bootstrap','combat_graphics']){
  await page.addScriptTag({path:path.join(process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app'),'overlay',file+'.js')});
 }
 console.log(await page.evaluate(()=>{
  const gl=document.querySelector('#game').getContext('webgl2',{antialias:false});
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
  const nativeLink=WebGL2RenderingContext.prototype.linkProgram;
  const nativeUse=WebGL2RenderingContext.prototype.useProgram;
  const nativeDraw=WebGL2RenderingContext.prototype.drawElementsInstanced;
  const modes=[false,true].map(custom=>{
    function compile(v,f){
      const p=gl.createProgram();
      for(const [kind,text] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
        const s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s);gl.attachShader(p,s);
      }
      if(custom)gl.linkProgram(p);else nativeLink.call(gl,p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      return p;
    }
    const bullet=compile(
      '#version 300 es\n#define varying out\nlayout(location=0) in vec3 point;in float waveOffset;varying float vAlpha;void alignXToDir(){} void main(){float age=0.075;float t=point.x+0.5;float s=1.0;float trailFade=1.0-t;float lifeAlpha=1.0;vec3 posThree=point;gl_Position=vec4(point.x*5.,(float(gl_InstanceID)-2.)*0.65+posThree.y*0.07,0.,4.);vAlpha=lifeAlpha * 0.035 * s * trailFade;}',
      '#version 300 es\n#define varying in\nprecision highp float;varying float vAlpha;out vec4 color;void fxMain(){color=vec4(1.0,1.0,1.0,vAlpha);}void main(){fxMain();}');
    const impact=compile(
      '#version 300 es\n#define varying out\n#define attribute in\n#define INST\n#ifdef INST\nattribute mat4 instanceMatrix;\n#endif\nlayout(location=0) in vec3 point;void main(){vec3 transformed=vec3(point);gl_Position=vec4(transformed.xy*0.037+vec2(float(gl_InstanceID%5-2),float(gl_InstanceID/5-2))*0.32,0.,1.);}',
      '#version 300 es\n#define varying in\nprecision highp float;uniform vec3 diffuse;uniform float opacity;out vec4 color;void fxMain(){vec4 diffuseColor=vec4(diffuse,opacity);color=diffuseColor;}void main(){fxMain();}');
    gl.useProgram(impact);gl.uniform1f(gl.getUniformLocation(impact,'opacity'),.7);
    if(!!gl.getUniformLocation(impact,'ksHolePass')!==custom)throw Error('impact shader missing');
    return [bullet,impact];
  });
  const shapes=[22,1].map(n=>{
    const v=[],idx=[];
    for(let i=0;i<=n;i++){
      const x=i/n-.5;
      v.push(x,-.5,0,x,.5,0);
      if(i<n){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
    }
    const a=gl.createVertexArray();gl.bindVertexArray(a);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    return a;
  });
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const px=new Uint8Array(4),data=[[],[]],samples=[];
  for(let block=0;block<9;block++)for(const mode of [0,1,1,0]){
    const [a,b]=modes[mode],use=(mode?gl.useProgram:nativeUse).bind(gl),draw=(mode?gl.drawElementsInstanced:nativeDraw).bind(gl);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const start=performance.now(),batch=512;
    for(let i=0;i<batch;i++){
      gl.bindVertexArray(shapes[0]);use(a);draw(4,132,5123,0,5);
      gl.bindVertexArray(shapes[1]);use(b);draw(4,6,5123,0,20);
    }
    gl.readPixels(800,450,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
    if(block)data[mode].push((performance.now()-start)*1000/batch);
    else samples[mode]=[...px];
    if(gl.getError())throw Error('GL error');
  }
  if(samples[0].toString()===samples[1].toString())throw Error('tracer unchanged');
  return {gpu,samples,unit:'us per pair including one sync per batch of 512',results:data.map(a=>{a.sort((x,y)=>x-y);return {median:(a[7]+a[8])/2,max:a[15],min:a[0]}})};
 }));
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
