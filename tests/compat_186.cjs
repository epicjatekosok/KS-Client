// Run against the checkout or the staged Windows payload. No network access.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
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
    const wizard=el('#ks-first-graphics');
    const field=k=>wizard.locator('[name="'+k+'"]');
    const click=k=>wizard.locator('#ks-first-'+k).click();
    const choose=name=>wizard.locator('[data-first-profile="'+name+'"]').click();
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')));
    const sent=()=>page.evaluate(()=>sent);
    const adapterId='1002-164e-d0001458-c4-1';
    async function launch(clear=true,beforeConfig=false){
      await page.goto('https://kirka.io/');
      await page.evaluate(({clear,locales})=>{
        if(clear)localStorage.clear();
        window.__KS_LOCALES__=locales;
        window.__KS_NO_TEXTURE_ASSET__={textureUrl:'data:image/png;base64,AA'};
        window.sent=[];window.__KS_NATIVE__={post:x=>sent.push(x)};
      },{clear,locales});
      await inject('no_texture');
      await inject('overlay');
      await page.evaluate(({beforeConfig,adapterId})=>{
        const prefs={gpu:'enabled',angle:'default',adapter:'default',fullscreenOnStartup:true,uncapFps:false};
        __KS_CLIENT__.setDisplayInfo({current:{hz:144}});
        if(beforeConfig)__KS_CLIENT__.offerGraphicsProfile();
        __KS_CLIENT__.setBrowserConfig(prefs,{...prefs},false,'',[],[{id:adapterId,name:'Test integrated GPU',kind:'integrated'}]);
        if(!beforeConfig)__KS_CLIENT__.offerGraphicsProfile();
      },{beforeConfig,adapterId});
    }
    const fits=async()=>assert(await wizard.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.clientHeight<=innerHeight+1));
    for(const [name,res,filter] of [['Performance','720',0],['Balanced','native',2],['High','native',8],['Ultra High','native',16],['Custom','native',8]]){
      await launch();await fits();
      assert.equal(await wizard.locator('[data-first-profile]').count(),5);
      await choose(name);await fits();
      if(name==='Performance')assert(await field('noTexture').isDisabled());
      await click('apply');
      if(name!=='Custom')await click('later');
      assert(!await wizard.isVisible());
      const s=await saved();
      assert.deepEqual([s.qualityProfile,s.gameResolution,s.textureFiltering],[name,res,filter]);
      assert.equal(s.temporalAA,name==='Ultra High');
      assert.equal(s.supersampling,name==='Ultra High'?200:100);
      assert.equal(s.msaaSamples,4);
      assert.equal(s.mipmapLODBias,name==='Ultra High'?0.25:0);
      if(name==='Ultra High')assert(s.smoothGameEdges&&s.taaSharpness===35&&s.fpsMode==='monitor');
      if(name==='Balanced')assert.equal(s.smoothGameEdges,false);
      await launch(false);
      assert(!await wizard.isVisible());
      assert.equal((await saved()).qualityProfile,name);
    }
    console.log('PASS first-launch profiles, upgrade suppression and deferred restart');
    await launch();
    await el('#ks-first-language').selectOption('hu');
    assert(!/Choose a graphics/.test(await el('#ks-first-title').innerText()));
    assert(!/Native resolution/.test(await wizard.innerText()));
    await choose('High');await click('unlock');
    assert((await el('#ks-fps-advice').innerText()).includes('ingadozik'));
    await el('#ks-fps-advice button').click();
    assert.equal(await el('#ks-fps-advice').count(),0);
    assert.equal(await field('fpsLimit').inputValue(),'unlimited');
    await field('noTexture').check();
    await click('back');await choose('High');
    assert(await field('noTexture').isChecked());
    assert.equal(await field('fpsLimit').inputValue(),'unlimited');
    assert(!(await sent()).some(x=>x.type==='browser-save'));
    assert.equal((await saved()).language,'en');
    await click('apply');
    assert.equal((await saved()).language,'hu');
    assert(await page.evaluate(()=>__KS_NO_TEXTURE__.enabled()));
    assert((await sent()).some(x=>x.type==='browser-save'&&x.browser.uncapFps));
    assert(!/Restart KS/.test(await el('#ks-first-now').innerText()));
    await click('now');
    assert.equal((await sent()).filter(x=>x.type==='browser-restart').length,1);
    console.log('PASS language, Back, unlock, texture commit and restart');
    await launch(true,true);
    await choose('Custom');
    await el('#ks-first-language').waitFor();
    await field('adapter').selectOption(adapterId);
    await field('gpu').selectOption('disabled');
    await field('fpsLimit').selectOption('120');
    await el('#ks-first-language').selectOption('de');
    assert(await wizard.locator('[name="gpu"]').evaluate(e=>e.closest('form').lang==='de'));
    assert.equal(await field('adapter').inputValue(),adapterId);
    assert.equal(await field('gpu').inputValue(),'disabled');
    assert.equal(await field('fpsLimit').inputValue(),'120');
    await click('back');
    await choose('Balanced');
    assert.equal(await field('adapter').inputValue(),adapterId);
    assert.equal(await field('gpu').inputValue(),'disabled');
    assert(!(await sent()).some(x=>x.type==='browser-save'));
    await click('apply');
    assert.equal((await saved()).language,'de');
    assert.deepEqual((await sent()).filter(x=>x.type==='browser-save').map(x=>[x.browser.adapter,x.browser.gpu]),[[adapterId,'disabled']]);
    await click('later');
    // Simulate the native response and confirm that all Settings entry points
    // show the same values. Then exercise the existing browser-save path.
    await page.evaluate(()=>{
      const prefs=sent.findLast(x=>x.type==='browser-save').browser;
      __KS_CLIENT__.setBrowserConfig(prefs,{...prefs,gpu:'enabled',adapter:'default'},true);
      __KS_CLIENT__.open();
    });
    const gpu=(key)=>el('#ks-body [data-browser="'+key+'"]');
    assert.equal(await gpu('adapter').inputValue(),adapterId);
    assert.equal(await gpu('gpu').inputValue(),'disabled');
    await el('#ks-sidebar-groups [data-group="Graphics"]').click();
    await el('#ks-body [data-preset="Balanced"]').waitFor();
    assert.equal(await gpu('adapter').inputValue(),adapterId);
    assert.equal(await gpu('gpu').inputValue(),'disabled');
    await gpu('gpu').evaluate(e=>{
      e.value='enabled';e.dispatchEvent(new Event('change',{bubbles:true}));
    });
    assert.equal((await sent()).findLast(x=>x.type==='browser-save').browser.gpu,'enabled');
    assert.equal((await sent()).findLast(x=>x.type==='browser-save').browser.adapter,adapterId);
    console.log('PASS late browser configuration, language while editing, GPU persistence and both Settings entry points');
    await page.evaluate(()=>{
      const key='ksclient.settings.alpha';
      localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),qualityProfile:'Balanced',smoothGameEdges:true,textureFiltering:4}));
    });
    await launch(false);
    assert(!await wizard.isVisible());
    assert.deepEqual([(await saved()).qualityProfile,(await saved()).smoothGameEdges,(await saved()).textureFiltering],['Balanced',false,2]);
    console.log('PASS existing Balanced profile migration');
    await launch();
    await choose('Performance');
    await field('customVisualsEnabled').check();
    await field('fpsLimit').selectOption('custom');
    await field('customCap').fill('2001');await click('apply');
    assert(await field('customCap').isVisible());
    await field('customCap').fill('365');
    const toggles=['limitLobbyFPS','limitSettingsFPS','limitUnfocusedFPS','protectUnlockedMenus'];
    for(const k of toggles)await field(k).uncheck();
    const caps={lobbyCap:60,settingsCap:45,backgroundCap:20};
    for(const [k,v] of Object.entries(caps))await field(k).selectOption(String(v));
    await click('apply');await click('later');
    await launch(false);
    const s=await saved();
    for(const k of toggles)assert.equal(s[k],false);
    for(const [k,v] of Object.entries(caps))assert.equal(s[k],v);
    assert.deepEqual([s.qualityProfile,s.gameResolution,s.customVisualsEnabled,s.fpsMode,s.fpsLimit],['Custom','720',true,'custom',365]);
    console.log('PASS custom FPS validation, menu caps and override persistence');
    await page.setViewportSize({width:620,height:500});
    await launch();await fits();
    await el('#ks-first-language').selectOption('de');
    await choose('Balanced');await fits();
    await field('fpsLimit').selectOption('60');await click('skip');
    assert.equal((await saved()).language,'en');
    assert(!(await sent()).some(x=>x.type==='browser-save'||x.type==='browser-restart'));
    await launch(false);assert(!await wizard.isVisible());
    await launch();await choose('Custom');
    await field('noTexture').check();
    await page.evaluate(()=>{
      const old=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key==='ksclient.settings.alpha')throw new Error('test quota');
        return old.call(this,key,value);
      };
    });
    await click('apply');
    assert(await el('#ks-first-error').innerText());
    assert(!await page.evaluate(()=>__KS_NO_TEXTURE__.enabled()));
    await page.keyboard.press('Escape');
    assert(!await wizard.isVisible());
    await launch();await choose('Custom');await field('noTexture').check();
    await click('apply');await click('later');
    assert(await page.evaluate(()=>__KS_NO_TEXTURE__.enabled()));
    console.log('PASS small screen, skip, Escape, storage rollback and texture-only restart');
    await page.goto('https://kirka.io/');
    await page.evaluate(()=>{
      localStorage.clear();
      window.__KS_PUBLIC_STATS__={get:async()=>({data:[],stamp:1})};
      document.body.insertAdjacentHTML('beforeend','<div class="vm--modal"><div id="profile-modal-modal"><div class="profile-cont"><div class="card-profile"><button class="copy-cont"><span class="value">#AAA123</span></button></div></div></div></div>');
    });
    await inject('kirka_stats');
    const inline=el('#ks-profile-stats'),corner=el('#ks-public-shortcuts [data-ks-public-action="profile"]');
    await inline.waitFor();
    assert.equal(await inline.getAttribute('title'),await corner.innerText());
    assert(!await el('.copy-cont #ks-profile-stats').count());
    await page.evaluate(()=>{
      document.documentElement.setAttribute('data-ks-ultra-low','');
      window.__KS_GAME_RUNTIME__={scene:'profile'};
      window.dispatchEvent(new Event('ks-performance-mode'));
    });
    await el('.copy-cont .value').evaluate(e=>e.textContent='#BBB234');
    await el('#ks-profile-stats[title*="BBB234"]').waitFor();
    assert.equal(await inline.count(),1);
    await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<div class="vm--modal" id="confirm">Confirm</div>'));
    await inline.waitFor({state:'hidden'});
    await el('#confirm').evaluate(e=>e.remove());
    await inline.waitFor();
    await el('.vm--modal').evaluate(e=>e.remove());
    await corner.waitFor({state:'hidden'});
    assert.equal(await inline.count(),0);
    console.log('PASS profile ID switch, separate copy control and nested confirmation');
    await page.goto('https://kirka.io/');
    await inject('frame_pacer');
    await page.evaluate(()=>{
      const p=__KS_FRAME_PACER__;
      const lock=document.createElement('canvas');lock.id='game';
      Object.defineProperty(document,'pointerLockElement',{value:lock,configurable:true});
      document.dispatchEvent(new Event('pointerlockchange'));
      const check=n=>{if(document.querySelectorAll('[data-ks-unlocked-paint]').length!==n)throw Error('wrong compositor state at '+JSON.stringify(p.getStats()))};
      p.setLimit(0);p.trackGameContext(null,true);check(0);
      p.setDisplaySync(false);check(1);
      const anim=document.querySelector('[data-ks-unlocked-paint]').getAnimations()[0];
      p.setActivityLimit(30);check(0);if(anim.playState!=='idle')throw Error('animation leaked');
      p.setActivityLimit(0);check(1);
      p.setMenuLimited(true);check(0);p.setMenuLimited(false);check(1);
      // The 1 ms hardware path must also stay active without the wake bridge.
      for(const value of [60,144,240,280,360,400,500,1000,500]){
        p.setLimit(value);check(value===1000?1:0);
      }
      p.setLimit(1000);check(1);p.setMenuLimited(true);check(0);p.setMenuLimited(false);check(1);
      p.setLimit(0);check(1);p.trackGameContext(null);check(0);
      p.trackGameContext(null,true);check(1);
      Object.defineProperty(document,'pointerLockElement',{value:null});
      document.dispatchEvent(new Event('pointerlockchange'));check(0);
    });
    for(const aa of [false,true]){
      await page.goto('https://kirka.io/');
      await page.evaluate(aa=>{
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify({qualityProfile:'Custom',smoothGameEdges:aa,textureFiltering:0}));
        document.body.innerHTML='<canvas id="game"></canvas>';
      },aa);
      await inject('integration_bootstrap');
      const result=await page.evaluate(aa=>{
        const gl=document.querySelector('#game').getContext('webgl2',{antialias:false});
        const ext=gl.getExtension('EXT_texture_filter_anisotropic');
        const levels=[];
        for(const level of [0,2,4,8,16,0]){
          __KS_RENDER_OBSERVER__.setQuality('Custom',aa,level);
          const tex=gl.createTexture(),target=gl.TEXTURE_2D;
          gl.bindTexture(target,tex);
          gl.texImage2D(target,0,gl.RGBA,16,16,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          gl.generateMipmap(target);
          levels.push(gl.getTexParameter(target,ext.TEXTURE_MAX_ANISOTROPY_EXT));
          gl.deleteTexture(tex);
        }
        return [gl.getContextAttributes().antialias,levels,gl.getError(),gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)];
      },aa);
      const max=result[3];
      assert.deepEqual(result,[aa,[1,2,4,8,16,1].map(n=>Math.min(n,max)),0,max]);
    }
    console.log('PASS WebGL2 default, 2x, 4x, 8x, 16x and reset with AA off and on');
    assert.deepEqual(errors,[]);
    console.log('PASS unlocked hardware only, stop on cap, menu, loss of context or pointer lock');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
