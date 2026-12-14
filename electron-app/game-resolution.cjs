'use strict';

// Let the game rebuild its own render targets on viewport resize, including
// intermediate effects buffers. Keep the entire viewport fitted to the window.
function createGameResolution(win, getDisplayScale, isGame) {
  const contents = win.webContents;
  const heights = new Set(['540', '720', '900', '1080', '1440', '2160']);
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
        delete window.__KS_OUTPUT_PIXEL_RATIO__;`).catch(()=>{});
    }
    active = false;
  }

  function apply() {
    clearTimeout(resizeTimer);
    if (win.isDestroyed() || !isGame() || preset === 'native') return reset();
    if (lost) return;
    const [width, height] = win.getContentSize();
    if (width < 1 || height < 1 || win.isMinimized()) return;
    const displayScale = getDisplayScale();
    const next = [width,height,displayScale,preset].join('/');
    if (key === next) return;
    key = next;
    clearTimeout(timer);
    const current = ++generation;
    const target = Number(preset);
    const tried = new Set();
    function fit(viewHeight) {
      if(tried.has(viewHeight) || tried.size>=4)return;
      tried.add(viewHeight);
      if (current !== generation || win.isDestroyed() || !isGame()) return;
      const viewWidth = Math.round(viewHeight * width / height);
      if (viewWidth < 1 || viewWidth > 8192 || viewHeight > 8192) return;
      const scale = height / viewHeight;
      contents.enableDeviceEmulation({screenPosition:'desktop',deviceScaleFactor:1,
        viewSize:{width:viewWidth,height:viewHeight},scale});
      active = true;
      calibrating = true;
      // KS dialogs cancel emulation scaling while retaining Windows DPI.
      contents.executeJavaScript(`document.documentElement?.style.setProperty('--ks-game-view-scale', '${scale}');
        window.__KS_OUTPUT_PIXEL_RATIO__=${scale * displayScale};`).catch(()=>{});
      // Games may choose their own internal render density. Calibrate against
      // the actual primary WebGL output after the game's resize handler settles.
      let resized=false, previousBuffer=0;
      async function measure(retries) {
        if (current !== generation || win.isDestroyed() || !isGame()) return;
        try {
          const sample = await contents.executeJavaScript(
            '({view:innerHeight,buffer:window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0})');
          if (current !== generation) return;
          // A resize handler often writes canvas.width/height, clearing the
          // buffer even when the requested size was already reached.
          if (sample.view === viewHeight && Math.abs(sample.buffer-target)<=1){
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
              const corrected = Math.round(viewHeight * target / sample.buffer);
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
    if (preset === 'native' || lost) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(apply, 120);
  }
  async function bufferReady(){
    lost=false;
    if(preset==='native' || win.isDestroyed() || !isGame())return;
    // A context can report ready while the first resize is still in flight.
    // The existing measurement will see it. Starting over clears the buffer
    // and postpones convergence on a slow driver.
    if(calibrating && active && key)return;
    const when=generation;
    if(active && key){
      try{
        const height=await contents.executeJavaScript('window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0');
        if(when!==generation || Math.abs(height-Number(preset))<=1)return;
      }catch(_){return;}
    }
    key='';apply();
  }
  function select(value) {
    if (value !== 'native' && !heights.has(value)) return;
    if(value===preset && value==='native' && !active && !lost && isGame() && contents.getZoomFactor()===1)return;
    const restoring = value === 'native' && active;
    preset = value;
    if (isGame() && contents.getZoomFactor() !== 1) contents.setZoomFactor(1);
    apply();
    if (value === 'native' && isGame()) {
      // Give Chromium's own resize time to finish. A second resize clears
      // an already correct WebGL buffer and can expose a blank frame.
      if(restoring && !lost){
        const current=generation;
        timer=setTimeout(()=>{
          if(current!==generation || lost || win.isDestroyed() || !isGame())return;
          contents.executeJavaScript(`(()=>{
            const height=window.__KS_RENDER_OBSERVER__?.getGameBufferHeight?.()||0;
            if(height>=64 && Math.abs(height-Math.round(innerHeight*devicePixelRatio))>1)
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
    leave(){lost=false;preset='native';reset();}
  };
}
module.exports = {createGameResolution};
