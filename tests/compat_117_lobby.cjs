// Real packaged styles and settings with a local Kirka lobby fixture.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined});
  try{
    const page=await browser.newPage({viewport:{width:1540,height:940}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4500);
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
      '<!doctype html><body style="background:#08090f"><main id="app"><div class="interface">'+
      '<div class="background"><div class="bg-radial"></div></div><div id="left-icons"></div>'+
      '<div id="lobby-group"></div><div id="play"><button class="play-btn">Play</button></div>'+
      '</div></main></body>'}));
    const read=()=>page.evaluate(()=>{
      const html=document.documentElement;
      const props=getComputedStyle(html);
      return {color:props.getPropertyValue('--ks-game-accent').trim(),client:props.getPropertyValue('--ks-visual-accent').trim(),
        button:getComputedStyle(document.querySelector('#play .play-btn')).backgroundImage,
        panel:getComputedStyle(document.querySelector('#left-icons')).backgroundImage,
        tint:getComputedStyle(document.querySelector('.background')).backgroundImage,
        settings:JSON.parse(localStorage.getItem('ksclient.settings.alpha'))};
    });
    async function setup(first){
      await page.goto('https://kirka.io/');
      await page.evaluate(({locales,first})=>{
        window.restarts=0;window.__KS_NATIVE__={post:m=>{if(m.type==='browser-restart')window.restarts++;}};
        window.__KS_LOCALES__=locales;
        if(first)localStorage.setItem('ksclient.settings.alpha',JSON.stringify({language:'hu',themePreset:'Amber',
          shotStyle:'Cryo VFX',markerStyle:'Standard VFX',killStyle:'Multi-kill VFX',damageStyle:'Void VFX',trailStyle:'Laser VFX',
          shotCryoColor:'#b9ff00',fpsLimit:244,gameThemeEnabled:true}));
      },{locales:require(path.join(src,'effects-locales.json')),first});
      await page.addStyleTag({path:path.join(src,'overlay/lobby_theme.css')});
      for(const file of ['combat_graphics','kirka_menu_scope','overlay'])
        await page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
      await page.waitForFunction(()=>document.documentElement.hasAttribute('data-ks-lobby-ready'));
    }
    await setup(true);
    await page.evaluate(()=>__KS_CLIENT__.open());
    await page.locator('#ks-sidebar-groups [data-group=UI]').click();
    await page.locator('#ks-body [data-tab=Appearance]').click();
    const tiles=page.locator('.ks-fx-swatch');
    const catalog=await page.evaluate(()=>__KS_CLIENT__.galleryThemes().filter(t=>t.kind==='builtin'&&t.name.endsWith(' VFX')));
    assert.equal(catalog.length,17);
    assert.equal(await tiles.count(),17);
    assert.deepEqual(await tiles.evaluateAll(nodes=>nodes.map(el=>el.dataset.palette)),catalog.map(t=>t.name));
    const before=await read(),sets=[new Set(),new Set(),new Set()];
    const dialog=page.locator('#ks-theme-restart');
    const presets=await page.evaluate(()=>__KS_PROJECTILE_STYLES__.presets);
    for(const entry of catalog){
      const tile=page.locator('.ks-fx-swatch[data-palette="'+entry.name+'"]');
      await tile.click();
      assert(await dialog.isVisible(),entry.name);
      await page.locator('#ks-theme-restart-later').click();
      const data=await read();
      assert.equal(data.color,entry.accent,entry.name);
      assert.equal(data.client,entry.accent,entry.name);
      assert.equal(data.settings.themePreset,entry.name);
      for(const key of ['shotStyle','killStyle','markerStyle','trailStyle','damageStyle','shotCryoColor','fpsLimit'])
        assert.equal(data.settings[key],before.settings[key],key);
      assert.equal(await tile.getAttribute('aria-pressed'),'true');
      for(const [i,key] of ['button','panel','tint'].entries())sets[i].add(data[key]);
    }
    assert.deepEqual(sets.map(s=>s.size),[17,17,17]);
    if(process.env.KS_LOBBY_PREVIEW)await page.locator('.ks-fx-grid').first().screenshot({path:process.env.KS_LOBBY_PREVIEW});
    assert.equal(await page.evaluate(()=>window.restarts),0);
    await page.locator('#ks-apply').click();
    await setup(false);
    assert.equal((await read()).color,catalog.at(-1).accent);
    assert.equal(await page.evaluate(()=>__KS_CLIENT__.galleryAction('builtin','bogus')),false);
    for(const [i,entry] of catalog.entries()){
      assert.equal(await page.evaluate(name=>__KS_CLIENT__.galleryAction('builtin',name),entry.name),true);
      await page.locator('#ks-theme-restart-now').click();
      const {settings,client,color}=await read();
      assert.equal(settings.themePreset,entry.name);
      assert.equal(client,entry.accent);
      assert.equal(color,entry.accent);
      assert.equal(settings.fpsLimit,244);
      for(const [group,options] of Object.entries(presets)){
        const style=settings[group+'Style'];
        assert(Object.hasOwn(options,style),entry.name+' '+group+' '+style);
        if(i<4)assert.equal(style,entry.name);
        for(const key of options[style])assert.match(settings[key],/^#[a-f0-9]{6}$/i);
      }
      assert.equal(await page.evaluate(()=>window.restarts),i+1);
    }
    await setup(false);
    await page.evaluate(()=>__KS_CLIENT__.open());
    await page.setViewportSize({width:900,height:620});
    await page.locator('#ks-quick-themes [data-palette="Santa VFX"]').click();
    await page.locator('#ks-theme-restart-later').click();
    assert.equal((await read()).color,catalog[1].accent);
    assert(await page.locator('.ks-fx-grid').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1)));
    await page.locator('#ks-quick-themes [data-palette="Amber"]').click();
    await page.locator('#ks-theme-restart-later').click();
    assert.equal((await read()).button,before.button);
    await page.evaluate(()=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify({lobbyEffectTheme:'Fire VFX',themePreset:'Amber'})));
    await setup(false);
    assert.equal((await read()).client,catalog[4].accent);
    assert.deepEqual(errors,[]);
    console.log('PASS 17 full themes, client and lobby, optional effects and restart, legacy migration, Gallery and Quick Settings');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
