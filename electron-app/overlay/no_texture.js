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
  // The WebP keeps its original bytes. Kirka's block shader samples the first
  // and last texels of each 16×16 tile, which carry the colored WebP fringe.
  // Use interior texels for the color there and keep the original alpha test.
  function interiorAtlasColor(source){
    const tileUV=/vec2\s+(\w+)\s*=\s*vec2\(1\.0\s*-\s*max\(0\.04,\s*min\(0\.96,\s*fract\((\w+)\.z\)\)\),\s*max\(0\.04,\s*min\(0\.96,\s*fract\(\2\.w\)\)\)\);/.exec(source);
    if(!tileUV||!source.includes('float smoothAO = sqrt(')||!source.includes('gl_FragColor.a < 0.5'))return source;
    const [,tile,base]=tileUV;
    const coords=new RegExp(`vec2\\s+(\\w+)\\s*=\\s*vec2\\(${base}\\.x\\s*\\+\\s*0\\.0625\\s*\\*\\s*${tile}\\.x,\\s*${base}\\.y\\s*\\+\\s*0\\.0625\\s*\\*\\s*${tile}\\.y\\);`).exec(source);
    if(!coords)return source;
    const sample=new RegExp(`vec4\\s+(\\w+)\\s*=\\s*texture2D\\((\\w+),\\s*${coords[1]}\\);`).exec(source);
    if(!sample||!source.includes(`uniform sampler2D ${sample[2]};`))return source;
    const [original,texel,sampler]=sample;
    return source.replace(original,`${original}
      if (any(lessThan(${tile}, vec2(0.125))) || any(greaterThan(${tile}, vec2(0.875)))) {
        vec2 ksInteriorUV = ${base}.xy + 0.0625 * clamp(${tile}, vec2(0.125), vec2(0.875));
        ${texel}.rgb = texture2D(${sampler}, ksInteriorUV).rgb;
      }`);
  }
  // Install at document start only when this specific bundled atlas is in use.
  // The shader source is otherwise left alone, including unknown Kirka revisions.
  try{
    const saved=JSON.parse(localStorage.getItem('ksclient.settings.alpha')||'{}');
    if(ownsTexture()&&localStorage.getItem(renderKey)==='1'&&saved?.customVisualsEnabled!==false){
      for(const context of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
        const proto=context?.prototype;
        if(!proto)continue;
        const original=proto.shaderSource;
        proto.shaderSource=function(shader,source){
          return original.call(this,shader,this.canvas.id==='game'&&typeof source==='string'?interiorAtlasColor(source):source);
        };
      }
    }
  }catch{}
  window.__KS_NO_TEXTURE__=Object.freeze({enabled,change,writable,setVisuals,reset:()=>storeTexture(false)});
})(window.__KS_NO_TEXTURE_ASSET__);
