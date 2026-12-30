'use strict';
const {app,BrowserWindow,session}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createGameResolution}=require('./game-resolution.cjs');
const path=require('node:path');
// This fixture supplies a 1:1 display scale to the resolution controller.
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.commandLine.appendSwitch('use-angle','swiftshader');
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
app.whenReady().then(async()=>{
  const win=new BrowserWindow({frame:false,useContentSize:true,width:960,height:540,show:true,webPreferences:{backgroundThrottling:false}});
  const wc=win.webContents;
  session.defaultSession.protocol.handle('https',()=>new Response(
    '<canvas id="game" style="position:fixed;inset:0;width:100%;height:100%"></canvas>',
    {headers:{'Content-Type':'text/html'}}));
  await win.loadURL('https://kirka.io/');
  await wc.executeJavaScript(`window.gl=game.getContext('webgl',{antialias:false});window.density=1;
    window.__KS_RENDER_OBSERVER__={getGameBufferHeight:()=>gl.drawingBufferHeight,getGameBufferWidth:()=>gl.drawingBufferWidth};
    function resize(){game.width=Math.round(innerWidth*density);game.height=Math.round(innerHeight*density);}
    window.extraResizes=0;
    addEventListener('resize',e=>{if(!e.isTrusted)extraResizes++;resize()});resize();`);
  const display=createGameResolution(win,()=>1,()=>true);
  const sizes=[];
  // Simulate a GPU still rebuilding the primary buffer at the first probe.
  await wc.executeJavaScript(`window.settled=false;
    __KS_RENDER_OBSERVER__.getGameBufferHeight=()=>settled?gl.drawingBufferHeight:540;void 0`);
  let emulations=0;
  const enable=wc.enableDeviceEmulation.bind(wc);
  wc.enableDeviceEmulation=options=>{emulations++;return enable(options);};
  display.select('720');
  await Promise.all([display.bufferReady(),display.bufferReady()]);
  assert.equal(emulations,1,'buffer-ready restarted the pending resize');
  await sleep(520);
  await wc.executeJavaScript('settled=true;resize()');
  await sleep(500);
  assert.equal(await wc.executeJavaScript('extraResizes'),0,'cleared a buffer while it was settling');
  display.select('native');
  await wc.executeJavaScript('resize()');
  await sleep(350);
  assert.equal(await wc.executeJavaScript('extraResizes'),0,'cleared an already restored native buffer');
  for(const [preset,density] of [['1080',1],['1440',0.75],['2160',1],['900',1],['540',1],['720',1],['ss125',1],['ss150',0.75],['ss175',1],['ss200',0.75],['native',1]]){
    await wc.executeJavaScript('density='+density+';resize()');
    display.select(preset);
    const height=({native:540,ss125:675,ss150:810,ss175:945,ss200:1080})[preset]??Number(preset);
    const samples=[];
    let dimensions;
    for(let i=0;i<90;i++){
      dimensions=await wc.executeJavaScript('[gl.drawingBufferWidth,gl.drawingBufferHeight]');
      if(i%5===0)samples.push(await wc.executeJavaScript('[innerWidth,innerHeight,density,game.width,game.height,gl.drawingBufferHeight]'));
      if(dimensions[1]===height)break;
      await sleep(100);
    }
    assert.deepEqual(dimensions,[Math.round(height*16/9),height],preset+' '+JSON.stringify(samples));
    assert.equal(wc.getZoomFactor(),1);
    if(preset==='720'){
      await wc.executeJavaScript('extraResizes=0');
      await display.bufferReady();
      await sleep(600);
      assert.equal(await wc.executeJavaScript('extraResizes'),0,'already correct buffer was cleared');
      display.contextLost();
      display.select('1080');
      await sleep(150);
      assert.equal(await wc.executeJavaScript('innerHeight'),720);
      display.select('720');
      await display.bufferReady();
    }
    sizes.push(preset+' '+dimensions.join('x'));
  }
  for(const [base,percent,h] of [['720',125,900],['1080',150,1620],['1080',200,2160],['native',175,945],['native',100,540]]){
    display.select(base,percent);
    for(let i=0;i<50;i++){
      if(await wc.executeJavaScript('gl.drawingBufferHeight')===h)break;
      await sleep(100);
    }
    assert.deepEqual(await wc.executeJavaScript('[gl.drawingBufferWidth,gl.drawingBufferHeight]'),[Math.round(h*16/9),h]);
    assert.equal(await wc.executeJavaScript('document.documentElement.hasAttribute("data-ks-supersampling")'),percent>100);
    sizes.push(base+' @ '+percent+'% → '+h);
  }
  // Keep the old 16:9 width for one ratio-only switch, as in a hidden window.
  await wc.executeJavaScript('removeEventListener("resize",resize);window.fixWidth=e=>{if(!e.isTrusted)resize()};addEventListener("resize",fixWidth)');
  display.select('native',100,'4:3');
  await sleep(1100);
  assert.equal(await wc.executeJavaScript('gl.drawingBufferWidth'),720);
  await wc.executeJavaScript('removeEventListener("resize",fixWidth);addEventListener("resize",resize)');
  win.on('resize',display.boundsChanged);
  for(const [shape,w,h,expected] of [
    ['4:3',960,540,[720,540]],['4:3',1100,640,[853,640]],
    ['5:4',1100,640,[800,640]],['1440x1080',1100,640,[1440,1080]],
    ['1440x1080',1024,700,[1440,1080]],['21:9',1024,700,[1633,700]],
    ['native',960,540,[960,540]]
  ]){
    if(win.getContentSize()[0]===w)display.select('native',100,shape);
    else {
      if(shape==='native')display.select('native');
      win.setContentSize(w,h);
    }
    await sleep(600);
    const output=await wc.executeJavaScript('[gl.drawingBufferWidth,gl.drawingBufferHeight,!!document.getElementById("ks-stretch-style")]');
    assert.deepEqual(output,[...expected,shape!=='native'],shape+' after resize');
    sizes.push(shape+' in '+w+'x'+h+' → '+expected.join('x'));
  }
  win.removeListener('resize',display.boundsChanged);
  // Measure the panels in actual window coordinates through device emulation.
  await wc.executeJavaScript(`window.__KS_NATIVE__={post(){}};
    window.__KS_PUBLIC_STATS__={get:async()=>({data:[]})};
    localStorage.setItem('ksclient.settings.alpha',JSON.stringify({uiScale:100,uiAnimations:false}));`);
  for(const name of ['overlay','kirka_stats']){
    await wc.executeJavaScript(fs.readFileSync(path.join(__dirname,'overlay',name+'.js'),'utf8'));
  }
  const readSettings=`(()=>{
    const root=document.querySelector('#ks-client-root').shadowRoot;
    const box=id=>root.querySelector(id).getBoundingClientRect();
    return {view:innerHeight,header:box('#ks-top').height,body:box('#ks-body').height,
      sidebar:box('#ks-sidebar-content').height,panel:box('#ks-panel').bottom,
      apply:box('#ks-apply').bottom,footer:box('#ks-foot').bottom};
  })()`;
  const readStats=`(()=>{
    const root=document.querySelector('#ks-public-stats').shadowRoot;
    const box=selector=>root.querySelector(selector).getBoundingClientRect();
    return {view:innerHeight,header:box('header').height,body:box('main').height,
      panel:box('article').bottom,footer:box('footer').bottom};
  })()`;
  async function measurePanels(){
    await wc.executeJavaScript('__KS_CLIENT__.open()');
    const settings=await wc.executeJavaScript(readSettings);
    await wc.executeJavaScript("document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-close').click()");
    await wc.executeJavaScript('__KS_KIRKA_STATS__.open()');
    const stats=await wc.executeJavaScript(readStats);
    await wc.executeJavaScript('__KS_KIRKA_STATS__.close()');
    return {settings,stats};
  }
  for(const [width,height,presets] of [
    [2560,1440,['1080','720']],[1920,1080,['720']],[1280,720,['540','1080']],[960,540,['720']]
  ]){
    win.setContentSize(width,height);
    const actualHeight=win.getContentSize()[1];
    display.select('native');
    await sleep(150);
    const native=await measurePanels();
    for(const preset of presets){
      display.select(preset);
      await sleep(450);
      const current=await measurePanels();
      for(const type of ['settings','stats']){
        const {view,header,body,panel,footer}=current[type];
        const scale=actualHeight/view;
        const expectedHeader=native[type].header*actualHeight/native[type].view;
        assert.equal(view,Number(preset));
        assert(Math.abs(header*scale-expectedHeader)<3,
          `${type} header changed at ${height}p → ${preset}p ${JSON.stringify({current,native})}`);
        assert(body*scale>=110 && footer<=panel+1 && panel*scale<=actualHeight,
          `${type} controls cropped at ${height}p → ${preset}p ${JSON.stringify(current)}`);
      }
      assert(current.settings.sidebar*actualHeight/current.settings.view>=80);
      assert(current.settings.apply<=current.settings.footer);
      sizes.push(`settings and stats ${actualHeight}p window with ${preset}p game`);
    }
  }
  // The downscaled game must still leave usable settings at maximum manual
  // size, and a dropdown must align with its trigger after zoom compensation.
  await wc.executeJavaScript('__KS_CLIENT__.open()');
  const popup=await wc.executeJavaScript(`(()=>{
    const root=document.querySelector('#ks-client-root').shadowRoot;
    const panel=root.querySelector('#ks-panel');
    panel.style.setProperty('--ks-requested-ui-scale','1.6');
    const trigger=root.querySelector('[data-setting="menuResolution"]').parentElement.querySelector('button');
    trigger.scrollIntoView({block:'center'});
    trigger.click();
    const menu=root.querySelector('.ks-select-popup');
    const box=menu.getBoundingClientRect();
    return {zoom:Number(getComputedStyle(panel).zoom),height:root.querySelector('#ks-body').getBoundingClientRect().height,
      within:box.left>=0 && box.top>=0 && box.right<=innerWidth+1 && box.bottom<=innerHeight+1,
      hit:menu.contains(root.elementFromPoint(box.left+10,box.top+10))};
  })()`);
  assert(popup.zoom<1.6 && popup.height>=120 && popup.within && popup.hit,JSON.stringify(popup));
  fs.writeFileSync(process.env.KS_RESOLUTION_RESULT,sizes.join('\n'));
  app.exit(0);
}).catch(error=>{fs.writeFileSync(process.env.KS_RESOLUTION_RESULT,String(error.stack));app.exit(1);});
