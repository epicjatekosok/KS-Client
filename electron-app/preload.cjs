'use strict';
// Sandboxed renderer bridge: no Node.js APIs are passed to the Kirka.io page.
const {contextBridge,ipcRenderer,webFrame}=require('electron');
const ALLOWED=new Set(['kirka.io','www.kirka.io','kirka-stats.lovable.app','kirka-clan-tracker-notpro9.lovable.app']);
if(location.protocol==='https:' && ALLOWED.has(location.hostname)){
  // Read-only engine identity is available synchronously, even if the IPC request
  // sent by the overlay races with the native host.
  contextBridge.exposeInMainWorld('__KS_RUNTIME__',Object.freeze({engine:'Electron',clientVersion:'1.1.16',platform:process.platform}));
  contextBridge.exposeInMainWorld('__KS_NATIVE__',Object.freeze({post:(message)=>{
    if(message && typeof message==='object' && !Array.isArray(message))ipcRenderer.send('ks:message',message);
  }}));
  // Dawn leaves Kirka's unauthenticated page alone. Run KS's document-start
  // WebGL/game hooks only AFTER the game's own session already exists.
  // The token is inspected as a boolean entirely inside this renderer; no
  // credential, authorization code, cookie or token is sent over IPC.
  let gameSessionReady=true;
  if(['kirka.io','www.kirka.io'].includes(location.hostname)){
    try{gameSessionReady=!!localStorage.getItem('token');}
    catch(_){gameSessionReady=false;}
  }
  if(gameSessionReady && process.isMainFrame && ['https://kirka.io','https://www.kirka.io'].includes(location.origin)){
    // Vue can animate the entire lobby before dom-ready installs the KS
    // stylesheet. Only cover that first mount, never the sign-in or game UI.
    try {
      const prefs=JSON.parse(localStorage.getItem('ksclient.settings.alpha')||'{}');
      if(prefs?.limitLobbyFPS!==false && !location.pathname.startsWith('/games/')){
        const key=webFrame.insertCSS(
          '#app > .interface, #app > .interface * { transition: none !important; } '+
          '#left-interface .daily-rewards-btn, #left-interface .daily-rewards-btn::before,'+
          '#left-interface .daily-rewards-btn::after, #play-btn.shiny::before { animation:none !important; }');
        window.addEventListener('load',()=>setTimeout(()=>webFrame.removeInsertedCSS(key),1000),{once:true});
      }
    } catch { /* Older engines can still use the normal dom-ready stylesheet. */ }
    contextBridge.exposeInMainWorld('__KS_FRAME_CLOCK__',Object.freeze({
      wake(ms) {
        if (!Number.isFinite(ms) || ms <= 0 || ms > 32) return Promise.resolve(false);
        return ipcRenderer.invoke('ks:frame-wake', ms, performance.timeOrigin + performance.now());
      }
    }));
    contextBridge.exposeInMainWorld('__KS_PUBLIC_STATS__',Object.freeze({
      get:(kind,arg='')=>ipcRenderer.invoke('ks:public-stats',kind,arg)
    }));
  }
  if(gameSessionReady) {
    // Authenticated games keep every existing early browser/game feature.
    try{
      const src=ipcRenderer.sendSync('ks:early-bundle');
      if(typeof src==='string'&&src.length>0){
        webFrame.executeJavaScriptInIsolatedWorld(0,[{code:src}],false).catch(()=>{});
      }
    }catch(_){}
  }
}
