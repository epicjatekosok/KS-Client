'use strict';

// Only numeric aspect ratios and explicit, bounded base sizes reach Chromium.
function parseShape(value) {
  const m=typeof value==='string' && value.length<=24 &&
    /^(\d{1,5})\s*([:x×])\s*(\d{1,5})$/i.exec(value.trim());
  if(!m)return null;
  const w=Number(m[1]),h=Number(m[3]),ratio=w/h;
  if(!w||!h||ratio<0.5||ratio>4)return null;
  if(m[2]===':')return {ratio};
  if(w<320||h<240||w>8192||h>8192||w*h>4096*4096)return null;
  return {ratio,height:h};
}

// Let the game rebuild its own render targets on viewport resize, including
// intermediate effects buffers. Keep the entire viewport fitted to the window.
function createGameResolution(win, getDisplayScale, isGame) {
  const contents = win.webContents;
  const heights=new Set(['540','720','900','1080','1440','2160']);
  const scales=[100,125,150,175,200];
  // Match Kirka's responsive rem breakpoints for the match widgets only.
  function widgetUnit(w,h){
    if(h<=380||w<=650)return 7;
    if(w<=700)return 8;
    if(w<=800)return 9;
    if(w<=1000)return 10;
    if(w<=1100)return 12;
    if(w<=1200)return 13;
    if(w<=1600)return 14;
    return w<=1800?15:16;
  }
  let percent=100;
  let shape=null;
  const nativeOutput=()=>!shape && preset==='native' && percent===100;
  let target = 0;
  let preset = 'native';
  let calibrating = false;
  let timer, resizeTimer, generation = 0, key = '', active = false, lost = false;

  function reset() {
    clearTimeout(timer);
    clearTimeout(resizeTimer);
    generation++;
    calibrating = false;
    key = '';
    if (active && !contents.isDestroyed()) {
      contents.disableDeviceEmulation();
      contents.executeJavaScript(`document.documentElement?.style.removeProperty('--ks-game-view-scale');
        document.getElementById('ks-stretch-style')?.remove();
        document.documentElement?.removeAttribute('data-ks-supersampling');
        document.documentElement?.removeAttribute('data-ks-scaled-view');
        document.documentElement?.style.removeProperty('--ks-hud-fit');
        document.documentElement?.style.removeProperty('--ks-widget-zoom');
        delete window.__KS_OUTPUT_PIXEL_RATIO__;
        window.__KS_RENDER_OBSERVER__?.outputChanged?.();`).catch(()=>{});
    }
    active = false;
  }

  function apply() {
    clearTimeout(resizeTimer);
    if (win.isDestroyed() || !isGame() || nativeOutput()) return reset();
    if (lost) return;
    const [width, height] = win.getContentSize();
    if (width < 1 || height < 1 || win.isMinimized()) return;
    const displayScale = getDisplayScale();
    // Apply the factor to the selected base, including adaptive steps.
    // 1080p at 200% must mean 2160p even on a 1440p monitor.
    const native=Math.round(height*displayScale);
    const aspect=shape?.ratio??width/height;
    const base=shape?.height??(preset==='native'?native:Number(preset));
    const limit=Math.floor(Math.min(8192,8192/aspect,Math.sqrt(4096*4096/aspect)-2));
    target=percent>100?Math.min(limit,Math.round(base*percent/100)):base;
    if(shape&&percent===100&&!shape.height)target=Math.min(limit,base);
    if(!shape&&percent>100&&preset==='native'&&target<=native)return reset();
    const next=[width,height,displayScale,preset,percent,shape?.ratio,shape?.height].join('/');
    if (key === next) return;
    key = next;
    clearTimeout(timer);
    const current = ++generation;
    const tried = new Set();
    function fit(viewHeight) {
      if(tried.has(viewHeight) || tried.size>=4)return;
      tried.add(viewHeight);
      if (current !== generation || win.isDestroyed() || !isGame()) return;
      const viewWidth = Math.round(viewHeight * aspect);
      if (viewWidth < 1 || viewWidth > 8192 || viewHeight > 8192) return;
      // Device emulation has only one scale. Cover the client area and
      // compress just the overflowing axis, including pointer hit testing.
      const scale = shape?Math.max(width/viewWidth,height/viewHeight):height/viewHeight;
      const sx=width/viewWidth/scale,sy=height/viewHeight/scale;
      const stretch=shape?'html:root{--ks-stretch-w:'+width+'px;--ks-stretch-h:'+height+'px;width:100%!important;height:100%!important;scale:'+sx+' '+sy+'!important;transform-origin:0 0!important;overflow:hidden!important}':'';
      // Kirka also fits the chat and weapon groups to a 1450 × 1000 layout.
      // Use the physical window's available space for that second scale.
      const hudFit=Math.min(1,width/1450,height/1000);
      const widgetZoom=widgetUnit(width,height)/widgetUnit(viewWidth,viewHeight);
      contents.enableDeviceEmulation({screenPosition:'desktop',deviceScaleFactor:1,
        viewSize:{width:viewWidth,height:viewHeight},scale});
      active = true;
      calibrating = true;
      // The HUD follows the actual fitted viewport. Even at 100%, a fixed
      // resolution or the game's own buffer density can change that fit.
      contents.executeJavaScript(`(()=>{
        const old=document.getElementById('ks-stretch-style');
        if(!${!!shape})old?.remove();
        else{
          const sheet=old||document.createElement('style');
          sheet.id='ks-stretch-style';
          sheet.textContent=${JSON.stringify(stretch)};
          if(!old)document.head.append(sheet);
        }
      })();
        document.documentElement?.style.setProperty('--ks-game-view-scale', '${scale}');
        document.documentElement?.toggleAttribute('data-ks-supersampling',${percent>100});
        document.documentElement?.toggleAttribute('data-ks-scaled-view',${viewHeight!==height});
        document.documentElement?.style.setProperty('--ks-hud-fit','${hudFit}');
        document.documentElement?.style.setProperty('--ks-widget-zoom','${widgetZoom}');
        window.__KS_OUTPUT_PIXEL_RATIO__=${scale * displayScale};
        window.__KS_RENDER_OBSERVER__?.outputChanged?.();`).catch(()=>{});
      // Games may choose their own internal render density. Calibrate against
      // the actual primary WebGL output after the game's resize handler settles.
      let resized=false, previousBuffer=0;
      async function measure(retries) {
        if (current !== generation || win.isDestroyed() || !isGame()) return;
        try {
          const sample = await contents.executeJavaScript(
            '({view:innerHeight,buffer:window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0,width:window.__KS_RENDER_OBSERVER__?.getGameBufferWidth?.()||0})');
          if (current !== generation) return;
          // A resize handler often writes canvas.width/height, clearing the
          // buffer even when the requested size was already reached.
          // A ratio-only change has the same height as the old frame.
          const widthOK=!shape||!sample.width||Math.abs(sample.width-sample.buffer*aspect)<=Math.ceil(aspect)+1;
          if (sample.view === viewHeight && widthOK && Math.abs(sample.buffer-target)<=1){
            calibrating=false;
            return;
          }
          if (sample.view === viewHeight && sample.buffer >= 64 && sample.buffer === previousBuffer) {
            if(!resized){
              // A slow GPU can still be building its new render targets on
              // the first sample. Act only on a stable, incorrect buffer.
              resized=true;
              await contents.executeJavaScript("window.dispatchEvent(new Event('resize'))");
              if (current !== generation) return;
            }else{
              calibrating=false;
              // Infer a percentage scale only when it predicts the observed
              // rounded size. E.g. 810 * .75 is reported as 608, not 607.5.
              const ratio=sample.buffer/viewHeight;
              const rounded=Math.round(ratio*100)/100;
              const scale=rounded>0 && Math.round(viewHeight*rounded)===sample.buffer?rounded:ratio;
              const corrected = Math.round(target / scale);
              if (corrected >= 240) fit(corrected);
              return;
            }
          }
          previousBuffer=sample.view===viewHeight ? sample.buffer : 0;
          if(retries)timer=setTimeout(()=>measure(retries-1),400);
          else calibrating=false;
        } catch (_) {
          if(current===generation)calibrating=false;
        }
      }
      timer = setTimeout(()=>measure(8),350);
    }
    fit(target);
  }

  // During a window drag Windows can deliver many different sizes in a
  // single frame. Allocate backing buffers once the new bounds settle.
  function boundsChanged() {
    if (nativeOutput() || lost) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(apply, 120);
  }
  async function bufferReady(){
    lost=false;
    if(nativeOutput() || win.isDestroyed() || !isGame())return;
    // A context can report ready while the first resize is still in flight.
    // The existing measurement will see it. Starting over clears the buffer
    // and postpones convergence on a slow driver.
    if(calibrating && active && key)return;
    const when=generation;
    if(active && key){
      try{
        const height=await contents.executeJavaScript('window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0');
        if(when!==generation || Math.abs(height-target)<=1)return;
      }catch(_){return;}
    }
    key='';apply();
  }
  function select(value,scale=100,aspect='native') {
    // Older preview windows can still send the combined preset.
    if(/^ss(?:125|150|175|200)$/.test(value)){scale=Number(value.slice(2));value='native';}
    if(value!=='native'&&!heights.has(value)||!scales.includes(scale))return;
    const requested=parseShape(aspect);
    if(!requested&&scale===100&&value==='native'&&nativeOutput()&&!active&&!lost&&isGame()&&contents.getZoomFactor()===1)return;
    shape=requested;
    preset=value;percent=scale;
    const restoring=nativeOutput()&&active;
    if (isGame() && contents.getZoomFactor() !== 1) contents.setZoomFactor(1);
    apply();
    if (nativeOutput() && isGame()) {
      // Give Chromium's own resize time to finish. A second resize clears
      // an already correct WebGL buffer and can expose a blank frame.
      if(restoring && !lost){
        const current=generation;
        timer=setTimeout(()=>{
          if(current!==generation || lost || win.isDestroyed() || !isGame())return;
          contents.executeJavaScript(`(()=>{
            const height=window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0;
            const width=window.__KS_RENDER_OBSERVER__?.getGameBufferWidth?.()||0;
            if(height>=64 && (Math.abs(height-Math.round(innerHeight*devicePixelRatio))>1 ||
              (width>=64 && Math.abs(width-Math.round(innerWidth*devicePixelRatio))>1)))
              window.dispatchEvent(new Event('resize'));
          })()`).catch(()=>{});
        },180);
      }
    }
  }

  return {
    select, apply, boundsChanged, bufferReady,
    contextLost(){
      lost=true;
      calibrating=false;
      key='';
      clearTimeout(timer);
      clearTimeout(resizeTimer);
      generation++;
    },
    leave(){lost=false;preset='native';percent=100;shape=null;reset();}
  };
}
module.exports = {createGameResolution,parseShape};
