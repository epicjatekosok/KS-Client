// Customize the game's existing render materials at creation time.
(() => {
  'use strict';
  if (!['kirka.io','www.kirka.io'].includes(location.hostname) || location.protocol !== 'https:' || window.__KS_COMBAT_GRAPHICS__) return;
  let prefs;
  try { prefs=JSON.parse(localStorage.getItem('ksclient.settings.alpha')) || {}; } catch { return; }
  const rendering = {shotReady:false,damageReady:false};
  const groups = {
    shot:['shotStyle','shotColor','trailColor'],damage:['damageStyle','damageFont','damageSize','damageColor']
  };
  Object.defineProperty(window,'__KS_COMBAT_GRAPHICS__',{value:Object.freeze({
    status(group,current,defaults){
      const keys=Object.hasOwn(groups,group) ? groups[group] : [];
      if(!keys.length)return 'Unknown';
      if(keys.some(key=>(prefs[key] ?? defaults[key])!==current[key]))return 'Reload required';
      if(current[keys[0]]==='Game')return 'Game';
      return rendering[group+'Ready'] ? 'Resource applied' : 'Waiting for game resource';
    }
  })});
  const hex=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
  if (prefs.damageStyle && prefs.damageStyle!=='Game' && window.CanvasRenderingContext2D) {
    const proto=CanvasRenderingContext2D.prototype, draw=proto.fillText;
    const fonts=['Arial','Georgia','Impact','Consolas'];
    proto.fillText=function(text,x,y,...rest){
      // Kirka draws hit digits into the first two rows of ten glyphs in its
      // 9-column, 227px-cell atlas. The clock digits and icons share the texture.
      const col=(x-113.5)/227, row=(y-113.5)/227, cell=row*9+col;
      if(this.canvas.width!==2048 || this.canvas.height!==2048 || !Number.isInteger(col) || !Number.isInteger(row) ||
         col<0 || col>=9 || cell<0 || cell>=20 || String(cell%10)!==text || !/186px .*Exo 2/.test(this.font) ||
         this.textBaseline!=='middle' || this.textAlign!=='center')return draw.call(this,text,x,y,...rest);
      this.save();
      try {
        this.font='bold '+Math.min(190,Math.max(90,Number(prefs.damageSize)||166))+'px '+(fonts.includes(prefs.damageFont)?prefs.damageFont:'Impact');
        this.fillStyle=hex(prefs.damageColor,'#ffb839');
        if(prefs.damageStyle==='Outline'){this.strokeStyle='#161616';this.lineWidth=9;this.strokeText(text,x,y);}
        if(prefs.damageStyle==='Glow'){this.shadowColor=this.fillStyle;this.shadowBlur=10;}
        const result=draw.call(this,text,x,y,...rest);
        rendering.damageReady=true;
        return result;
      } finally { this.restore(); }
    };
  }
  const patterns={
    Laser:'1.0', Fire:'0.60+0.40*sin(ksT*51.0-ksAge*59.0)',
    Neon:'0.75+0.25*cos(ksT*18.0)', Pulse:'0.5+0.5*sin(ksT*35.0-ksAge*38.0)',
    Spark:'step(0.35,fract(ksT*13.0-ksAge*8.0))'
  };
  if(!Object.hasOwn(patterns,prefs.shotStyle))return;
  function rgb(value,fallback){
    const c=hex(value,fallback);
    return 'vec3('+[1,3,5].map(i=>(parseInt(c.slice(i,i+2),16)/255).toFixed(4)).join(',')+')';
  }
  const installed=new WeakSet();
  window.__KS_RENDER_OBSERVER__?.onContext((gl,canvas)=>{
    if(canvas.id!=='game'||installed.has(gl))return;
    installed.add(gl);
    const link=gl.linkProgram.bind(gl);
    gl.linkProgram=function(program){
      const shaders=gl.getAttachedShaders(program)||[];
      const vertex=shaders.find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.VERTEX_SHADER);
      const fragment=shaders.find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER);
      const vs=vertex && gl.getShaderSource(vertex), fs=fragment && gl.getShaderSource(fragment);
      const tail=/vAlpha\s*=\s*lifeAlpha\s*\*\s*0\.035\s*\*\s*s\s*\*\s*trailFade\s*;/;
      const original=/vec4\(1\.0,\s*1\.0,\s*1\.0,\s*vAlpha\)/;
      if(!vs || !fs || !vs.includes('alignXToDir') || !vs.includes('waveOffset') || !tail.test(vs) || !original.test(fs))return link(program);
      const vary='varying float ksT; varying float ksAge;\n';
      const vertexSource=vs.replace('void main()',vary+'void main()').replace(tail,'ksT=t; ksAge=age; vAlpha=lifeAlpha;');
      const fragmentSource=fs.replace('void main()',vary+'void main()').replace(original,
        'vec4(mix('+rgb(prefs.trailColor,'#00cbff')+','+rgb(prefs.shotColor,'#ffffff')+
        ',ksHead),vAlpha*max(ksHead,0.65*('+patterns[prefs.shotStyle]+')*(1.0-smoothstep(ksFront,ksFront+0.03,ksT))))')
        .replace(/(\w+\s*=\s*vec4\(mix\()/,'float ksFront=clamp(ksAge*9.0,0.0,1.0); float ksHead=1.0-smoothstep(0.005,0.045,abs(ksT-ksFront)); $1');
      const replacements=[];
      try{
        for(const [old,type,source] of [[vertex,gl.VERTEX_SHADER,vertexSource],[fragment,gl.FRAGMENT_SHADER,fragmentSource]]){
          const shader=gl.createShader(type);
          if(!shader)return link(program);
          replacements.push([old,shader]);gl.shaderSource(shader,source);gl.compileShader(shader);
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return link(program);
        }
        for(const [old,shader] of replacements){gl.detachShader(program,old);gl.attachShader(program,shader);}
        link(program);
        const ok=gl.getProgramParameter(program,gl.LINK_STATUS);
        for(const [old,shader] of replacements){gl.detachShader(program,shader);gl.attachShader(program,old);}
        if(!ok)link(program);
        else rendering.shotReady=true;
      }finally{for(const [,shader] of replacements)gl.deleteShader(shader);}
    };
  });
})();
