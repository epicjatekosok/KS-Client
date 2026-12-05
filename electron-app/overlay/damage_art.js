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
  function draw(ctx,text,x,y,prefs,nativeDraw) {
    const style=prefs.damageStyle;
    const size=bounded(prefs.damageSize,90,190,166)*(style==='Minimal'?.83:1);
    const weight=style==='Bold'?700:style==='Minimal'?400:bounded(prefs.damageWeight,400,700,style==='Classic'?600:700);
    const font=style==='Pixel'?'Pixel':prefs.damageFont;
    const fill=color(prefs.damageColor,'#ffb839');
    const outline=color(prefs.damageOutlineColor,'#161616');
    const width=bounded(prefs.damageOutlineWidth,0,12,0);
    const edge=style==='Outline' && width===0 ? 7 : width;
    const glow=bounded(prefs.damageGlow,0,18,0)+(style==='Neon'||style==='Glow'?7:0);
    const shadow=bounded(prefs.damageShadow,0,12,0)+(style==='Shadow'?4:0);
    ctx.save();
    try {
      const cell=new Path2D();cell.rect(x-112,y-112,224,224);ctx.clip(cell);
      ctx.globalAlpha*=bounded(prefs.damageOpacity,0,100,100)/100;
      ctx.fillStyle=fill;ctx.strokeStyle=outline;ctx.lineJoin='round';
      ctx.shadowColor=glow?fill:outline;ctx.shadowBlur=glow;
      ctx.shadowOffsetX=shadow;ctx.shadowOffsetY=shadow;
      if(style==='Gradient'){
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
