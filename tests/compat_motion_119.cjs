// Camera movement on a fixed plane. Compare the WebGL pixels with analytical
// coverage at 32 points per output pixel. No game assets or network needed.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const app=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<canvas id="game" width="640" height="96"></canvas>'}));
  await page.goto('https://kirka.io/games/test');
  await page.evaluate(()=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify({
    qualityProfile:'Custom',temporalAA:true,taaSharpness:0,smoothGameEdges:false,textureFiltering:0
  })));
  for(const f of ['temporal_aa','integration_bootstrap'])
    await page.addScriptTag({path:path.join(app,'overlay',f+'.js')});
  const result=await page.evaluate(()=>{
    const canvas=document.getElementById('game'),g=canvas.getContext('webgl2',{alpha:false,antialias:false});
    const p=g.createProgram();
    function shader(type,body){
      const s=g.createShader(type);
      g.shaderSource(s,'#version 300 es\n'+body);g.compileShader(s);
      if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
      g.attachShader(p,s);
    }
    shader(g.VERTEX_SHADER,`uniform mat4 projection;uniform mat4 tile;
      out vec2 local;
      void main(){
        vec2 pos=vec2(gl_VertexID==1?7.0:-2.0,gl_VertexID==2?7.0:-2.0);
        local=pos;
        gl_Position=projection*tile*vec4(pos,-1.,1.);
      }`);
    shader(g.FRAGMENT_SHADER,`precision highp float;in vec2 local;out vec4 color;
      void main(){
        float x=320.*local.x;
        float value=local.y>0.?step(.5,fract(x*.635)):step(.125,x);
        color=vec4(vec3(value),1.);
      }`);
    g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
    const a=g.getUniformLocation(p,'projection'),b=g.getUniformLocation(p,'tile');
    const mat=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    g.useProgram(p);g.bindVertexArray(g.createVertexArray());g.enable(g.DEPTH_TEST);
    g.uniformMatrix4fv(a,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,-1.001,-1,0,0,-.05,0]));
    let t=0;performance.now=()=>t;
    const pixels=new Uint8Array(640*96*4);
    function run(mode,delta){
      let sum=0,squares=0,edge=0,n=0,sharp=0,ghost=0;
      const prev=__KS_RENDER_OBSERVER__.getStats().temporalAA;
      for(let f=0;f<42;f++){
        t+=6;
        const motion=(f%2?1:-1)*delta/2+Math.sin(f*.81)*.61;
        const tx=mode==='turn'?0:motion/320;
        const angle=mode==='turn'?Math.atan(motion/320):0;
        const tan=Math.tan(angle);
        mat[0]=mat[10]=Math.cos(angle);mat[2]=-Math.sin(angle);mat[8]=Math.sin(angle);mat[12]=tx;
        g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
        g.uniformMatrix4fv(b,false,mat);g.drawArrays(g.TRIANGLES,0,3);g.clear(g.DEPTH_BUFFER_BIT);
        g.readPixels(0,0,640,96,g.RGBA,g.UNSIGNED_BYTE,pixels);
        if(f<10)continue;
        const edgeX=320+(.125+320*(tx-tan))/(1+.125*tan/320);
        const offset=Math.floor(edgeX);
        for(let x=offset-5;x<=offset+5;x++){
          const value=pixels[(640*20+x)*4]/255,expected=Math.min(1,Math.max(0,x+1-edgeX));
          edge+=Math.abs(expected-value);
          if(Math.abs(x+.5-edgeX)>1.5)ghost=Math.max(ghost,Math.abs(expected-value));
        }
        sharp+=(pixels[(640*20+offset+1)*4]-pixels[(640*20+offset-1)*4])/255;
        for(let x=142;x<498;x++){
          const v=pixels[(640*70+x)*4]/255;
          let expected=0;
          for(let sub=0;sub<32;sub++){
            const u=x+(sub+.5)/32-320;
            const xe=(u+320*(tan-tx))/(1-u*tan/320);
            const z=xe*.635;expected+=(z-Math.floor(z)>=.5?1:0)/32;
          }
          sum+=Math.abs(v-expected);squares+=(v-expected)**2;n++;
        }
      }
      const st=__KS_RENDER_OBSERVER__.getStats().temporalAA;
      const fix=x=>+x.toFixed(4);
      return {mode,delta,rms:fix(Math.sqrt(squares/n)),mae:fix(sum/n),edge:fix(edge/32),sharp:fix(sharp/32),ghost:fix(ghost),frames:st.frames-prev.frames};
    }
    const rows=[];
    for(const mode of ['strafe','turn'])for(const dx of [0,20,64,92])rows.push(run(mode,dx));
    return {rows,error:g.getError()};
  });
  console.table(result.rows);
  assert.equal(result.error,0);
  for(const row of result.rows){
    assert(row.frames>=39,JSON.stringify(row));
    assert(row.ghost<0.02&&row.sharp>0.8,JSON.stringify(row));
    if(row.delta>=64){
      assert(row.rms<(row.mode==='turn'?0.334:0.28),'High-speed detail lost '+JSON.stringify(row));
      assert(row.sharp>0.93&&row.edge<0.31,'Edge softened '+JSON.stringify(row));
    }
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
