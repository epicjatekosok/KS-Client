'use strict';
// Electron fixture, staged beside game-resolution.cjs like render-resolution.cjs.
// Measure the compositor's output rather than assuming a larger buffer is better.
const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const {createGameResolution}=require('./game-resolution.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.whenReady().then(async()=>{
  const width=640,height=360;
  const win=new BrowserWindow({width,height,frame:false,useContentSize:true,show:false,
    webPreferences:{backgroundThrottling:false,partition:'sampling-test'}});
  const wc=win.webContents;
  const display=createGameResolution(win,()=>1,()=>true);
  await win.loadURL('data:text/html,<style>*{margin:0;overflow:hidden}</style><canvas id="game"></canvas>');
  await wc.executeJavaScript(`
    const g=game.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
    const p=g.createProgram();
    function attach(type,src){
      const s=g.createShader(type);
      g.shaderSource(s,'#version 300 es\\n'+src);g.compileShader(s);
      if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
      g.attachShader(p,s);
    }
    attach(g.VERTEX_SHADER,'void main(){gl_Position=vec4((gl_VertexID==1?3.:-1.),(gl_VertexID==2?3.:-1.),0.,1.);}');
    attach(g.FRAGMENT_SHADER,'precision highp float;uniform vec2 args;out vec4 c;void main(){float v=step(.5,fract(gl_FragCoord.x*args.x*.625+args.y));c=vec4(v,v,v,1.);}');
    g.linkProgram(p);g.useProgram(p);
    const args=g.getUniformLocation(p,'args');
    function resize(){game.width=innerWidth;game.height=innerHeight;g.viewport(0,0,innerWidth,innerHeight);}
    window.draw=phase=>{
      g.uniform2f(args,640/game.width,phase);g.drawArrays(g.TRIANGLES,0,3);
      // capturePage can lag behind rAF. Stamp a corner outside the sample
      // region so a repeated compositor frame cannot pass as less shimmer.
      g.enable(g.SCISSOR_TEST);g.scissor(0,0,24,24);
      g.clearColor(phase,phase,phase,1);g.clear(g.COLOR_BUFFER_BIT);
      g.disable(g.SCISSOR_TEST);
      if(g.getError())throw Error('draw failed');
      return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(g.drawingBufferWidth))));
    };
    window.__KS_RENDER_OBSERVER__={getGameBufferHeight:()=>g.drawingBufferHeight};
    addEventListener('resize',resize);resize();
  `);
  const rows=[];
  for(const ss of [100,125,150,175,200,100]){
    display.select('native',ss);
    for(let i=0;i<60&&await wc.executeJavaScript('innerHeight')!==height*ss/100;i++)await sleep(35);
    const previous=new Float32Array(width);
    let error=0,diff=0,count=0;
    for(let j=0;j<16;j++){
      const phase=(j+.21)/16;
      const actual=await wc.executeJavaScript('draw('+phase+')');
      assert.equal(actual,width*ss/100);
      let data;
      for(let attempt=0;attempt<30;attempt++){
        const capture=await wc.capturePage();
        assert.deepEqual(capture.getSize(),{width,height});
        const bitmap=capture.toBitmap();
        if(Math.abs(bitmap[((height-5)*width+5)*4]-phase*255)<3){data=bitmap;break;}
        await sleep(12);
      }
      assert(data,'presentation did not reach phase '+phase+' at '+ss+'%');
      for(let x=16;x<width-16;x++){
        const value=data[(180*width+x)*4]/255;
        let ref=0;
        for(let i=0;i<128;i++)if(((x+(i+.5)/128)*.625+phase)%1>=.5)ref+=1/128;
        error+=(value-ref)**2;
        if(j)diff+=(value-previous[x])**2;
        previous[x]=value;count++;
      }
    }
    rows.push({ss,rms:Math.sqrt(error/count),delta:Math.sqrt(diff*16/(15*count))});
  }
  console.table(rows);
  assert(rows[4].rms<rows[0].rms*.7&&rows[4].delta<rows[0].delta*.85,'supersampling did not stabilize moving lines');
  assert(Math.abs(rows[0].rms-rows[5].rms)<.005,'native sampling not restored');
  display.leave();win.destroy();app.exit(0);
}).catch(e=>{console.error(e);app.exit(1);});
