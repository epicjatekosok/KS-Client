// Workshop, actual WebGL pixels and the FPS tip. Network responses are isolated fixtures.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const version=require(path.join(src,'package.json')).version;
(async()=>{
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],executablePath:process.env.KS_CHROMIUM||undefined});
  try {
    const platform='win32';for(const lang of ['de','hu','en']){
      const page=await browser.newPage({viewport:{width:1280,height:800}});
      page.setDefaultTimeout(4000);
      const errors=[];
      page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)});
      await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><main id="app"><canvas id="game"></canvas><div class="inventory"><div class="gun"><img class="gun-img"><div class="name-gun">LAR</div></div><div class="subjects"><div class="subject weapon-skin LAR"><img class="subj-img" alt="subject"><div class="item-name">LAR</div></div></div></div><div class="kill-bar-cont"><div class="kill-bar-item"><b class="killer-name">A</b><i class="name-kill">B</i></div></div></main>'}));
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
      const locales={};for(const file of fs.readdirSync(path.join(src,'locales')))locales[file.slice(0,2)]=require(path.join(src,'locales',file));
      for(const file of ['workshop','settings','stats','effects'])for(const [l,c] of Object.entries(require(path.join(src,file+'-locales.json'))))Object.assign(locales[l],c);
      await page.evaluate(({locales,lang})=>{window.__KS_LOCALES__=locales;const key="ksclient.settings.alpha";localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),language:lang}));},{locales,lang});
      for(const file of ['game_runtime','webgl_cosmetics','overlay','analytics','workshop','advanced_integration']){
        await page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
      }
      await page.evaluate(()=>{
        const prefs={gpu:'enabled',angle:'default',adapter:'default',fullscreenOnStartup:true,uncapFps:false};
        __KS_CLIENT__.setBrowserConfig(prefs,{...prefs},false,'',[],[]);
        __KS_CLIENT__.open();
      });
      const group=name=>page.locator('#ks-sidebar-groups [data-group="'+name+'"]').click();
      const id=k=>page.locator('#ks-wk-'+k);
      const run=k=>page.locator('[data-action="wk-'+k+'"]').click();
      const tab=name=>page.locator('[data-tab="'+name+'"]').click();
      const cfg=()=>page.evaluate(()=>__KS_WORKSHOP__.getConfig());
      await group('Workshop');
      assert.equal(await page.evaluate(()=>__KS_WEBGL_COSMETICS__.selectedWeapon()),'LAR');
      const pane=i=>page.locator('[data-studio-tab="'+i+'"]').click();
      const expand=key=>page.locator('[data-studio-detail="'+key+'"]').evaluate(el=>el.open=true);
      await pane(1);
      await id('pose-x').fill('37');
      assert.equal(await page.evaluate(()=>__KS_WORKSHOP__.readPose(document.getElementById('ks-client-root').shadowRoot).x),37);
      await pane(2);
      await id('weapon-on').check();
      await id('weapon-hue').fill('70');
      await expand('looks');
      await id('weapon-name').fill('test');
      await run('weapon-save');
      await run('weapon-apply');
      assert.equal((await cfg()).weapon.hue,70);
      assert((await page.locator('.subj-img').evaluate(el=>getComputedStyle(el).filter)).includes('70deg'));
      await run('weapon-reset');
      assert.equal((await cfg()).weapon.presets.length,1);
      await run('weapon-use-0');
      assert.equal((await cfg()).weapon.enabled,true);
      assert.equal(await id('pose-x').inputValue(),'37');
      await pane(1);await run('pose-auto');
      const gl=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.webgl.v114')));
      assert.equal((await gl()).weaponPoses[0].x,37);
      await pane(0);await id('gl-file').setInputFiles(path.join(src,'assets','kirkacolor.png'));
      await expand('diagnostics');await run('gl-discovery');
      assert.equal(await id('gl-file').evaluate(e=>e.files.length),1);
      await run('gl-auto-bind');
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ksclient.webgl.v114')).slots?.length===1,null,{timeout:2500});
      assert.equal((await gl()).slots[0].name,'LAR');
      // Test the GPU data, including the immutable WebGL2 storage path.
      await page.route('**/assets/img/*.webp',r=>r.fulfill({contentType:'image/svg+xml',
        body:'<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="blue"/></svg>'}));
      await page.waitForFunction(()=>__KS_WEBGL_COSMETICS__.getStatus().ready);
      const upload=async()=>page.evaluate(async()=>{
        const canvas=document.querySelector('#game'),gl=canvas.getContext('webgl2');
        const image=new Image();image.src='/assets/img/texture.d97db214.webp';await image.decode();
        const pixels=[];
        for(const mode of [0,1,2,3]){
          const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
          if(mode===0)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
          else{
            gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,8,8);
            if(mode===1)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
            else if(mode===2)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,8,8,gl.RGBA,gl.UNSIGNED_BYTE,image);
            else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,8,8,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(256));
          }
          const frame=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
          const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);pixels.push([...pixel]);
          gl.deleteFramebuffer(frame);gl.deleteTexture(texture);
        }
        return {error:gl.getError(),pixels};
      });
      const gpu=await upload();
      assert.equal(gpu.error,0);assert.notDeepEqual(gpu.pixels[0],[0,0,255,255]);
      assert.deepEqual(gpu.pixels[1],gpu.pixels[0]);assert.deepEqual(gpu.pixels[2],gpu.pixels[0]);
      assert.deepEqual(gpu.pixels[3],[0,0,0,0]);
      await expand('saved');await run('gl-reset');
      assert.deepEqual((await upload()).pixels[1],[0,0,255,255]);
      assert.equal((await gl()).enabled,false);
      await run('gl-select-0');
      assert.equal((await gl()).enabled,true);
      await run('gl-remove-0');
      assert.equal((await gl()).assetURL,'');
      await pane(1);
      await expand('manual');await id('gl-matrix').fill('1.01,2.44');
      await run('pose-bind');await tab('Plugins');await tab('Weapon Studio');await pane(1);
      assert.equal(await id('gl-matrix').inputValue(),'1.01,2.44');
      await run('pose-unbind');assert.equal(await id('gl-matrix').inputValue(),'');await pane(3);
      await id('killfeed-on').check();await run('hud-apply');
      assert.equal(await page.locator('.killer-name').evaluate(el=>getComputedStyle(el).color),'rgb(115, 204, 255)');
      await tab('Plugins');
      await id('plugin-name').fill('demo');
      await id('plugin-code').fill('ks.message("works")');
      await run('plugin-save');
      await run('plugin-run-0');
      await page.waitForFunction(()=>__KS_WORKSHOP__.getStatus().includes('works'),null,{timeout:3000});
      await run('plugin-stop');
      await run('plugin-edit-0');assert.equal(await id('plugin-name').inputValue(),'demo');
      await run('plugin-toggle-0');assert.equal((await cfg()).plugins[0].enabled,false);
      await id('plugin-name').fill('note');
      await id('plugin-code').fill('ks.panel("worker ready")');
      await id('plugin-v2').check();await run('plugin-save');await run('plugin-run-1');
      await page.locator('body > output').filter({hasText:'worker ready'}).waitFor();
      await run('plugin-stop');
      await id('plugin-name').fill('sample');
      await id('plugin-type').selectOption('css');
      await id('plugin-code').fill('.inventory .item-name{color:#aabbcc}');
      await run('plugin-save');await run('plugin-run-2');
      await tab('Inventory & Market');
      assert.equal(await page.locator('.item-name').evaluate(e=>getComputedStyle(e).color),'rgb(170, 187, 204)');
      await id('item-name').fill('LAR');await run('item-save');
      assert.equal((await cfg()).inventory[0].item,'LAR');
      assert((await page.locator('#ks-visible-inventory').innerText()).includes('LAR'));
      await id('item-note').fill('keep this note');await run('item-save');
      assert.equal(await id('item-note').inputValue(),'keep this note');
      await id('item-name').fill('VITA');await id('item-price').fill('27');await run('item-save');
      await id('item-name').fill('Shark');await id('item-price').fill('12');await run('item-save');
      await id('price-sort').check();await run('filter');
      const saved=page.locator('[data-action^="wk-item-delete-"]');
      assert.equal(await saved.nth(1).getAttribute('data-action'),'wk-item-delete-2');
      await saved.nth(1).click();
      assert.deepEqual((await cfg()).inventory.map(x=>x.item),['LAR','VITA']);
      await id('query').fill('xxx');await run('filter');
      assert(!(await page.locator('#ks-visible-inventory').innerText()).includes('LAR'));
      await id('query').fill('pending');await group('Other');await tab('Friends & Profiles');
      assert.equal(await id('query').inputValue(),'');
      await id('friend-note').fill('A note');await run('friend-save');
      assert.equal(await id('friend-note').inputValue(),'A note');
      await id('query').fill('player');await run('filter');
      await group('Workshop');await tab('Inventory & Market');assert.equal(await id('query').inputValue(),'pending');
      await run('filter');assert.equal(await id('query').inputValue(),'pending');
      assert(await id('price-sort').isChecked());
      await tab('KS Analytics');await run('analytics-refresh');
      await tab('Resource Swapper');
      await id('freeze-on').check();await run('freeze-save');
      await id('swap-on').check();await run('swap-toggle');
      assert((await cfg()).swapEnabled);
      assert(await page.evaluate(()=>sent.some(m=>m.type==='resource-save'&&m.enabled)));
      await group('Display');
      const limiter=page.locator('[data-setting="fpsLimit"]').first();
      await limiter.selectOption('unlimited',{force:true});
      const advice=page.locator('#ks-fps-advice');
      assert.equal(await advice.count(),1);
      assert((await advice.innerText()).includes({en:'fluctuates',de:'schwankt',hu:'ingadozik'}[lang]));
      await advice.locator('button').click();assert.equal(await advice.count(),0);
      assert.equal(await page.locator('[data-setting="fpsLimit"]').first().inputValue(),'unlimited');
      await group('Workshop');await pane(2);await id('weapon-hue').fill('131');
      await pane(1);await expand('poses');await id('pose-scale').fill('68');
      await id('pose-name').fill('preset');await run('pose-save');await run('pose-reset');
      await expand('poses');await run('pose-use-0');
      await tab('Plugins');await page.locator('#ks-apply').click();
      await page.waitForFunction(()=>__KS_WORKSHOP__.getConfig().weapon.hue===131,null,{timeout:1700});
      assert.equal((await gl()).weaponPoses[0].scale,68);
      assert.deepEqual(errors,[]);
      console.log('PASS',lang,'Workshop, renderer, inventory, plug-ins, resource IPC, FPS advice');
      await page.close();
    }
  }finally{await browser.close()}
})()
