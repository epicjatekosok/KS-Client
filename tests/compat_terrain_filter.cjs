// Synthetic oblique surface. No game assets, account or network.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const app=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,
    args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage();
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',
      body:'<canvas id="game" width="128" height="64"></canvas>'}));
    const sources={};
    for(const mode of ['standard','grazing','close','subpixel','supersampled','cutout','custom','noTexture','native','cached','cached-cutout']){
      await page.goto('https://kirka.io/games/test');
      await page.evaluate(m=>{
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify({
          qualityProfile:'Custom',textureFiltering:['native','cached'].includes(m)?0:16}));
        window.__KS_NO_TEXTURE__={enabled:()=>m==='noTexture'};
        if(m.startsWith('cached')){
          // Emulate the old disk-cache hit: the source has only a 2D
          // sampler but the linked executable also requires a 2D array.
          const api=WebGL2RenderingContext.prototype,link=api.linkProgram;
          api.linkProgram=function(p){
            const old=this.getAttachedShaders(p);
            if(!old.some(s=>this.getShaderSource(s).includes('vec4 texColor')))return link.call(this,p);
            const temp=old.map(s=>{
              const kind=this.getShaderParameter(s,this.SHADER_TYPE),f=kind===this.FRAGMENT_SHADER;
              let code=this.getShaderSource(s).replace('varying ',f?'in ':'out ').replace('attribute ','in ');
              if(f)code='uniform highp sampler2DArray ksTiles;uniform bool ksUseTiles;out highp vec4 result;'+
                code.replaceAll('gl_FragColor','result').replace('texture2D(sheet,uv)',
                  '(ksUseTiles?texture(ksTiles,vec3(uv,0.)):texture(sheet,uv))');
              const copy=this.createShader(kind);
              this.shaderSource(copy,'#version 300 es\n'+code);
              this.compileShader(copy);
              this.detachShader(p,s);this.attachShader(p,copy);
              return copy;
            });
            link.call(this,p);
            for(const s of temp){this.detachShader(p,s);this.deleteShader(s);}
            for(const s of old)this.attachShader(p,s);
          };
        }
      },mode);
      for(const name of ['integration_bootstrap','combat_graphics','webgl_cosmetics'])
        await page.addScriptTag({path:path.join(app,'overlay',name+'.js')});
      const result=await page.evaluate(m=>{
        const observer=window.__KS_RENDER_OBSERVER__;
        const gl=document.querySelector('#game').getContext('webgl2',{antialias:false});
        // A PBR wrapper must attenuate its glow by the same locally
        // computed fog as the base material, even with filtering off.
        for(const fog of [true,false]){
          const s=gl.createShader(gl.FRAGMENT_SHADER);
          gl.shaderSource(s,`precision highp float;
            uniform sampler2D tFxPic;
            void fxMain() {
              gl_FragColor=vec4(0.,0.,0.,1.);
              #if ${fog?1:0}
                float fogFactor=0.75;
                gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(0.),fogFactor);
              #endif
            }
            void main(){
              fxMain();
              vec3 pbrGlow=vec3(1.);
              #if ${fog?1:0}
                pbrGlow *= 1.0 - fogFactor;
              #endif
              gl_FragColor.rgb+=pbrGlow;
            }`);
          gl.compileShader(s);
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
          gl.deleteShader(s);
        }
        const p=gl.createProgram(),mask=m.endsWith('cutout');
        function shader(kind,src){
          const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
          gl.attachShader(p,s);
        }
        // Put a texel boundary through a pixel centre rather than exactly
        // between two screen pixels. Magnified flat areas must stay sharp.
        const xFlow=m==='subpixel'?'pos.x+0.0078125':'pos.x*2.0';
        const yScale=m==='subpixel'?'0.25':m==='close'?'0.5':m==='grazing'?'3.5':m==='supersampled'?'1.3':'28.0';
        shader(gl.VERTEX_SHADER,'attribute vec2 pos; varying vec4 grid;uniform float scroll;void main(){'+
          'gl_Position=vec4(pos,0.,1.);grid=vec4(0.,0.,'+xFlow+'+scroll,pos.y*'+yScale+');}');
        shader(gl.FRAGMENT_SHADER,'precision highp float; varying vec4 grid;uniform sampler2D sheet;'+
          'void main(){vec2 f=vec2(1.0-fract(grid.z),fract(grid.w));'+
          'vec2 uv=0.0625*(vec2(3.,7.)+clamp(f,0.04,0.96));'+
          'vec4 texColor=texture2D(sheet,uv); gl_FragColor=texColor;'+
          (mask?'if (gl_FragColor.a < 0.5) discard;':'')+'}');
        const fragment=gl.getShaderSource(gl.getAttachedShaders(p).find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER));
        gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        gl.useProgram(p);
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const loc=gl.getAttribLocation(p,'pos');
        gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
        const grid=document.createElement('canvas');
        grid.width=grid.height=256;
        grid.src=m==='custom'?'https://kirka.io/custom.png':'https://kirka.io/__texture-blocks__.test.png';
        const ctx=grid.getContext('2d');
        ctx.fillStyle='#ff0000';ctx.fillRect(0,0,256,256);
        for(let x=0;x<16;x++){
          if(mask&&!(x%2)){ctx.clearRect(48+x,112,1,16);continue;}
          ctx.fillStyle=x%2?'#00ff00':'#000000';ctx.fillRect(48+x,112,1,16);
        }
        const t=gl.createTexture(),r=gl.createFramebuffer();
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,r);
        gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,grid);
        if(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)!==r||gl.getParameter(gl.ACTIVE_TEXTURE)!==gl.TEXTURE0||
            gl.getParameter(gl.TEXTURE_BINDING_2D)!==t||gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER)!==gl.NEAREST)
          throw Error('Atlas upload changed game state');
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
        if(m==='supersampled'){window.__KS_OUTPUT_PIXEL_RATIO__=0.5;observer.outputChanged();}
        const levels=[],contrast=[],motion=[];
        for(const level of m==='standard'?[2,4,8,16,0]:m==='grazing'?[16]:['close','subpixel','supersampled'].includes(m)?[16,2,0]:[null]){
          if(level!==null)observer.setQuality('Custom',false,level);
          // A game may reuse its current program after a preferences change.
          gl.clearColor(0,0,1,1);gl.clear(gl.COLOR_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLES,0,3);
          const row=new Uint8Array(128*4);
          gl.readPixels(0,30,128,1,gl.RGBA,gl.UNSIGNED_BYTE,row);
          let red=0,detail=0,holes=0;
          for(let x=8;x<120;x++){
            red=Math.max(red,row[4*x]);
            if(row[4*x+2]===255)holes++;
            detail+=Math.abs(row[4*x+1]-127.5);
          }
          if(mask&&holes!==56)throw Error('Cutout coverage changed: '+holes);
          if(m==='subpixel'&&level===16){
            const values=row.filter((_,i)=>i%4===1);
            if(!values.includes(0)||!values.includes(255)||!values.some(x=>x>15&&x<240))
              throw Error('Expected smooth boundaries with unchanged texel interiors, got '+[...new Set(values)]);
          }
          levels.push([observer.getStats().mapFilter.level,red,+(detail/112).toFixed(2)]);
          if(level===16){
            const loc=gl.getUniformLocation(p,'ksLodBias');
            const span=gl.getUniformLocation(p,'ksScreenSpan');
            window.__KS_OUTPUT_PIXEL_RATIO__=0.5;
            observer.outputChanged();
            if(gl.getUniform(p,span)!==4)throw Error('200% screen footprint not set');
            delete window.__KS_OUTPUT_PIXEL_RATIO__;
            observer.outputChanged();
            if(gl.getUniform(p,span)!==1)throw Error('native footprint not restored');
            if(m==='supersampled'){window.__KS_OUTPUT_PIXEL_RATIO__=0.5;observer.outputChanged();}
            for(const bias of [0,0.25,0.5,0.75,1,0]){
              observer.setQuality('Custom',false,16,25,bias);
              gl.drawArrays(gl.TRIANGLES,0,3);
              gl.readPixels(0,30,128,1,gl.RGBA,gl.UNSIGNED_BYTE,row);
              let sum=0;
              for(let i=8;i<120;i++)sum+=Math.abs(row[4*i+1]-127.5);
              contrast.push(+(sum/112).toFixed(2));
              // Pan through one stripe pair, in 1/16 texel steps. Measure the
              // change in brightness at fixed screen locations, including seams.
              const scroll=gl.getUniformLocation(p,'scroll'),last=row.slice();
              let delta=0;
              for(let frame=1;frame<=32;frame++){
                gl.uniform1f(scroll,frame/256);
                gl.drawArrays(gl.TRIANGLES,0,3);
                gl.readPixels(0,30,128,1,gl.RGBA,gl.UNSIGNED_BYTE,row);
                for(let x=8;x<120;x++)delta+=(row[x*4+1]-last[x*4+1])**2;
                last.set(row);
              }
              gl.uniform1f(scroll,0);
              motion.push(+Math.sqrt(delta/(32*112)).toFixed(3));
              if(!loc||Math.abs(gl.getUniform(p,loc)-bias)>0.00001 ||
                 observer.getStats().mapFilter.bias!==bias)throw Error('Incorrect LOD bias '+bias);
            }
          }
        }
        if(m.startsWith('cached')&&observer.getStats().mapFilter.recovered!==1)throw Error('cached sampler not detected');
        return {levels,contrast,motion,fragment,error:gl.getError(),max:gl.getExtension('EXT_texture_filter_anisotropic')?
          gl.getParameter(34047):1};
      },mode);
      sources[mode]=result.fragment;
      console.log(mode,result.levels,result.contrast,result.motion);
      if(result.motion.length){
        const d=result.motion;
        assert.equal(d[0],d[5],'motion response did not reset');
        if(mode==='close')assert(d.every(x=>x===d[0]),'near texture motion changed with bias');
        if(['grazing','standard','supersampled'].includes(mode)&&d[0]>1)
          assert(d[4]<d[0],'bias did not reduce stripe flicker');
      }
      assert.equal(result.error,0);
      if(mode==='grazing'||mode==='standard'){
        const c=result.contrast;
        assert.equal(c[0],c[5],'returning to 0 must restore the original image');
        if(c[0]>10)for(let i=1;i<=4;i++)assert(c[i]<c[i-1]-1,'LOD steps must soften the actual texture');
      }
      for(const [,red] of result.levels)assert.equal(red,0,'neighbouring tile bled into current cell');
      if(mode==='standard'){
        assert.deepEqual(result.levels.map(a=>a[0]),[2,4,8,16,0].map(x=>Math.min(result.max,x)));
        if(result.max===16)assert(result.levels[3][2]>result.levels[0][2]+5,'16x should resolve more lateral detail');
        assert.equal(result.levels[4][2],127.5);
      }else if(mode==='supersampled'){
        const c=result.contrast;
        assert(result.levels[0][2]<result.levels[2][2],'filter skipped a supersampled oblique surface');
        assert(c[4]<c[0]-1&&c[5]===c[0],'LOD bias did not affect the supersampled surface');
      }else if(mode==='grazing'){
        assert.equal(result.contrast.length,6);
      }else if(mode==='subpixel'){
        assert(result.levels[0][2]<120&&result.levels[2][2]===127.5);
      }else if(mode==='close'){
        assert(result.contrast.every(x=>x===127.5),'bias blurred magnified texels');
        assert.deepEqual(result.levels,[16,2,0].map(n=>[Math.min(n,result.max),0,127.5]));
      }else assert.deepEqual(result.levels,[[0,0,127.5]]);
    }
    assert.notEqual(sources.native,sources.standard,'Default must not share the array program cache key');
    assert.equal(sources.native,sources.noTexture);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
