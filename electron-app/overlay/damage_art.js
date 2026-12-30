// Local artwork for native damage digits and the Settings preview.
(() => {
  'use strict';
  if (window.__KS_DAMAGE_ART__) return;
  const outlines = window.__KS_DAMAGE_DIGITS__ || {};
  delete window.__KS_DAMAGE_DIGITS__;
  const system = new Set(['Arial','Impact','Consolas','Georgia']);
  const bitmaps = [
    [14,17,19,21,25,17,14], [4,12,4,4,4,4,14], [14,17,1,2,4,8,31],
    [30,1,1,14,1,1,30], [2,6,10,18,31,2,2], [31,16,16,30,1,1,30],
    [14,16,16,30,17,17,14], [31,1,2,4,8,8,8], [14,17,17,14,17,17,14], [14,17,17,15,1,1,14]
  ];
  const paths = new Map();
  const bounded = (value,min,max,base) => Number.isFinite(Number(value)) ? Math.max(min,Math.min(max,Number(value))) : base;
  const color = (value,base) => /^#[0-9a-f]{6}$/i.test(value) ? value : base;
  function glyph(font, weight, digit) {
    const key=font+'-'+weight+'-'+digit;
    if(paths.has(key))return paths.get(key);
    let shape;
    if(font==='Pixel'||font==='Arcade'){
      const path=new Path2D();
      bitmaps[digit].forEach((row,y)=>{
        for(let x=0;x<5;x++)if(row & (16>>x)){
          const side=font==='Arcade'?.83:1;
          path.rect(x,6-y,side+(weight===700?.12:0),side);
        }
      });
      shape={path,width:5,height:7};
    } else {
      const face=Object.hasOwn(outlines,font) && outlines[font][weight];
      if(!face)return null;
      const [width,d]=face.digits[digit];
      shape={path:new Path2D(d),width,height:face.height};
    }
    paths.set(key,shape);return shape;
  }
  // The game reuses each digit from a texture atlas. Bake the ornament
  // inside that cell once, leaving room for the neighboring digits.
  function ornament(ctx,kind,x,y,size,seed,a,b){
    ctx.save();ctx.translate(x,y);
    const scale=Math.min(1.02,size/166);ctx.scale(scale,scale);
    ctx.lineJoin='round';ctx.lineCap='round';
    const ink=(d,col,w=0)=>{
      const p=new Path2D(d);
      if(w){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke(p);}
      else{ctx.fillStyle=col;ctx.fill(p);}
    };
    const aura=ctx.createRadialGradient(0,0,18,0,0,94);
    aura.addColorStop(0,a+'a0');aura.addColorStop(1,a+'00');
    ctx.scale(.68,1.15);ctx.fillStyle=aura;ctx.fillRect(-94,-94,188,188);ctx.scale(1/.68,1/1.15);
    ctx.shadowColor=a;ctx.shadowBlur=6;
    if(kind==='Santa'){
      for(let j=0;j<3;j++){
        ctx.save();ctx.translate(j*24-24,45);ctx.scale(1,.57+((seed+j)%3)*.22);
        ink('M-11 0L-3 47L9 0Z',a);ink('M-8 7L-3 39L-1 6Z',b);ctx.restore();
      }
    }else if(kind==='Halloween'){
      ink('M-33 -34L-38 -73L-22 -62L3 -88L-4 -56L29 -68L24 -42ZM-26 46L0 82L26 46Z','#511505');
      ink('M-27 -43L-10 -69L17 -87L11 -69L28 -55L21 -37ZM-30 47L0 86L31 47Z',b);
      ink('M-23 -43L-9 -66L12 -81L6 -67L24 -55L17 -37ZM-24 47L0 80L26 47Z',a);
    }else if(kind==='Christmas'||kind==='Easter'){
      ink('M-32 -62L-29 -73L-26 -62L-17 -59L-26 -57L-29 -46L-32 -57L-41 -59Z',b);
    }else if(kind==='Fire'){
      for(let j=0;j<4;j++){
        ctx.save();ctx.translate(j*21-32,-45);ctx.scale(j%2?-1:1,.58+((seed+j*3)%5)*.11);
        ink('M-7 9Q-25 -14 -5 -27Q4 -34 -2 -57Q15 -43 10 -24L17 -29Q24 -7 9 10Z',a);
        ink('M-7 4Q-15 -11 1 -21L5 -38Q15 -13 7 6Z',b);
        ink('M15 -38L11 -48L16 -53Z',b);ctx.restore();
      }
    }else if(kind==='Toxic'){
      for(let j=0;j<4;j++){
        ctx.save();ctx.translate(j*20-30,44);ctx.scale(1,.53+((seed+j*2)%5)*.15);
        ink('M-11 -6Q-10 14 -4 22T-3 44C-9 58 8 58 3 45Q0 24 11 15L12 -7Z',a);
        ink('M-1 48L1 50M3 16L1 24',b,2);ctx.restore();
      }
      ink('M-25 -50Q6 -69 -12 -80T3 -106Q-6 -94 5 -86T8 -52Z',a+'8c');
      ink('M16 -57Q37 -75 20 -94Q44 -79 27 -57Z',a+'ac');
    }else if(kind==='Void'){
      for(let j=0;j<5;j++){
        ctx.rotate(Math.PI*.4);
        ink('M-36 25Q-69 -20 -6 -78Q-47 -31 -36 25Z',j%2?a:b);
      }
    }else{
      for(let side=0;side<2;side++){
        ctx.rotate(Math.PI);
        if(kind==='Plasma'){
          ink('M-32 -54L-54 -94L-21 -69L-23 -81L9 -56L-16 -70L-16 -60L-40 -80Z',b);
          ink('M10 -58L37 -88L24 -60Z',a);
          ink('M-55 -28H-27M-51 -23H-25M-56 -19H-15M-51 26H-23',a,2.4);
        }else if(kind==='Lightning'){
          const offset=(seed%3-1)*7;
          ctx.save();ctx.translate(offset,0);
          const bolt='M-42 -12L-48 -40L-31 -43L-36 -60L-15 -68L-22 -80L-6 -101M-35 -60L-46 -65L-52 -91M9 -44L16 -74L37 -70L46 -90';
          ink(bolt,a,7);ink(bolt,b,2.6);ctx.restore();
        }else if(kind==='Cryo'){
          ink('M-47 -28L-50 -86L-14 -59L-4 -99L12 -60L48 -86L32 -27Z',a);
          ink('M-50 -86L-15 -59L-28 -44ZM-4 -99L7 -57L-9 -52ZM48 -86L24 -33L18 -59Z',b);
          ink('M-44 -52L-55 -70L-45 -65ZM22 -78L18 -88L29 -85Z',b);
        }else{
          ink('M-44 -7L-54 -66L-32 -53L-42 -98L-9 -62L3 -86L14 -51L49 -92L30 -34L55 -42L41 6Z',a);
          ink('M-34 -21L-37 -72L-12 -49L3 -69L12 -42L36 -69L13 -12Z',b);
          ink('M-12 -58L-34 -86M19 -58L45 -89M-41 -46L-55 -75','#fff6cb',2.4);
          if(kind==='Explosive')ink('M-12 -81L-24 -95L-16 -103L-6 -99ZM32 -42L50 -72L55 -56Z','#aa8366');
        }
      }
    }
    ctx.restore();
  }
  // A single small swatch per active palette, reused for all ten digits.
  let swatch,swatchKey;
  function seasonalPattern(ctx,style,a,b){
    const key=style+a+b;
    if(swatchKey!==key){
      const tile=document.createElement('canvas');
      tile.width=tile.height=40;
      const pen=tile.getContext('2d');
      pen.fillStyle=b;pen.fillRect(0,0,40,40);
      if(style==='Christmas VFX'){
        pen.strokeStyle=a;pen.lineWidth=13;
        for(let i=0;i<=80;i+=40){
          pen.beginPath();pen.moveTo(i,0);pen.lineTo(i-40,40);pen.stroke();
        }
      }else{
        for(const [x,y,col] of [[10,10,a],[30,30,a],[30,10,'#74dec1'],[10,30,'#c389ea']]){
          pen.fillStyle=col;pen.beginPath();pen.arc(x,y,col===a?8:4,0,Math.PI*2);pen.fill();
        }
      }
      swatch=tile;swatchKey=key;
    }
    return ctx.createPattern(swatch,'repeat');
  }
  function draw(ctx,text,x,y,prefs,nativeDraw) {
    const style=prefs.damageStyle;
    const size=bounded(prefs.damageSize,90,190,166)*(style==='Minimal'?.83:1);
    const weight=style==='Bold'?700:style==='Minimal'?400:bounded(prefs.damageWeight,400,700,style==='Classic'?600:700);
    const font=style==='Pixel'?'Pixel':prefs.damageFont;
    const palette=window.__KS_PROJECTILE_STYLES__?.colorsFor('damage',style,prefs);
    const fill=palette?.[0]||color(prefs.damageColor,'#ffb839');
    const outline=color(prefs.damageOutlineColor,'#161616');
    const width=bounded(prefs.damageOutlineWidth,0,12,0);
    const edge=palette?width+6:style==='Outline' && width===0 ? 7 : width;
    const glow=bounded(prefs.damageGlow,0,18,0)+(style==='Neon'||style==='Glow'?7:0);
    const shadow=bounded(prefs.damageShadow,0,12,0)+(style==='Shadow'?4:0);
    ctx.save();
    try {
      const cell=new Path2D();cell.rect(x-112,y-112,224,224);ctx.clip(cell);
      ctx.globalAlpha*=bounded(prefs.damageOpacity,0,100,100)/100;
      if(palette)ornament(ctx,style.slice(0,-4),x,y,size,Number(text),...palette);
      ctx.fillStyle=fill;ctx.strokeStyle=outline;ctx.lineJoin='round';
      ctx.shadowColor=glow?fill:outline;ctx.shadowBlur=glow;
      ctx.shadowOffsetX=shadow;ctx.shadowOffsetY=shadow;
      if(palette){
        const gradient=ctx.createLinearGradient(x,y-size*.39,x,y+size*.39);
        gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.21,palette[1]);
        gradient.addColorStop(.67,fill);gradient.addColorStop(1,style==='Critical VFX'?'#6c0a08':palette[1]);
        if(style==='Christmas VFX'||style==='Easter VFX'){
          ctx.fillStyle=seasonalPattern(ctx,style,...palette);
          ctx.strokeStyle=style==='Christmas VFX'?'#ca892d':'#fff1c8';
        }else if(style==='Halloween VFX'){
          const ember=ctx.createLinearGradient(x,y-size*.4,x,y+size*.4);
          ember.addColorStop(0,'#ffb723');ember.addColorStop(.4,fill);ember.addColorStop(1,'#a32a0f');
          ctx.fillStyle=ember;ctx.strokeStyle=palette[1];ctx.lineJoin='bevel';
        }else{
          ctx.fillStyle=gradient;
          if(style==='Santa VFX')ctx.strokeStyle='#e3f9ff';
        }
        ctx.shadowColor=style==='Halloween VFX'?'#220b14':fill;ctx.shadowBlur=glow+6;
      }else if(style==='Gradient'){
        const gradient=ctx.createLinearGradient(x,y-size*.38,x,y+size*.38);
        gradient.addColorStop(0,fill);gradient.addColorStop(1,color(prefs.damageSecondColor,'#ffffff'));ctx.fillStyle=gradient;
      }
      // Kirka spaces successive sprites closer than the width of an atlas cell.
      const maxInkWidth=86-edge;
      const shape=glyph(font,weight>=550?700:400,Number(text));
      if(shape){
        const scale=size*.75/shape.height;
        const scaleX=Math.min(scale,maxInkWidth/shape.width);
        ctx.translate(x-scaleX*shape.width/2,y+scale*shape.height/2);
        ctx.scale(scaleX,-scale);
        if(ctx.fillStyle instanceof CanvasPattern)ctx.fillStyle.setTransform(new DOMMatrix().scale(1/scaleX,-1/scale));
        if(edge){ctx.lineWidth=edge/scale;ctx.stroke(shape.path);}
        ctx.fill(shape.path);
      } else {
        const originalFamily=ctx.font.match(/\d+(?:\.\d+)?px\s+(.+)$/)?.[1] || 'sans-serif';
        const family=system.has(font)?font:originalFamily;
        ctx.font=weight+' '+size+'px '+family;ctx.textAlign='center';ctx.textBaseline='middle';
        if(edge){ctx.lineWidth=edge;ctx.strokeText(text,x,y,maxInkWidth);}
        nativeDraw.call(ctx,text,x,y,maxInkWidth);
      }
    } finally {ctx.restore();}
  }
  Object.defineProperty(window,'__KS_DAMAGE_ART__',{value:Object.freeze({draw})});
})();
