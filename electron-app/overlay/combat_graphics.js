// Customize the game's existing render materials at creation time.
(() => {
  'use strict';
  if (!['kirka.io','www.kirka.io'].includes(location.hostname) || location.protocol !== 'https:' || window.__KS_EFFECT_PREVIEW__) return;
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
      settings.shotStyle=bulletNames.includes(previous)?previous:
        replaced?replacedBullets[previous]:'Game';
    }
  }
  Object.defineProperty(window,'__KS_PROJECTILE_STYLES__',{value:Object.freeze({bulletNames,migrateBullet})});
  let prefs;
  try { prefs=JSON.parse(localStorage.getItem('ksclient.settings.alpha')) || {}; } catch { return; }
  migrateBullet(prefs);
  const rendering = {shotReady:false,damageReady:false,damageMotionReady:false};
  const groups = {
    hole:['holeStyle','holeColor','holeTexture','holeSize','holeOpacity','holeOutline','holeGlow'],
    shot:['shotStyle','shotColor','shotSecondColor','shotBrightness','shotGlow','shotOpacity','shotAnimation','shotSize'],
    trail:['trailStyle','trailColor','trailSecondColor','trailGradient','trailWidth','trailLength','trailOpacity','trailGlow','trailFade','trailAnimation'],damage:['damageStyle','damageFont','damageSize','damageColor','damageWeight','damageOutlineColor','damageOutlineWidth','damageShadow','damageGlow','damageOpacity','damageSecondColor','damageMotion']
  };
  const enabled=prefs.customVisualsEnabled!==false;
  Object.defineProperty(window,'__KS_EFFECT_PREVIEW__',{value:preview});
  if(enabled)Object.defineProperty(window,'__KS_COMBAT_GRAPHICS__',{value:Object.freeze({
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
  const trail=Object.hasOwn(patterns,trailName)?trailName:null;
  function number(key,initial,min,max,settings=prefs){
    const value=Number(settings[key]??initial);
    return Math.max(min,Math.min(max,Number.isFinite(value)?value:initial));
  }
  const ratio=(key,initial,min=0,max=100,settings=prefs)=>(number(key,initial,min,max,settings)/100).toFixed(3);
  function rgb(value,fallback){
    const c=hex(value,fallback);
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
  const tracerRadius=settings=>(number('shotSize',100,35,100,settings)*0.00032).toFixed(5);
  // The head profile and material describe both the match tracer and the
  // enlarged, lit model in Settings. Trail materials have their own controls.
  const bulletModels={
    Game:{sides:12,length:.90,profile:'sqrt(max(0.0,1.0-x*x))'},
    Pixel:{sides:4,length:.88,profile:'(u<0.24?0.68:u<0.75?0.94:0.60)'},
    Rainbow:{sides:16,length:1.04,profile:'pow(max(0.0,1.0-x*x),0.50)'},
    Energy:{sides:6,length:1.12,profile:'0.08+0.92*(1.0-abs(x))'},
    Neon:{sides:16,length:1.03,profile:'(0.64+0.30*smoothstep(0.60,0.70,u))*sqrt(max(0.0,1.0-x*x))'},
    Laser:{sides:12,length:1.30,profile:'0.30*smoothstep(0.0,0.10,min(u,1.0-u))'},
    Fire:{sides:12,length:1.16,profile:'pow(max(0.0,1.0-x*x),0.55)*(0.28+0.82*u+0.10*sin(u*26.0))'}
  };
  function bulletProfile(style){
    return 'float ksBulletWidth(float x){float u=x*0.5+0.5;return '+bulletModels[style||'Game'].profile+';}';
  }
  function bulletInk(style,settings=prefs){
    const primary=rgb(settings.shotColor,'#ffffff');
    const secondary=rgb(settings.shotSecondColor,'#ff8b38');
    const hue={
      Pixel:'mix(ksPrimary,ksSecondary,step(0.5,fract(ksU*5.0))) * (0.66 + 0.34*step(0.40,fract(ksU*9.0)))',
      Rainbow:'mix(vec3(0.59)+0.41*cos(6.28318*(vec3(0.00,0.667,0.333)+ksU*0.85+ksPhase*1.1)),mix(ksPrimary,ksSecondary,ksU),0.13)',
      Energy:'mix(mix(ksSecondary,vec3(0.12,0.58,1.0),0.72),ksPrimary,0.78*pow(max(0.0,1.0-abs(ksX)),2.5))',
      Neon:'mix(mix(ksSecondary,vec3(0.05,1.0,0.85),0.62),ksPrimary,0.13+0.72*pow(abs(cos(ksU*11.0)),9.0))',
      Laser:'mix(mix(ksPrimary,ksSecondary,0.22),vec3(1.0),0.14+0.22*smoothstep(0.62,1.0,ksU))',
      Fire:'mix(mix(vec3(0.88,0.11,0.018),ksSecondary,0.33),mix(vec3(1.0,0.71,0.12),ksPrimary,0.25),clamp(ksU*1.16+0.22*sin(ksU*24.0-ksPhase*47.0),0.0,1.0))'
    };
    const brightness=ratio('shotBrightness',100,20,180,settings);
    const glow=ratio('shotGlow',0,0,100,settings);
    const opacity=ratio('shotOpacity',100,0,100,settings);
    const speed=ratio('shotAnimation',100,0,150,settings);
    return `float ksU=clamp(ksX*0.5+0.5,0.0,1.0);
      float ksPhase=ksAge*${speed};
      vec3 ksPrimary=${primary},ksSecondary=${secondary};
      ksColor=mix((${hue[style]})*${brightness},vec3(1.0),${glow}*0.32);
      ksAlpha=min(ksLife*0.52,max(0.0,vAlpha)*14.0)*smoothstep(0.50,2.0,ksDepth)*${opacity};`;
  }
  function trailFalloff(settings=prefs){
    const length=ratio('trailLength',100,10,100,settings);
    const fade=ratio('trailFade',15,0,100,settings);
    return 'float lag=ksFront-ksT; ksAlpha*=step(0.0,lag)*step(lag,'+length+')*(1.0-clamp(lag/'+length+',0.0,1.0)*'+fade+');';
  }
  function tracerStyles(settings){
    const shot=patternName(settings.shotStyle), trail=patternName(settings.trailStyle);
    return {
      shot:shot!=='Game'&&bulletNames.includes(shot)?shot:null,
      trail:Object.hasOwn(patterns,trail)?trail:null
    };
  }
  function tracerWidth(shot,trail,settings){
    const scale=trail?(number('trailWidth',100,25,100,settings)*0.0012).toFixed(4):'1.0';
    const headScale=shot?(number('shotSize',100,35,100,settings)*0.002).toFixed(4):'1.0';
    const radius=shot?tracerRadius(settings):'0.032';
    const delta='(t-clamp(age*9.0,0.0,1.0))';
    const head=shot?headScale+'*ksBulletWidth(clamp('+delta+'/'+radius+',-1.0,1.0))':headScale;
    return 'mix('+scale+','+head+',1.0-smoothstep('+(shot?radius+'*0.78':'0.01')+','+radius+',abs('+delta+')))';
  }
  function tracerPaint(shot,trail,settings,target){
    if(!shot&&!trail)return target+'=vec4(1.0,1.0,1.0,vAlpha);';
    const radius=shot?tracerRadius(settings):'0.032';
    const head=shot?bulletInk(shot,settings):'ksColor=vec3(1.0);ksAlpha=vAlpha;';
    const body=trail?ink(trail,'trail',settings)+trailFalloff(settings):'ksColor=vec3(1.0);ksAlpha=vAlpha;';
    return 'float ksFront=clamp(ksAge*9.0,0.0,1.0);float ksX=(ksT-ksFront)/'+radius+';vec3 ksColor;float ksAlpha;'+
        'if(abs(ksX)<1.0){'+head+'}else{float ksPhase;'+body+'}'+target+'=vec4(ksColor,ksAlpha);';
  }
  const tracerVaryings='varying float ksT; varying float ksAge; varying float ksLife; varying float ksDepth;';
  function tracerSources(vs,fs){
    if(!shot&&!trail)return null;
    const tail=/vAlpha\s*=\s*lifeAlpha\s*\*\s*0\.035\s*\*\s*s\s*\*\s*trailFade\s*;/;
    const output=/(\w+)\s*=\s*vec4\(\s*1\.0\s*,\s*1\.0\s*,\s*1\.0\s*,\s*vAlpha\s*\)\s*;/;
    if(!vs.includes('alignXToDir')||!vs.includes('waveOffset')||!tail.test(vs)||!output.test(fs))return null;
    const main=/void\s+main\s*\(\s*\)/;
    if(!main.test(vs)||!main.test(fs))return null;
    const prefix=tracerVaryings+'\nvoid main()';
    let vertex=vs.replace(main,tracerVaryings+'\n'+bulletProfile(shot)+'\nvoid main()').replace(tail,'$& ksT=t; ksAge=age; ksLife=lifeAlpha; ksDepth=gl_Position.w;');
    vertex=vertex.replace(/(vec3\s+posThree\s*=\s*\w+\s*;)/,
      '$1 posThree.yz*='+tracerWidth(shot,trail,prefs)+';');
    const frag=fs.replace(main,prefix).replace(output,(_,target)=>tracerPaint(shot,trail,prefs,target));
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
  function holeInk(style,rgba,settings=prefs){
    const ink=rgb(settings.holeColor,'#ed803c'), size=ratio('holeSize',90,25,100,settings);
    const alpha=ratio('holeOpacity',100,0,100,settings),glow=ratio('holeGlow',0,0,100,settings),edge=ratio('holeOutline',0,0,100,settings);
    const textures={Grain:'0.75+0.25*fract(sin(dot(floor(local*24.0),vec2(12.9898,78.233)))*4375.5)',
      Grid:'0.7+0.3*step(0.45,fract((local.x+local.y)*9.0))',Rings:'0.7+0.3*cos(18.0*r)'};
    const grain=Object.hasOwn(textures,settings.holeTexture)?textures[settings.holeTexture]:'1.0';
    return 'vec2 local=ksHoleUV*2.0/'+size+';float r='+ (style==='Pixel'?'max(abs(local.x),abs(local.y))':'length(local)')+'; if(r>1.0)discard;'+
      'float angle=atan(local.y,local.x+0.00001);float band=1.0-smoothstep(0.0,0.2,abs(r-0.75));'+rgba+'.rgb=mix('+ink+'*('+holeTones[style]+')*('+grain+'),vec3(1.0),band*'+glow+'*0.7);'+
      rgba+'.rgb*=1.0-smoothstep(0.73,0.94,r)*'+edge+';'+rgba+'.a*='+alpha+'*(1.0-smoothstep(0.9,1.0,r));';
  }
  function holeSources(vs,fs){
    if(!hole || fs.includes('uArmFaceShade'))return null;
    const instance=vs.match(/#ifdef\s+(\w+)\s+attribute\s+mat4\s+\w+;/);
    if(!instance || !vs.split('\n').some(line=>line.trim()==='#define '+instance[1]))return null;
    const geom=vs.match(/vec3\s+transformed\s*=\s*vec3\(\s*(\w+)\s*\)\s*;/);
    const diffuse=/vec4\s+(\w+)\s*=\s*vec4\(\s*(\w+)\s*,\s*opacity\s*\)\s*;/;
    const main=/void\s+main\s*\(\s*\)/;
    if(!geom || !diffuse.test(fs) || !main.test(fs)||!main.test(vs))return null;
    const vertex=vs.replace(main,'varying vec2 ksHoleUV;\nvoid main()').replace(geom[0],geom[0]+' ksHoleUV='+geom[1]+'.xy;');
    const fragment=fs.replace(main,'uniform float ksHolePass; varying vec2 ksHoleUV;\nvoid main()').replace(diffuse,(original,rgba,base)=>{
      return original+' if(ksHolePass>0.5 && max(max('+base+'.r,'+base+'.g),'+base+'.b)<0.005 && abs(opacity-0.7)<0.005){'+
        holeInk(hole,rgba)+'}';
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
  // The head and trail share one material and one mesh. For the settings
  // sample, use a fixed camera looking along a shot into depth.
  function tracerMesh(sides,ends=false){
    const coords=[];
    const segments=160;
    const ring=(segment,side)=>[segment/segments,Math.cos(side*2*Math.PI/sides),Math.sin(side*2*Math.PI/sides)];
    for(let i=0;i<segments;i++){
      for(let j=0;j<sides;j++){
        coords.push(...ring(i,j),...ring(i+1,j),...ring(i,j+1),
          ...ring(i,j+1),...ring(i+1,j),...ring(i+1,j+1));
      }
    }
    if(ends){
      for(let j=0;j<sides;j++){
        coords.push(0,0,0,...ring(0,j),...ring(0,j+1),
          1,0,0,...ring(segments,j+1),...ring(segments,j));
      }
    }
    return new Float32Array(coords);
  }
  const turnBullet='vec3 turn(vec3 point){return mat3(0.82,0.25,-0.52,-0.29,0.96,0.0,0.50,0.15,0.85)*point;}';
  function bulletPreviewSources(style,settings){
    const size=ratio('shotSize',100,35,100,settings);
    const vertex=`attribute vec3 p;
      uniform float aspect;
      varying float axis,lighting;
      ${turnBullet}
      ${bulletProfile(style)}
      void main(){
        axis=2.0*p.x-1.0;
        vec3 shape=vec3(axis*${bulletModels[style].length.toFixed(2)},p.yz*0.50*ksBulletWidth(axis))*${size};
        vec3 world=turn(shape);
        vec3 normal=length(p.yz)<0.001?vec3(sign(axis),0.0,0.0):normalize(vec3(axis*0.45,p.yz));
        lighting=0.40+0.60*max(0.0,dot(turn(normal),vec3(-0.15,0.65,-0.74)));
        gl_Position=vec4(world.x*3.4/aspect,world.y*3.4,world.z*0.9,2.4+world.z);
      }`;
    const fragment=`precision highp float;
      varying float axis,lighting;
      void main(){
        float ksX=axis,ksAge=0.081,ksLife=1.0,ksDepth=2.4,vAlpha=0.074,ksAlpha=0.92;
        vec3 ksColor=vec3(0.90,0.94,1.0);
        ${style==='Game'?'':bulletInk(style,settings)+'ksAlpha=min(1.0,ksAlpha*1.72);'}
        gl_FragColor=vec4(ksColor*lighting,ksAlpha);
      }`;
    return {vertex,fragment};
  }
  let previewGL,previewProgram,previewSource,previewQuad,previewTube,previewVertices;
  const bulletMeshes=new Map();
  function preview(canvas,group,settings,age){
    if(!['shot','trail','hole'].includes(group))return false;
    const impact=group==='hole';
    const single=group==='shot';
    const style=settings.holeStyle;
    const {shot,trail}=tracerStyles(settings);
    const bullet=shot||'Game';
    const model=single?bulletPreviewSources(bullet,settings):null;
    const vertex=model?.vertex??(impact?`attribute vec3 p; varying vec2 uv;
      void main(){uv=p.xy*0.5+0.5;gl_Position=vec4(p.xy,0.0,1.0);}`:
      `attribute vec3 p;
      uniform float age;
      uniform float aspect;
      uniform float magnification;
      varying float vAlpha;
      ${tracerVaryings}
      ${bulletProfile(shot)}
      void main(){
        float t=p.x;
        vec2 crossSection=p.yz*0.05*${tracerWidth(shot,trail,settings)};
        crossSection*=vec2(0.55+age*2.0,0.55+age);
        float bend=smoothstep(0.10,0.30,age)*sin(t*20.0)*age*0.065;
        float range=mix(1.15,5.8,t);
        vec2 path=mix(vec2(-0.88,-0.36),vec2(0.82,0.28),t);
        vec2 screen=path*range+vec2(bend)*3.2+vec2(crossSection.y/aspect,crossSection.x)*magnification;
        gl_Position=vec4(screen,0.0,range);
        ksT=t;
        ksAge=age;
        ksDepth=range;
        ksLife=clamp(1.0-age/0.65,0.0,1.0);
        float silhouette=(abs(p.y)*0.05+0.05)/0.1;
        vAlpha=ksLife*0.035*silhouette*smoothstep(0.0,0.2,t)*(1.0-smoothstep(0.8,1.0,t));
      }`);
    const fragment=model?.fragment??(impact?`precision highp float; varying vec2 uv;
      void main(){
        vec4 paint=vec4(0.0,0.0,0.0,0.7);
        vec2 ksHoleUV=(uv-0.5)*1.24;
        if(max(abs(ksHoleUV.x),abs(ksHoleUV.y))>0.5)discard;
        ${Object.hasOwn(holeTones,style)?holeInk(style,'paint',settings):''}
        gl_FragColor=paint;
      }`:`precision highp float;
      varying float vAlpha;
      ${tracerVaryings}
      void main(){${tracerPaint(shot,trail,settings,'gl_FragColor')}}`);
    const signature=vertex+fragment;
    if(!previewGL||previewGL.isContextLost()){
      const surface=document.createElement('canvas');
      previewGL=surface.getContext('webgl',{antialias:true,premultipliedAlpha:true});
      previewProgram=previewSource=null;
      bulletMeshes.clear();
      if(!previewGL)return false;
      function upload(vertices){
        const buffer=previewGL.createBuffer();
        previewGL.bindBuffer(previewGL.ARRAY_BUFFER,buffer);
        previewGL.bufferData(previewGL.ARRAY_BUFFER,vertices,previewGL.STATIC_DRAW);
        return buffer;
      }
      previewQuad=upload(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]));
      const tube=tracerMesh(8);
      previewTube=upload(tube);
      previewVertices=tube.length/3;
      previewGL.blendFuncSeparate(previewGL.SRC_ALPHA,previewGL.ONE_MINUS_SRC_ALPHA,
        previewGL.ONE,previewGL.ONE_MINUS_SRC_ALPHA);
    }
    const gl=previewGL;
    if(signature!==previewSource){
      const program=gl.createProgram();
      for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,src);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return false;}
      if(previewProgram)gl.deleteProgram(previewProgram);
      previewProgram=program;previewSource=signature;
      gl.useProgram(program);
      const position=gl.getAttribLocation(program,'p');
      if(single){
        const sides=bulletModels[bullet].sides;
        if(!bulletMeshes.has(sides)){
          const vertices=tracerMesh(sides,true),buffer=gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
          gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
          bulletMeshes.set(sides,{buffer,count:vertices.length/3});
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,bulletMeshes.get(sides).buffer);
      }else gl.bindBuffer(gl.ARRAY_BUFFER,impact?previewQuad:previewTube);
      gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,3,gl.FLOAT,false,0,0);
    }
    if(gl.canvas.width!==canvas.width||gl.canvas.height!==canvas.height){
      gl.canvas.width=canvas.width;gl.canvas.height=canvas.height;
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(gl.getUniformLocation(previewProgram,'age'),age);
    gl.uniform1f(gl.getUniformLocation(previewProgram,'aspect'),canvas.width/canvas.height);
    gl.uniform1f(gl.getUniformLocation(previewProgram,'magnification'),canvas.width<200?32:15);
    gl.enable(gl.BLEND);
    if(single)gl.enable(gl.DEPTH_TEST);
    else gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES,0,single?bulletMeshes.get(bulletModels[bullet].sides).count:impact?3:previewVertices);
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(gl.canvas,0,0);
    return true;
  }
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
