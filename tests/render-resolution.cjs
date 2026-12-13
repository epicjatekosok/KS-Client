'use strict';
const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createGameResolution}=require('./game-resolution.cjs');
// This fixture supplies a 1:1 display scale to the resolution controller.
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.commandLine.appendSwitch('use-angle','swiftshader');
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
app.whenReady().then(async()=>{
  const win=new BrowserWindow({frame:false,useContentSize:true,width:960,height:540,show:true,webPreferences:{backgroundThrottling:false}});
  const wc=win.webContents;
  await win.loadURL('data:text/html,<canvas id="game" style="position:fixed;inset:0;width:100%;height:100%"></canvas>');
  await wc.executeJavaScript(`window.gl=game.getContext('webgl',{antialias:false});window.density=1;
    window.__KS_RENDER_OBSERVER__={getGameBufferHeight:()=>gl.drawingBufferHeight};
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
  for(const [preset,density] of [['1080',1],['1440',0.75],['2160',1],['900',1],['540',1],['720',1],['native',1]]){
    await wc.executeJavaScript('density='+density+';resize()');
    display.select(preset);
    const height=preset==='native'?540:Number(preset);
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
  fs.writeFileSync(process.env.KS_RESOLUTION_RESULT,sizes.join('\n'));
  app.exit(0);
}).catch(error=>{fs.writeFileSync(process.env.KS_RESOLUTION_RESULT,String(error.stack));app.exit(1);});
