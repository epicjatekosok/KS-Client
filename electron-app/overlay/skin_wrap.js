/* Side projection for Workshop paint. The only persisted output is the user's
 * design. Inspect draws its own buffers. No source artwork or mesh is read. */
(() => {
'use strict';
// Preserve a full 1K UV atlas. Each projected pixel now has its own address.
const size=1024;
const branded=weapon=>/^(?:bayonet|vita|shark)$/i.test(weapon);
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const logo=new Image();
logo.src=window.__KS_SKIN_LOGO__||'';
delete window.__KS_SKIN_LOGO__;

// Rasterize *into UV space* once while the preview renderer already has
// this item's buffers bound. RGBA stores a 2D paint address and coverage.
// The side view is retained when the player rotates the preview afterwards.
function project(gl,program,draw,local=false,sideways=false){
  const attributes=[];
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES);i++){
    const a=gl.getActiveAttrib(program,i);
    attributes.push({name:a.name,loc:gl.getAttribLocation(program,a.name),type:a.type});
  }
  const pos=attributes.find(a=>local?a.name==='p':a.type===gl.FLOAT_VEC3);
  const uv=attributes.find(a=>local?a.name==='uv':a.type===gl.FLOAT_VEC2);
  if(!pos||!uv)return null;
  let matrix;
  if(local){
    matrix=new Float32Array(sideways?[0,0,-1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1]:[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }else{
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(program,i);
      if(u.type!==gl.FLOAT_MAT4)continue;
      const m=gl.getUniform(program,gl.getUniformLocation(program,u.name));
      if(m&&m[15]===1){matrix=m;break;}
    }
    if(!matrix)return null;
  }
  const pv=gl.getParameter(gl.VIEWPORT),clear=gl.getParameter(gl.COLOR_CLEAR_VALUE);
  const fb=gl.getParameter(gl.FRAMEBUFFER_BINDING),binding=gl.getParameter(gl.TEXTURE_BINDING_2D);
  const readFB=gl.READ_FRAMEBUFFER&&gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  const states=[gl.BLEND,gl.SCISSOR_TEST,gl.CULL_FACE,gl.DEPTH_TEST,gl.DITHER,gl.STENCIL_TEST].filter(x=>gl.isEnabled(x));
  const p=gl.createProgram(),target=gl.createFramebuffer(),color=gl.createTexture();
  const attach=(type,source)=>{
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);gl.compileShader(sh);gl.attachShader(p,sh);gl.deleteShader(sh);
  };
  const n=size;
  // A second WebGL2 attachment carries sub-texel coordinates and the
  // projected footprint. Only generated paint addresses leave this pass.
  const fine=gl.drawBuffers&&gl.readBuffer?gl.createTexture():null;
  let pixels,detail;
  try{
    const lighting=!!gl.texStorage2D||!!gl.getExtension('OES_standard_derivatives');
    const header=gl.texStorage2D?'#version 300 es\n':'';
    const input=header?'in':'attribute',out=header?'out':'varying';
    attach(gl.VERTEX_SHADER,header+
      input+' vec3 vertex;'+input+' vec2 coord;uniform mat4 basis;'+out+' highp vec3 side;'+
      'void main(){vec4 m=basis*vec4(vertex,1.);side=vec3(m.x,-m.y,m.z)*0.125+0.5;gl_Position=vec4(coord*2.-1.,0.,1.);}');
    // Keep only the 2D addresses. The high bit of coverage says which way
    // lettering should face. The low bits describe the edge shading.
    attach(gl.FRAGMENT_SHADER,header+(header?'layout(location=0) out highp vec4 result;'+
      (fine?'layout(location=1) out highp vec4 detail;':'')+'\nin highp vec3 side;\n':
      (lighting?'#extension GL_OES_standard_derivatives : enable\n':'')+'varying highp vec3 side;\n')+
      'precision highp float;void main(){float light=1.,reverseFace=0.;'+
      (lighting?'vec3 N=normalize(cross(dFdx(side),dFdy(side)));'+
      'reverseFace=step(0.,gl_FrontFacing?N.z:-N.z);light=clamp(dot(abs(N),vec3(.50,.73,1.)),.46,1.);':'')+
      (fine?'vec2 q=floor(clamp(side.xy,0.,1.)*65535.+.5);vec2 u=floor(q/16.);'+
        'vec2 dx=dFdx(side.xy),dy=dFdy(side.xy);vec2 span=sqrt(dx*dx+dy*dy);'+
        'detail=vec4(mod(q,16.),min(span*65535.,vec2(255.)))/255.;':
        'vec2 u=floor(clamp(side.xy,0.,1.)*4095.+.5);')+(header?'result':'gl_FragColor')+
      '=vec4(floor(u/16.),mod(u.x,16.)*16.+mod(u.y,16.),floor(light*127.+.5)+reverseFace*128.)/255.;}');
    gl.bindAttribLocation(p,pos.loc,'vertex');gl.bindAttribLocation(p,uv.loc,'coord');
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))return null;
    gl.useProgram(p);gl.uniformMatrix4fv(gl.getUniformLocation(p,'basis'),false,matrix);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.bindTexture(gl.TEXTURE_2D,color);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
    if(fine){
      gl.bindTexture(gl.TEXTURE_2D,fine);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,fine,0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    }
    gl.bindTexture(gl.TEXTURE_2D,binding);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;
    for(const key of states)gl.disable(key);
    gl.viewport(0,0,n,n);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    draw();
    pixels=new Uint8Array(n*n*4);
    gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(fine){
      detail=new Uint8Array(pixels.length);
      gl.readBuffer(gl.COLOR_ATTACHMENT1);
      gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,detail);
    }
  }finally{
    gl.useProgram(program);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    if(gl.READ_FRAMEBUFFER&&readFB!==fb)gl.bindFramebuffer(gl.READ_FRAMEBUFFER,readFB);
    gl.bindTexture(gl.TEXTURE_2D,binding);gl.viewport(...pv);gl.clearColor(...clear);
    for(const key of states)gl.enable(key);
    if(fine)gl.deleteTexture(fine);
    gl.deleteTexture(color);gl.deleteFramebuffer(target);gl.deleteProgram(p);
  }
  return addresses(pixels,detail);
}
function addresses(p,detail){
  const u=new Uint16Array(size*size),v=new Uint16Array(size*size);
  const shade=new Uint8Array(u.length),back=new Uint8Array(u.length);
  const footprint=new Uint8Array(u.length);
  let minX=65536,minY=65536,maxX=0,maxY=0;
  for(let k=0,i=0;k<u.length;k++,i+=4){
    if(!p[i+3])continue;
    const a=p[i]*16+(p[i+2]>>4),b=p[i+1]*16+(p[i+2]&15);
    const X=u[k]=detail?a*16+detail[i]:a,Y=v[k]=detail?b*16+detail[i+1]:b;
    if(detail)footprint[k]=Math.max(detail[i+2],detail[i+3]);
    shade[k]=Math.round((p[i+3]&127)*255/127);back[k]=p[i+3]>>7;
    if(X<minX)minX=X;if(X>maxX)maxX=X;
    if(Y<minY)minY=Y;if(Y>maxY)maxY=Y;
  }
  const w=maxX-minX,h=maxY-minY;
  if(w<1||h<1)return null;
  const density=2048/Math.max(w,h);
  let maxLevel=0;
  for(let k=0;k<u.length;k++)if(shade[k]){
    u[k]=Math.round((u[k]-minX)*65535/w);
    v[k]=Math.round((v[k]-minY)*65535/h);
    // Mip level for the 2048px side painting, independent of atlas packing.
    const span=footprint[k]*density;
    footprint[k]=span<1.6?0:span<3.2?1:span<6.4?2:span<12.8?3:4;
    if(footprint[k]>maxLevel)maxLevel=footprint[k];
  }
  // Extend paint into the gutter so filtering does not pull in a dark outline.
  const queue=new Int32Array(u.length);
  const source=new Uint32Array(u.length);
  let tail=0;
  for(let k=0;k<u.length;k++)if(shade[k]){queue[tail++]=k;source[k]=k;}
  function extend(k,j){
    if(!shade[j]){source[j]=source[k];footprint[j]=footprint[k];u[j]=u[k];v[j]=v[k];shade[j]=shade[k];back[j]=back[k];queue[tail++]=j;}
  }
  for(let i=0;i<tail;i++){
    const k=queue[i];
    if(k%size)extend(k,k-1);if(k%size<size-1)extend(k,k+1);
    if(k>=size)extend(k,k-size);if(k<u.length-size)extend(k,k+size);
  }
  return {u,v,shade,back,footprint,source,maxLevel,ratio:w/h};
}
// Fit on the whole silhouette, including rear-facing triangles. Shared
// coordinates naturally mirror the artwork on the reverse side.
// Sample in the continuous coordinate system of the design. Prefilter only
// where one atlas texel spans several pixels of artwork. A moving preview
// uses the smaller board; final placement and presets use the full pyramid.
function levels(art,maxLevel){
  const chain=[];
  for(let i=0;i<=maxLevel;i++){
    const w=art.width,h=art.height;
    const pixels=art.getContext('2d').getImageData(0,0,w,h).data;
    chain.push({w,h,pixels});
    if(i===maxLevel)break;
    const next=canvas(Math.max(1,w>>1),Math.max(1,h>>1));
    next.getContext('2d',{willReadFrequently:true}).drawImage(art,0,0,next.width,next.height);
    art=next;
  }
  return chain;
}
function sample(dst,i,level,u,v,light){
  const {w,h,pixels:p}=level;
  const x=Math.max(0,Math.min(w-1,u*(w/65536)-.5)),y=Math.max(0,Math.min(h-1,v*(h/65536)-.5));
  const a=x|0,b=y|0,fx=x-a,fy=y-b;
  const A=(b*w+a)*4,B=A+(a+1<w?4:0),C=A+(b+1<h?w*4:0),D=C+B-A;
  const aa=(1-fx)*(1-fy)*p[A+3],ab=fx*(1-fy)*p[B+3],ac=(1-fx)*fy*p[C+3],ad=fx*fy*p[D+3];
  const alpha=aa+ab+ac+ad;
  if(alpha<.5)return;
  dst[i+3]=alpha;
  const scale=light/(255*alpha);
  for(let j=0;j<3;j++)dst[i+j]=(aa*p[A+j]+ab*p[B+j]+ac*p[C+j]+ad*p[D+j])*scale;
}
function bake(layout,art,lighting=true,reverse=null,extent=size){
  const c=canvas(extent,extent),g=c.getContext('2d');
  const data=g.createImageData(extent,extent);
  const {u,v,shade,back,footprint}=layout;
  const full=lighting&&extent===size&&!!footprint;
  const depth=full?layout.maxLevel:0;
  const front=levels(art,depth),rear=reverse?levels(reverse,depth):front;
  const step=size/extent;
  if(step>1){
    // Interactive only. Keep the HD resampling pass off the drag loop.
    const {w,h,pixels}=front[0],src=new Uint32Array(pixels.buffer),dst=new Uint32Array(data.data.buffer);
    for(let y=0,i=0;y<extent;y++)for(let x=0,k=y*step*size;x<extent;x++,i++,k+=step){
      dst[i]=src[((v[k]*h)>>>16)*w+((u[k]*w)>>>16)];
      if(lighting&&shade[k]<255){
        const offset=4*i,f=shade[k]/255;
        for(let j=0;j<3;j++)data.data[offset+j]*=f;
      }
    }
    g.putImageData(data,0,0);return c;
  }
  const src=layout.source;
  for(let y=0,i=0;y<extent;y++)for(let x=0,k=y*step*size;x<extent;x++,i+=4,k+=step){
    if(src&&src[k]!==k)continue;
    const chain=back[k]?rear:front;
    sample(data.data,i,chain[full?footprint[k]:0],u[k],v[k],lighting?shade[k]:255);
  }
  if(src){
    // Unused atlas space repeats the nearest painted texel. Resolve it
    // with an integer copy instead of filtering the same color repeatedly.
    const dst=new Uint32Array(data.data.buffer);
    for(let k=0;k<dst.length;k++)if(src[k]!==k)dst[k]=dst[src[k]];
  }
  g.putImageData(data,0,0);return c;
}
function board(ratio,resolution=2048){
  const r=Math.max(.06,Math.min(16,ratio));
  return canvas(Math.round(resolution*Math.min(1,r)),Math.round(resolution*Math.min(1,1/r)));
}
function wrap(layout,image,mode,scale,x,y,angle,preview,drag=false){
  const c=board(layout.ratio,drag?768:2048),g=c.getContext('2d',{willReadFrequently:true});
  const w=c.width,h=c.height,quarter=angle%180!==0;
  const iw=quarter?image.height:image.width,ih=quarter?image.width:image.height;
  const factor=(mode==='fit'?Math.min:Math.max)(w/iw,h/ih)*scale/100;
  const W=mode==='stretch'?w:iw*factor/(mode==='tile'?3:1);
  const H=mode==='stretch'?h:ih*factor/(mode==='tile'?3:1);
  const cx=w*(.5+x/100),cy=h*(.5+y/100);
  // A full-image fit uses a muted edge-to-edge backing, without
  // distorting the central painting. A material repeats at true aspect.
  if(mode==='fit'){
    g.save();g.translate(w/2,h/2);g.rotate(angle*Math.PI/180);
    const z=Math.max(w/iw,h/ih)*1.12;
    g.filter='blur(18px) brightness(50%)';
    g.drawImage(image,-image.width*z/2,-image.height*z/2,image.width*z,image.height*z);g.restore();
  }
  const tile=mode==='tile'||mode==='cover';
  const nx=tile?Math.ceil(w/W)+1:0,ny=tile?Math.ceil(h/H)+1:0;
  for(let i=-nx;i<=nx;i++)for(let j=-ny;j<=ny;j++){
    const left=cx+(i-.5)*W,top=cy+(j-.5)*H;
    if(left>=w||top>=h||left+W<=0||top+H<=0)continue;
    g.save();g.translate(left+W/2,top+H/2);
    g.scale(i%2?-1:1,j%2?-1:1);g.rotate(angle*Math.PI/180);
    const a=quarter?H:W,b=quarter?W:H;
    g.drawImage(image,-a/2,-b/2,a+(tile?1:0),b+(tile?1:0));g.restore();
  }
  if(preview){
    preview.width=420;preview.height=Math.max(1,Math.round(420*h/w));
    preview.getContext('2d').drawImage(c,0,0,preview.width,preview.height);
  }
  return bake(layout,c,true,null,drag?size/2:size);
}

