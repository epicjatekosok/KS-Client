// Run against the checkout or the staged Windows payload. No network access.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const locales=require(path.join(src,'settings-locales.json'));
for(const code of Object.keys(locales)){
  locales[code]={...require(path.join(src,'locales',code+'.json')),...locales[code]};
}
(async()=>{
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],executablePath:process.env.KS_CHROMIUM||undefined});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(3400);
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><main id="app"><div id="view"></div></main>'}));
    const inject=file=>page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
    const el=q=>page.locator(q);
    const attr=(k,v)=>'['+k+'="'+v+'"]';
    const group=g=>el(attr('data-group',g)).click();
    const tab=t=>el('.ks-subtab'+attr('data-tab',t)).click();
    const control=k=>el('#ks-body '+attr('data-setting',k));
    const change=async(k,value)=>control(k).evaluate((e,v)=>{
      if(e.type==='checkbox')e.checked=v;else e.value=String(v);
      e.dispatchEvent(new Event('change',{bubbles:true}));
    },value);
    const menu=()=>el('#ks-body');
    const capture=async name=>{
      if(process.env.KS_UI_CAPTURE)await page.screenshot({path:path.join(process.env.KS_UI_CAPTURE,name+'.png')});
    };
    await page.goto('https://kirka.io/');
    await page.evaluate(locales=>{
      localStorage.setItem('ksclient.settings.alpha',JSON.stringify({language:'en',qualityProfile:'Custom',
        qualityRevision:1,smaaEnabled:true,customGraphics:{smaaEnabled:true},smoothGameEdges:false,textureFiltering:0,fpsMode:'fixed',fpsLimit:60}));
      window.__KS_LOCALES__=locales;
      window.__KS_NO_TEXTURE_ASSET__={textureUrl:'data:image/png;base64,AA'};
      window.sent=[];window.__KS_NATIVE__={post:x=>sent.push(x)};
      const events=new EventTarget();
      window.__KS_GAME_RUNTIME__={scene:'lobby',on:(type,fn)=>events.addEventListener(type,fn)};
      window.testScene=scene=>{
        window.__KS_GAME_RUNTIME__.scene=scene;
        events.dispatchEvent(new Event('scene'));
        const {preset,supersampling}=sent.filter(x=>x.type==='game-resolution').at(-1);
        return [preset,supersampling];
      };
    },locales);
    for(const f of ['no_texture','workshop','overlay'])await inject(f);
    await page.evaluate(()=>{
      const prefs={gpu:'enabled',angle:'default',adapter:'default',fullscreenOnStartup:true,uncapFps:false};
      __KS_CLIENT__.setDisplayInfo({current:{hz:144}});
      __KS_CLIENT__.setBrowserConfig(prefs,{...prefs},false,'',[],[]);
      __KS_CLIENT__.open();
    });
    const quick='Quick Settings';
    assert.deepEqual(await el('#ks-sidebar-groups button').evaluateAll(bs=>bs.slice(0,2).map(b=>b.dataset.group)),[quick,'Display']);
    const display=['menuResolution','gameResolution','smoothGameEdges','temporalAA','fpsLimit'];
    const performance=['textureFiltering','mipmapLODBias','customVisualsEnabled','limitSettingsFPS','protectUnlockedMenus',
      'limitLobbyFPS','limitUnfocusedFPS','lobbyCap','settingsCap','backgroundCap'];
    const other=['[data-map-no-texture]','[data-browser="fullscreenOnStartup"]','[data-browser="uncapFps"]',
      '[data-action="enable-unlimited-fps"]','[data-custom-cap]'];
    const fields=keys=>keys.map(k=>attr('data-setting',k));
    const check=async(selectors,starred=false)=>{
      for(const q of selectors){
        const field=menu().locator(q);
        assert.equal(await field.count(),1,q);
        if(starred)assert(await field.evaluate(e=>!!e.closest('.ks-row')?.querySelector('.ks-quick-star')),q);
      }
    };
    await check([...fields([...display,...performance,'themePreset','gameThemeEnabled']),...other]);
    const fits=async()=>assert(await menu().evaluate(b=>b.scrollWidth<=b.clientWidth+1));
    await fits();
    await capture('quick');
    await change('textureFiltering',16);
    await change('mipmapLODBias',0.5);
    await el('[data-activation="textureFiltering"]').waitFor({state:'attached'});
    await change('smoothGameEdges',true);
    assert.equal(await control('msaaSamples').inputValue(),'4');
    await change('msaaSamples',8);
    await change('casEnabled',true);
    await change('casStrength',48);
    assert.equal(await control('smaaEnabled').count(),0);
    const migrated=await page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')));
    assert(!Object.hasOwn(migrated,'smaaEnabled')&&!Object.hasOwn(migrated.customGraphics,'smaaEnabled'));
    await change('fpsLimit',280);
    await change('lobbyCap',60);
    await el('[data-quick-jump="crosshair"]').click();
    await control('centerDot').scrollIntoViewIfNeeded();
    await change('centerDot',true);
    assert(await menu().evaluate(b=>b.scrollTop>0));
    await change('centerDotSize',8);
    await change('outlineEnabled',true);
    await change('shadowEnabled',true);
    const editor=()=>el('.ks-crosshair-editor').evaluate(e=>Array.from(e.querySelectorAll('input,button,select'),n=>[n.id,n.dataset.setting,n.dataset.reticleValue,n.dataset.action,n.type,n.value,n.checked]));
    await el('#ks-preset-name').fill('QA crosshair');
    await el('[data-action="preset-save"]').click();
    const all=await editor();
    assert(all.length>25);
    assert(await el('#ks-preview-svg > *').count());
    const palettes=()=>el('[data-palette]').evaluateAll(nodes=>nodes.map(b=>b.dataset.palette));
    const names=await palettes();
    assert(names.length>=4);
    await group('Display');
    await check([...fields(display),...other.slice(1,4)],true);
    for(const k of ['textureFiltering','mipmapLODBias','smaaEnabled'])assert.equal(await control(k).count(),0);
    assert.equal(await menu().locator('.ks-image-layout #ks-display-buffer').count(),1);
    await group('Graphics');
    assert.equal(await control('textureFiltering').inputValue(),'16');
    assert.deepEqual(await menu().locator('[data-setting="textureFiltering"],[data-setting="mipmapLODBias"],[data-map-no-texture]')
      .evaluateAll(rows=>rows.map(r=>r.dataset.setting||'noTexture')),['textureFiltering','mipmapLODBias','noTexture']);
    await menu().evaluate(b=>b.scrollTop=0);
    await capture('graphics-textures');
    await change('mipmapLODBias',0.75);
    await group(quick);
    assert.equal(await control('mipmapLODBias').inputValue(),'0.75');
    await change('mipmapLODBias',0.5);
    await group('Display');
    const imageLayout=async()=>{
      const image=menu().locator('.ks-image-layout');
      const quickView=await image.locator('#ks-display-buffer').count()===0;
      assert.equal(await image.locator('.ks-card').count(),quickView?4:3);
      assert.equal(await control('smaaEnabled').count(),0);
      for(const field of fields(['textureFiltering','mipmapLODBias']))
        assert.equal(await image.locator(field).count(),Number(quickView),field);
      for(const field of fields(['smoothGameEdges','temporalAA','supersampling','casEnabled']))
        assert.equal(await image.locator(field).count(),1,field);
      const overflow=await image.evaluate(group=>[...group.querySelectorAll('.ks-row,.ks-desc,.ks-label,.ks-select-trigger')]
        .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.textContent.slice(0,40),e.scrollWidth,e.clientWidth]));
      assert.deepEqual(overflow,[]);
    };
    await imageLayout();
    assert.equal(await control('fpsLimit').inputValue(),'280');
    assert(await control('smoothGameEdges').isChecked());
    await change('temporalAA',true);
    assert.equal(await control('taaSharpness').count(),0);
    assert.equal(await control('casStrength').inputValue(),'48');
    assert.equal(await control('msaaSamples').inputValue(),'8');
    assert.equal(await control('smaaEnabled').count(),0);
    await change('casEnabled',false);
    assert(await control('smoothGameEdges').isEnabled());
    assert(await control('smoothGameEdges').isChecked());
    await change('temporalAA',false);
    assert(await control('smoothGameEdges').isChecked());
    assert(await control('smoothGameEdges').isEnabled());
    await change('smoothGameEdges',false);
    await change('temporalAA',true);
    await el('[data-activation="temporalAA"]').waitFor({state:'attached'});
    assert.equal(await control('taaSharpness').inputValue(),'25');
    await change('taaSharpness',38);
    await change('gameResolution','1080');
    await change('supersampling',125);
    assert.deepEqual(await page.evaluate(()=>[testScene('match'),testScene('lobby')]),[['1080',125],['native',100]]);
    await group('Graphics');
    await check([...fields(performance),other[0]],true);
    const preset=name=>menu().locator('.ks-graphic-preset'+attr('data-preset',name));
    assert.equal(await control('mipmapLODBias').inputValue(),'0.5');
    await preset('Ultra High').click();
    assert.deepEqual(await page.evaluate(()=>[testScene('lobby'),testScene('match'),testScene('results')]),
      [['native',100],['native',200],['native',100]]);
    assert.equal(await control('mipmapLODBias').inputValue(),'0.25');
    assert.equal(await control('textureFiltering').inputValue(),'16');
    await capture('ultra-high');
    await group('Display');
    assert.equal(await control('gameResolution').inputValue(),'native');
    assert.equal(await control('supersampling').inputValue(),'200');
    await menu().evaluate(b=>b.scrollTop=0);
    await page.waitForTimeout(280);
    await capture('display-119');
    assert.equal(await control('msaaSamples').inputValue(),'4');
    assert.equal(await control('taaSharpness').inputValue(),'35');
    assert(await control('smoothGameEdges').isChecked());
    await group('Graphics');
    await preset('High').click();
    assert.equal(await control('textureFiltering').inputValue(),'8');
    assert.equal(await control('mipmapLODBias').inputValue(),'0');
    await preset('Custom').click();
    assert.equal(await control('mipmapLODBias').inputValue(),'0.5');
    assert.equal(await control('textureFiltering').inputValue(),'16');
    assert.equal(await control('lobbyCap').inputValue(),'60');
    await group('UI');
    assert.deepEqual(await editor(),all);
    assert.deepEqual(await el('#ks-preset-select option').allTextContents(),['Select a saved preset','QA crosshair']);
    await change('centerDotSize',4);
    await el('#ks-preset-select').evaluate(e=>e.value='0');
    await el('[data-action="preset-load"]').click();
    assert.equal(await control('centerDotSize').inputValue(),'8');
    assert(await el('.ks-crosshair-editor .ks-quick-star').count()>=5);
    await tab('Appearance');
    assert.deepEqual(await palettes(),names);
    await check(fields(['themePreset','gameThemeEnabled']),true);
    await group(quick);
    assert(!await control('smoothGameEdges').isChecked());
    assert(await control('temporalAA').isChecked());
    await el('[data-quick-jump="themes"]').click();
    const target=el('[data-palette]').nth(2);
    await target.click();
    assert.equal(await control('themePreset').inputValue(),names[2]);
    if(await el('#ks-theme-restart[open]').count())await el('#ks-theme-restart-later').click();
    await group('UI');await tab('Appearance');
    assert.equal(await control('themePreset').inputValue(),names[2]);
    await group(quick);
    await el('#ks-language').selectOption('hu');
    assert.equal(await el('[data-group="Quick Settings"]').innerText(),'Gyorsbeállítások');
    assert((await control('temporalAA').getAttribute('aria-label')).includes('Időbeli'));
    assert.equal(await control('taaSharpness').inputValue(),'38');
    assert.equal(await control('supersampling').inputValue(),'125');
    assert.equal(await control('gameResolution').inputValue(),'1080');
    const showHints=async key=>{
      const trigger=control(key).locator('..').locator('button');
      await trigger.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      await trigger.click();
      const hints=el('.ks-select-popup small');
      await hints.first().waitFor();
      await page.waitForTimeout(210);
      assert.equal(await hints.count(),5);
      await capture('quality-'+key);
      await page.keyboard.press('Escape');
    };
    await showHints('supersampling');
    await showHints('mipmapLODBias');
    for(const [width,height] of [[960,540],[1280,720],[1920,1080]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(140);await fits();
      await imageLayout();
      await menu().evaluate(b=>b.scrollTop=0);
      if(width===1280)await capture('quick-hu');
      if(width===1920)await capture('quick-hu-wide');
    }
    await el('#ks-apply').click();
    await el('#ks-theme-restart[open]').waitFor();
    await el('#ks-theme-restart-later').click();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')));
    assert.equal(saved.textureFiltering,16);
    assert.equal(saved.mipmapLODBias,0.5);
    assert.equal(saved.temporalAA,true);
    assert.equal(saved.taaSharpness,38);
    assert.equal(saved.gameResolution,'1080');
    assert.equal(saved.supersampling,125);
    assert.equal(saved.centerDotSize,8);
    assert.equal(saved.fpsLimit,280);
    await page.evaluate(()=>__KS_CLIENT__.open());
    await group(quick);
    await el('[data-action="enable-unlimited-fps"]').click();
    assert(await el('[data-browser="uncapFps"]').isChecked());
    assert.equal(await control('fpsLimit').inputValue(),'unlimited');
    await group('Display');
    assert(await el('[data-browser="uncapFps"]').isChecked());
    await group(quick);
    await change('textureFiltering',2);
    await change('temporalAA',false);
    await el('#ks-cancel').click();
    await page.evaluate(()=>__KS_CLIENT__.open());
    await group(quick);
    assert.equal(await control('fpsLimit').inputValue(),'280');
    assert.equal(await control('textureFiltering').inputValue(),'16');
    assert(await control('temporalAA').isChecked());
    assert(!await el('[data-browser="uncapFps"]').isChecked());
    console.log('PASS Quick Settings, localized layout, shared controls, stars, preview, presets, palettes and Apply');
    await page.goto('https://kirka.io/');
    await page.evaluate(()=>{
      localStorage.clear();
      window.__KS_PUBLIC_STATS__={get:async()=>({data:[],stamp:1})};
      document.body.insertAdjacentHTML('beforeend','<div class="vm--modal"><div id="profile-modal-modal"><div class="profile-cont"><div class="card-profile"><button class="copy-cont"><span class="value">#AAA123</span></button></div></div></div></div>');
    });
    await inject('kirka_stats');
    await page.evaluate(()=>{
      document.documentElement.setAttribute('data-ks-game-theme','');
      document.documentElement.style.setProperty('--ks-menu-control','#333');
    });
    await page.addStyleTag({path:path.join(src,'overlay','lobby_theme.css')});
    const inline=el('#ks-profile-stats');
    await inline.waitFor();
    for(const [color,rgb] of [['#ff9d05','rgb(255, 157, 5)'],['#00cc99','rgb(0, 204, 153)']]){
      await page.evaluate(value=>document.documentElement.style.setProperty('--ks-visual-accent',value),color);
      await page.waitForFunction(rgb=>getComputedStyle(document.getElementById('ks-profile-stats')).backgroundColor===rgb,rgb);
      await inline.hover();
      assert.equal(await inline.evaluate(e=>getComputedStyle(e).backgroundColor),rgb);
    }
    console.log('PASS themed profile button with the lobby stylesheet and hover');
    for(const aa of [false,true]){
      await page.goto('https://kirka.io/');
      await page.evaluate(aa=>{
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify({qualityProfile:'Custom',
          smoothGameEdges:aa,textureFiltering:aa?8:0}));
        document.body.innerHTML='<canvas id="game"></canvas><canvas id="other"></canvas>';
        window.calls=0;
        const proto=WebGL2RenderingContext.prototype,store=proto.pixelStorei;
        window.passThrough=proto.pixelStorei=function(){calls++;return store.apply(this,arguments);};
      },aa);
      await inject('integration_bootstrap');
      const result=await page.evaluate(async()=>{
        const gl=game.getContext('webgl2',{antialias:false});
        const otherGL=other.getContext('webgl2');
        const set=(p,v)=>gl.pixelStorei(p,v);
        const verify=(p,v)=>{if(gl.getParameter(p)!==v)throw Error('wrong pixel store for '+p);};
        const params=[[gl.UNPACK_FLIP_Y_WEBGL,false,true],
          [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false,true],
          [gl.UNPACK_ALIGNMENT,4,1],[gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE,gl.BROWSER_DEFAULT_WEBGL]];
        const start=calls;
        for(let i=0;i<1000;i++)for(const [p,v] of params)set(p,v);
        const forwarded=calls-start;
        for(const [p,v,w] of params){
          verify(p,v);set(p,w);verify(p,w);set(p,v);verify(p,v);
        }
        for(const n of [3,3]){
          set(gl.UNPACK_ALIGNMENT,n);
          if(gl.getError()!==gl.INVALID_VALUE)throw Error('invalid alignment hidden');
        }
        set(gl.UNPACK_ALIGNMENT,'8');verify(gl.UNPACK_ALIGNMENT,8);
        set(gl.UNPACK_ALIGNMENT,4);verify(gl.UNPACK_ALIGNMENT,4);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT,2,0);
        set(gl.UNPACK_ALIGNMENT,4);verify(gl.UNPACK_ALIGNMENT,4);
        set(gl.UNPACK_FLIP_Y_WEBGL,1);verify(gl.UNPACK_FLIP_Y_WEBGL,true);
        set(gl.UNPACK_FLIP_Y_WEBGL,false);verify(gl.UNPACK_FLIP_Y_WEBGL,false);
        const data=new Float32Array(256),tex=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,tex);
        const put=()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,8,8,0,gl.RGBA,gl.FLOAT,data);
        put();put();data[0]=0.75;put();
        set(gl.UNPACK_SKIP_PIXELS,1);put();
        if(gl.getError()!==gl.INVALID_OPERATION)throw Error('invalid subview hidden');
        set(gl.UNPACK_SKIP_PIXELS,0);put();
        if(gl.getExtension('EXT_color_buffer_float')){
          const fb=gl.createFramebuffer(),out=new Float32Array(4);
          gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
          gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,out);
          if(out[0]!==0.75)throw Error('stale GPU contents');
        }
        const before=calls;
        otherGL.pixelStorei(otherGL.UNPACK_ALIGNMENT,8);
        otherGL.pixelStorei(otherGL.UNPACK_ALIGNMENT,8);
        if(calls-before!==2 || gl.getError())throw Error('context isolation');
        set(gl.UNPACK_ALIGNMENT,1);
        const loss=gl.getExtension('WEBGL_lose_context');
        if(!loss)throw Error('missing context recovery extension');
        await new Promise((resolve,reject)=>{
          const id=setTimeout(()=>reject(Error('WebGL restore timeout')),5000);
          game.addEventListener('webglcontextlost',e=>{
            e.preventDefault();setTimeout(()=>loss.restoreContext(),50);
          },{once:true});
          game.addEventListener('webglcontextrestored',()=>{clearTimeout(id);resolve();},{once:true});
          loss.loseContext();
        });
        verify(gl.UNPACK_ALIGNMENT,4);set(gl.UNPACK_ALIGNMENT,1);verify(gl.UNPACK_ALIGNMENT,1);
        __KS_RENDER_OBSERVER__.restore();
        return [forwarded,gl.pixelStorei===passThrough,gl.getContextAttributes().antialias];
      });
      assert.deepEqual(result,[4,true,aa]);
    }
    console.log('PASS WebGL2 state changes, invalid calls, GPU contents, second canvas, context restore and unhook');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
