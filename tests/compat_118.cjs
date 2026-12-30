const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const locales=require(path.join(src,'effects-locales.json'));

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
      if(process.env.KS_GENERATE_SWATCHES!=='1')await page.evaluate(sheet=>{window.__KS_SWATCHES__=sheet;},require(path.join(src,'assets/effect-swatches.json')));
      for(const file of ['integration_bootstrap','damage_art','combat_graphics','game_runtime','overlay'])await inject(file);
    }
    await setup({language:'hu',reduceMotion:true});
    await page.evaluate(()=>__KS_CLIENT__.open());
    await page.locator('#ks-sidebar-groups [data-group=Effects]').click();
    // Regenerate the immutable gallery after changing the renderer or palettes.
    if(process.env.KS_GENERATE_SWATCHES==='1'){
      const atlas={};
      for(const [group,tab] of [['shot','Bullet'],['trail','Bullet Trail'],['hole','Bullet Holes'],['damage','Damage numbers']]){
        await page.locator('.ks-subtab[data-tab="'+tab+'"]').click();
        const tiles=page.locator(group==='damage'?'[data-vfx-damage]':'[data-material-style]');
        atlas[group]=await tiles.evaluateAll(nodes=>{
          const canvas=document.createElement('canvas'),boxes={};
          canvas.width=1024;
          let x=0,y=0,height=0;
          for(const node of nodes){
            if(!node.hasAttribute('data-painted'))throw Error('Missing effect swatch');
            if(x+node.width>canvas.width){x=0;y+=height+2;height=0;}
            boxes[node.dataset.materialStyle||node.dataset.vfxDamage]=[x,y,node.width,node.height];
            x+=node.width+2;height=Math.max(height,node.height);
          }
          canvas.height=y+height;
          for(const node of nodes)canvas.getContext('2d').drawImage(node,...boxes[node.dataset.materialStyle||node.dataset.vfxDamage]);
          return {boxes,url:canvas.toDataURL('image/webp',.94)};
        });
      }
      require('node:fs').writeFileSync(path.join(src,'assets/effect-swatches.json'),JSON.stringify(atlas)+'\n');
      return;
    }
    page.on('worker',()=>console.log('preview worker started'));
    await page.evaluate(()=>{window.nlinks=0;const gl=WebGLRenderingContext.prototype,link=gl.linkProgram;gl.linkProgram=function(...args){nlinks++;return link.apply(this,args)}})
    for(const [tab,k] of [['Bullet Trail','trail'],['Bullet','shot'],['Bullet Holes','hole'],['Hitmarker','marker'],['Damage numbers','damage'],['Kill Animation','kill'],['Player colors','player'],['Damage Indicator','indicator']]){
      await page.locator('.ks-subtab[data-tab="'+tab+'"]').click();
      const worker=['trail','shot','hole'].includes(k);
      const canvas=page.locator('#ks-material-preview');
      async function waitRendered(old){
        if(!worker)return;
        await page.waitForFunction(old=>{const el=document.querySelector('#ks-client-root')?.shadowRoot?.querySelector('#ks-material-preview');return el?.dataset.rendered&&el.dataset.rendered===el.dataset.requested&&el.dataset.rendered!==old},old,{timeout:5000});
      }
      const tiles=page.locator('.ks-trail-picks button');
      if(await tiles.count()){
        await tiles.nth(1).click();
        await page.locator('.ks-effect-controls input[type=color]').first().fill('#210077');
        await tiles.first().click();
      }
      if(worker)await waitRendered(null);
      const snapshot=async()=>worker?canvas.evaluate(c=>c.toDataURL()):'';
      const colors=page.locator('.ks-effect-controls input[type=color]');
      const initial=await colors.first().inputValue(),before=await snapshot();
      const old=worker?await canvas.getAttribute('data-rendered'):null;
      await colors.first().fill('#00cd11');
      if(worker){await waitRendered(old);assert.notEqual(before,await snapshot(),tab);}
      const last=worker?await canvas.getAttribute('data-rendered'):null;
      await page.locator('[data-action="reset-effect"]').click();
      assert.equal(await colors.first().inputValue(),initial);
      if(worker){await waitRendered(last);assert.equal(before===await snapshot(),true,tab+' reset');}
      if(await tiles.count()){
        await tiles.nth(1).click();assert.equal(await colors.first().inputValue(),'#210077');
      }
      for(const size of [[1600,1000],[1280,720],[900,620]]){
        await page.setViewportSize({width:size[0],height:size[1]});
        const s=await page.locator('#ks-body').evaluate(el=>{
          el.scrollTop=0;
          const area=el.querySelector('.ks-effect-controls'),box=el.querySelector('.ks-effect-tools');
          return [area.getBoundingClientRect().right<=box.getBoundingClientRect().left,el.scrollWidth-el.clientWidth];
        });
        if(size[0]===1600)assert(s[0],tab);
        assert(s[1]<4,tab+size+' overflow '+s);
        if(process.env.KS_PREVIEW_DIR)await page.screenshot({path:path.join(process.env.KS_PREVIEW_DIR,k+size[0]+'.png')});
      }
      console.log('PASS',tab);
    }
    assert.equal(await page.evaluate(()=>nlinks),0,'synchronous WebGL compile in UI thread');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})()
