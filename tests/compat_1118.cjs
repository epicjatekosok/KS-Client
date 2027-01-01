// Run with Playwright and KS_CHROMIUM. Exercise the compositor as well as WebGL:
// reading pixels directly from a discarded drawing buffer can itself clear it.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');

async function presentedPixel(page) {
  await page.evaluate(()=>new Promise(resolve=>{
    const raf=window.__KS_FRAME_PACER__.nativeRequestAnimationFrame;
    raf(()=>raf(()=>resolve()));
  }));
  const png=await page.screenshot({clip:{x:120,y:40,width:8,height:8}});
  return page.evaluate(async base64=>{
    const bytes=Uint8Array.from(atob(base64),s=>s.charCodeAt(0));
    const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    const c=document.createElement('canvas').getContext('2d');
    c.drawImage(img,0,0);
    img.close();
    return [...c.getImageData(0,0,1,1).data];
  },png.toString('base64'));
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-gpu']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    await page.route('**/*',route=>route.fulfill({contentType:'text/html',
      body:'<body style="margin:0"><canvas id="game" width="1280" height="720"></canvas><div id="hud" style="position:absolute;top:0;left:0">HUD</div>'}));
    await page.goto('https://kirka.io/games/test');
    await page.evaluate(()=>{
      localStorage.setItem('ksclient.settings.alpha',JSON.stringify({
        fpsMode:'fixed',fpsLimit:120,qualityProfile:'Custom',gameResolution:'720',
        smoothGameEdges:false,temporalAA:false,fsrMode:0,casEnabled:false,
        supersampling:100,textureFiltering:0,customVisualsEnabled:false
      }));
      const proto=HTMLCanvasElement.prototype,original=proto.getContext;
      proto.getContext=function(kind,attrs){
        if(this.dataset.reject && attrs?.preserveDrawingBuffer){
          this.dataset.rejected='yes';
          return null;
        }
        return Reflect.apply(original,this,arguments);
      };
    });
    for(const name of ['frame_pacer','spatial_aa','temporal_aa','integration_bootstrap'])
      await page.addScriptTag({path:path.join(src,'overlay',name+'.js')});
    await page.evaluate(()=>{
      const attrs=Object.freeze({alpha:false,antialias:false,preserveDrawingBuffer:false});
      const gl=window.scene=document.getElementById('game').getContext('webgl2',attrs);
      gl.clearColor(.8,.3,.1,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    });
    const first=await presentedPixel(page);
    assert.ok(first[0]>180&&first[2]<55,'Initial scene should be orange');
    await page.evaluate(()=>{
      document.getElementById('hud').textContent='Updated';
      scene.clear(scene.DEPTH_BUFFER_BIT);
    });
    assert.deepEqual(await presentedPixel(page),first,'Depth-only update blanked the presented 3D scene');
    await page.evaluate(()=>{
      scene.clearColor(0,.3,.8,1);
      scene.clear(scene.COLOR_BUFFER_BIT|scene.DEPTH_BUFFER_BIT);
    });
    const next=await presentedPixel(page);
    assert.ok(next[2]>180&&next[0]<55,'Next full frame should replace the previous scene');
    assert.equal(await page.evaluate(()=>window.__KS_RENDER_OBSERVER__.getStats().preserveDrawingBuffer),true);

    const flags=await page.evaluate(()=>{
      const pacer=window.__KS_FRAME_PACER__;
      const create=(id,change={},reject=false,kind='webgl2')=>{
        const el=document.createElement('canvas');
        el.id=id;
        if(reject)el.dataset.reject='yes';
        const gl=el.getContext(kind,Object.freeze({alpha:false,antialias:false,...change}));
        return [gl.getContextAttributes().preserveDrawingBuffer,!!el.dataset.rejected];
      };
      const preview=create('players-lobby'), transparent=create('game',{alpha:true});
      const fallback=create('game',{},true);
      pacer.setLimit(0);
      pacer.setActivityLimit(30);
      const unlimited=create('game'),explicit=create('game',{preserveDrawingBuffer:true});
      pacer.setLimit(90);
      const capped=create('game',{},false,'webgl');
      return {preview,transparent,fallback,unlimited,explicit,capped};
    });
    assert.deepEqual(flags,{
      preview:[false,false],transparent:[false,false],fallback:[false,true],
      unlimited:[false,false],explicit:[true,false],capped:[true,false]
    });
    console.log('PASS: capped 720p scene, depth-only update, full redraw, context scope and fallback');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});