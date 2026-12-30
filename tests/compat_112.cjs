// Isolated game DOM plus real Chrome, canvas upload and scroll geometry.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(4500);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><main id="app"><canvas id="game"></canvas><div class="interface"><div class="background"></div><div id="play"></div><div id="left-icons"></div></div><div id="view"><div class="inventory"><div class="gun"><div class="name-gun">LAR</div></div><div class="gun"><div class="name-gun">Shark</div></div><div class="subjects"><div class="subject weapon-skin LAR"><img class="subj-img"></div><div class="subject weapon-skin Shark"><img class="subj-img"></div></div></div></div></main>'}));
  await page.goto('https://kirka.io/');
  await page.evaluate(()=>{
    document.documentElement.toggleAttribute('data-ks-lobby-ready',true);
    window.__KS_NATIVE__={post:()=>{}};
    localStorage.setItem('ksclient.settings.alpha',JSON.stringify({language:'en',themePreset:'Ice',fpsLimit:280,gameThemeEnabled:true,gameFontEnabled:true,customVisualsEnabled:true}));
  });
  await page.addStyleTag({path:path.join(src,'overlay/lobby_theme.css')});
  for(const name of ['integration_bootstrap','game_runtime','combat_graphics','webgl_cosmetics','overlay','workshop']){
    await page.addScriptTag({path:path.join(src,'overlay',name+'.js')});
  }
  await page.evaluate(()=>__KS_CLIENT__.open());
  const group=g=>page.locator('#ks-sidebar-groups [data-group="'+g+'"]').click();
  const tab=t=>page.locator('.ks-subtab[data-tab="'+t+'"]').click();
  const setting=k=>page.locator('#ks-body [data-setting="'+k+'"]').first();
  const id=k=>page.locator('#ks-wk-'+k);
  const pane=i=>page.locator('[data-studio-tab="'+i+'"]').click();
  const gl=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ksclient.webgl.v114')));
  const base=()=>page.evaluate(()=>[document.documentElement.hasAttribute('data-ks-game-theme'),
    document.documentElement.hasAttribute('data-ks-game-font'),!!getComputedStyle(document.querySelector('.interface')).getPropertyValue('--ks-lobby-feet'),
    getComputedStyle(document.getElementById('app')).getPropertyValue('--custom-test').trim()]);
  await group('UI');await tab('CSS Editor');
  assert(await setting('customCSSNativeBase').isChecked());
  assert.deepEqual(await base(),[true,true,true,'']);
  await setting('customCSS').fill('#app{--custom-test:visible}');
  await page.locator('[data-action="css-apply"]').click();
  assert.deepEqual(await base(),[false,false,false,'visible']);
  await setting('customCSSNativeBase').uncheck();
  assert.deepEqual(await base(),[true,true,true,'visible']);
  await setting('customCSSNativeBase').check();
  await setting('customCSSEnabled').uncheck();
  assert.deepEqual(await base(),[true,true,true,'']);
  await setting('customCSSEnabled').check();
  await page.locator('[data-action="css-clear"]').click();
  assert.deepEqual(await base(),[true,true,true,'']);
  console.log('PASS custom CSS over Kirka or KS, disable and clear');
  await group('Effects');
  for(const [width,height] of [[1280,720],[1920,1080],[900,620]]){
    await page.setViewportSize({width,height});
    for(const name of ['Hitmarker','Bullet','Bullet Trail','Damage numbers','Damage Indicator','Bullet Holes','Kill Animation']){
      await tab(name);
      const sample=page.locator('#ks-body .ks-effect-tools .ks-preview');
      assert.equal(await sample.count(),1,name);
      for(const ratio of [.62,1]){
        const bounds=await sample.evaluate(async(el,ratio)=>{
          const box=el.closest('#ks-body');box.scrollTop=(box.scrollHeight-box.clientHeight)*ratio;
          await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
          const rect=el.getBoundingClientRect(),outer=box.getBoundingClientRect();
          return [rect.top-outer.top,rect.bottom-outer.bottom,rect.height/outer.height,
            !!el.querySelector('canvas:not([hidden]),span:not([hidden]),svg')];
        },ratio);
        assert(bounds[0]>=-1&&bounds[1]<=0&&bounds[2]<.52&&bounds[3],name+JSON.stringify(bounds));
      }
      if(name.startsWith('Bullet'))assert(await page.locator('#ks-material-preview').isVisible(),name);
    }
    console.log('PASS seven pinned effect previews',width,height);
  }
  await group('Workshop');await tab('Weapon Studio');
  assert.equal(await id('target').inputValue(),'');
  await pane(1);await id('pose-scale').fill('87');await page.locator('[data-action=wk-pose-auto]').click();
  assert(await page.locator('#ks-wk-status[data-error]').isVisible());
  assert.equal(await gl(),null);
  await id('target').selectOption({label:'LAR'});
  assert.equal(await id('pose-scale').inputValue(),'87');
  await pane(0);await id('gl-hue').fill('119');
  await pane(2);await id('weapon-on').check();await id('weapon-hue').fill('89');
  await id('target').selectOption({label:'Shark'});
  assert.equal(await id('weapon-hue').inputValue(),'0');
  await pane(1);assert.equal(await id('pose-scale').inputValue(),'100');
  await id('pose-scale').fill('117');await pane(0);
  await id('gl-file').setInputFiles(path.join(src,'assets/kirkacolor.png'));
  await id('target').selectOption({label:'LAR'});
  assert.equal(await id('gl-hue').inputValue(),'119');
  assert.equal(await id('gl-file').evaluate(el=>el.files.length),0);
  await tab('Plugins');await page.locator('#ks-apply').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ksclient.webgl.v114'))?.slots?.length===2);
  const conf=await gl();
  assert.equal(conf.weaponPoses.find(p=>p.name==='Shark').scale,117);
  assert.equal(conf.weaponPoses.find(p=>p.name==='LAR').scale,87);
  assert(conf.slots.find(p=>p.name==='Shark').skinURL.startsWith('data:image/webp'));
  assert.equal(conf.slots.find(p=>p.name==='LAR').original,true);
  const filters=await page.locator('.subj-img').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).filter));
  assert(filters[0].includes('89deg')&&filters[1]==='none',filters);
  console.log('PASS independent texture, pose, inventory and form state across target switches');
  await page.route('**/assets/img/*.webp',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="blue"/></svg>'}));
  const colors=await page.evaluate(async()=>{
    const gl=document.querySelector('#game').getContext('webgl2');
    const result=[];
    for(const file of ['d97db214','unrelated']){
      const img=new Image();img.src='/assets/img/texture.'+file+'.webp';await img.decode();
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer());
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0);
      const pixel=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);result.push([...pixel]);
    }
    return result;
  });
  assert.notDeepEqual(colors[0],[0,0,255,255]);assert.deepEqual(colors[1],[0,0,255,255]);
  assert.deepEqual(errors,[]);console.log('PASS target-only original tint',colors);
 }finally{await browser.close()}
})()