// Artwork coordinates are percentages of each weapon's side silhouette,
// independent of the arrangement and scale of islands on its texture.
function apex(weapon,layout,thumbnail=false){
  const c=board(thumbnail?1.6:layout.ratio,thumbnail?240:2048),g=c.getContext('2d',{willReadFrequently:!thumbnail}),w=c.width,h=c.height;
  const ink='#0b0c0e',silver='#686969',cream='#ffdd86',gold='#ffae0a';
  function alloy(...colors){
    const l=g.createLinearGradient(0,0,w*.18,h);
    colors.forEach((v,i)=>l.addColorStop(i/(colors.length-1),v));return l;
  }
  const yellow=alloy('#ffd142','#ffb10c','#ff9000','#ffbe1d');
  const base=alloy('#363737','#161718','#0c0d0f','#303132','#0c0c0c');
  function poly(color,...xy){
    g.beginPath();g.fillStyle=color;
    for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i]*w*.01,xy[i+1]*h*.01);
    g.closePath();g.fill();
  }
  function box(x,y,a,b,color){
    g.fillStyle=color;g.fillRect(w*x*.01,h*y*.01,w*a*.01,h*b*.01);
  }
  function band(x,width,dx,color,top=0,bottom=100){
    poly(color,x,top,x+width,top,x+width+dx,bottom,x+dx,bottom);
  }
  const marks=[];
  function logoAt(x,y,span){marks.push([w*x/100,h*y/100,Math.min(w,h)*span/100]);}
  function stamp(ctx,flip){
    if(!branded(weapon)||!logo.naturalWidth)return;
    for(const [x,y,d] of marks){
      ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);
      ctx.drawImage(logo,160,110,772,790,-d*.49,-d*.5,d*.98,d);ctx.restore();
    }
  }
  function grip(x,y,a,b){
    box(x,y,a,b,ink);
    for(let j=0;j<7;j++)box(x,y+b*(.16+j*.084),a,b*.027,'#363637');
    box(x,y+b*.82,a,b*.065,yellow);box(x,y+b*.94,a,b*.017,cream);
  }
  box(0,0,100,100,base);
  for(let i=-100;i<160;i+=2.1)band(i,.55,-55,'#ffffff08');
  if(thumbnail){
    band(12,46,-45,yellow);band(61,1.8,-45,gold);logoAt(72,51,59);stamp(g,false);return c;
  }
  if(weapon==='Bayonet'){
    // Long tapered blade, guard, binding and pommel.
    poly(yellow,0,0,46,0,33,45,43,55,0,55);
    poly(silver,48,0,56,0,42,44,54,55,47,55,38,44);
    poly(cream,69,0,79,0,88,55,79,55);
    for(let i=0;i<4;i++)band(48,46,10,gold,13+i*2.7,14+i*2.7);
    box(0,52,100,8,ink);box(0,54,100,4,yellow);
    grip(0,60,100,40);logoAt(56,40,28);
  }else if(weapon==='Tomahawk'){
    // Broad cutting face with a swept edge, small poll and dark wrapped haft.
    grip(0,34,100,66);box(0,0,100,35,base);
    poly(yellow,0,0,24,0,11,15,34,37,0,39);
    poly(cream,0,0,10,0,3,15,23,36,0,34);
    band(27,2,-13,gold,0,15);band(14,2,22,gold,15,37);
    band(76,30,-12,yellow,0,35);band(81,3,-12,ink,0,35);
    box(0,34,100,3,gold);logoAt(43,11.5,11);
  }else if(weapon==='Shark'){
    // Long slide, gold front bevel, dark muzzle and ribbed grip.
    band(0,38,-24,yellow,0,57);band(39,1.4,-24,cream,0,57);
    for(let i=0;i<3;i++)band(13+i*5,2,-13,ink,12,43);
    poly(yellow,64,12,100,12,100,56,69,56,79,42,56,42);
    for(let i=0;i<5;i++)band(82+i*4,2,-10,ink,12,38);
    box(0,46,77,2.4,gold);grip(63,58,37,42);logoAt(48,32,15);
  }else if(weapon==='SCAR'){
    band(10,31,-12,yellow,0,65);band(43,1,-12,cream,0,65);
    box(0,30,100,3,gold);band(78,36,-22,yellow,0,65);
    for(let i=0;i<4;i++)band(83+i*4,1.8,-11,ink,12,47);
    grip(24,62,54,38);logoAt(54,21,12);
  }else if(weapon==='AR-9'){
    band(30,18,-35,yellow);band(51,1.5,-35,cream);
    for(let i=0;i<3;i++)band(72+i*6,4,-35,yellow);
    box(0,44,100,2,gold);grip(0,60,100,40);logoAt(53,22,10);
  }else if(weapon==='Revolver'){
    band(18,33,-12,yellow,4,43);box(0,24,52,1.5,cream);
    band(51,1,-12,gold,4,43);box(52,30,19,3,gold);
    grip(75,47,25,53);logoAt(60,22,13);
  }else if(weapon==='MAC-10'){
    band(0,45,-15,yellow,0,40);band(47,1.4,-15,cream,0,40);
    for(let i=0;i<4;i++)band(80+i*6,4,-12,yellow,0,33);
    box(0,25,100,2,gold);grip(0,40,100,60);logoAt(59,15,14);
  }else if(weapon==='VITA'){
    box(7,40,84,5,yellow);box(14,32,24,1,cream);
    band(7,30,-16,yellow,0,49);band(38,.8,-16,gold,0,49);
    band(64,5,-11,yellow,0,70);band(71,2,-11,cream,0,70);
    band(85,30,-17,yellow);band(97,1,-5,ink);
    box(34,0,30,23,base);box(38,0,3,24,gold);logoAt(46,11,13);logoAt(49,55,14);
  }else if(weapon==='M60'){
    box(0,36,94,3,yellow);band(19,24,-14,yellow,0,65);
    band(45,1.3,-14,cream,0,65);band(85,28,-20,yellow);
    for(let i=0;i<3;i++)band(67+i*4,2,-14,gold,20,78);
    grip(56,61,23,33);logoAt(46,30,9);
  }else if(weapon==='Weatie'){
    band(16,30,-17,yellow,0,56);band(47,1,-17,cream,0,56);
    box(0,28,100,2,gold);band(82,25,-20,yellow,0,60);
    for(let i=0;i<3;i++)band(85+i*5,2,-11,ink,8,46);
    grip(0,48,64,52);logoAt(53,19,14);
  }else{
    band(12,25,-11,yellow,0,39);band(39,1,-11,cream,0,39);
    box(10,33,73,2,gold);band(64,11,-22,yellow,0,85);
    for(let i=0;i<3;i++)band(65+i*3,1.2,-10,ink,0,39);
    band(88,19,-18,yellow);band(86,1,-18,cream);
    grip(59,43,13,39);band(39,18,-16,yellow,74,100);
    logoAt(46,22,16);
  }
  if(!branded(weapon))return bake(layout,c);
  const reverse=canvas(w,h),r=reverse.getContext('2d',{willReadFrequently:true});
  r.drawImage(c,0,0);stamp(g,false);stamp(r,true);
  return bake(layout,c,true,reverse);
}
window.__KS_SKIN_WRAP__={project,wrap,apex,logo,bake,size,branded};
})();