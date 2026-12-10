// Customize the game's existing render materials at creation time.
(() => {
  'use strict';
  if (!['kirka.io','www.kirka.io'].includes(location.hostname) || location.protocol !== 'https:' || window.__KS_COMBAT_GRAPHICS__) return;
  let prefs;
  try { prefs=JSON.parse(localStorage.getItem('ksclient.settings.alpha')) || {}; } catch { return; }
  if(prefs.customVisualsEnabled===false)return;
  if(prefs.trailStyle==null && ['Fire','Laser','Neon','Pulse','Spark'].includes(prefs.shotStyle)){
    prefs.trailStyle=prefs.shotStyle==='Laser'?'Laser Beam':prefs.shotStyle+' Trail';
  }
  const rendering = {shotReady:false,damageReady:false,damageMotionReady:false};
  const groups = {
    hole:['holeStyle','holeColor','holeTexture','holeSize','holeOpacity','holeOutline','holeGlow'],
    shot:['shotStyle','shotColor','shotSecondColor','shotBrightness','shotGlow','shotOpacity','shotAnimation','shotSize'],
    trail:['trailStyle','trailColor','trailSecondColor','trailGradient','trailWidth','trailLength','trailOpacity','trailGlow','trailFade','trailAnimation'],damage:['damageStyle','damageFont','damageSize','damageColor','damageWeight','damageOutlineColor','damageOutlineWidth','damageShadow','damageGlow','damageOpacity','damageSecondColor','damageMotion']
  };
  Object.defineProperty(window,'__KS_COMBAT_GRAPHICS__',{value:Object.freeze({
    status(group,current,defaults){
      const keys=Object.hasOwn(groups,group) ? groups[group] : [];
      if(!keys.length)return 'Unknown';
      if(current[keys[0]]==='Game' && (prefs[keys[0]] ?? defaults[keys[0]])==='Game')return 'Game';
      if(keys.some(key=>(prefs[key] ?? defaults[key])!==current[key]))return 'Reload required';
      if(group==='damage' && damageMotion && !rendering.damageMotionReady)return 'Waiting for game resource';
      return rendering[(group==='trail'?'shot':group)+'Ready'] ? 'Resource applied' : 'Waiting for game resource';
    }
  })});
  const hex=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
  if (prefs.damageStyle && prefs.damageStyle!=='Game' && window.CanvasRenderingContext2D) {
    const proto=CanvasRenderingContext2D.prototype, draw=proto.fillText;

    proto.fillText=function(text,x,y,...rest){
      // Kirka draws hit digits into the first two rows of ten glyphs in its
      // 9-column, 227px-cell atlas. The clock digits and icons share the texture.
      const col=(x-113.5)/227, row=(y-113.5)/227, cell=row*9+col;
      if(this.canvas.width!==2048 || this.canvas.height!==2048 || !Number.isInteger(col) || !Number.isInteger(row) ||
         col<0 || col>=9 || cell<0 || cell>=20 || String(cell%10)!==text || !/186px .*Exo 2/.test(this.font) ||
         this.textBaseline!=='middle' || this.textAlign!=='center')return draw.call(this,text,x,y,...rest);
      if(!window.__KS_DAMAGE_ART__)return draw.call(this,text,x,y,...rest);
      window.__KS_DAMAGE_ART__.draw(this,text,x,y,prefs,draw);
      rendering.damageReady=true;
    };
  }
  // Only specialize Kirka's tracer at program creation. Unrelated materials
  // and all per-frame WebGL calls keep their existing implementation.
  const patterns={
    Classic:'0.92', Laser:'1.0', Fire:'0.65+0.35*sin(ksT*51.0-ksPhase*59.0)',
    Neon:'0.78+0.22*cos(ksT*18.0)', Plasma:'0.55+0.45*cos(ksT*32.0+sin(ksPhase*22.0))',
    Energy:'0.6+0.4*abs(sin(ksT*23.0-ksPhase*45.0))',
    Electric:'0.45+0.55*step(0.35,fract(ksT*21.0-ksPhase*4.0))',
    Ice:'0.65+0.35*abs(cos(ksT*13.0+ksPhase*5.0))',
    Pulse:'0.52+0.48*sin(ksT*35.0-ksPhase*38.0)', Spark:'step(0.35,fract(ksT*13.0-ksPhase*8.0))',
    Rainbow:'0.9', Cosmic:'0.4+0.6*pow(abs(sin(ksT*27.0+ksPhase*9.0)),3.0)',
    Pixel:'0.5+0.5*step(0.4,fract(ksT*9.0))',Gradient:'ksT'
  };
  const trailTypes={'Solid':'Classic','Laser Beam':'Laser'};
  const shot=Object.hasOwn(patterns,prefs.shotStyle)?prefs.shotStyle:null;
  // Old profiles used the bullet style for both parts of the material.
  const trailPref=prefs.trailStyle ?? (shot ? shot : 'Game');
  const trailName=trailTypes[trailPref]||String(trailPref).replace(/ Trail$/,'');
  const trail=Object.hasOwn(patterns,trailName)?trailName:null;
  function number(key,initial,min,max){
    const value=Number(prefs[key]??initial);
    return Math.max(min,Math.min(max,Number.isFinite(value)?value:initial));
  }
  const ratio=(key,initial,min=0,max=100)=>(number(key,initial,min,max)/100).toFixed(3);
  function rgb(value,fallback){
    const c=hex(value,fallback);
    return 'vec3('+[1,3,5].map(i=>(parseInt(c.slice(i,i+2),16)/255).toFixed(4)).join(',')+')';
  }
  function ink(style,group){
    const primary=rgb(prefs[group+'Color'],group==='shot'?'#ffffff':'#00cbff');
    const secondary=rgb(prefs[group+'SecondColor'],group==='shot'?'#ff8b38':'#9b7aff');
    const time=ratio(group+'Animation',100,0,150);
    const gradient=group==='trail'?ratio('trailGradient',0):'0.0';
    const brightness=group==='shot'?ratio('shotBrightness',100,20,180):'1.0';
    const glow=ratio(group+'Glow',0);
    const opacity=ratio(group+'Opacity',100);
    let wave='('+patterns[style]+')';
    const vivid=['Fire','Plasma','Energy','Electric','Ice','Cosmic','Pixel','Pulse','Spark'].includes(style);
    let tint=style==='Gradient'?'ksT':vivid?'1.0-'+wave:'0.0';
    let color='mix('+primary+','+secondary+',clamp('+tint+'+ksT*'+gradient+',0.0,1.0))';
    if(style==='Rainbow')color='(0.55+0.45*cos(6.28318*(vec3(0.0,0.667,0.333)+ksT+ksPhase)))';
    return 'ksPhase=ksAge*'+time+'; ksColor='+color+'*'+brightness+'; ksColor=mix(ksColor,vec3(1.0),'+glow+'*0.32); ksAlpha=min(ksLife*0.52,max(0.0,vAlpha)*14.0)*smoothstep(0.50,2.0,ksDepth)*'+opacity+'*('+wave+');';
  }
  function tracerSources(vs,fs){
    if(!shot&&!trail)return null;
    const tail=/vAlpha\s*=\s*lifeAlpha\s*\*\s*0\.035\s*\*\s*s\s*\*\s*trailFade\s*;/;
    const output=/(\w+)\s*=\s*vec4\(\s*1\.0\s*,\s*1\.0\s*,\s*1\.0\s*,\s*vAlpha\s*\)\s*;/;
    if(!vs.includes('alignXToDir')||!vs.includes('waveOffset')||!tail.test(vs)||!output.test(fs))return null;
    const main=/void\s+main\s*\(\s*\)/;
    if(!main.test(vs)||!main.test(fs))return null;
    const vary='varying float ksT; varying float ksAge; varying float ksLife; varying float ksDepth;\n';
    const radius=shot?(number('shotSize',100,35,100)*0.00032).toFixed(5):'0.032';
    let vertex=vs.replace(main,vary+'void main()').replace(tail,'$& ksT=t; ksAge=age; ksLife=lifeAlpha; ksDepth=gl_Position.w;');
    // Scale only the cross-section before the native positional offsets.
    const scale=trail?(number('trailWidth',100,25,100)*0.0012).toFixed(4):'1.0';
    const headScale=shot?(number('shotSize',100,35,100)*0.002).toFixed(4):'1.0';
    vertex=vertex.replace(/(vec3\s+posThree\s*=\s*\w+\s*;)/,
      '$1 posThree.yz*=mix('+scale+','+headScale+',1.0-smoothstep(0.01,'+radius+',abs(t-clamp(age*9.0,0.0,1.0))));');
    const range=ratio('trailLength',100,10,100);
    const fade=ratio('trailFade',15);
    const frag=fs.replace(main,vary+'void main()').replace(output,(_,target)=>{
      const head=shot?ink(shot,'shot'):'ksColor=vec3(1.0);ksAlpha=vAlpha;';
      const body=trail?ink(trail,'trail')+'float lag=ksFront-ksT; ksAlpha*=step(0.0,lag)*step(lag,'+range+')*(1.0-clamp(lag/'+range+',0.0,1.0)*'+fade+');':'ksColor=vec3(1.0);ksAlpha=vAlpha;';
      return 'float ksFront=clamp(ksAge*9.0,0.0,1.0);float ksPhase;vec3 ksColor;float ksAlpha;'+
        'if(abs(ksT-ksFront)<'+radius+'){'+head+'}else{'+body+'}'+target+'=vec4(ksColor,ksAlpha);';
    });
    return {vertex,fragment:frag,group:'shot'};
  }
  const holeTones={
    Classic:'0.45+0.55*r', Dark:'0.25+0.28*r', Burn:'0.2+0.8*pow(r,2.4)',
    Neon:'0.25+0.75*band', Energy:'0.4+0.6*abs(cos(r*10.0))',
    Plasma:'0.5+0.5*sin(r*12.0+sin(angle*3.0))', Ice:'0.45+0.55*abs(cos(angle*3.0))',
    Electric:'0.4+0.6*step(0.7,sin(angle*7.0+r*19.0))', Cracked:'0.85-0.65*step(0.7,sin(angle*7.0+sin(r*6.0)))',
    Pixel:'0.5+0.5*fract(floor(local.x*8.0)*0.45+floor(local.y*8.0)*0.71)', Minimal:'1.0'
  };
  const hole=Object.hasOwn(holeTones,prefs.holeStyle)?prefs.holeStyle:null;
  function holeSources(vs,fs){
    if(!hole || fs.includes('uArmFaceShade'))return null;
    const instance=vs.match(/#ifdef\s+(\w+)\s+attribute\s+mat4\s+\w+;/);
    if(!instance || !vs.split('\n').some(line=>line.trim()==='#define '+instance[1]))return null;
    const geom=vs.match(/vec3\s+transformed\s*=\s*vec3\(\s*(\w+)\s*\)\s*;/);
    const diffuse=/vec4\s+(\w+)\s*=\s*vec4\(\s*(\w+)\s*,\s*opacity\s*\)\s*;/;
    const main=/void\s+main\s*\(\s*\)/;
    if(!geom || !diffuse.test(fs) || !main.test(fs)||!main.test(vs))return null;
    const vertex=vs.replace(main,'varying vec2 ksHoleUV;\nvoid main()').replace(geom[0],geom[0]+' ksHoleUV='+geom[1]+'.xy;');
    const ink=rgb(prefs.holeColor,'#ed803c'), size=ratio('holeSize',90,25,100);
    const alpha=ratio('holeOpacity',100),glow=ratio('holeGlow',0),edge=ratio('holeOutline',0);
    const texture={Grain:'0.75+0.25*fract(sin(dot(floor(local*24.0),vec2(12.9898,78.233)))*4375.5)',
      Grid:'0.7+0.3*step(0.45,fract((local.x+local.y)*9.0))',Rings:'0.7+0.3*cos(18.0*r)'};
    const grain=Object.hasOwn(texture,prefs.holeTexture)?texture[prefs.holeTexture]:'1.0';
    const fragment=fs.replace(main,'uniform float ksHolePass; varying vec2 ksHoleUV;\nvoid main()').replace(diffuse,(original,rgba,base)=>{
      return original+' if(ksHolePass>0.5 && max(max('+base+'.r,'+base+'.g),'+base+'.b)<0.005 && abs(opacity-0.7)<0.005){'+
        'vec2 local=ksHoleUV*2.0/'+size+';float r='+ (hole==='Pixel'?'max(abs(local.x),abs(local.y))':'length(local)')+'; if(r>1.0)discard;'+
        'float angle=atan(local.y,local.x+0.00001);float band=1.0-smoothstep(0.0,0.2,abs(r-0.75));'+rgba+'.rgb=mix('+ink+'*('+holeTones[hole]+')*('+grain+'),vec3(1.0),band*'+glow+'*0.7);'+
        rgba+'.rgb*=1.0-smoothstep(0.73,0.94,r)*'+edge+';'+rgba+'.a*='+alpha+'*(1.0-smoothstep(0.9,1.0,r));}';
    });
    return {vertex,fragment,group:'hole'};
  }
  // The damage sprite already carries the game's opacity for this frame.
  // Leave placement and lifetime with the renderer and shape only its fade.
  const fades={
    'Fade Out':'vOpacity*vOpacity',
    Pulse:'vOpacity*(0.62+0.38*cos((1.0-vOpacity)*12.56637))'
  };
  const damageMotion=prefs.damageStyle && prefs.damageStyle!=='Game' && Object.hasOwn(fades,prefs.damageMotion);
  function damageSources(vertex,fragment){
    if(!damageMotion || !vertex.includes('uvOffset') || !vertex.includes('cellSize') ||
       !/vOpacity\s*=\s*opacity\s*;/.test(vertex) || !/viewPos\.xy\s*\+=/.test(vertex))return null;
    const alpha=/float\s+alpha\s*=\s*texColor\.a\s*\*\s*vOpacity\s*;/;
    if(!alpha.test(fragment) || !/vec4\s*\(\s*texColor\.rgb\s*,\s*alpha\s*\)/.test(fragment))return null;
    return {vertex,fragment:fragment.replace(alpha,'float alpha = texColor.a * ('+fades[prefs.damageMotion]+');'),group:'damageMotion'};
  }
  if(!shot&&!trail&&!hole&&!damageMotion)return;
  const installed=new WeakSet();
  window.__KS_RENDER_OBSERVER__?.onContext((gl,canvas)=>{
    if(canvas.id!=='game'||installed.has(gl))return;
    installed.add(gl);
    const holeUniforms=new WeakMap();
    if(hole && gl.drawElementsInstanced){
      // The game's impact pool draws twenty indexed quads. Other uses of
      // the shared basic material retain their original uniform value.
      const nativeUse=gl.useProgram.bind(gl), nativeDraw=gl.drawElementsInstanced.bind(gl);
      let holeUniform=null;
      gl.useProgram=function(program){nativeUse(program);holeUniform=program?holeUniforms.get(program):null;};
      gl.drawElementsInstanced=function(mode,count,type,offset,instances){
        if(!holeUniform || mode!==gl.TRIANGLES || count!==6 || type!==gl.UNSIGNED_SHORT || offset!==0 || instances!==20)
          return nativeDraw(mode,count,type,offset,instances);
        gl.uniform1f(holeUniform,1);
        try{nativeDraw(mode,count,type,offset,instances);rendering.holeReady=true;}
        finally{gl.uniform1f(holeUniform,0);}
      };
    }
    // The game supplies these values when creating its shaders. Retain them
    // for the lifetime of each shader, including shaderSource replacements.
    const shaderInfo=new WeakMap();
    const create=gl.createShader.bind(gl), source=gl.shaderSource.bind(gl);
    gl.createShader=function(type){
      const shader=create(...arguments);
      if(shader && (type===gl.VERTEX_SHADER || type===gl.FRAGMENT_SHADER))shaderInfo.set(shader,{type,text:null});
      return shader;
    };
    gl.shaderSource=function(shader,text){
      source(...arguments);
      const info=shaderInfo.get(shader);
      if(info)info.text=typeof text==='string'?text:null;
    };
    const link=gl.linkProgram.bind(gl);
    gl.linkProgram=function(program){
      let vertex, fragment, vs, fs;
      for(const shader of gl.getAttachedShaders(program)||[]){
        const info=shaderInfo.get(shader);
        const type=info?.type ?? gl.getShaderParameter(shader,gl.SHADER_TYPE);
        const text=info?.text ?? gl.getShaderSource(shader);
        if(type===gl.VERTEX_SHADER){vertex=shader;vs=text;}
        if(type===gl.FRAGMENT_SHADER){fragment=shader;fs=text;}
      }
      holeUniforms.delete(program);
      const art=vs && fs && (tracerSources(vs,fs) || damageSources(vs,fs) || (gl.drawElementsInstanced && holeSources(vs,fs)));
      if(!art)return link(program);
      const replacements=[];
      try{
        for(const [old,type,text,original] of [[vertex,gl.VERTEX_SHADER,art.vertex,vs],[fragment,gl.FRAGMENT_SHADER,art.fragment,fs]]){
          if(text===original)continue;
          const shader=gl.createShader(type);
          if(!shader)return link(program);
          replacements.push([old,shader]);source(shader,text);gl.compileShader(shader);
        }
        for(const [old,shader] of replacements){gl.detachShader(program,old);gl.attachShader(program,shader);}
        link(program);
        const ok=gl.getProgramParameter(program,gl.LINK_STATUS);
        for(const [old,shader] of replacements){gl.detachShader(program,shader);gl.attachShader(program,old);}
        if(!ok)link(program);
        else if(art.group==='hole')holeUniforms.set(program,gl.getUniformLocation(program,'ksHolePass'));
        else rendering[art.group==='shot'?'shotReady':'damageMotionReady']=true;
      }finally{for(const [,shader] of replacements)gl.deleteShader(shader);}
    };
  });
})();
