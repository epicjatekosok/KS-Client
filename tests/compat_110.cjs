// Staged app or local source. Exercises settings migration without hitting GitHub.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const version=require(path.join(src,'package.json')).version;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined});
  try {
    for(const platform of ['win32','linux','darwin']){
      const page=await browser.newPage({viewport:{width:1280,height:800}});
      page.setDefaultTimeout(4000);
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><main id="app"></main>'}));
      await page.goto('https://kirka.io/');
      await page.evaluate(({platform,version})=>{
        window.__KS_RUNTIME__={platform,clientVersion:version};
        window.sent=[];
        window.__KS_NATIVE__={post:message=>sent.push(message)};
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify({
          updateChannel:'beta',autoCheckUpdates:false,autoDownloadUpdates:false,autoInstallUpdates:false,
          fpsLimit:280,language:'en',themePreset:'Ice'
        }));
      },{platform,version});
      for(const file of ['overlay','workshop']){
        await page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
      }
      await page.evaluate(()=>__KS_CLIENT__.open());
      const group=name=>page.locator('#ks-sidebar-groups [data-group="'+name+'"]').click();
      const names=await page.locator('#ks-sidebar-groups [data-group]').evaluateAll(nodes=>nodes.map(n=>n.dataset.group));
      assert.equal(names[0],'Quick Settings');
      assert(names.includes('Updates') && names.includes('Graphics'));
      for(const name of names){
        await group(name);
        const tabs=await page.locator('#ks-body .ks-subtab').evaluateAll(nodes=>nodes.map(n=>n.textContent));
        assert(tabs.length>0,name);
        for(const [i,tab] of tabs.entries()){
          await page.locator('#ks-body .ks-subtab').nth(i).click();
          assert((await page.locator('#ks-body').innerText()).trim().length>20,tab);
        }
      }
      await group('Updates');
      const body=page.locator('#ks-body');
      assert.equal(await body.locator('[data-action="update-check"]').count(),platform==='win32'?1:0);
      assert.equal(await body.locator('[data-action="update-open-release"]').count(),1);
      const label=await body.innerText();
      assert(!/\bbeta\b/i.test(label),label);
      assert(label.includes(platform==='win32'?'Stable only':'Experimental'),label);
      if(platform==='win32'){
        for(const k of ['autoCheckUpdates','autoDownloadUpdates','autoInstallUpdates']){
          assert.equal(await body.locator('[data-setting="'+k+'"]').isChecked(),false);
        }
        await body.locator('[data-action="update-check"]').click();
        assert(await page.evaluate(()=>sent.some(m=>m.type==='update-check'&&m.channel==='stable')));
      } else {
        assert(!await page.evaluate(()=>sent.some(m=>m.type==='update-config'||m.type==='update-check')));
        assert(!label.includes('1.1.0'));
        await body.locator('[data-action="update-open-release"]').click();
        assert(await page.evaluate(()=>sent.some(m=>m.type==='update-open-release')));
      }
      await page.locator('[data-tab="Version History"]').click();
      const history=await body.locator('.ks-release summary').allTextContents();
      assert.equal(history[0],'KS Client '+version);
      const current=Number(version.split('.')[2]);
      assert.deepEqual(history.slice(0,current+1),Array.from({length:current+1},(_,i)=>'KS Client 1.1.'+(current-i)));
      assert(history[current+1].includes('1.0.87'));
      assert.equal(history.filter(v=>v==='KS Client '+version).length,1);
      assert.deepEqual(errors,[]);
      console.log('PASS',platform,names.length,'settings groups and tabs, release controls and history');
      await page.close();
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
