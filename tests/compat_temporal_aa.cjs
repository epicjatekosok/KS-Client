// Deterministic motion on a locally rendered tile. No network or account.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,
    args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
      '<canvas id="game" width="128" height="80"></canvas><canvas id="preview"></canvas>'}));
    async function setup(enabled,smooth=false){
      await page.goto('https://kirka.io/games/test');
      await page.evaluate(([enabled,smooth])=>{
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify({qualityProfile:'Custom',
          temporalAA:enabled,smoothGameEdges:smooth,textureFiltering:16}));
      },[enabled,smooth]);
      for(const file of ['temporal_aa','integration_bootstrap','combat_graphics','webgl_cosmetics'])
        await page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
    }
    function measure(match=false){
      const canvas=document.getElementById('game'),observer=window.__KS_RENDER_OBSERVER__;
      const g=canvas.getContext('webgl2',{alpha:false,antialias:false});
      const preview=document.getElementById('preview').getContext('webgl2',{antialias:false});
      if(preview.getContextAttributes().stencil)throw Error('preview was changed');
      function init(){
        const p=g.createProgram();
        function shader(kind,text){
          const s=g.createShader(kind);g.shaderSource(s,text);g.compileShader(s);
          g.attachShader(p,s);g.deleteShader(s);
        }
        shader(g.VERTEX_SHADER,`#version 300 es
          uniform mat4 projection;
          uniform mat4 tile;
          out vec2 local;
          void main(){
            vec2 pos=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.0-1.0;
            local=pos;
            ${match?'vec4 mvPosition=vec4(pos,-1.0,1.0);mvPosition=tile*mvPosition;gl_Position=projection*mvPosition;':
              'gl_Position=projection*tile*vec4(pos,-1.0,1.0);'}
          }`);
        shader(g.FRAGMENT_SHADER,`#version 300 es
          precision highp float;
          in vec2 local;
          uniform int flatFrame;
          out vec4 result;
          void main(){
            vec2 px=local*vec2(64.0,40.0);
            ${match?'vec4 texColor=vec4(fract(px.x)*0.0625);':''}
            float stripe=step(0.5,fract((px.x+0.4*px.y)*0.63));
            float edge=step(0.0,px.x+0.25*px.y-0.125);
            float value=px.y>0.0?stripe:edge;
            result=flatFrame==1?vec4(0.0,1.0,0.0,1.0):vec4(vec3(value),1.0);
            gl_FragDepth=gl_FragCoord.z;
            if(flatFrame==6){
              float tone=mod(floor(gl_FragCoord.x/8.0),2.)>0.5?0.65:0.45;
              result=vec4(vec3(tone),1.);
            }else if(flatFrame>=2){
              bool covered=gl_FragCoord.x<(flatFrame%2==0?70.0:64.0);
              vec3 tint=flatFrame<4?vec3(1.0):vec3(1.0,0.0,0.0);
              result=vec4(covered?tint:vec3(0.0),1.0);
              if(covered && flatFrame<4)gl_FragDepth=0.80;
            }
          }`);
        g.linkProgram(p);
        if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
        const loc=k=>g.getUniformLocation(p,k);
        const vp=loc('projection'),model=loc('tile'),solid=loc('flatFrame');
        const projection=new Float32Array([1,0,0,0,0,1,0,0,0,0,-1.001,-1,0,0,-0.05,0]);
        const m=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
        const vao=g.createVertexArray();
        g.bindVertexArray(vao);g.useProgram(p);
        // Upload once, as the real renderer caches its projection.
        g.uniformMatrix4fv(vp,false,projection);
        g.enable(g.DEPTH_TEST);
        const saved=g.createTexture(),sampler=g.createSampler();
        g.activeTexture(g.TEXTURE3);
        g.bindTexture(g.TEXTURE_2D,saved);g.bindSampler(3,sampler);
        return (shift,flat=0)=>{
          g.viewport(0,0,canvas.width,canvas.height);
          g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT|g.STENCIL_BUFFER_BIT);
          m[12]=shift/64;
          g.uniformMatrix4fv(model,false,m);g.uniform1i(solid,flat);
          g.drawArrays(g.TRIANGLES,0,3);
          g.clear(g.DEPTH_BUFFER_BIT);
          if(g.getParameter(g.CURRENT_PROGRAM)!==p||g.getParameter(g.VERTEX_ARRAY_BINDING)!==vao||
             g.getParameter(g.ACTIVE_TEXTURE)!==g.TEXTURE3||g.getParameter(g.TEXTURE_BINDING_2D)!==saved||
             g.getParameter(g.SAMPLER_BINDING)!==sampler||g.getParameter(g.DRAW_FRAMEBUFFER_BINDING)||
             !g.isEnabled(g.DEPTH_TEST)||g.getUniform(p,vp)[8]!==0||g.getUniform(p,vp)[9]!==0)
            throw Error('Game state changed before foreground');
          if(g.getError())throw Error('WebGL error');
        };
      }
      const draw=init();
      let previous=null,edges=0,texture=0,edgeError=0;
      for(let f=0;f<72;f++){
        const shift=Math.sin(f*0.55)*0.35;
        draw(shift);
        const bytes=new Uint8Array(128*80*4);
        g.readPixels(0,0,128,80,g.RGBA,g.UNSIGNED_BYTE,bytes);
        if(f>=16){
          for(let y=4;y<76;y++)for(let x=14;x<114;x++){
            const i=(128*y+x)*4;
            const variation=Math.abs(bytes[i]-previous[i]);
            // Count large brightness jumps more heavily than gradual
            // transitions. A moving edge must still follow the geometry.
            if(y<36){
              edges+=variation*variation;
              const distance=x+0.5-64+(y+0.5-40)*0.25-0.125-shift;
              const coverage=Math.min(1,Math.max(0,distance+0.5));
              edgeError+=Math.abs(bytes[i]-coverage*255);
            }
            if(y>44)texture+=variation*variation;
          }
        }
        previous=bytes;
      }
      const status=()=>observer.getStats().temporalAA;
      const stats=status();
      draw(0,1);
      const center=new Uint8Array(4);g.readPixels(64,39,1,1,g.RGBA,g.UNSIGNED_BYTE,center);
      draw(190);
      const cut=status();
      canvas.width=140;draw(0);
      const resized=status();
      draw(0);
      const resumed=status();
      const depthAtRest=status().depthCopies;
      for(let i=0;i<8;i++)draw(0);
      if(status().depthCopies!==depthAtRest)throw Error('Stationary camera copied depth');
      // The camera is still. The subject steps left, exposing one dark
      // pixel next to its silhouette. Test a depth edge and a colour edge.
      function residual(mode){
        for(let i=0;i<8;i++)draw(0,mode);
        draw(0,mode+1);
        const pixel=new Uint8Array(4);
        g.readPixels(64,39,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);
        return pixel[0];
      }
      const depthGhost=residual(2),colorGhost=residual(4);
      window.recover=async()=>{
        const ext=g.getExtension('WEBGL_lose_context');
        const event=k=>new Promise(resolve=>canvas.addEventListener(k,resolve,{once:true}));
        const lost=event('webglcontextlost');
        ext.loseContext();await lost;
        const restored=event('webglcontextrestored');
        await new Promise(resolve=>setTimeout(resolve,80));
        ext.restoreContext();await restored;
        const frame=init();frame(0);frame(0);
        const recovered=status();observer.restore();
        return [recovered,g.getError()];
      };
      const edgeRMS=Math.sqrt(edges/(56*32*100)),textureRMS=Math.sqrt(texture/(56*31*100));
      const samples=g.getParameter(g.SAMPLES);
      // Check the actual resolved image. A uniform can change even if the
      // sharpened value is clipped away or lost in the temporal blend.
      const sharpen=[];
      const pixels=new Uint8Array(4*32);
      for(const amount of [0,35,100,0]){
        observer.setQuality('Custom',!!samples,16,amount);
        for(let i=0;i<16;i++)draw(0,6);
        g.readPixels(0,10,32,1,g.RGBA,g.UNSIGNED_BYTE,pixels);
        sharpen.push([pixels[8*4]-pixels[7*4],pixels[4*4],pixels[12*4]]);
      }
      observer.setQuality('Custom',!!samples,16,40);
      const clarity=status().clarity;
      window.__KS_OUTPUT_PIXEL_RATIO__=0.5;
      draw(0);draw(0);
      const ss=status(),viewport=Array.from(g.getParameter(g.VIEWPORT));
      draw(1);draw(1.05);draw(1.1);draw(1.15);
      const motion=status();
      window.__KS_OUTPUT_PIXEL_RATIO__=1;
      draw(0);draw(0);
      return {samples,sharpen,clarity,edgeRMS,textureRMS,edgeError,depthGhost,colorGhost,stats,cut,resized,resumed,center:[...center],error:g.getError(),
        ss,motion,viewport,back:status()};
    }
    await setup(false);
    const off=await page.evaluate(measure);
    await setup(true);
    const on=await page.evaluate(measure);
    console.log(JSON.stringify({off,on}));
    assert(!off.stats.active);
    assert(on.stats.active&&on.stats.frames>60);
    assert(on.edgeRMS<off.edgeRMS*0.8 && on.textureRMS<off.textureRMS*0.8);
    assert(on.edgeError<off.edgeError*0.85);
    assert(on.depthGhost<70 && on.colorGhost<70,'moving object left a visible trail');
    assert.equal(on.error,0);assert.equal(off.error,0);
    assert(!on.cut.active&&!on.resized.active&&on.resumed.active);
    assert.equal(on.cut.spatial,on.stats.spatial+1);
    assert.equal(on.clarity,0.4);
    function checkSharpen({sharpen}){
      const [zero,mid,high,reset]=sharpen;
      assert(mid[0]>zero[0]+5&&high[0]>mid[0]+10,'sharpening must change the resolved image');
      assert(Math.abs(reset[0]-zero[0])<6,'sharpening fed back into the TAA history');
      for(const row of sharpen)assert.deepEqual(row.slice(1),zero.slice(1),'sharpening altered a flat surface');
    }
    function checkSS(data){
      assert.equal(data.ss.historyWidth,70);
      assert.equal(data.ss.historyHeight,40);
      assert.deepEqual(data.viewport,[0,0,140,80]);
      assert(data.ss.active && data.motion.active && data.motion.depthCopies>=1);
      assert(data.back.active&&data.back.historyWidth===140);
    }
    checkSS(on);
    checkSharpen(on);
    assert.equal(on.samples,0);
    assert.deepEqual(on.center,[0,255,0,255]);
    const [recovered,error]=await page.evaluate(()=>window.recover());
    assert(recovered.active && !error);
    await setup(true,true);
    const hybrid=await page.evaluate(measure,true);
    assert(hybrid.samples>0 && hybrid.stats.active && !hybrid.error);
    checkSharpen(hybrid);
    checkSS(hybrid);
    assert(hybrid.depthGhost<70 && hybrid.colorGhost<70,'MSAA and TAA left a visible trail');
    assert.deepEqual(hybrid.center,[0,255,0,255]);
    assert(hybrid.edgeRMS<off.edgeRMS*0.8 && hybrid.textureRMS<off.textureRMS*0.8);
    // Draw the same real triangle in the foreground with no temporal pass.
    // Only hardware AA can give the silhouette fractional coverage here.
    const partial=await page.evaluate(()=>{
      const g=document.querySelector('#game').getContext('webgl2');
      const p=g.createProgram();
      for(const [type,body] of [
        [g.VERTEX_SHADER,'void main(){gl_Position=vec4((gl_VertexID==1?1.0:-1.0),(gl_VertexID==2?1.0:-1.0),0.,1.);}'],
        [g.FRAGMENT_SHADER,'precision highp float;out vec4 c;void main(){c=vec4(1.);}']]){
        const s=g.createShader(type);
        g.shaderSource(s,'#version 300 es\n'+body);g.compileShader(s);g.attachShader(p,s);
      }
      g.linkProgram(p);g.useProgram(p);
      g.disable(g.DEPTH_TEST);
      g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT);g.clear(g.DEPTH_BUFFER_BIT);
      g.drawArrays(g.TRIANGLES,0,3);
      const data=new Uint8Array(140*80*4);
      g.readPixels(0,0,140,80,g.RGBA,g.UNSIGNED_BYTE,data);
      if(g.getError())throw Error('MSAA + TAA foreground');
      return data.filter((x,i)=>i%4===0&&x>0&&x<255).length;
    });
    console.log('MSAA samples, partial foreground coverage',hybrid.samples,partial);
    assert(partial>40);
    await setup(true);
    await page.evaluate(()=>{
      const proto=WebGL2RenderingContext.prototype,check=proto.checkFramebufferStatus;
      let n=0;
      proto.checkFramebufferStatus=function(target){
        if(++n===4)return this.FRAMEBUFFER_UNSUPPORTED;
        return check.call(this,target);
      };
    });
    const limited=await page.evaluate(measure);
    assert(limited.stats.active&&limited.stats.clarity===0&&!limited.error,'TAA should survive a missing sharpening buffer');
    assert(limited.resumed.active&&limited.resumed.clarity>0,'resizing should retry the sharpening buffer');
    assert.deepEqual(errors,[]);
    console.log('PASS temporal stability, clamp, camera cut, resize, foreground state and context recovery');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
