// Customize the game's existing render materials at creation time.
(function combatGraphics(workerMode) {
  'use strict';
  const window=globalThis;
  if (!workerMode&&(!['kirka.io','www.kirka.io'].includes(location.hostname) || location.protocol !== 'https:' || window.__KS_EFFECT_PREVIEW__)) return;
  const bulletNames=Object.freeze(['Game','Pixel','Rainbow','Energy','Neon','Laser','Fire']);
  const replacedBullets={Classic:'Laser',Plasma:'Neon',Electric:'Energy',Ice:'Neon',Pulse:'Energy',Spark:'Fire',Cosmic:'Rainbow'};
  function migrateBullet(settings,stored=settings){
    const previous=stored.shotStyle;
    const replaced=typeof previous==='string'&&Object.hasOwn(replacedBullets,previous);
    const known=bulletNames.includes(previous)||replaced;
    if(stored.trailStyle==null&&known&&previous!=='Game'){
      const trailNames={Classic:'Solid',Laser:'Laser Beam'};
      settings.trailStyle=Object.hasOwn(trailNames,previous)?trailNames[previous]:previous+' Trail';
    }
    if(previous!==undefined){
      settings.shotStyle=bulletNames.includes(previous)||isVfx(previous)?previous:
        replaced?replacedBullets[previous]:'Game';
    }
  }
  // Keep the original material names (including Fire Trail and Laser Beam)
  // and their colors intact. Each VFX preset has its own editable palette.
  const palettes={
    Fire:['#ff510c','#ffda64'], Plasma:['#00acff','#a2fcff'],
    Toxic:['#57ab0b','#c0ff38'], Lightning:['#7144ff','#eceaff'],
    Cryo:['#54b6f2','#e1fcff'], Void:['#341460','#be83ff'],
    Explosive:['#77645c','#ffae43'], Laser:['#ff1624','#ffbbb0']
  };
  const marks={
    Standard:['#ffcea0','#fffaf0'],Critical:['#f11f2a','#ffb18a'],Headshot:['#e8a222','#fff4a8'],
    Toxic:palettes.Toxic,Fire:palettes.Fire,Cryo:palettes.Cryo,Lightning:palettes.Lightning,
    'Armor Break':['#52dbf6','#ffab54']
  };
  const kills={Standard:['#bb342f','#fff7ef'],Headshot:marks.Headshot,Critical:marks.Critical,
    Toxic:marks.Toxic,Fire:marks.Fire,Cryo:marks.Cryo,Lightning:marks.Lightning,'Multi-kill':['#54f4ff','#ffd475']};
  const damage={...palettes,Explosive:['#ff7320','#fff498'],Critical:['#ef2433','#fff798']};
  delete damage.Laser;
  const seasonal={Christmas:['#dfa343','#fff0ad'],Santa:['#e33332','#ecf8ff'],
    Easter:['#ffa0c7','#ffe186'],Halloween:['#ff6c14','#fff15c']};
  const trails={...palettes,...seasonal,Santa:['#6ea9e4','#efffff'],Halloween:['#ff6a13','#afff49']};
  const holes={...palettes,...seasonal,Santa:['#659dc5','#dcfaff'],Easter:['#ffbbcf','#9eefd1'],Halloween:['#ff6616','#c0ee41']};
  Object.assign(palettes,seasonal);
  Object.assign(kills,seasonal);
  Object.assign(marks,seasonal,{Santa:['#9bd9ff','#ebffff'],Halloween:['#ff7220','#abdd39']});
  Object.assign(damage,seasonal,{Christmas:['#cd2337','#fff4d0'],Santa:['#87c6ee','#f0ffff'],Halloween:['#ff751b','#c1dc43']});
  const presets={},vfxDefaults={};
  for(const [group,colors] of Object.entries({trail:trails,shot:palettes,hole:holes,marker:marks,kill:kills,damage})){
    const options={};
    for(const [name,[a,b]] of Object.entries(colors)){
      const stem=group+name.replace(/[ -]/g,'');
      const keys=[stem+'Color',stem+'SecondColor'];
      options[name+' VFX']=Object.freeze(keys);
      vfxDefaults[keys[0]]=a;vfxDefaults[keys[1]]=b;
    }
    presets[group]=Object.freeze(options);
  }
  Object.freeze(presets);Object.freeze(vfxDefaults);
  const trailPresets=presets.trail;
  const isVfx=style=>Object.hasOwn(trailPresets,style);
  function colorsFor(group,style,settings){
    if(!Object.hasOwn(presets,group)||!Object.hasOwn(presets[group],style))return null;
    return presets[group][style].map(k=>/^#[0-9a-f]{6}$/i.test(settings[k])?settings[k]:vfxDefaults[k]);
  }
  Object.defineProperty(window,'__KS_PROJECTILE_STYLES__',{value:Object.freeze({
    bulletNames,migrateBullet,trailPresets,trailDefaults:vfxDefaults,presets,vfxDefaults,colorsFor
  })});
  let prefs;
  try { prefs=workerMode?{}:JSON.parse(localStorage.getItem('ksclient.settings.alpha')) || {}; } catch { return; }
  migrateBullet(prefs);
  const rendering = {shotReady:false,damageReady:false,damageMotionReady:false};
  const groups = {
    hole:['holeStyle','holeColor','holeTexture','holeSize','holeOpacity','holeOutline','holeGlow'],
    shot:['shotStyle','shotColor','shotSecondColor','shotBrightness','shotGlow','shotOpacity','shotAnimation','shotSize'],
    trail:['trailStyle','trailColor','trailSecondColor','trailGradient','trailWidth','trailLength','trailOpacity','trailGlow','trailFade','trailAnimation'],damage:['damageStyle','damageFont','damageSize','damageColor','damageWeight','damageOutlineColor','damageOutlineWidth','damageShadow','damageGlow','damageOpacity','damageSecondColor','damageMotion']
  };
  const enabled=!workerMode&&prefs.customVisualsEnabled!==false;
  Object.defineProperty(window,'__KS_EFFECT_PREVIEW__',{value:preview});
  if(enabled)Object.defineProperty(window,'__KS_COMBAT_GRAPHICS__',{value:Object.freeze({
    status(group,current,defaults){
      const keys=Object.hasOwn(groups,group) ? groups[group] : [];
      if(!keys.length)return 'Unknown';
      if(current[keys[0]]==='Game' && (prefs[keys[0]] ?? defaults[keys[0]])==='Game')return 'Game';
      if(keys.some(key=>(prefs[key] ?? defaults[key])!==current[key]))return 'Reload required';
      const style=current[keys[0]];
      if(Object.hasOwn(presets[group],style) &&
          presets[group][style].some(k=>(prefs[k]??defaults[k])!==(current[k]??defaults[k])))return 'Reload required';
      if(group==='damage' && damageMotion && !rendering.damageMotionReady)return 'Waiting for game resource';
      return rendering[(group==='trail'?'shot':group)+'Ready'] ? 'Resource applied' : 'Waiting for game resource';
    }
  })});
  const hex=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
  if (enabled && prefs.damageStyle && prefs.damageStyle!=='Game' && window.CanvasRenderingContext2D) {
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
  const shot=prefs.shotStyle&&prefs.shotStyle!=='Game'?prefs.shotStyle:null;
  const patternName=style=>Object.hasOwn(trailTypes,style)?trailTypes[style]:String(style).replace(/ Trail$/,'');
  const trailName=patternName(prefs.trailStyle);
  const trail=Object.hasOwn(patterns,trailName)||isVfx(trailName)?trailName:null;
  function number(key,initial,min,max,settings=prefs){
    const value=Number(settings[key]??initial);
    return Math.max(min,Math.min(max,Number.isFinite(value)?value:initial));
  }
  // The game still gets literal constants. Only the editor uses uniforms:
  // a color drag or slider never changes the preview's shader source.
  let previewValues=null;
  function parameter(value){
    if(!previewValues)return value;
    const name='ksParam'+previewValues.length;
    previewValues.push(value);
    return name;
  }
  const ratio=(key,initial,min=0,max=100,settings=prefs)=>parameter((number(key,initial,min,max,settings)/100).toFixed(3));
  function rgb(value,fallback){
    const c=hex(value,fallback);
    if(previewValues)return parameter([1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255));
    return 'vec3('+[1,3,5].map(i=>(parseInt(c.slice(i,i+2),16)/255).toFixed(4)).join(',')+')';
  }
  function ink(style,group,settings=prefs){
    const primary=rgb(settings[group+'Color'],group==='shot'?'#ffffff':'#00cbff');
    const secondary=rgb(settings[group+'SecondColor'],group==='shot'?'#ff8b38':'#9b7aff');
    const time=ratio(group+'Animation',100,0,150,settings);
    const gradient=group==='trail'?ratio('trailGradient',0,0,100,settings):'0.0';
    const brightness=group==='shot'?ratio('shotBrightness',100,20,180,settings):'1.0';
    const glow=ratio(group+'Glow',0,0,100,settings);
    const opacity=ratio(group+'Opacity',100,0,100,settings);
    let wave='('+patterns[style]+')';
    const vivid=['Fire','Plasma','Energy','Electric','Ice','Cosmic','Pixel','Pulse','Spark'].includes(style);
    let tint=style==='Gradient'?'ksT':vivid?'1.0-'+wave:'0.0';
    let color='mix('+primary+','+secondary+',clamp('+tint+'+ksT*'+gradient+',0.0,1.0))';
    if(style==='Rainbow')color='(0.55+0.45*cos(6.28318*(vec3(0.0,0.667,0.333)+ksT+ksPhase)))';
    return 'ksPhase=ksAge*'+time+'; ksColor='+color+'*'+brightness+'; ksColor=mix(ksColor,vec3(1.0),'+glow+'*0.32); ksAlpha=min(ksLife*0.52,max(0.0,vAlpha)*14.0)*smoothstep(0.50,2.0,ksDepth)*'+opacity+'*('+wave+');';
  }
  const tracerRadius=settings=>parameter((number('shotSize',100,35,100,settings)*0.00055).toFixed(5));
  // The match and Settings replay use the same head profile and material.
  // Trail materials have their own controls.
  const bulletProfiles={
    Game:'sqrt(max(0.0,1.0-x*x))',
    Pixel:'(u<0.24?0.68:u<0.75?0.94:0.60)',
    Rainbow:'pow(max(0.0,1.0-x*x),0.50)',
    Energy:'0.08+0.92*(1.0-abs(x))',
    Neon:'(0.64+0.30*smoothstep(0.60,0.70,u))*sqrt(max(0.0,1.0-x*x))',
    Laser:'0.72*smoothstep(0.0,0.10,min(u,1.0-u))',
    Fire:'pow(max(0.0,1.0-x*x),0.55)*(0.28+0.82*u+0.10*sin(u*26.0))'
  };
  function bulletProfile(style){
    return 'float ksBulletWidth(float x){float u=x*0.5+0.5;return '+(isVfx(style)?'1.0':bulletProfiles[style||'Game'])+';}';
  }
  function bulletInk(style,settings=prefs){
    const primary=rgb(settings.shotColor,'#ffffff');
    const secondary=rgb(settings.shotSecondColor,'#ff8b38');
    const hue={
      Pixel:'mix(ksPrimary,ksSecondary,step(0.5,fract(ksU*5.0))) * (0.66 + 0.34*step(0.40,fract(ksU*9.0)))',
      Rainbow:'mix(vec3(0.59)+0.41*cos(6.28318*(vec3(0.00,0.667,0.333)+ksU*0.85+ksPhase*1.1)),mix(ksPrimary,ksSecondary,ksU),0.13)',
      Energy:'mix(mix(ksSecondary,vec3(0.12,0.58,1.0),0.72),ksPrimary,0.78*pow(max(0.0,1.0-abs(ksX)),2.5))',
      Neon:'mix(mix(ksSecondary,vec3(0.05,1.0,0.85),0.62),ksPrimary,0.13+0.72*pow(abs(cos(ksU*11.0)),9.0))',
      Laser:'mix(ksPrimary,ksSecondary,0.16*smoothstep(0.62,1.0,ksU))',
      Fire:'mix(mix(vec3(0.88,0.11,0.018),ksSecondary,0.33),mix(vec3(1.0,0.71,0.12),ksPrimary,0.80),clamp(ksU*1.16+0.22*sin(ksU*24.0-ksPhase*47.0),0.0,1.0))'
    };
    const brightness=ratio('shotBrightness',100,20,180,settings);
    const glow=ratio('shotGlow',0,0,100,settings);
    const opacity=ratio('shotOpacity',100,0,100,settings);
    const speed=ratio('shotAnimation',100,0,150,settings);
    return `float ksU=clamp(ksX*0.5+0.5,0.0,1.0);
      float ksPhase=ksAge*${speed};
      vec3 ksPrimary=${primary},ksSecondary=${secondary};
      ksColor=mix((${hue[style]})*${brightness},vec3(1.0),${glow}*0.32);
      // A low-segment tracer can have zero wake alpha at both end rings.
      // Fade the moving head independently, then remove it as it arrives.
      ksAlpha=0.94*ksLife*step(0.0,ksAge)*(1.0-smoothstep(0.106,0.125,ksAge))
        *smoothstep(0.50,2.0,ksDepth)*${opacity};`;
  }
  function trailFalloff(settings=prefs){
    const length=ratio('trailLength',100,10,100,settings);
    const fade=ratio('trailFade',15,0,100,settings);
    return 'float lag=ksFront-ksT; ksAlpha*=step(0.0,lag)*step(lag,'+length+')*(1.0-clamp(lag/'+length+',0.0,1.0)*'+fade+');';
  }
  function tracerStyles(settings){
    const shot=patternName(settings.shotStyle), trail=patternName(settings.trailStyle);
    return {
      shot:shot!=='Game'&&(bulletNames.includes(shot)||isVfx(shot))?shot:null,
      trail:Object.hasOwn(patterns,trail)||isVfx(trail)?trail:null
    };
  }
  function tracerWidth(shot,trail,settings){
    const scale=trail?parameter((number('trailWidth',100,25,100,settings)*(isVfx(trail)?0.009:0.0012)).toFixed(4)):'1.0';
    const headScale=shot?parameter((number('shotSize',100,35,100,settings)*0.0055).toFixed(4)):'1.0';
    const radius=shot?tracerRadius(settings):'0.032';
    const delta='(t-clamp(age*9.0,0.0,1.0))';
    if(isVfx(shot)){
      // Pad the head by one coarse longitudinal segment. The fragment
      // silhouette defines its actual size and never widens the shot mesh.
      return 'mix('+scale+',1.0,1.0-smoothstep('+radius+','+radius+'+0.046,abs('+delta+')))';
    }
    // Interpolate across coarse rings without collapsing the head into
    // a subpixel sliver between two vertices. Never enlarge the native tube.
    const head=shot?'max('+scale+(isVfx(trail)?'*0.08,':'*0.65,')+headScale+'*ksBulletWidth(clamp('+delta+'/'+radius+',-1.0,1.0)))':headScale;
    const reach=shot?'('+radius+'+0.045)':radius;
    return 'mix('+scale+','+head+',1.0-smoothstep('+(shot?radius+'*0.78':'0.01')+','+reach+',abs('+delta+')))';
  }
  // Only the selected body is compiled. x runs from muzzle to impact, y is
  // signed across the tube, and clock follows the existing projectile age.
  // There are no particle objects, extra draws, textures, or JS time updates.
  const vfxPatterns={
    Christmas:`
      float q=x*17.0-clock*7.0;
      float curve=0.29*sin(q);
      float ribbon=ksLine(y-curve,0.09,aa)+ksLine(y+curve,0.065,aa);
      float filament=ksLine(y-0.11*sin(q*2.0+1.7),0.058,aa);
      float starX=fract(18.0*x-clock*2.0)-0.5;
      float starY=y-0.75*ksNoise(floor(18.0*x-clock*2.0));
      float stars=ksLine(starX,0.07,0.01)*ksLine(starY,0.15,aa);
      float fir=ksLine(abs(y-curve)-0.27*fract(q*2.0),0.046,aa)*smoothstep(0.42,0.93,sin(0.74*q));
      base=mix(base,vec3(0.19,0.54,0.22),fir);
      light=ribbon*0.81+filament+stars;
      coverage=ribbon+filament+1.45*stars+fir+0.35*ksLine(y,0.62,aa);
      white=0.42*stars+0.22*filament;`,
    Santa:`
      float q=x*14.0-clock*8.0;
      float wave=0.32*sin(q+0.43*ksNoise(q*1.6));
      float frost=ksLine(y-wave,0.27,aa)+0.76*ksLine(y+0.26*sin(q*1.46),0.19,aa);
      float gust=ksLine(y-wave-0.12*ksNoise(q*3.0+y*4.0),0.08,aa);
      float cell=x*41.0-clock*6.0;
      float flake=ksLine(length(vec2(fract(cell)-0.5,(y-0.86*ksNoise(floor(cell)))*1.9)),0.15,aa);
      light=0.55*frost+0.58*gust+flake;
      coverage=0.79*frost+gust+1.7*flake+0.24*ksLine(y,0.77,aa);
      white=flake*0.67;`,
    Easter:`
      float q=x*16.0-clock*7.0;
      float pink=ksLine(y-0.34*sin(q),0.13,aa);
      float aqua=ksLine(y-0.37*sin(q+2.1),0.12,aa);
      float gold=ksLine(y-0.33*sin(q-2.1),0.11,aa);
      float cell=x*9.0-clock;
      vec2 p=vec2((fract(cell)-0.5)*4.2,y-0.56*ksNoise(floor(cell)));
      float bloom=ksLine(length(p)-0.10,0.066+0.054*cos(5.0*atan(p.y,p.x+0.0001)+clock*3.0),0.01);
      base=mix(base,vec3(0.41,0.96,0.84),aqua);
      light=gold+0.45*bloom+0.14*pink;
      coverage=pink+aqua+gold+bloom+0.22*ksLine(y,0.8,aa);
      white=0.18*(pink+aqua+gold);`,
    Halloween:`
      float q=19.0*x-clock*7.0;
      float curl=ksNoise(q+1.8*y)+0.55*ksNoise(q*2.3-3.0*y);
      float smoke=ksLine(y-0.19*curl,0.54+0.13*curl,aa);
      float ghost=ksLine(y-0.19*curl-0.22*sin(q),0.12,aa);
      float embers=ksLine(fract(q*1.5)-0.5,0.11,0.03)*ksLine(y-0.76*ksNoise(floor(q*1.5)),0.1,aa);
      float front=1.0-smoothstep(0.12,0.56,lagVfx);
      base=mix(vec3(0.19,0.15,0.17)*(1.0+0.36*curl),base,clamp(ghost*0.9+embers,0.0,1.0));
      light=front*ghost+0.59*front*smoke;
      coverage=0.86*smoke+1.4*embers+ghost;
      white=0.37*front*ghost;`,
    Fire:`
      float u=x*14.0-clock*8.0;
      float curl=ksNoise(u+y*1.7)+0.43*ksNoise(2.7*u-y*3.4)+0.18*ksNoise(7.7*u+y*6.1);
      float d=abs(y-0.18*curl-0.085*sin(u*3.0+y*5.0));
      float heat=clamp(1.0-d*2.7+0.29*curl,0.0,1.0);
      float tongue=ksLine(y-0.36*ksNoise(u+4.0),0.065+0.045*curl,aa);
      float sparks=step(0.82,ksHash(floor(u*1.9)))*ksLine(fract(u*1.9)-0.5,0.18,0.08)
        *ksLine(y-0.68*ksNoise(floor(u*1.9)),0.035,aa);
      float flare=ksLine(y-0.42*ksNoise(u+y*1.7+0.5),0.12,aa);
      light=heat*heat+0.55*tongue+sparks+0.35*flare;
      coverage=heat*1.32+0.65*tongue+sparks+0.26*ksLine(d,0.76,aa)+0.6*flare;
      float smoke=ksPuff(x,y,clock,aa);
      base=mix(base*(0.68+0.42*heat),vec3(0.66,0.54,0.46),smoke*0.68);
      coverage+=smoke*0.38;`,
    Plasma:`
      float w=sin(x*42.0-clock*14.0);
      float d=abs(y-0.04*w);
      float beam=ksLine(d,0.075,aa);
      float strands=ksLine(abs(y+0.07*w)-0.18*abs(sin(x*25.0+clock*10.0)),0.035,aa);
      vec2 p=vec2((fract(x*3.3-clock*0.52)-0.5)*21.0+y*0.23,y*1.42);
      float r=abs(length(p)-1.0);
      float ring=ksLine(r,0.16,aa*1.6);
      light=beam+0.65*strands+0.92*ring;
      coverage=light+0.55*ksLine(d,0.41,aa)+0.42*ksLine(r,0.58,aa);`,
    Toxic:`
      float u=x*12.0-clock*3.3;
      float body=y-0.12*ksNoise(u)-0.054*sin(u*5.1);
      float width=0.28+0.09*ksNoise(u*2.2+y*2.0)+0.05*sin(u*6.2);
      float edge=abs(body)-width;
      float k=floor(x*14.0), s=fract(x*14.0)-0.5;
      float h=0.31+0.48*fract(ksHash(k)+clock*0.72);
      float drip=ksLine(s,0.047,0.02)*step(-h,body)*step(body,0.0)
        +ksLine(length(vec2(s*1.55,body+h)),0.102,aa);
      drip*=step(0.31,ksHash(k+53.0));
      float film=ksLine(edge,0.075,aa);
      light=0.84*film+0.38*drip+0.39*ksLine(body-0.11*ksNoise(u*3.1),0.15,aa);
      coverage=0.86*(1.0-smoothstep(-aa,aa,edge))+0.41*film+drip+0.27*ksLine(edge,0.32,aa);`,
    Lightning:`
      float seed=floor(clock*24.0)*41.0;
      float u=x*12.0;
      float arc=0.48*ksNoise(u+seed)+0.24*ksNoise(3.2*u+seed)+0.13*ksNoise(9.0*u+seed);
      float d=abs(y-arc);
      float fork=abs(y-arc-0.61*ksNoise(1.7*u+19.0+seed));
      float core=ksLine(d,0.084,aa);
      float branch=ksLine(fork,0.041,aa)*smoothstep(-0.62,0.22,ksNoise(u+seed+8.0));
      light=core+branch*0.91;
      coverage=1.5*light+0.69*ksLine(d,0.36,aa)+0.29*ksLine(fork,0.24,aa);`,
    Cryo:`
      float u=x*18.0;
      float v=abs(y)-0.11;
      float cell=u-v*1.2+step(0.0,y)*0.46;
      float jag=ksHash(floor(cell));
      float h=0.17+0.54*jag*(0.8+0.2*sin(17.0*clock-8.0*x));
      float shard=(1.0-smoothstep(h-aa,h+aa,v))
        *ksLine(fract(cell)-0.53,max(0.015,0.37*(1.0-v/h)),aa);
      float frost=ksLine(y-0.045*ksNoise(u*3.0),0.21,aa);
      float glint=ksLine(fract(x*2.1-clock*1.7)-0.5,0.15,aa);
      light=shard*(0.39+0.38*step(0.53,fract(cell)))+glint*0.57+frost*(0.51+0.16*ksNoise(u));
      coverage=frost+1.4*shard+0.26*ksLine(y,0.52,aa);`,
    Void:`
      float u=x*28.0-clock*9.0;
      vec2 p=vec2((fract(x*1.85-clock*0.23+0.08)-0.5)*13.0,y*1.22);
      float r=length(p);
      float a=sin(r*9.0-clock*12.0), b=cos(r*9.0-clock*12.0);
      float spiral=ksLine(p.y*b+p.x*a,0.29,aa)*(1.0-smoothstep(0.42,1.12,r));
      float thread=ksLine(abs(y)-abs(0.24*sin(u)+0.07*sin(2.0*u)),0.115,aa);
      float rim=ksLine(r-0.46,0.105,aa);
      float core=1.0-smoothstep(0.28,0.45,r);
      float veil=ksLine(y-0.31*cos(u+ksNoise(x*14.0-clock*6.0)),0.24,aa);
      light=(0.6*thread+0.85*spiral+rim+0.23*veil)*(1.0-core);
      coverage=1.3*light+core+0.64*ksLine(y,0.52,aa)+0.6*ksLine(r,1.4,aa);
      base*=1.0-0.95*core;`,
    Explosive:`
      float u=x*16.0-clock*2.3;
      float cloud=y-0.19*ksNoise(u+y)-0.07*ksNoise(3.0*u+y*3.0);
      float smoke=ksLine(cloud,0.67+0.23*ksNoise(u*1.65-y*2.0),aa);
      vec2 p=vec2((x-ksFront+ksRadius+0.078)*14.0,y);
      float r=length(p);
      float rays=abs(fract((p.x+0.16*p.y)*4.0/(r+0.01)+clock*1.2)-0.5);
      float blast=ksLine(r,0.81,aa)+ksLine(rays,0.19,0.02)*ksLine(r,1.28,aa);
      float ember=ksLine(cloud,0.087,aa)*(0.5+0.4*ksNoise(u*2.2-clock*9.0));
      light=blast*1.9+ember;
      white=0.92*ksLine(r,0.36,aa);
      coverage=blast+ember+smoke*0.93;
      float puff=ksPuff(x,y,clock,aa);
      coverage+=0.62*puff;
      base*=0.83+0.44*ksNoise(u*1.8+y*2.1)+0.14*ksNoise(u*4.8-y*5.1)+0.87*puff;`,
    Laser:`
      float d=abs(y);
      float core=ksLine(d,0.065,aa);
      float flash=ksLine(fract(x*1.6-clock*2.5)-0.5,0.115,0.05);
      float flare=ksLine(length(vec2((x-0.09)*19.0,y)),0.61,aa)
        +ksLine((x-0.09)*45.0-0.32*y,0.21,aa)*ksLine(y,0.96,aa);
      light=core+flare+flash*ksLine(d,0.18,aa);
      white=0.5*core;
      coverage=1.48*core+0.67*ksLine(d,0.25,aa)+0.34*ksLine(d,0.62,aa)+flare+flash*ksLine(d,0.46,aa);`
  };
  const vfxVarying='varying float ksSide;';
  const shapeHelpers=`
    float ksHash(float k){float f=fract(k*0.1031);f*=f+33.33;return fract(f*(f+f));}
    float ksNoise(float x){float k=floor(x);return 2.0*mix(ksHash(k),ksHash(k+1.0),fract(x))-1.0;}
    float ksLine(float d,float w,float pad){return 1.0-smoothstep(0.0,w+pad,abs(d));}
    float ksPuff(float x,float y,float clock,float aa){
      vec2 uv=vec2((fract(x*3.55-clock*0.37-0.14)-0.5)*18.0+0.32*y,1.34*y);
      float d=length(uv)-0.88+0.08*ksNoise(y*6.0-clock*2.5);
      return ksLine(d,0.28,aa);
    }
    `;
  const vfxHelpers=shapeHelpers+`
    float ksSoftness(){
      #if __VERSION__ >= 300
        return clamp(fwidth(ksSide)*0.63,0.016,0.34);
      #else
        return 0.028;
      #endif
    }`;
  function vfxInk(style,settings){
    const [main,second]=colorsFor('trail',style,settings);
    return `
      float lagVfx=ksFront-ksT;
      if(lagVfx<0.0 || lagVfx>${ratio('trailLength',100,10,100,settings)})discard;
      float x=ksT, y=ksSide, clock=ksAge*${ratio('trailAnimation',100,0,150,settings)};
      vec3 base=${rgb(main)};
      vec3 tip=${rgb(second)};
      float light,coverage,white=0.0;
      ${vfxPatterns[style.slice(0,-4)]}
      float glow=${ratio('trailGlow',0,0,100,settings)};
      ksColor=mix(base,tip,clamp(light+x*${ratio('trailGradient',0,0,100,settings)},0.0,1.0));
      ksColor=mix(ksColor,vec3(1.0),min(1.0,white+glow*0.32));
      ksAlpha=clamp(coverage*(1.0+glow*0.5),0.0,1.0)*ksLife*${ratio('trailOpacity',100,0,100,settings)}
        *step(0.0,ksAge)*smoothstep(0.5,2.0,ksDepth)*smoothstep(0.0,0.065,x)
        *(1.0-smoothstep(0.82,1.0,abs(y)))*smoothstep(ksRadius,ksRadius+0.032,lagVfx);
      ${trailFalloff(settings)}`;
  }
  // The head and wake occupy separate regions of the same tracer. Evaluate
  // the selected shape only in that small moving region, in shot coordinates.
  const projectiles={
    Christmas:`
      vec2 p=vec2((x-0.18)*1.48,y);
      float r=length(p);
      float glass=1.0-smoothstep(0.66,0.70+aa,r);
      float rim=ksLine(r-0.65,0.065,aa);
      float shine=ksLine(length((p-vec2(-0.19,0.42))*vec2(0.65,1.3)),0.14,aa);
      float socket=step(-0.60,x)*step(x,-0.23)*step(d,0.37);
      float cap=step(0.60,x)*step(x,0.81)*step(d,0.23);
      float wire=ksLine(d-(x+0.27)*0.43,0.022,aa)*step(-0.27,x)*step(x,0.26);
      float filament=ksLine(x-0.24-0.058*sin(y*44.0),0.026,aa)*step(d,0.24);
      float halo=ksLine(length(p-vec2(0.06,0.0)),0.43,aa)*(0.85+0.15*sin(time*4.0));
      float screw=(socket+cap)*(0.34+0.35*step(0.42,fract(19.0*x))+0.55*ksLine(y-0.11,0.15,aa));
      float exhaust=step(x,-0.54)*ksLine(y+ksNoise(x*13.0+time)*0.09,0.20,aa);
      base*=0.29+0.27*y+0.56*glass+0.44*screw;
      light=0.67*rim+0.9*wire+filament+halo*0.61+screw*0.43+exhaust;
      white=0.84*shine+0.8*filament+0.15*rim+0.33*wire;
      alpha=0.35*glass+rim+shine+halo+socket+cap+wire+filament+exhaust;`,
    Santa:`
      float body=0.41*(1.0-smoothstep(0.30,1.05,x));
      float fin=step(-0.75,x)*(1.0-smoothstep(-0.66,-0.17,x));
      float cone=step(0.34,x);
      float metal=max(cone,1.0-step(-0.42,x));
      float stripe=step(0.51,fract((x-0.27*y)*3.25));
      float gleam=ksLine(y-0.19,0.10,aa);
      float flame=step(x,-0.67)*ksLine(y+0.068*ksNoise(14.0*x+time*2.0),0.21,aa);
      float seam=ksLine(abs(x+0.04)-0.38,0.045,aa);
      base=mix(base,vec3(0.26,0.31,0.39),metal);
      light=mix(stripe,0.50+0.35*y,metal)+flame;
      base*=0.84+0.38*y;
      accent*=0.83+0.32*y;
      white=0.32*gleam+flame;
      alpha=step(-0.73,x)*(1.0-smoothstep(body+0.34*fin-aa,body+0.34*fin+aa,d))+flame;
      light*=1.0-0.91*seam;
      base*=1.0-0.76*seam;`,
    Easter:`
      float r=length(vec2((x-0.14)*0.93,y*(1.0+0.28*x)));
      float egg=1.0-smoothstep(0.665,0.71+aa,r);
      float fin=step(-0.80,x)*step(x,-0.27)*step(d,0.40+0.37*(1.0-smoothstep(-0.72,-0.31,x)));
      float bands=x+0.10*(1.0-y*y);
      float mint=step(-0.27,bands)*step(bands,0.31);
      float zig=ksLine(bands-0.05+0.31*(abs(fract(y*2.3)-0.5)-0.25),0.046,aa);
      float dots=ksLine(length(vec2((bands-0.50)*1.7,fract(y*3.1)-0.5)),0.125,aa);
      float rings=ksLine(abs(bands-0.02)-0.29,0.04,aa);
      float fire=step(x,-0.66)*ksLine(y-0.065*ksNoise(x*12.0+time),0.2,aa);
      base=mix(base,vec3(0.39,0.87,0.78),mint);
      base=mix(base,vec3(0.72,0.56,0.93),step(0.34,bands));
      light=zig+dots+rings+step(0.65,bands)+0.4*fin+fire;
      float shade=clamp(0.97+0.34*y-0.36*r*r,0.47,1.0);
      base*=shade;accent*=shade;
      alpha=egg+fin+fire;
      white=0.55*ksLine(length(vec2(x-0.04,(y-0.4)*1.84)),0.22,aa)+0.32*fire;`,
    Halloween:`
      vec2 p=vec2((x-0.15)*1.25,y);
      float r=length(p*vec2(1.0,1.07));
      float groove=ksLine(sin(p.x*11.0*(1.0+0.57*y*y)+0.6),0.29,aa);
      float squash=1.0-smoothstep(0.68,0.74+aa,r+0.044*groove);
      float stem=step(0.54,y)*step(y,0.91)*ksLine(p.x+0.36*(y-0.6),0.12,aa);
      float fin=step(-0.78,x)*step(x,-0.20)*step(d,0.29+0.26*(1.0-smoothstep(-0.76,-0.39,x)));
      float eye=step(abs(abs(p.x)-0.27),0.17)*step(0.04,y)*step(y,0.05+0.79*(abs(p.x)-0.09));
      float grin=ksLine(y+0.31-0.78*p.x*p.x-0.085*step(0.5,fract(4.5*p.x)),0.064,aa)*step(abs(p.x),0.46);
      float fire=step(x,-0.64)*ksLine(y+0.06*ksNoise(x*17.0+time),0.22,aa);
      base=mix(vec3(0.23,0.15,0.14),base,squash)*(1.04-0.35*groove-0.65*r*r+0.34*y);
      base=mix(base,vec3(0.34,0.56,0.16),stem);
      light=(eye+grin)*(0.89+0.11*sin(5.0*time))+fire;
      alpha=squash+fin+stem+fire;
      white=0.19*eye+0.24*grin+0.33*fire;`,
    Fire:`
      float r=length(vec2((x-0.34)*1.32,y));
      float flame=y-0.19*ksNoise(x*6.0+time+y);
      float veins=ksNoise(x*6.0+time+y*5.0)+0.58*ksNoise(y*11.0-x*3.0+time);
      float tail=ksLine(flame+0.18*veins,0.38+0.16*u,aa)*smoothstep(0.0,0.41,u)*(1.0-smoothstep(0.44,0.84,x));
      float stone=1.0-smoothstep(0.57,0.72+aa,r);
      float lava=ksLine(veins,0.24,aa)+ksLine(r-0.58,0.21,aa);
      light=0.8*tail+stone*lava;
      base*=mix(1.0,0.26+0.19*veins,stone);
      alpha=stone+1.9*tail+0.6*ksLine(r-0.6,0.32,aa);
      white=0.36*lava*stone;`,
    Plasma:`
      float line=ksLine(y,0.10,aa);
      float loop=length(vec2((abs(x+0.16)-0.25)*3.65,y*1.62));
      float halo=ksLine(loop-1.0,0.24,aa);
      float wire=ksLine(abs(y)-0.23*abs(sin(x*9.0+time)),0.052,aa)*(1.0-smoothstep(0.26,0.59,x));
      float tip=ksLine(d-(1.0-x)*0.63,0.11,aa)*smoothstep(0.21,0.55,x);
      float blade=step(0.0,x)*step(d,(1.0-x)*0.63)*step((0.58-x)*1.4,d);
      light=0.68*line+halo+tip+0.64*wire;
      alpha=light+blade+0.64*ksLine(loop-1.0,0.66,aa)+0.58*ksLine(y,0.34,aa);
      white=0.58*line+0.35*tip;`,
    Toxic:`
      float r=length(vec2(x*0.9,y));
      float angle=atan(y,x+0.00001);
      float shell=0.46+0.28*pow(max(0.0,cos(angle*10.0)),5.0);
      float edge=1.0-smoothstep(shell-0.07,shell+aa,r);
      float pods=length(vec2((abs(x)-0.19)*1.32,d-0.19));
      float seed=ksLine(pods,0.175,aa)*(0.86+0.14*sin(time+x*8.0));
      float mist=ksLine(y-0.29*ksNoise(x*7.0+time),0.29,aa)*(1.0-u);
      float barb=ksLine(y,0.18*(1.0-x),aa)*step(0.0,x);
      base*=0.36+0.64*ksLine(r-shell,0.26,aa);
      light=seed+0.58*ksLine(r-shell,0.085,aa)+barb+0.35*mist;
      alpha=edge+mist+barb+seed;`,
    Lightning:`
      float v=floor(time*1.1);
      float taper=1.0-smoothstep(0.25,0.85,x);
      float bolt=(0.22*ksNoise(x*8.0+v)+0.13*ksNoise(x*19.0-v))*taper;
      float spark=ksLine(y-bolt,0.10,aa)+taper*ksLine(d-abs(bolt+0.38*ksNoise(x*5.0+v)),0.06,aa);
      float jags=ksLine(d-0.66*(1.0-x)-0.11*taper*ksNoise(x*14.0-v),0.09,aa)*smoothstep(0.08,0.46,x);
      float flare=ksLine(length(vec2(x*2.0,y)),0.64,aa);
      light=spark+jags+flare;
      white=flare+0.28*spark;
      alpha=1.5*light+0.59*ksLine(y-bolt,0.42,aa);`,
    Cryo:`
      float hull=0.49*(1.0-abs(x));
      float facets=fract((x-1.1*d)*2.9);
      float spikes=smoothstep(-0.86,-0.36,x)*(1.0-smoothstep(0.15,0.70,x));
      float cut=hull+0.41*spikes*(1.0-facets);
      float glint=ksLine(fract(u*1.4-time*0.11)-0.5,0.16,aa);
      light=0.22+0.41*facets+0.32*step(0.0,y)+0.62*ksLine(d-cut,0.075,aa);
      alpha=1.0-smoothstep(cut-0.03,cut+aa,d);
      alpha+=0.43*ksLine(d-cut,0.15,aa);
      white=0.64*ksLine(y,0.09,aa)+0.55*glint;`,
    Void:`
      vec2 p=vec2(1.65*x,y);
      float r=length(p);
      float phase=r*5.0-time*0.47;
      float rim=ksLine(r-0.46,0.19,aa);
      float orbit=ksLine(p.y*cos(phase)+p.x*sin(phase),0.22,aa);
      float tendril=ksLine(d-abs(sin(x*8.0+time*0.47))*0.31,0.13,aa);
      float core=1.0-smoothstep(0.29,0.44,r);
      base*=1.0-0.99*core;
      light=(rim+0.68*orbit+0.42*tendril)*(1.0-core);
      alpha=core+light+0.58*ksLine(r-0.53,0.46,aa)+0.46*ksLine(y,0.55,aa);
      white=0.39*rim;`,
    Explosive:`
      float tube=min(1.0,2.4*(1.0-x));
      float fin=step(-0.62,x)*(1.0-smoothstep(-0.61,0.04,x));
      float hull=0.32*tube+0.43*fin;
      float seam=ksLine(abs(x-0.14)-0.42,0.064,aa)+ksLine(x+0.51,0.07,aa);
      float fire=ksLine(y+0.13*ksNoise(time+x*14.0),0.48,aa)*(1.0-smoothstep(-0.75,-0.41,x));
      float vent=ksLine(y,0.18,aa)*step(-0.19,x)*step(x,0.42);
      base*=0.32+0.38*step(0.0,y)+0.66*ksLine(y-0.15,0.12,aa);
      base=mix(base,accent*vec3(1.0,0.34,0.3),smoothstep(0.48,0.67,x));
      light=fire+vent+seam*0.66+smoothstep(0.54,0.94,x)+0.79*ksLine(d-hull,0.064,aa);
      alpha=fire*1.72+smoothstep(-0.67,-0.55,x)*(1.0-smoothstep(hull-0.025,hull+aa,d));
      white=0.53*vent+0.31*fire;`,
    Laser:`
      float blade=(1.0-x)*0.49;
      float arrow=step(-0.27,x)*step(d,blade)*step((0.23-x)*1.35,d);
      float bevel=ksLine(d-blade,0.093,aa)*smoothstep(-0.38,-0.19,x);
      float beam=ksLine(y,0.105,aa);
      float ring=ksLine(length(vec2((x+0.37)*3.9,y*1.63))-1.0,0.18,aa);
      light=0.55*arrow*step(0.0,y)+bevel+beam+ring;
      white=0.56*beam+0.33*ksLine(x-0.64*sin(time),0.17,aa);
      alpha=arrow+bevel+beam+ring+0.48*ksLine(y,0.39,aa);`
  };
  function projectileInk(style,settings){
    const [main,second]=colorsFor('shot',style,settings);
    return `
      float x=ksX, u=x*0.5+0.5;
      float y=ksSide/${ratio('shotSize',100,35,100,settings)},d=abs(y);
      float time=ksAge*36.0*${ratio('shotAnimation',100,0,150,settings)};
      float alpha,light,white=0.0;
      vec3 base=${rgb(main)}, accent=${rgb(second)};
      ${projectiles[style.slice(0,-4)]}
      vec3 ink=mix(base,accent,clamp(light,0.0,1.0));
      ksColor=mix(ink,vec3(1.0),clamp(white+0.35*${ratio('shotGlow',0,0,100,settings)},0.0,1.0))
        *${ratio('shotBrightness',100,20,180,settings)};
      float point=1.0-smoothstep(0.11,0.24,x-0.74+d*0.52);
      ksAlpha=point*clamp(alpha,0.0,1.0)*(1.0-smoothstep(0.8,1.0,d))*smoothstep(-1.0,-0.72,x)
        *(1.0-smoothstep(0.82,1.0,x))*ksLife*smoothstep(0.50,2.0,ksDepth)*(1.0-smoothstep(0.106,0.125,ksAge))
        *step(0.0,ksAge)*${ratio('shotOpacity',100,0,100,settings)};`;
  }
  function tracerPaint(shot,trail,settings,target){
    if(!shot&&!trail)return target+'=vec4(1.0,1.0,1.0,vAlpha);';
    const radius=shot?tracerRadius(settings):'0.032';
    const head=isVfx(shot)?projectileInk(shot,settings):shot?bulletInk(shot,settings):'ksColor=vec3(1.0);ksAlpha=vAlpha;';
    const body=isVfx(trail)?vfxInk(trail,settings):trail?ink(trail,'trail',settings)+trailFalloff(settings):'ksColor=vec3(1.0);ksAlpha=vAlpha;';
    return (isVfx(trail)||isVfx(shot)?'float aa=ksSoftness();float ksRadius='+radius+';':'')+
        'float ksFront=clamp(ksAge*9.0,0.0,1.0);float ksX=(ksT-ksFront)/'+radius+';vec3 ksColor;float ksAlpha;'+
        'if(abs(ksX)<1.0){'+head+'}else{float ksPhase;'+body+'}'+target+'=vec4(ksColor,ksAlpha);';
  }
  const tracerVaryings='varying float ksT; varying float ksAge; varying float ksLife; varying float ksDepth;';
  // 0.44.6 wraps the original fragment body in fxMain(), then invokes it
  // from main(). Declarations at main() are too late for that first body.
  // Match the function before the paint instruction, ignoring comments.
  function specialize(text,anchor,declarations,rewrite){
    const code=text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,part=>' '.repeat(part.length));
    const at=code.search(anchor);
    if(at<0)return null;
    let entry=-1;
    for(const match of code.slice(0,at).matchAll(/\bvoid\s+(?:fxMain|main)\s*\(\s*(?:void\s*)?\)\s*\{/g))entry=match.index;
    if(entry<0)return null;
    return text.slice(0,entry)+'\n'+declarations+'\n'+text.slice(entry,at)+text.slice(at).replace(anchor,rewrite);
  }
  function tracerSources(vs,fs){
    if(!shot&&!trail)return null;
    const tail=/vAlpha\s*=\s*lifeAlpha\s*\*\s*0\.035\s*\*\s*s\s*\*\s*trailFade\s*;/;
    const output=/(\w+)\s*=\s*vec4\(\s*1\.0\s*,\s*1\.0\s*,\s*1\.0\s*,\s*vAlpha\s*\)\s*;/;
    if(!vs.includes('alignXToDir')||!vs.includes('waveOffset')||!tail.test(vs)||!output.test(fs))return null;
    const vfx=isVfx(trail)||isVfx(shot);
    const varyings=tracerVaryings+(vfx?vfxVarying:'');
    let vertex=specialize(vs,tail,varyings+'\n'+bulletProfile(shot),
      '$& ksT=t; ksAge=age; ksLife=lifeAlpha; ksDepth=gl_Position.w;'+
      // Cull expired pool entries before rasterization, even on a long volley.
      (vfx?' if(age<0.0 || lifeAlpha<=0.0)gl_Position=vec4(2.0,2.0,2.0,1.0);':''));
    const frag=specialize(fs,output,varyings+(vfx?vfxHelpers:''),(_,target)=>tracerPaint(shot,trail,prefs,target));
    if(!vertex||!frag)return null;
    const tube=/vec3\s+posThree\s*=\s*\w+\s*;/;
    let across='';
    if(vfx){
      if(!tube.test(vertex))return null;
      // Measure across the original ring in camera space. A fixed world
      // axis would flatten the pattern when viewing the shot from above.
      const view=vertex.match(/gl_Position\s*=\s*\w+\s*\*\s*(\w+)\s*\*\s*vec4\s*\(/)?.[1];
      across='vec2 ksRing=posThree.yz*inversesqrt(max(0.0001,dot(posThree.yz,posThree.yz)));';
      if(view && /alignXToDir\s*\(\s*dir\s*\)/.test(vertex) && /\bstartPos\b/.test(vertex)){
        across+=`
          highp vec3 ksEye=(${view}*vec4(startPos,1.0)).xyz;
          highp vec3 ksAxis=cross(mat3(${view})*dir,ksEye);
          vec3 ksRim=mat3(${view})*(alignXToDir(dir)*vec3(0.0,ksRing));
          highp float ksNorm=dot(ksAxis,ksAxis);
          ksSide=ksNorm>1e-8?dot(ksAxis,ksRim)*inversesqrt(ksNorm):ksRing.x;`;
      }else across+='ksSide=ksRing.x;';
    }
    vertex=vertex.replace(tube,'$& '+across+' posThree.yz*='+tracerWidth(shot,trail,prefs)+';');
    return {vertex,fragment:frag,group:'shot'};
  }
  const holeTones={
    Classic:'0.45+0.55*r', Dark:'0.25+0.28*r', Burn:'0.2+0.8*pow(r,2.4)',
    Neon:'0.25+0.75*band', Energy:'0.4+0.6*abs(cos(r*10.0))',
    Plasma:'0.5+0.5*sin(r*12.0+sin(angle*3.0))', Ice:'0.45+0.55*abs(cos(angle*3.0))',
    Electric:'0.4+0.6*step(0.7,sin(angle*7.0+r*19.0))', Cracked:'0.85-0.65*step(0.7,sin(angle*7.0+sin(r*6.0)))',
    Pixel:'0.5+0.5*fract(floor(local.x*8.0)*0.45+floor(local.y*8.0)*0.71)', Minimal:'1.0'
  };
  const hole=Object.hasOwn(holeTones,prefs.holeStyle)||isVfx(prefs.holeStyle)?prefs.holeStyle:null;
  // Each impact remains one native decal. Keep the edges transparent so that
  // fractured stone, droplets and arcs reveal the underlying wall between them.
  // One broken surface for seasonal decals. Only the chosen material is compiled.
  const fractures=`
      float spoke=a*1.90986+0.068*rock+0.039*sin(19.0*r);
      float facet=ksHash(floor(spoke)+3.0);
      float seam=abs(fract(spoke)-0.5);
      float edge=dist+0.105*(facet-0.5)+0.051*seam;
      float core=1.0-smoothstep(0.31,0.36,edge);
      float shell=1.0-smoothstep(0.61,0.69,edge);
      float split=ksLine(seam-0.50,0.028,0.015)*(1.0-smoothstep(0.66,1.02,r));
      float cuts=ksLine(edge-0.56-0.06*facet,0.018,0.011);
      float bevel=ksLine(edge-0.35,0.04,0.013);
      float cracks=split+cuts;
      float tone=0.36+0.57*facet+0.12*rock;`;
  const impacts={
    Christmas:fractures+`
      ink=mix(ink*tone,vec3(0.068,0.046,0.026),core);
      glowInk=0.94*bevel+0.92*cracks+0.48*shell*step(0.74,facet)*(1.0-core);
      coverage=core+bevel+cracks+shell*(0.2+0.4*facet);`,
    Santa:fractures+`
      ink=mix(ink*tone,ink*0.17,core);
      glowInk=cracks+0.81*bevel+0.48*ksLine(edge-0.5,0.19,0.06);
      coverage=core+shell+cracks+0.48*ksLine(dist-0.54,0.27,0.04);`,
    Easter:fractures+`
      float pieces=shell*(1.0-core)*(1.0-clamp(cracks,0.0,1.0));
      ink=mix(vec3(0.095,0.061,0.045),mix(ink,vec3(1.0,0.86,0.5),step(0.71,facet))*tone,pieces);
      glowInk=pieces*(0.24+0.71*step(facet,0.29))+0.27*bevel;
      coverage=core+shell+cracks+0.72*ksLine(edge-0.73,0.05,0.02)*step(0.8,facet);`,
    Halloween:fractures+`
      ink=mix(vec3(0.062,0.041,0.047)*tone,ink,clamp(cracks*shell+0.90*bevel,0.0,1.0));
      glowInk=step(0.76,facet)*(0.58*bevel+0.5*cracks*shell);
      coverage=core+shell*0.79+cracks+bevel+0.29*ksLine(dist-0.48,0.3,0.06);`,
    Fire:`
      float crust=dist+0.048*ksNoise(a*6.0);
      float cracks=ksLine(sin(a*4.0+crust*2.0+rock*0.39),0.17,0.04);
      float molten=ksLine(crust-0.39,0.135,0.02);
      float drip=ksLine(p.x,0.055,0.012)*step(p.y,0.0)*step(-0.88,p.y);
      float cell=ksLine(sin(13.0*p.x+rock)+cos(16.0*p.y-rock),0.39,0.02);
      glowInk=molten+drip+cracks*0.72+(0.45+cell*0.64)*step(crust,0.4);
      ink*=mix(0.18+rock*0.14,1.0,1.0-smoothstep(0.41,0.58,crust));
      coverage=1.0-smoothstep(0.54,0.78,crust)+cracks+drip;`,
    Plasma:`
      float arc=ksLine(sin(4.0*a+rock*0.52+sin(r*28.0)*0.36),0.14,0.04);
      float rings=ksLine(abs(dist-0.5)-0.115,0.069,0.02);
      glowInk=rings+arc*0.84+ksLine(dist,0.22,0.04);
      coverage=1.45*rings+arc+0.67*ksLine(dist-0.5,0.42,0.02)+0.4*(1.0-smoothstep(0.3,0.64,r));`,
    Toxic:`
      float slime=dist+0.073*sin(a*5.0)+0.044*ksNoise(a*4.0);
      float bubble=ksLine(length(vec2(abs(p.x)-0.19,p.y+0.22))-0.106,0.053,0.021);
      float drops=ksLine(abs(p.x-0.12)-0.14,0.057,0.014)*step(p.y,-0.27)*step(-0.92+p.x*0.6,p.y);
      float fleck=ksLine(length(fract(p*4.8)-0.5),0.235,0.02)*step(0.55,ksHash(floor(p.x*4.8)+floor(p.y*4.8)*7.0));
      ink*=clamp(0.63-p.y+0.37*rock,0.23,1.0);
      glowInk=ksLine(slime-0.47,0.097,0.02)+bubble+0.58*drops+0.7*fleck+0.34*step(0.0,-p.y)*step(slime,0.51);
      coverage=1.0-smoothstep(0.52,0.65,slime)+drops+fleck;`,
    Lightning:`
      float phase=7.0*a+0.52*ksNoise(14.0*r+floor(a*2.0))+rock*0.42;
      float arc=abs(sin(phase));
      float fork=abs(sin(phase+ksNoise(25.0*r)));
      float core=1.0-smoothstep(0.15,0.25,dist);
      ink*=1.0-0.97*core;
      glowInk=(ksLine(arc,0.165,0.02)+0.62*ksLine(fork,0.115,0.02)+ksLine(dist-0.235,0.07,0.03))*(1.0-core);
      coverage=core+1.6*glowInk+0.57*ksLine(arc,0.57,0.04)+0.63*ksLine(dist-0.22,0.19,0.02);`,
    Cryo:`
      float blade=abs(fract(a*3.18310)-0.5);
      float tip=0.84-0.78*blade+0.13*sin(10.0*a);
      float hull=1.0-smoothstep(tip-0.04,tip+0.012,r);
      glowInk=0.4*step(0.5,fract(a*3.18310))+ksLine(r-tip,0.09,0.02)+ksLine(dist-0.44,0.084,0.02);
      glowInk+=0.41*ksLine(sin(6.0*a+rock*0.3),0.22,0.04);
      ink*=0.4+0.67*r+0.12*rock;
      glowInk=mix(glowInk,0.26+0.52*ksLine(dist-0.34,0.16,0.02),1.0-smoothstep(0.2,0.46,dist));
      coverage=0.86*hull+0.33*ksLine(r-0.6,0.45,0.03)+0.11*rock;`,
    Void:`
      float phase=a*3.0-12.0*r+0.29*rock;
      float whorl=ksLine(sin(phase),0.63,0.03);
      float core=1.0-smoothstep(0.23,0.31,r);
      ink*=1.0-0.99*core;
      glowInk=(0.73*whorl+0.36*ksLine(sin(phase*3.0+0.6),0.55,0.02))*(1.0-core)*(1.0-r);
      glowInk+=ksLine(dist-0.33,0.09,0.02);
      coverage=core+glowInk+0.59*whorl+0.81*ksLine(dist-0.3,0.39,0.02);`,
    Explosive:`
      float crater=dist+0.055*ksNoise(6.0*a);
      float crack=ksLine(sin(a*6.0+rock*0.56+sin(r*17.0)*0.29),0.22,0.04);
      float rim=ksLine(crater-0.46,0.31,0.035);
      ink*=max(0.065,(rim+0.24+rock*0.45)*(1.0-crack)*smoothstep(0.24,0.38,crater));
      glowInk=0.17*rim+0.67*step(0.76,rock)*step(0.35,r);
      coverage=1.0-smoothstep(0.5,0.78,crater)+crack+glowInk;`,
    Laser:`
      float core=1.0-smoothstep(0.16,0.23,r);
      float ring=ksLine(r-0.225,0.057,0.01);
      float cracks=ksLine(sin(a*6.0+0.22*rock),0.054,0.02);
      glowInk=ring+0.18*cracks;
      ink*=1.0-0.99*core;
      coverage=core+ring+0.94*ksLine(r-0.24,0.41,0.015)+0.49*cracks;`
  };
  function impactInk(style,settings){
    const [main,second]=colorsFor('hole',style,settings);
    return `
      vec2 p=local;
      float a=angle;
      float rock=0.65*ksNoise(p.x*17.0+ksNoise(12.0*p.y)*2.0)+0.35*ksNoise(37.0*p.y+7.0*p.x);
      float dist=r+0.036*rock;
      vec3 ink=${rgb(main)};
      float coverage,glowInk;
      ${impacts[style.slice(0,-4)]}
      vec3 paintVfx=mix(ink,${rgb(second)},clamp(glowInk,0.0,1.0));`;
  }
  function holeInk(style,rgba,settings=prefs){
    const ink=rgb(settings.holeColor,'#ed803c'), size=ratio('holeSize',90,25,100,settings);
    const alpha=ratio('holeOpacity',100,0,100,settings),glow=ratio('holeGlow',0,0,100,settings),edge=ratio('holeOutline',0,0,100,settings);
    const textures={Grain:'0.75+0.25*fract(sin(dot(floor(local*24.0),vec2(12.9898,78.233)))*4375.5)',
      Grid:'0.7+0.3*step(0.45,fract((local.x+local.y)*9.0))',Rings:'0.7+0.3*cos(18.0*r)'};
    const grain=Object.hasOwn(textures,settings.holeTexture)?textures[settings.holeTexture]:'1.0';
    return 'vec2 local=ksHoleUV*2.0/'+size+';float r='+ (style==='Pixel'?'max(abs(local.x),abs(local.y))':'length(local)')+'; if(r>1.0)discard;'+
      'float angle=atan(local.y,local.x+0.00001);float band=1.0-smoothstep(0.0,0.2,abs(r-0.75));'+
      (isVfx(style)?impactInk(style,settings)+rgba+'.a*=clamp(coverage,0.0,1.0);'+rgba+'.rgb=mix(paintVfx*('+grain+'),vec3(1.0),'+glow+'*0.52);':
        rgba+'.rgb=mix('+ink+'*('+holeTones[style]+')*('+grain+'),vec3(1.0),band*'+glow+'*0.7);')+
      rgba+'.rgb*=1.0-smoothstep(0.73,0.94,r)*'+edge+';'+rgba+'.a*='+alpha+'*(1.0-smoothstep(0.9,1.0,r));';
  }
  // The bullet-hole pool uses an untextured, unlit instance material.
  // PBR skins and textured props share the same opacity and geometry code.
  // Exclude them before compiling or waiting on the driver's link status.
  function otherMaterial(fs){
    if(/^\s*#define\s+(?:REFLECTIVITY|CLEARCOAT|TRANSMISSION|STANDARD|PHYSICAL)\b/m.test(fs) ||
       /\buniform\s+float\s+(?:roughness|metalness)\s*;/.test(fs))return true;
    // Kirka renames USE_MAP between builds. A dormant sampler declaration
    // also appears in the plain shader, so check its actual feature switch.
    const map=fs.match(/#ifdef\s+(\w+)\s+uniform\s+sampler2D\s+map\s*;/);
    return !!map && new RegExp('^\\s*#define\\s+'+map[1]+'\\b','m').test(fs);
  }
  function holeSources(vs,fs){
    if(!hole || fs.includes('uArmFaceShade'))return null;
    const instance=vs.match(/#ifdef\s+(\w+)\s+attribute\s+mat4\s+\w+;/);
    if(!instance || !vs.split('\n').some(line=>line.trim()==='#define '+instance[1]))return null;
    const geom=/vec3\s+transformed\s*=\s*vec3\(\s*(\w+)\s*\)\s*;/;
    const diffuse=/vec4\s+(\w+)\s*=\s*vec4\(\s*(\w+)\s*,\s*opacity\s*\)\s*;/;
    if(!geom.test(vs) || !diffuse.test(fs) || otherMaterial(fs))return null;
    const vertex=specialize(vs,geom,'varying vec2 ksHoleUV;',
      '$& ksHoleUV=$1.xy;');
    const fragment=specialize(fs,diffuse,'uniform float ksHolePass; varying vec2 ksHoleUV;'+(isVfx(hole)?shapeHelpers:''),(original,rgba,base)=>{
      return original+' if(ksHolePass>0.5 && max(max('+base+'.r,'+base+'.g),'+base+'.b)<0.005 && abs(opacity-0.7)<0.005){'+
        holeInk(hole,rgba)+'}';
    });
    return vertex&&fragment?{vertex,fragment,group:'hole'}:null;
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
  // The head and trail share one material and one mesh. For the settings
  // sample, use a fixed camera looking along a shot into depth.
  function tracerMesh(){
    const coords=[];
    const segments=160,sides=8;
    const ring=(segment,side)=>[segment/segments,Math.cos(side*2*Math.PI/sides),Math.sin(side*2*Math.PI/sides)];
    for(let i=0;i<segments;i++){
      for(let j=0;j<sides;j++){
        coords.push(...ring(i,j),...ring(i+1,j),...ring(i,j+1),
          ...ring(i,j+1),...ring(i+1,j),...ring(i+1,j+1));
      }
    }
    return new Float32Array(coords);
  }
  const previews=new Map();
  let previewGL,previewQuad,previewTube,previewVertices;
  function preview(canvas,group,settings,age){
    if(!['shot','trail','hole'].includes(group))return false;
    const impact=group==='hole';
    const style=settings.holeStyle;
    const {shot,trail}=tracerStyles(settings);
    const closeup=group==='shot'&&isVfx(shot);
    const vfx=isVfx(trail)||isVfx(shot);
    const varyings=tracerVaryings+(vfx?vfxVarying:'');
    const values=[];
    let vertex,fragment;
    previewValues=values;
    try{
    vertex=impact?`attribute vec3 p; varying vec2 uv;
      void main(){uv=p.xy*0.5+0.5;gl_Position=vec4(p.xy,0.0,1.0);}`:closeup?
      `attribute vec3 p; uniform float age; varying float vAlpha;
      ${varyings}
      void main(){
        gl_Position=vec4(p.xy,0.0,1.0);
        ksAge=age; ksLife=clamp(1.0-age/0.65,0.0,1.0); ksDepth=4.0;
        ksT=clamp(age*9.0,0.0,1.0)+0.067*(p.x+0.06*p.y);
        ksSide=1.48*(p.y-0.44*p.x);
        vAlpha=0.0;
      }`:
      `attribute vec3 p;
      uniform float age;
      uniform float aspect;
      uniform float magnification;
      varying float vAlpha;
      ${varyings}
      ${bulletProfile(shot)}
      void main(){
        float t=p.x;
        vec2 crossSection=p.yz*0.05*${tracerWidth(shot,trail,settings)};
        crossSection*=vec2(0.55+age*2.0,0.55+age);
        float bend=smoothstep(0.10,0.30,age)*sin(t*20.0)*age*0.065;
        float range=mix(1.15,5.8,t);
        vec2 path=mix(vec2(-0.88,-0.36),vec2(0.82,0.28),t);
        vec2 screen=path*range+vec2(bend)*3.2+vec2(crossSection.y/aspect,crossSection.x)*magnification;
        ${vfx?`
          ksSide=p.y;
          float width=0.28*range*(1.16-0.42*t);
          screen=path*range+vec2(bend)*3.2+
            vec2(-0.15/aspect,1.0)*p.y*width*${tracerWidth(shot,trail,settings)};
        `:''}
        gl_Position=vec4(screen,0.0,range);
        ksT=t;
        ksAge=age;
        ksDepth=range;
        ksLife=clamp(1.0-age/0.65,0.0,1.0);
        float silhouette=(abs(p.y)*0.05+0.05)/0.1;
        vAlpha=ksLife*0.035*silhouette*smoothstep(0.0,0.2,t)*(1.0-smoothstep(0.8,1.0,t));
      }`;
    fragment=impact?`precision highp float; varying vec2 uv;
      ${isVfx(style)?shapeHelpers:''}
      void main(){
        vec4 paint=vec4(0.0,0.0,0.0,0.7);
        vec2 ksHoleUV=(uv-0.5)*1.24;
        if(max(abs(ksHoleUV.x),abs(ksHoleUV.y))>0.5)discard;
        ${Object.hasOwn(holeTones,style)||isVfx(style)?holeInk(style,'paint',settings):''}
        gl_FragColor=paint;
      }`:`precision highp float;
      varying float vAlpha;
      ${varyings}
      ${vfx?vfxHelpers:''}
      void main(){${tracerPaint(shot,closeup?null:trail,settings,'gl_FragColor')}}`;
    }finally{previewValues=null;}
    const uniforms=values.map((v,i)=>'uniform highp '+(Array.isArray(v)?'vec3':'float')+' ksParam'+i+';').join('\n')+'\n';
    vertex=uniforms+vertex;fragment=uniforms+fragment;
    const signature=vertex+fragment;
    if(!previewGL||previewGL.isContextLost()){
      const surface=workerMode?new OffscreenCanvas(canvas.width,canvas.height):document.createElement('canvas');
      previewGL=surface.getContext('webgl',{antialias:true,premultipliedAlpha:true});
      previews.clear();
      if(!previewGL)return false;
      function upload(vertices){
        const buffer=previewGL.createBuffer();
        previewGL.bindBuffer(previewGL.ARRAY_BUFFER,buffer);
        previewGL.bufferData(previewGL.ARRAY_BUFFER,vertices,previewGL.STATIC_DRAW);
        return buffer;
      }
      previewQuad=upload(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]));
      const tube=tracerMesh();
      previewTube=upload(tube);
      previewVertices=tube.length/3;
      previewGL.blendFuncSeparate(previewGL.SRC_ALPHA,previewGL.ONE_MINUS_SRC_ALPHA,
        previewGL.ONE,previewGL.ONE_MINUS_SRC_ALPHA);
    }
    const gl=previewGL;
    let entry=previews.get(signature);
    if(!entry){
      const program=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,src);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return false;}
      const uniform=name=>gl.getUniformLocation(program,name);
      entry={program,position:gl.getAttribLocation(program,'p'),age:uniform('age'),
        aspect:uniform('aspect'),zoom:uniform('magnification'),params:values.map((_,i)=>uniform('ksParam'+i))};
      if(previews.size>=10){
        const oldest=previews.keys().next().value;
        gl.deleteProgram(previews.get(oldest).program);previews.delete(oldest);
      }
    }else previews.delete(signature);
    previews.set(signature,entry);
    gl.useProgram(entry.program);
    gl.bindBuffer(gl.ARRAY_BUFFER,impact||closeup?previewQuad:previewTube);
    gl.enableVertexAttribArray(entry.position);gl.vertexAttribPointer(entry.position,3,gl.FLOAT,false,0,0);
    for(let i=0;i<values.length;i++){
      const v=values[i];
      if(Array.isArray(v))gl.uniform3f(entry.params[i],v[0],v[1],v[2]);
      else gl.uniform1f(entry.params[i],Number(v));
    }
    if(gl.canvas.width!==canvas.width||gl.canvas.height!==canvas.height){
      gl.canvas.width=canvas.width;gl.canvas.height=canvas.height;
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(entry.age,age);
    gl.uniform1f(entry.aspect,canvas.width/canvas.height);
    gl.uniform1f(entry.zoom,canvas.width<200?32:15);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES,0,impact||closeup?3:previewVertices);
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(gl.canvas,0,0);
    return true;
  }
  if(workerMode){
    const target=new OffscreenCanvas(1,1);
    self.onmessage=({data:{group,settings,age,width,height}})=>{
      if(target.width!==width||target.height!==height){target.width=width;target.height=height;}
      if(!preview(target,group,settings,age)){self.postMessage(null);return;}
      const frame=target.transferToImageBitmap();
      self.postMessage(frame,[frame]);
    };
    return;
  }
  // Serialize only the bundled renderer. The worker has no game hooks,
  // account data or DOM, and receives only the current material parameters.
  preview.startWorker=()=>{
    if(!window.Worker||!window.OffscreenCanvas||!OffscreenCanvas.prototype.transferToImageBitmap)return null;
    const url=URL.createObjectURL(new Blob(['(',combatGraphics.toString(),')(true)'],{type:'text/javascript'}));
    try{return new Worker(url,{name:'KS effect preview'});}finally{URL.revokeObjectURL(url);}
  };
  if(!enabled || (!shot&&!trail&&!hole&&!damageMotion))return;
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
