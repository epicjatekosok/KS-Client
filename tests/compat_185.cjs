// Local Chromium regression checks. No external requests or account required.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const png='data:image/png;base64,'+fs.readFileSync(path.join(src,'assets/kirkacolor.png')).toString('base64');
const legacy='data:image/webp;base64,'+fs.readFileSync(path.join(src,'assets/no-texture.webp')).toString('base64');
const key='SETTINGS___SETTING/BLOCKS___SETTING/TEXTURE_URL___SETTING';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.setDefaultTimeout(3800);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><div id="app"><div id="view"></div></div>'}));
  const fresh=()=>page.goto('https://kirka.io/');
  const inject=file=>page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
  const el=q=>page.locator(q);
  const click=q=>el(q).click();
  const attr=(name,value)=>'['+name+'="'+value+'"]';
  const group=g=>click(attr('data-group',g));
  const tab=t=>click('.ks-subtab'+attr('data-tab',t));
  const change=async(k,value,browser=false)=>{
    await el(attr(browser?'data-browser':'data-setting',k)).evaluate((e,v)=>{
      if(e.type==='checkbox')e.checked=v;else e.value=String(v);
      e.dispatchEvent(new Event('change',{bubbles:true}));
    },value);
  };
  const hint=k=>el(attr('data-activation',k));
  for(const initial of [legacy,png,'https://example.test/own.png',null]){
    await fresh();
    await page.evaluate(({png,legacy,key,initial})=>{
      localStorage.clear();
      if(initial)localStorage.setItem(key,JSON.stringify(initial));
      localStorage.setItem('ksclient.no-texture.backup','["0",null]');
      window.__KS_NO_TEXTURE_ASSET__={textureUrl:png,legacyUrl:legacy};
    },{png,legacy,key,initial});
    await inject('no_texture');
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),initial===legacy?png:initial);
    assert.equal(await page.evaluate(()=>localStorage.getItem('ksclient.no-texture.backup')),'["0",null]');
    if(initial===legacy){
      assert(await page.evaluate(()=>window.__KS_NO_TEXTURE__.enabled()));
      assert(await page.evaluate(()=>window.__KS_NO_TEXTURE__.reset()));
      assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    }
  }
  console.log('PASS lossless PNG migration, custom URL preservation and restore');
  await fresh();
  await page.evaluate(()=>{
    window.__KS_PUBLIC_STATS__={get:async()=>({data:[],stamp:1})};
    document.body.insertAdjacentHTML('beforeend','<div class="vm--modal"><div id="profile-modal-modal"><div class="profile-cont"><div class="card-profile"><span class="copy-cont"><span class="value">#AAA123</span></span></div></div></div></div>');
  });
  await inject('kirka_stats');
  const profile=el('#ks-public-shortcuts [data-ks-public-action="profile"]');
  await profile.waitFor();
  assert.match(await profile.innerText(),/#AAA123/);
  await el('.copy-cont .value').evaluate(e=>e.textContent='#BBB234');
  await el('#ks-public-shortcuts button:has-text("#BBB234")').waitFor();
  await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<div class="vm--modal" id="confirm">Confirm</div>'));
  await profile.waitFor({state:'hidden'});
  await el('#confirm').evaluate(e=>e.remove());
  await profile.waitFor();
  await el('.vm--modal').evaluate(e=>e.remove());
  await profile.waitFor({state:'hidden'});
  console.log('PASS modal profile ID replacement and nested confirmation');
  await fresh();
  await page.evaluate(()=>{
    localStorage.clear();
    localStorage.setItem('ksclient.settings.alpha',JSON.stringify({qualityProfile:'Custom',qualityRevision:1,smoothGameEdges:false,textureFiltering:0,fpsMode:'fixed',fpsLimit:60,language:'en'}));
    window.sent=[];
    window.__KS_NATIVE__={post:x=>sent.push(x)};
  });
  await inject('workshop');
  await inject('overlay');
  const open=()=>page.evaluate(()=>__KS_CLIENT__.open());
  await page.evaluate(()=>{
    const prefs={gpu:'enabled',adapter:'default',angle:'default',fullscreenOnStartup:true,uncapFps:false};
    __KS_CLIENT__.setDisplayInfo({current:{hz:144}});
    __KS_CLIENT__.setBrowserConfig(prefs,{...prefs},false,'',['d3d11'],[{name:'QA GPU',kind:'integrated',id:'test'}]);
  });
  await open();
  await group('Display');
  assert.equal(await el('[data-activation]').count(),0);
  await change('fpsLimit',120);
  assert.equal(await el('[data-activation]').count(),0);
  await change('fpsLimit',360);
  await hint('fpsLimit').first().waitFor();
  await change('fpsLimit',60);
  assert.equal(await el('[data-activation]').count(),0);
  await change('fullscreenOnStartup',false,true);
  await hint('fullscreenOnStartup').waitFor();
  await change('fullscreenOnStartup',true,true);
  await change('smoothGameEdges',true);
  await hint('smoothGameEdges').waitFor();
  await change('smoothGameEdges',false);
  assert.equal(await el('[data-activation]').count(),0);
  await group('Graphics');
  await change('textureFiltering',8);
  await hint('textureFiltering').waitFor();
  await click('#ks-apply');
  await el('#ks-theme-restart[open]').waitFor();
  await click('#ks-theme-restart-later');
  await open();
  await group('Graphics');
  await hint('textureFiltering').waitFor();
  await change('textureFiltering',0);
  await change('customVisualsEnabled',false);
  await hint('customVisualsEnabled').waitFor();
  await change('customVisualsEnabled',true);
  await tab('Browser Graphics');
  for(const [k,v,original] of [['adapter','test','default'],['angle','d3d11','default'],['gpu','disabled','enabled'],['gpuPreference','low-power','default']]){
    await change(k,v,k!=='gpuPreference');
    await hint(k).waitFor();
    await change(k,original,k!=='gpuPreference');
    assert.equal(await el('[data-activation]').count(),0,k);
  }
  await change('contextMenu',true,true);
  assert.equal(await el('[data-activation]').count(),0);
  await click('#ks-cancel');
  await open();
  await group('Effects');
  for(const [t,k] of [['Bullet','shotStyle'],['Bullet Trail','trailStyle'],['Bullet Holes','holeStyle'],['Damage numbers','damageStyle']]){
    await tab(t);
    await el('[data-effect-key="'+k+'"]:not([aria-pressed="true"]):not([data-effect-choice="Game"])').first().click();
    await hint(k).waitFor();
  }
  await click('#ks-cancel');
  await open();
  await group('Graphics');
  // Cancel rolls back to the last saved value, including a postponed restart.
  await hint('textureFiltering').waitFor();
  assert.equal(await el('[data-setting="textureFiltering"]').inputValue(),'8');
  await group('Workshop');
  await tab('Resource Swapper');
  for(const [k,action] of [['freeze','freeze-save'],['swap','swap-toggle']]){
    await click('#ks-wk-'+k+'-on');
    await click(attr('data-action','wk-'+action));
    await hint(k).waitFor();
    await click('#ks-wk-'+k+'-on');
    await click(attr('data-action','wk-'+action));
    await hint(k).waitFor({state:'detached'});
  }
  await change('language','hu');
  await group('Graphics');
  await tab('Performance');
  await change('textureFiltering',4);
  assert.match(await hint('textureFiltering').innerText(),/Újraindítás szükséges/i);
  await hint('textureFiltering').locator('button').click();
  assert.equal(await page.evaluate(()=>sent.some(e=>e.type==='browser-restart')),false);
  assert.match(await el('#ks-theme-restart-text').innerText(),/újra/i);
  await click('#ks-theme-restart-now');
  assert.equal(await page.evaluate(()=>sent.filter(e=>e.type==='browser-restart').length),1);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')).textureFiltering),4);
  assert.deepEqual(errors,[]);
  console.log('PASS activation notices, callback policy, GPU, AA, filters, combat effects, Cancel, Later and Restart');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
