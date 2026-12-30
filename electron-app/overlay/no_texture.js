/* Kirka's Mods → Map settings are read when the game page starts. */
((asset)=>{
  'use strict';
  if(!['https://kirka.io','https://www.kirka.io'].includes(location.origin)||window.__KS_NO_TEXTURE__)return;
  const prefix='SETTINGS___SETTING/BLOCKS___SETTING/';
  const renderKey=prefix+'RENDER_TEXTURE___SETTING';
  const urlKey=prefix+'TEXTURE_URL___SETTING';
  const backupKey='ksclient.no-texture.backup';
  const suspendedKey='ksclient.no-texture.suspended';
  const appliedUrl=JSON.stringify(asset.textureUrl);
  const writable=()=>!document.pointerLockElement&&!/^\/games(?:\/|$)/.test(location.pathname)&&
    !['match','results'].includes(window.__KS_GAME_RUNTIME__?.scene);
  const ownsTexture=()=>localStorage.getItem(urlKey)===appliedUrl;
  const enabled=()=>{
    try{return ownsTexture()||localStorage.getItem(suspendedKey)==='1';}
    catch{return false;}
  };
  function write(key,value){
    if(value===null)localStorage.removeItem(key);
    else localStorage.setItem(key,value);
  }
  function storeTexture(enable,suspend=false){
    const before=[renderKey,urlKey,backupKey,suspendedKey].map(key=>[key,localStorage.getItem(key)]);
    try{
      if(enable){
        if(!ownsTexture())localStorage.setItem(backupKey,JSON.stringify(before.slice(0,2).map(([,value])=>value)));
        localStorage.setItem(urlKey,appliedUrl);
        localStorage.setItem(renderKey,'1');
      }else{
        if(ownsTexture()){
          const backup=JSON.parse(localStorage.getItem(backupKey)||'[null,null]');
          if(!Array.isArray(backup)||backup.length!==2||backup.some(value=>value!==null&&typeof value!=='string'))return false;
          write(urlKey,backup[1]);
          // Keep the player's newer native setting if they changed it while KS owned the URL.
          if(localStorage.getItem(renderKey)==='1')write(renderKey,backup[0]);
        }
        localStorage.removeItem(backupKey);
      }
      write(suspendedKey,suspend?'1':null);
    }catch(error){
      for(const [key,value] of before){
        try{write(key,value);}catch{}
      }
      throw error;
    }
    return true;
  }
  // First launch commits both sets of preferences before offering a
  // restart. Return a rollback for a failed KS settings write.
  function stage(enable){
    if(!writable())return null;
    const before=[renderKey,urlKey,backupKey,suspendedKey].map(key=>[key,localStorage.getItem(key)]);
    if(!storeTexture(enable))return null;
    return ()=>{
      for(const [key] of before)localStorage.removeItem(key);
      for(const [key,value] of before)write(key,value);
    };
  }
  function change(enable){
    if(!writable()||!storeTexture(enable))return false;
    location.reload();
    return true;
  }
  function setVisuals(active){
    if(!active&&ownsTexture())return storeTexture(false,true);
    if(active&&localStorage.getItem(suspendedKey)==='1')return storeTexture(true);
    return true;
  }
  // Upgrade only the exact old KS atlas. Keep the saved Kirka URL and
  // render flag intact for the player's next switch back to native textures.
  // The original lossless PNG needs no shader rewrite or second UV sample.
  try{
    if(asset.legacyUrl && localStorage.getItem(urlKey)===JSON.stringify(asset.legacyUrl))
      localStorage.setItem(urlKey,appliedUrl);
  }catch{}
  window.__KS_NO_TEXTURE__=Object.freeze({enabled,stage,change,writable,setVisuals,reset:()=>storeTexture(false)});
})(window.__KS_NO_TEXTURE_ASSET__);
