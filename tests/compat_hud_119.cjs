// Run as main.cjs in a disposable copy of the packaged Electron app.
'use strict';
const {app,BrowserWindow,session}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=process.env.KS_APP_DIR||__dirname;
const {createGameResolution}=require(path.join(src,'game-resolution.cjs'));
app.commandLine.appendSwitch('force-device-scale-factor','1');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
app.whenReady().then(async()=>{
  session.defaultSession.protocol.handle('https',()=>new Response(
    '<!doctype html><style>html{font-size:16px}@media(max-width:1600px){html{font-size:14px}}</style>'+
    '<body style="margin:0"><canvas id="game"></canvas><div class="game-interface">'+
    '<div class="desktop-game-interface" style="position:fixed;inset:0"><div id="counter" style="width:80px;height:40px"></div>'+
    '<div class="script-ui" style="position:absolute;inset:0"><div id="clock" style="height:3rem"></div></div>'+
    '<div id="group"><div class="weapons-cont" style="width:100px"></div></div></div>'+
    '<div class="esc-interface"><button id="pauseClose" style="width:40px"></button></div></div>',
    {headers:{'Content-Type':'text/html'}}));
  const win=new BrowserWindow({frame:false,show:false,width:2560,height:1440,useContentSize:true,
    webPreferences:{backgroundThrottling:false}});
  const wc=win.webContents;
  const js=script=>wc.executeJavaScript(script).catch(async error=>{
    console.error(script.slice(0,100),await wc.executeJavaScript('window.fixtureError'));
    throw error;
  });
  const display=createGameResolution(win,()=>1,()=>true);
  const compare=!!process.env.KS_HUD_BASELINE;
  for(const [style,size] of [['Fire VFX',88],['Ripple',34],['Christmas VFX',112]]){
    await win.loadURL('https://kirka.io/games/test');
    await js(`window.onerror=(msg,url,line)=>{window.fixtureError=msg+' '+line};
      Object.defineProperty(document,'hidden',{value:false});
      window.__KS_NATIVE__={post(){}};
      window.density=1;
      window.events=new EventTarget();
      window.kills=0;
      window.__KS_GAME_RUNTIME__={scene:'match',on:(name,fn)=>events.addEventListener(name,fn),
        getSnapshot:()=>({route:location.pathname,scene:'match',stats:{kills}})};
      localStorage.setItem('ksclient.settings.alpha',JSON.stringify({qualityProfile:'Custom',
        showHUD:true,customVisualsEnabled:true,killStyle:'${style}',killVfxSize:${size},killSize:${size}}));`);
    for(const name of ['combat_graphics','overlay'])
      await js(fs.readFileSync(path.join(src,'overlay',name+'.js'),'utf8'));
    await js(`window.__KS_RENDER_OBSERVER__={getGameBufferHeight:()=>Math.round(innerHeight*density)};void 0`);
    for(const [height,preset,percent,density] of [[1440,'1440',100,1],[1080,'1440',100,1],
        [1440,'1440',100,.75],[1440,'1440',150,1],[1440,'1440',200,1],[1440,'720',100,1],
        [720,'1080',100,1],[720,'720',200,1],[1440,'native',100,1]]){
      if(compare&&percent!==100&&process.env.KS_OLD_RELEASE)continue;
      win.setContentSize(height*16/9,height);
      await js('density='+density);
      display.select(preset,percent);
      display.boundsChanged();
      await wait(density===1?420:2300);
      const screen=win.getContentSize()[1];
      const result=await js(`(()=>{
        const root=document.querySelector('#ks-client-root').shadowRoot;
        events.dispatchEvent(new CustomEvent('stats',{detail:{kills:++kills}}));
        const el=[...root.children].find(e=>e.tagName==='SPAN'&&e.style.position==='fixed');
        if(!el)return {error:'Missing kill popup',state:localStorage.getItem('ksclient.settings.alpha').slice(0,250)};
        el.getAnimations().forEach(a=>a.cancel());
        const rect=el.getBoundingClientRect(), scale=${screen}/innerHeight;
        const hud=document.querySelector('.desktop-game-interface').getBoundingClientRect();
        group.style.transform='scale('+Math.min(1,innerHeight/1000,innerWidth/1450)+')';
        return {size:(el.firstChild.nodeType===3?parseFloat(getComputedStyle(el).fontSize)*Number(getComputedStyle(el).zoom):rect.width)*scale,
          center:(rect.x+rect.width/2)/innerWidth,y:(rect.y+rect.height/2)/innerHeight,
          hud:counter.getBoundingClientRect().width*scale,width:hud.width/innerWidth,scale,
          close:pauseClose.getBoundingClientRect().width,view:innerHeight,
          weapons:group.firstChild.getBoundingClientRect().width*scale,
          clock:clock.getBoundingClientRect().height*scale,
          height:hud.height/innerHeight,buffer:Math.round(innerHeight*density)};
      })()`);
      const sample=[style,screen,preset,percent,density,JSON.stringify(result)].join(' ');
      console.log(sample);
      assert(!result.error,sample);
      if(compare)continue;
      const base=percent===100?result.view:screen, factor=percent===100?result.scale:1;
      assert.equal(result.close,40,sample);
      assert(Math.abs(result.size-size)<1&&Math.abs(result.hud-80*factor)<1,sample);
      assert(Math.abs(result.weapons-100*factor*Math.min(1,base/1000,base*16/9/1450))<1,sample);
      assert(Math.abs(result.clock-(base<=900?42:48)*factor)<1,sample);
      assert(Math.abs(result.center-.5)<.002&&Math.abs(result.y-(style==='Ripple'?.48:.61))<.002,sample);
      assert(Math.abs(result.width-1)<.002&&Math.abs(result.height-1)<.002,sample);
      assert.equal(result.buffer,preset==='native'?screen:Math.round(Number(preset)*percent/100),sample);
    }
    display.leave();
  }
  console.log('HUD test passed');
  app.exit(0);
}).catch(error=>{console.error(error.stack);app.exit(1)});
