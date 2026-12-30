// Run locally with Playwright, optionally set KS_VFX_GALLERY to save the rendered styles.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const locales=require(path.join(src,'effects-locales.json'));
const groups={shot:'Bullet',hole:'Bullet Holes',marker:'Hitmarker',damage:'Damage numbers',kill:'Kill Animation'};
const titles=['Lövedékek','Becsapódási nyomok','Találatjelzők','Sebzésszámok','Ölési animációk'];

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,
    args:['--enable-gpu','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1600,height:1000}});
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
      '<!doctype html><body style="background:#0d0f15"><main class="interface"></main></body>'}));
    const inject=file=>page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
    async function setup(settings){
      await page.goto('https://kirka.io/');
      await page.evaluate(({locales,settings,digits})=>{
        window.__KS_LOCALES__=locales;window.__KS_NATIVE__={post:()=>{}};
        window.__KS_DAMAGE_DIGITS__=digits;
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify(settings));
        for(const [key,value] of [['ENABLED','1'],['PREDICT','0']])
          localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_'+key+'___SETTING',value);
      },{locales,settings,digits:require(path.join(src,'assets/damage-digits.json'))});
      for(const file of ['integration_bootstrap','damage_art','combat_graphics','game_runtime','overlay'])await inject(file);
    }
    await setup({language:'hu',reduceMotion:true});
    const presets=await page.evaluate(()=>__KS_PROJECTILE_STYLES__.presets);
    await page.evaluate(()=>__KS_CLIENT__.open());
    await page.locator('#ks-sidebar-groups [data-group=Effects]').click();
    if(process.env.KS_VFX_GALLERY)await page.evaluate(()=>{
      const c=window.gallery=document.createElement('canvas');c.width=2488;c.height=1236;
      const ctx=c.getContext('2d');ctx.fillStyle='#0b0d13';ctx.fillRect(0,0,c.width,c.height);
      ctx.font='900 29px Segoe UI';ctx.fillStyle='#ffae27';ctx.fillText('KS',36,49);
      ctx.fillStyle='#f8f9ff';ctx.fillText('CLIENT',84,49);
      ctx.font='600 21px Segoe UI';ctx.fillStyle='#a5afc6';ctx.fillText('1.1.7    /    Effektek',218,48);
    });
    let row=0;
    for(const [group,tab] of Object.entries(groups)){
      const names=Object.keys(presets[group]);
      assert.equal(names.length,12);
      for(const lang of Object.values(locales))for(const style of names)assert(lang[style],style);
      await page.locator('.ks-subtab[data-tab="'+tab+'"]').click();
      const buttons=page.locator('.ks-trail-picks button');
      assert.deepEqual(await buttons.allTextContents().then(labels=>labels.map(v=>v.trim())),names.map(k=>locales.hu[k]));
      const unique=await buttons.evaluateAll(async(buttons,{row,title,group})=>{
        const seen=new Set(),ctx=window.gallery?.getContext('2d'),top=76+row*228;
        if(ctx){
          ctx.textAlign='left';ctx.font='700 21px Segoe UI';ctx.fillStyle='#edf1fa';
          ctx.fillText(title,36,top+22);
          ctx.fillStyle='#343849';ctx.fillRect(36,top+35,2416,1);
        }
        for(const [i,button] of buttons.entries()){
          const art=button.querySelector('img,canvas');
          if(art.decode)await art.decode();
          const canvas=document.createElement('canvas');canvas.width=192;canvas.height=148;
          const c=canvas.getContext('2d');
          const w=['marker','kill'].includes(group)?134:group==='hole'?158:192;
          const h=group==='damage'?86:group==='shot'?112:w;
          c.drawImage(art,(192-w)/2,(148-h)/2,w,h);
          if(!c.getImageData(0,0,192,148).data.some((v,i)=>i%4===3&&v>50))throw Error('Empty '+group+' '+i);
          seen.add(canvas.toDataURL());
          if(ctx){
            const x=36+i*202;
            ctx.fillStyle='#12151f';ctx.beginPath();ctx.roundRect(x,top+49,194,163,10);ctx.fill();
            ctx.drawImage(canvas,x+1,top+44);
            ctx.textAlign='center';ctx.font='600 16px Segoe UI';ctx.fillStyle='#c1cce3';
            ctx.fillText(button.innerText.trim().replace(/ VFX$/i,''),x+97,top+197);
          }
        }
        return seen.size;
      },{row,title:titles[row],group});
      assert.equal(unique,12,tab);
      for(const [index,name] of names.entries()){
        await buttons.nth(index).click();
        const keys=presets[group][name];
        assert.equal(await buttons.nth(index).getAttribute('aria-pressed'),'true');
        for(const [i,key] of keys.entries()){
          const field=page.locator('[data-setting="'+key+'"]');
          await field.fill(i?'#12acfc':'#c0ffee');
        }
        const settings=await page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')));
        assert.equal(settings[group+'Style'],name);
        assert.equal(settings[keys[0]],'#c0ffee');
        assert.equal(settings[keys[1]],'#12acfc');
      }
      console.log('PASS',tab,'12 different images, palettes and selections');row++;
    }
    if(process.env.KS_VFX_GALLERY){
      const png=await page.evaluate(()=>gallery.toDataURL());
      fs.writeFileSync(process.env.KS_VFX_GALLERY,Buffer.from(png.split(',')[1],'base64'));
    }
    const nativeSignatures={hole:new Set(),damage:new Set(),marker:new Set(),kill:new Set()};
    const bench=process.env.KS_IMPACT_BENCH==='1',times=[];
    for(let i=bench?-1:0;i<12;i++){
      const settings={killDuration:1000,markerMotion:'Pop',damageFont:'Impact'};
      for(const group of Object.keys(groups))settings[group+'Style']=i===-1?'Game':Object.keys(presets[group])[i];
      await setup(settings);
      await page.evaluate(()=>{
        history.pushState({},'', '/games/effects');
        document.body.insertAdjacentHTML('beforeend',
          '<div class="game-interface"><canvas id="game" width="160" height="160"></canvas>'+
          '<div class="script-ui"><div class="ui-row"><span class="cell-value"><i class="cell-icon svg-icon--__skull__"></i>5</span>'+
          '<span class="cell-value"><i class="cell-icon icon-red svg-icon--__skull__"></i>2</span></div></div>'+
          '<div class="hitmark-cont"><div class="hitmark"><svg></svg></div></div></div>');
        __KS_GAME_RUNTIME__.refresh();
      });
      const result=await page.evaluate(({bench,baseline})=>{
        const gl=document.querySelector('#game').getContext('webgl2',{premultipliedAlpha:false});
        const prog=gl.createProgram();
        const vs=`#version 300 es
#define varying out
#define attribute in
#define USE_INSTANCING
#ifdef USE_INSTANCING
attribute mat4 instanceMatrix;
#endif
attribute vec3 position;
void main(){vec3 transformed=vec3(position);gl_Position=vec4(transformed*2.0,1.0);}`;
        const fs=`#version 300 es
#define varying in
precision highp float;uniform vec3 diffuse;uniform float opacity;out vec4 color;
void fxMain(){vec4 diffuseColor=vec4(diffuse,opacity);color=diffuseColor;}
void main(){fxMain();}`;
        if(!baseline){
          // A textured prop and a PBR skin can be created in the middle of
          // a match. Neither should create a second pair of shaders or force
          // a synchronous link status check in the client's hook.
          const sampler='#ifdef MAP_C7\nuniform sampler2D map;\n#endif\n';
          for(const prefix of ['#define MAP_C7\n'+sampler,'#define CLEARCOAT\n#define REFLECTIVITY\n#define TRANSMISSION\n',
              'uniform float metalness;\nuniform float roughness;\n']){
            const other=gl.createProgram();
            for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs.replace('void fxMain()', '\n'+prefix+'void fxMain()')]]){
              const sh=gl.createShader(type);
              gl.shaderSource(sh,text);gl.compileShader(sh);gl.attachShader(other,sh);
            }
            const query=gl.getProgramParameter,compile=gl.compileShader;
            let waits=0,compiles=0;
            gl.getProgramParameter=function(p,key){if(key===gl.LINK_STATUS)waits++;return query.apply(this,arguments)};
            gl.compileShader=function(){compiles++;return compile.apply(this,arguments)};
            try{gl.linkProgram(other);}finally{gl.getProgramParameter=query;gl.compileShader=compile;}
            if(compiles||waits||!gl.getProgramParameter(other,gl.LINK_STATUS)||gl.getUniformLocation(other,'ksHolePass'))
              throw Error('Unrelated material intercepted: '+prefix);
            gl.deleteProgram(other);
          }
        }
        // Unused declarations in the actual plain shader must remain eligible.
        const plain=fs.replace('void fxMain()','\n#ifdef MAP_C7\nuniform sampler2D map;\n#endif\n#ifdef CLEARCOAT\n#endif\nvoid fxMain()');
        for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,plain]]){
          const shader=gl.createShader(type);
          gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(prog,shader);
        }
        gl.linkProgram(prog);
        if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);gl.uniform1f(gl.getUniformLocation(prog,'opacity'),.7);
        const pos=gl.getAttribLocation(prog,'position');
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),gl.STATIC_DRAW);
        gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,2,3,0]),gl.STATIC_DRAW);
        const sample=n=>{
          gl.clear(gl.COLOR_BUFFER_BIT);gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,n);
          const pixels=new Uint8Array(160*160*4);gl.readPixels(0,0,160,160,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          return pixels.reduce((acc,v,j)=>j%4===3?acc:(Math.imul(acc,31)+v)|0,0);
        };
        let median;
        if(bench){
          // Twenty overlapping 24 px marks, including program selection
          // and completion. No timers in the distributed application.
          gl.viewport(0,0,24,24);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
          const px=new Uint8Array(4),samples=[];
          for(let batch=0;batch<15;batch++){
            gl.clear(gl.COLOR_BUFFER_BIT);
            const start=performance.now();
            for(let j=0;j<600;j++){
              gl.useProgram(prog);
              gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,20);
            }
            gl.readPixels(12,12,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
            if(batch>=2)samples.push(1000*(performance.now()-start)/600);
          }
          median=samples.sort((a,b)=>a-b)[6];
          gl.disable(gl.BLEND);gl.viewport(0,0,160,160);
          if(baseline)return {median};
        }
        const hole=sample(20);
        if(!hole||sample(19)!==0||gl.getError())throw Error('Incorrect impact material');
        const c=document.createElement('canvas');c.width=c.height=2048;
        const ctx=c.getContext('2d',{willReadFrequently:true});ctx.font='600 186px "Exo 2", sans-serif';
        ctx.fillStyle='#ff0000';ctx.textBaseline='middle';ctx.textAlign='center';
        for(let i=0;i<20;i++)ctx.fillText(String(i%10),113.5+227*(i%9),113.5+227*Math.floor(i/9));
        if(ctx.fillStyle!=='#ff0000'||ctx.getImageData(454,454,1594,227).data.some(Boolean))throw Error('Damaged atlas');
        const damage=ctx.getImageData(0,0,227,227).data.reduce((acc,v)=>(Math.imul(acc,31)+v)|0,0);
        return {hole,damage,median};
      },{bench,baseline:i===-1});
      if(bench)times.push([settings.holeStyle,result.median.toFixed(2)]);
      if(i===-1)continue;
      nativeSignatures.hole.add(result.hole);nativeSignatures.damage.add(result.damage);
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('.hitmark'),'::after').backgroundImage.includes('svg'));
      nativeSignatures.marker.add(await page.evaluate(()=>getComputedStyle(document.querySelector('.hitmark'),'::after').backgroundImage));
      const badge=page.locator('#ks-client-root span:has(> img[src^="data:image/svg+xml"])');
      assert.equal(await badge.count(),0);
      await page.evaluate(()=>{document.querySelector('.cell-icon').nextSibling.data='6';});
      await badge.waitFor({state:'visible'});
      nativeSignatures.kill.add(await badge.evaluate(async el=>{
        const img=el.firstChild;await img.decode();
        const animation=el.getAnimations()[0];
        if(!animation||animation.effect.getKeyframes().length<4)throw Error('No kill animation');
        return img.src;
      }));
      if(i===11)await badge.waitFor({state:'detached'});
    }
    if(bench)console.log('Median microseconds per batch of 20 impacts',Object.fromEntries(times));
    for(const [group,signatures] of Object.entries(nativeSignatures))assert.equal(signatures.size,12,group);
    console.log('PASS native impact isolation, atlas, confirmed hitmarkers, kill delta animations and cleanup');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
