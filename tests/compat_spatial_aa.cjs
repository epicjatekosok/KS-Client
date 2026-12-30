// Real WebGL 2 draws with a world clear, then a depth-only foreground pass.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']});
 try{
   const page=await browser.newPage();
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<canvas id="game" width="160" height="96"></canvas>'}));
   const samples=[];
   for(const [msaa,legacySMAA,cas,taa,fsrMode=0] of [[0,false,false,false],[0,true,false,false],[0,false,true,false],[2,false,false,false],[4,true,true,true],[8,false,false,true],[0,true,true,true],[0,false,true,true],[0,true,true,false],[0,false,false,false,1.3],[2,false,false,false,1.5],[0,false,false,true,1.7],[4,false,false,true,2]]){
     await page.goto('https://kirka.io/games/test');
     await page.evaluate(opts=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify(opts)),{
       fsrMode,smoothGameEdges:!!msaa,msaaSamples:msaa,smaaEnabled:legacySMAA,casEnabled:cas||!!fsrMode,casStrength:70,temporalAA:taa,taaSharpness:25,textureFiltering:0,qualityProfile:'Custom'});
     for(const file of ['spatial_aa','temporal_aa','integration_bootstrap'])
       await page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
     const data=await page.evaluate(async({msaa,legacySMAA,cas,taa,fsrMode})=>{
       let copies=0,maskQueries=0,submissions=0,scissorReads=0;
       const proto=WebGL2RenderingContext.prototype,blit=proto.blitFramebuffer;
       const get=proto.getParameter;
       const flush=proto.flush;
       proto.flush=function(){submissions++;return flush.apply(this,arguments);};
       proto.getParameter=function(key){
         if(key===this.COLOR_WRITEMASK)maskQueries++;
         if(key===this.SCISSOR_BOX)scissorReads++;
         return get.apply(this,arguments);
       };
       proto.blitFramebuffer=function(){copies++;return blit.apply(this,arguments);};
       const g=document.querySelector('#game').getContext('webgl2',{alpha:false,antialias:false});
       const p=g.createProgram();
       for(const [type,body] of [[g.VERTEX_SHADER,`uniform mat4 projection;uniform mat4 tile;
         void main(){vec2 pos=vec2(gl_VertexID==1?1.0:-1.0,gl_VertexID==2?1.0:-1.0);
         gl_Position=projection*tile*vec4(pos,-1.,1.);}`],[g.FRAGMENT_SHADER,`precision highp float;out vec4 c;
         void main(){float v=gl_FragCoord.x<20.?0.45:0.65;c=vec4(vec3(v),1.);}`]]){
         const s=g.createShader(type);g.shaderSource(s,'#version 300 es\n'+body);g.compileShader(s);g.attachShader(p,s);
       }
       g.linkProgram(p);g.useProgram(p);
       const vao=g.createVertexArray();g.bindVertexArray(vao);
       const a=g.getUniformLocation(p,'projection'),b=g.getUniformLocation(p,'tile');
       g.uniformMatrix4fv(a,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,-1.001,-1,0,0,-0.05,0]));
       g.activeTexture(g.TEXTURE3);
       g.enable(g.DEPTH_TEST);
       let count=0;
       maskQueries=0;
       // Allow history to rebuild after each grid switch.
       for(let i=0;i<7;i++){
         if(legacySMAA)window.__KS_OUTPUT_PIXEL_RATIO__=i===2||i===3?0.5:1;
         const sent=submissions;
         g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
         if(fsrMode){
           const [width,height]=[160,96].map(v=>Math.round(v/fsrMode));
           g.viewport(0,0,160,96);g.scissor(0,0,160,96);
           const v=g.getParameter(g.VIEWPORT);
           if(v[2]!==width||v[3]!==height||get.call(g,g.SCISSOR_BOX)[2]!==width)
             throw Error(JSON.stringify(__KS_RENDER_OBSERVER__.getStats().spatialAA));
         }
         count=g.getParameter(g.SAMPLES);
         g.uniformMatrix4fv(b,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
         g.drawArrays(g.TRIANGLES,0,3);
         const mask=i%2?[true,false,true,false]:[true,true,true,true];
         g.colorMask(...mask);
         g.clear(g.DEPTH_BUFFER_BIT);
         if(!get.call(g,g.COLOR_WRITEMASK).every((v,k)=>v===mask[k]))
           throw Error('TAA lost the foreground colour mask');
         // Repeat the same foreground silhouette translated to the right.
         g.uniformMatrix4fv(b,false,new Float32Array([0.38,0,0,0,0,0.5,0,0,0,0,1,0,0.56,0.46,0,1]));
         g.drawArrays(g.TRIANGLES,0,3);
         await Promise.resolve();
         if(fsrMode&&(g.getParameter(g.VIEWPORT)[2]!==160||get.call(g,g.SCISSOR_BOX)[3]!==96))
           throw Error('FSR did not restore the full viewport');
         if(submissions-sent!==Number(taa&&window.__KS_OUTPUT_PIXEL_RATIO__===0.5))
           throw Error('Unexpected world submission count');
         if(maskQueries)throw Error('Per-frame colour write mask query');
         if(!get.call(g,g.COLOR_WRITEMASK).every((v,k)=>v===mask[k]))
           throw Error('Post-processing changed the game colour mask');
         g.colorMask(true,true,true,true);
         if(__KS_RENDER_OBSERVER__.getStats().spatialAA?.smaa)
           throw Error('Legacy profile enabled SMAA');
         if(g.getParameter(g.DRAW_FRAMEBUFFER_BINDING)||g.getParameter(g.READ_FRAMEBUFFER_BINDING)||
            g.getParameter(g.CURRENT_PROGRAM)!==p||g.getParameter(g.VERTEX_ARRAY_BINDING)!==vao||
            g.getParameter(g.ACTIVE_TEXTURE)!==g.TEXTURE3||!g.isEnabled(g.DEPTH_TEST))throw Error('GL state changed');
       }
       const bytes=new Uint8Array(160*96*4);g.readPixels(0,0,160,96,g.RGBA,g.UNSIGNED_BYTE,bytes);
       const at=(x,y)=>bytes[(x+y*160)*4];
       let mid=0,front=0;
       for(let y=10;y<92;y++)for(let x=28;x<158;x++)if(at(x,y)>1&&at(x,y)<163){
         if(y>=50&&x>=93)front++;else mid++;
       }
       const stats=__KS_RENDER_OBSERVER__.getStats();
       if(fsrMode&&scissorReads>1)throw Error('Repeated scissor readback');
       const edge=[];
       if(fsrMode&&!msaa&&!taa){
         for(const level of [0,75,100]){
           __KS_RENDER_OBSERVER__.setFSRSharpness(level);
           g.scissor(7,9,83,50);
           g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
           g.uniformMatrix4fv(b,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
           g.drawArrays(g.TRIANGLES,0,3);
           await Promise.resolve();
           if(String(get.call(g,g.SCISSOR_BOX))!=='7,9,83,50')throw Error('Logical clipping box changed');
           const row=new Uint8Array(16*4);
           g.readPixels(Math.round(20*fsrMode)-8,12,16,1,g.RGBA,g.UNSIGNED_BYTE,row);
           const colors=row.filter((v,i)=>i%4===0);
           edge.push(Math.max(...colors.slice(1).map((v,i)=>Math.abs(v-colors[i]))));
         }
         if(edge[1]<=edge[0]||edge[2]<edge[1])throw Error('FSR sharpening failed');
       }
       const originalCopies=copies;
       if(cas){
         const obs=window.__KS_RENDER_OBSERVER__;
         obs.setQuality('Custom',!!msaa,0,25,0,0,true);
         copies=0;
         for(let i=0;i<2;i++){
           g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
           g.drawArrays(g.TRIANGLES,0,3);
           g.clear(g.DEPTH_BUFFER_BIT);
           await Promise.resolve();
         }
         if(obs.getStats().spatialAA.cas)throw Error('Zero strength still reports active CAS');
         if(!msaa&&!taa&&(copies||obs.getStats().spatialAA.frames!==stats.spatialAA.frames))
           throw Error('Disabled CAS still processes the scene');
         if(g.getParameter(g.DRAW_FRAMEBUFFER_BINDING)||g.getParameter(g.READ_FRAMEBUFFER_BINDING))
           throw Error('Stale framebuffer after turning off CAS');
         obs.setQuality('Custom',!!msaa,0,25,0,70,true);
       }
       return {count,edge,copies:originalCopies,err:g.getError(),spatial:stats.spatialAA,mid,front,detail:at(20,12)-at(19,12),
         flat:at(fsrMode?54:36,12),taa:stats.temporalAA.active,clarity:stats.temporalAA.clarity};
     },{msaa,legacySMAA,cas,taa,fsrMode});
     samples.push(data);
     console.log(msaa,legacySMAA,cas,taa,JSON.stringify(data));
     assert.equal(data.err,0);
     assert(!data.spatial?.reason,data.spatial?.reason);
     if(msaa)assert(data.count>0&&data.count===data.spatial.samples);
     if(!msaa&&!taa)assert.equal(data.copies,0,'Post processing should sample the scene directly');
     assert(!data.spatial?.smaa);
     if(legacySMAA&&!msaa&&!cas&&!taa)assert.deepEqual(data,samples[0],'Legacy SMAA setting must be ignored');
     if(fsrMode){
       assert(data.spatial.fsr&&!data.spatial.cas);
       assert.equal(data.spatial.inputWidth,Math.round(160/fsrMode));
       assert.equal(data.spatial.postWidth,160);
       assert(data.mid>0&&data.front>0);
       if(taa)assert.equal(data.clarity,0);
     }
     if(cas)assert(data.spatial.cas);
     if(taa)assert(data.taa);
     if(cas&&taa){
       assert.equal(data.clarity,0);
       const changes=await page.evaluate(()=>{
         const obs=__KS_RENDER_OBSERVER__;
         return [[false,25],[false,80],[true,80],[false,0]].map(([enabled,amount])=>{
           obs.setQuality('Custom',true,0,amount,0,70,enabled);
           const stats=obs.getStats();
           return [stats.spatialAA.cas,stats.temporalAA.clarity];
         });
       });
       assert.deepEqual(changes,[[false,0.25],[false,0.80],[true,0],[false,0]]);
     }
     assert(Math.abs(data.flat-166)<=1);
   }
   assert(samples[2].detail>samples[0].detail);
   // The game uploads 64px skins before linking its model material. Enable
   // anisotropy after link without smearing a magnified pixel-art checker.
   await page.goto('https://kirka.io/games/test');
   await page.evaluate(()=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify({
     smoothGameEdges:false,textureFiltering:16,qualityProfile:'Custom'})));
   await page.addScriptTag({path:path.join(src,'overlay','integration_bootstrap.js')});
   const skin=await page.evaluate(()=>{
     const cv=document.querySelector('#game');cv.width=cv.height=256;
     const g=cv.getContext('webgl2',{alpha:false,antialias:false}),t=g.TEXTURE_2D;
     const read=g.getTexParameter.bind(g);
     let driverReads=0;
     g.getTexParameter=function(){driverReads++;return read(...arguments);};
     const e=g.getExtension('EXT_texture_filter_anisotropic');
     const img=document.createElement('canvas');img.width=img.height=64;img.src='data:image/png;base64,fixture';
     const ctx=img.getContext('2d');
     for(let i=0;i<4096;i++){ctx.fillStyle=((i^(i>>6))&1)?'white':'black';ctx.fillRect(i%64,i>>6,1,1);}
     g.bindTexture(t,g.createTexture());
     g.texParameteri(t,g.TEXTURE_MAG_FILTER,g.NEAREST);
     g.texParameteri(t,g.TEXTURE_MIN_FILTER,g.NEAREST_MIPMAP_NEAREST);
     g.texImage2D(t,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);g.generateMipmap(t);
     const af=()=>e?read(t,e.TEXTURE_MAX_ANISOTROPY_EXT):1;
     const before=af(),p=g.createProgram();
     for(const [type,body] of [[g.VERTEX_SHADER,'out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0.,1.);}'],
       [g.FRAGMENT_SHADER,'#define texture2D texture\nprecision highp float;in vec2 uv;out vec4 c;uniform sampler2D map;void main(){vec4 texelColor = texture2D( map, uv );c=texelColor;}']]){
       const s=g.createShader(type);g.shaderSource(s,'#version 300 es\n'+body);g.compileShader(s);g.attachShader(p,s);
     }
     g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
     g.useProgram(p);g.drawArrays(g.TRIANGLES,0,3);
     const bytes=new Uint8Array(256*256*4);g.readPixels(0,0,256,256,g.RGBA,g.UNSIGNED_BYTE,bytes);
     let wrong=0;
     for(let i=0;i<65536;i++)if(Math.abs(bytes[i*4]-(((i>>2)^(i>>10))&1)*255)>4)wrong++;
     const after=af(),max=e?Math.min(16,g.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
     __KS_RENDER_OBSERVER__.setQuality('Custom',false,0);
     return {before,after,max,reset:af(),wrong,driverReads,err:g.getError()};
   });
   console.log('model filtering',skin);
   assert.deepEqual(skin,{before:1,after:skin.max,max:skin.max,reset:1,wrong:0,driverReads:0,err:0});
   // Control fence completion and time, independent of the test GPU speed.
   await page.goto('https://kirka.io/games/test');
   await page.evaluate(()=>{
     localStorage.setItem('ksclient.settings.alpha',JSON.stringify({smoothGameEdges:true,msaaSamples:4}));
     window.__KS_INSTALL_SPATIAL__=(g,cv,n,sm,ca,amount,writes)=>{
       window.qaWrites=writes;
       return {status:()=>({}),restore(){},endMatch(){}};
     };
   });
   await page.addScriptTag({path:path.join(src,'overlay','integration_bootstrap.js')});
   const guard=await page.evaluate(()=>{
     const g=document.querySelector('#game').getContext('webgl2');
     const read=g.getParameter.bind(g);
     let time=0,count=0,created=0,released=0,late=false;
     performance.now=()=>time;
     g.getParameter=k=>{if(k===g.COLOR_WRITEMASK)count++;return read(k);};
     g.fenceSync=()=>({id:++created});
     g.deleteSync=()=>released++;
     g.clientWaitSync=(_,flags,timeout)=>{
       if(flags||timeout)throw Error('Blocking fence check');
       return late?g.TIMEOUT_EXPIRED:g.ALREADY_SIGNALED;
     };
     const draw=(n,w=5120,h=2880)=>{for(let i=0;i<n;++i){time+=2;qaWrites.beginFrame(w,h);}};
     draw(120,1920,1080);
     if(created)throw Error('Marker on native 1080p');
     draw(180);
     if(count||!created)throw Error('Unnecessary readback on healthy GPU');
     late=true;draw(180);
     if(!qaWrites.congested)throw Error('Backlog went undetected');
     const busy=count;
     draw(16);
     if(count!==busy+16)throw Error('Large frame queue reopened during sustained pressure');
     time+=150;late=false;draw(100);
     if(qaWrites.congested)throw Error('Recovered renderer is still throttled');
     const before=count;
     draw(2,1920,1080);draw(180);qaWrites.resetQueue();
     const clean=before===count;
     // Unlocked native play at 1440p can outrun presentation despite a
     // very high callback count. Check recovery without leaving the match.
     Object.defineProperty(document,'pointerLockElement',{configurable:true,value:g.canvas});
     const markers=created;
     for(let i=0;i<60;i++){time+=15;draw(1,2560,1440);}
     if(markers!==created)throw Error('Unnecessary native GPU probes at monitor cadence');
     draw(120,2560,1440);
     if(count!==before)throw Error('Healthy native renderer was forced to synchronise');
     late=true;draw(48,2560,1440);
     if(!qaWrites.congested||count===before)throw Error('Native GPU backlog not detected');
     late=false;draw(8,2560,1440);
     if(!qaWrites.congested)throw Error('One good marker released the GPU guard prematurely');
     late=true;draw(12,2560,1440);
     late=false;draw(110,2560,1440);
     if(qaWrites.congested)throw Error('Pressure did not decay after recovery');
     const recovered=count;
     draw(480,2560,1440);
     if(count!==recovered)throw Error('Native GPU still synchronizing after recovery');
     delete document.pointerLockElement;
     draw(1,2560,1440);
     return [clean,released===created];
   });
   assert.deepEqual(guard,[true,true]);
   assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
