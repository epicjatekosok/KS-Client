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
    for(const f of ['spatial_aa','no_texture','workshop','overlay'])await inject(f);
    await page.evaluate(()=>{
      const prefs={gpu:'enabled',angle:'default',adapter:'default',fullscreenOnStartup:true,uncapFps:false};
      __KS_CLIENT__.setDisplayInfo({current:{hz:144}});
      __KS_CLIENT__.setBrowserConfig(prefs,{...prefs},false,'',[],[]);
      __KS_CLIENT__.open();
    });
    await page.addStyleTag({content:'@keyframes shine{to{opacity:.9}}.shiny::before{content:"";animation:shine 1s linear infinite}'});
    await page.addStyleTag({path:path.join(src,'overlay','lobby_theme.css')});
    const names=await page.evaluate(()=>{
      const button=document.createElement('button');
      button.className='shiny';document.querySelector('#app').append(button);
      const html=document.documentElement;
      const name=()=>getComputedStyle(button,'::before').animationName;
      const original=html.hasAttribute('data-ks-menu-budget');
      html.setAttribute('data-ks-menu-budget','');const limited=name();
      html.removeAttribute('data-ks-menu-budget');const normal=name();
      html.toggleAttribute('data-ks-menu-budget',original);button.remove();
      return [limited,normal];
    });
    assert.deepEqual(names,['none','shine']);
    const quick='Quick Settings';
    await group(quick);

    const star=k=>el('[data-favorite="setting:'+k+'"]').first();
    const settings=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')));
    const smart=a=>el('[data-smart="'+a+'"]');
    await star('smoothGameEdges').click();
    assert(!(await control('smoothGameEdges').isChecked()));
    await star('fsrMode').click();
    await group('Display');
    assert.equal(await star('fsrMode').getAttribute('aria-pressed'),'true');
    await group(quick);await tab('Favorites');
    assert.equal(await el('[data-fav-go]').count(),2);
    await capture('favorites');
    await el('[data-fav-go="setting:fsrMode"]').click();
    assert(await el('.ks-fav-focus [data-setting="fsrMode"]').count());
    await change('casEnabled',true);await change('supersampling',150);
    await change('fsrMode',1.5);
    assert.equal((await settings()).supersampling,100);
    assert.equal((await settings()).fsrMode,1.5);
    await change('fsrSharpness',85);
    assert.equal((await settings()).fsrSharpness,85);
    assert.equal(await control('casEnabled').count(),0);
    await change('supersampling',125);
    assert.equal((await settings()).fsrMode,0);
    assert(await control('casEnabled').isChecked());
    await group('Graphics');
    const before=await settings();
    await smart('test').click();
    await smart('use').waitFor({timeout:30000}).catch(async e=>{throw Error((await el('#ks-smart-status').innerText())+e);});
    console.log(await el('#ks-smart-status').innerText());
    const comparison=await el('.ks-comparison').textContent();
    console.log(comparison);
    assert.match(comparison,/2560 × 1440/);
    assert.match(comparison,/1920 × 1080/);
    assert.doesNotMatch(comparison,/FSR/);
    assert.deepEqual(await settings(),before);
    await capture('smart');
    await smart('use').click();
    assert.equal((await settings()).supersampling,100);
    assert.equal((await settings()).casEnabled,false);
    assert.equal((await settings()).fsrMode,0);
    await smart('undo').click();
    assert.deepEqual(await settings(),before);
    await page.evaluate(()=>__KS_GAME_RUNTIME__.scene='match');
    await smart('test').click();
    assert.match(await el('#ks-smart-status').innerText(),/lobby/);
    await page.reload();
    await page.evaluate(locales=>{window.__KS_LOCALES__=locales;
      window.__KS_NO_TEXTURE_ASSET__={textureUrl:'data:image/png;base64,AA'};
      const key='ksclient.settings.alpha';
      localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),language:'hu'}));
    },locales);
    for(const f of ['spatial_aa','no_texture','workshop','overlay'])await inject(f);
    await page.evaluate(()=>__KS_CLIENT__.open());
    await group(quick);await tab('Favorites');
    assert.equal(await el('[data-fav-go]').count(),2);
    await star('fsrMode').click();
    assert.equal(await el('[data-fav-go]').count(),1);
    await capture('kedvencek');
    // Replay fast, unstable and underpowered measurements through the same UI.
    await page.reload();
    await page.evaluate(()=>{
      window.__KS_NO_TEXTURE_ASSET__={textureUrl:'data:image/png;base64,AA'};
      window.__KS_GRAPHICS_PROBE__=async()=>window.probeScores;
    });
    for(const f of ['no_texture','workshop','overlay'])await inject(f);
    await page.evaluate(()=>__KS_CLIENT__.open());
    await group(quick);
    for(const [ms,p90,expected,aa] of [[4,6,'1440',true],[5,18,'1080',true],[20,25,'720',false]]){
      await page.evaluate(([ms,p90])=>{
        window.probeScores=[
          {w:1280,h:720,ms:ms/2,p90:p90/2,samples:0},
          {w:1920,h:1080,ms:ms*.7,p90:p90*.7,samples:2},
          {w:2560,h:1440,ms,p90,samples:4}
        ];
      },[ms,p90]);
      await smart('test').click();await smart('use').click();
      const saved=await settings();
      assert.equal(saved.gameResolution,expected);
      assert.equal(saved.smoothGameEdges,aa);
      assert.equal(saved.fsrMode,0);
      if(aa)assert.equal(saved.msaaSamples,expected==='1440'?4:2);
      await smart('undo').click();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS FSR mode exclusivity, real GPU test and undo, in-match guard, saved favorites and navigation');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
