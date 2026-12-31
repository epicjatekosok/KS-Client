/* Side projection for Workshop paint. The only persisted output is the user's
 * design. Temporary selection maps belong to this editor session only. */
(() => {
'use strict';
// Final UV atlas and the larger artwork used to filter projected lines.
const size=2048,designSize=4096,previewSize=512;
const branded=weapon=>/^(?:bayonet|vita|shark)$/i.test(weapon);
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const logo=new Image();
logo.src=window.__KS_SKIN_LOGO__||'';
delete window.__KS_SKIN_LOGO__;

// Rasterize *into UV space* once while the preview renderer already has
// this item's buffers bound. RGBA stores a 2D paint address and coverage.
// The side view is retained when the player rotates the preview afterwards.
// Join triangles at real edges, including duplicated vertices on UV seams.
// Keep only a temporary paint index. No model or factory artwork is saved.
function partIndex(gl,pos,uv,args){
  if(!gl.getBufferSubData||!args||args[0]!==gl.TRIANGLES)return null;
  const indexed=args.length===4,n=indexed?args[1]:args[2],count=Math.floor(n/3);
  if(!count||count>120000)return null;
  let indices,max=0;
  if(indexed){
    const Index=args[2]===gl.UNSIGNED_INT?Uint32Array:args[2]===gl.UNSIGNED_SHORT?Uint16Array:Uint8Array;
    if(!gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)||gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER,gl.BUFFER_SIZE)<args[3]+n*Index.BYTES_PER_ELEMENT)return null;
    indices=new Index(n);gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,args[3],indices);
    for(const i of indices)max=Math.max(max,i);
  }else max=args[1]+n-1;
  if(max>600000)return null;
  const saved=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  function read({loc},size){
    const attrib=k=>gl.getVertexAttrib(loc,k),buf=attrib(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);
    if(!buf||attrib(gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT)return;
    const stride=attrib(gl.VERTEX_ATTRIB_ARRAY_STRIDE)/4||attrib(gl.VERTEX_ATTRIB_ARRAY_SIZE);
    const offset=gl.getVertexAttribOffset(loc,gl.VERTEX_ATTRIB_ARRAY_POINTER),length=max*stride+size;
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    if(length>6000000||offset+4*length>gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE))return;
    const data=new Float32Array(length);gl.getBufferSubData(gl.ARRAY_BUFFER,offset,data);
    return (i,c)=>data[(indexed?indices[i]:args[1]+i)*stride+c];
  }
  let point,coord;
  try{point=read(pos,3);coord=read(uv,2);}finally{gl.bindBuffer(gl.ARRAY_BUFFER,saved);}
  if(!point||!coord)return null;
  const ids=new Map(),edges=new Map(),normal=new Float32Array(3*count);
  const part=Uint32Array.from({length:count+1},(_,i)=>i),face=part.slice();
  const labels=count<65535?new Uint16Array(size*size):new Uint32Array(size*size);
  function root(a,j){while(a[j]!==j)j=a[j]=a[a[j]];return j;}
  function join(a,i,j){a[root(a,j)]=root(a,i);}
  function vertex(i){
    const key=Math.round(point(i,0)*1e5)+','+Math.round(point(i,1)*1e5)+','+Math.round(point(i,2)*1e5);
    if(!ids.has(key))ids.set(key,ids.size);
    return ids.get(key);
  }
  function edge(a,b,t){
    if(a===b)return;
    const key=Math.min(a,b)*1000000+Math.max(a,b),other=edges.get(key);
    if(!other){edges.set(key,t);return;}
    join(part,t,other);
    let dot=0;
    for(let i=0;i<3;i++)dot+=normal[3*(t-1)+i]*normal[3*(other-1)+i];
    if(dot>.978)join(face,t,other);
  }
  // Rasterize UV triangle IDs at pixel centers. Cap work on overlapping UVs.
  let budget=24*size*size;
  for(let t=1;t<=count;t++){
    const i=3*(t-1),a=vertex(i),b=vertex(i+1),c=vertex(i+2);
    let length=0;
    for(let j=0;j<3;j++){
      const x=(j+1)%3,y=(j+2)%3;
      const v=(point(i+1,x)-point(i,x))*(point(i+2,y)-point(i,y))-(point(i+2,x)-point(i,x))*(point(i+1,y)-point(i,y));
      normal[i+j]=v;length+=v*v;
    }
    length=Math.sqrt(length)||1;for(let j=0;j<3;j++)normal[i+j]/=length;
    edge(a,b,t);edge(b,c,t);edge(c,a,t);
    const ax=coord(i,0)*size,ay=coord(i,1)*size,bx=coord(i+1,0)*size,by=coord(i+1,1)*size,cx=coord(i+2,0)*size,cy=coord(i+2,1)*size;
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),end=Math.min(size,Math.ceil(Math.max(ay,by,cy)-.5));
    for(let y=y0;y<end;y++){
      const h=y+.5;
      const ab=(ay>h)!==(by>h),bc=(by>h)!==(cy>h);
      const side=ab&&bc?0:cx+(h-cy)*(ax-cx)/(ay-cy);
      const p=ab?ax+(h-ay)*(bx-ax)/(by-ay):side,q=bc?bx+(h-by)*(cx-bx)/(cy-by):side;
      const first=Math.max(0,Math.ceil(Math.min(p,q)-.5)),last=Math.min(size,Math.ceil(Math.max(p,q)-.5));
      if((budget-=Math.max(1,last-first))<0)return null;
      if(first<last)labels.fill(t,y*size+first,y*size+last);
    }
  }
  for(let i=1;i<=count;i++){part[i]=root(part,i);face[i]=root(face,i);}
  return {labels,part,face};
}

function project(gl,program,draw,local=false,sideways=false,args=null){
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
  let pixels,detail,swatches,parts;
  // Quantized colors for local comparison only. Never copy a factory
  // texture into a skin layer, library entry or export.
  const loc=fine&&!local?gl.getUniformLocation(program,'map'):null;
  const palette=loc?gl.createTexture():null;
  try{parts=partIndex(gl,pos,uv,args);}catch{parts=null;}
  try{
    const lighting=!!gl.texStorage2D||!!gl.getExtension('OES_standard_derivatives');
    const header=gl.texStorage2D?'#version 300 es\n':'';
    const input=header?'in':'attribute',out=header?'out':'varying';
    attach(gl.VERTEX_SHADER,header+
      (palette?'out highp vec2 paintUV;':'')+input+' vec3 vertex;'+input+' vec2 coord;uniform mat4 basis;'+out+' highp vec3 side;'+
      'void main(){'+(palette?'paintUV=coord;':'')+'vec4 m=basis*vec4(vertex,1.);side=vec3(m.x,-m.y,m.z)*0.125+0.5;gl_Position=vec4(coord*2.-1.,0.,1.);}');
    // Keep only the 2D addresses. The high bit of coverage says which way
    // lettering should face. The low bits describe the edge shading.
    attach(gl.FRAGMENT_SHADER,header+(header?'layout(location=0) out highp vec4 result;'+
      (palette?'layout(location=2) out highp vec4 factory;in highp vec2 paintUV;uniform highp sampler2D diffuse;':'')+
      (fine?'layout(location=1) out highp vec4 detail;':'')+'\nin highp vec3 side;\n':
      (lighting?'#extension GL_OES_standard_derivatives : enable\n':'')+'varying highp vec3 side;\n')+
      'precision highp float;void main(){'+(palette?'factory=textureLod(diffuse,paintUV,0.);':'')+'float light=1.,reverseFace=0.;'+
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
    if(palette)gl.uniform1i(gl.getUniformLocation(p,'diffuse'),gl.getUniform(program,loc));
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
      if(palette){
        gl.bindTexture(gl.TEXTURE_2D,palette);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT2,gl.TEXTURE_2D,palette,0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]);
      }else gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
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
      if(palette){
        gl.readBuffer(gl.COLOR_ATTACHMENT2);gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,detail);
        swatches=new Uint16Array(n*n);
        for(let i=0,j=0;i<swatches.length;i++,j+=4)
          swatches[i]=((detail[j]&248)<<8)|((detail[j+1]&252)<<3)|(detail[j+2]>>3);
      }
      gl.readBuffer(gl.COLOR_ATTACHMENT1);
      gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,detail);
    }
  }finally{
    gl.useProgram(program);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    if(gl.READ_FRAMEBUFFER&&readFB!==fb)gl.bindFramebuffer(gl.READ_FRAMEBUFFER,readFB);
    gl.bindTexture(gl.TEXTURE_2D,binding);gl.viewport(...pv);gl.clearColor(...clear);
    for(const key of states)gl.enable(key);
    if(palette)gl.deleteTexture(palette);
    if(fine)gl.deleteTexture(fine);
    gl.deleteTexture(color);gl.deleteFramebuffer(target);gl.deleteProgram(p);
  }
  const layout=addresses(pixels,detail);
  return layout&&Object.assign(layout,{parts,swatches});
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
  const density=designSize/Math.max(w,h);
  let maxLevel=0;
  for(let k=0;k<u.length;k++)if(shade[k]){
    u[k]=Math.round((u[k]-minX)*65535/w);
    v[k]=Math.round((v[k]-minY)*65535/h);
    // Keep a fractional level. Adjacent triangles can have different UV
    // densities, but the same stripe should not jump between hard/soft edges.
    const span=footprint[k]*density;
    const level=span>1?Math.min(80,Math.round(16*Math.log2(span))):0;
    footprint[k]=level;
    maxLevel=Math.max(maxLevel,(level+15)>>4);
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
    const alt=reverse&&new Uint32Array(rear[0].pixels.buffer);
    for(let y=0,i=0;y<extent;y++)for(let x=0,k=y*step*size;x<extent;x++,i++,k+=step){
      dst[i]=alt&&back[k]?alt[((v[k]*rear[0].h)>>>16)*rear[0].w+((u[k]*rear[0].w)>>>16)]:
        src[((v[k]*h)>>>16)*w+((u[k]*w)>>>16)];
      if(lighting&&shade[k]<255){
        const offset=4*i,f=shade[k]/255;
        for(let j=0;j<3;j++)data.data[offset+j]*=f;
      }
    }
    g.putImageData(data,0,0);return c;
  }
  const src=layout.source,other=new Uint8ClampedArray(4),out=data.data;
  for(let y=0,i=0;y<extent;y++)for(let x=0,k=y*step*size;x<extent;x++,i+=4,k+=step){
    if(src&&src[k]!==k)continue;
    const chain=back[k]?rear:front;
    const lod=full?footprint[k]:0,level=lod>>4,mix=lod&15,light=lighting?shade[k]:255;
    sample(out,i,chain[level],u[k],v[k],light);
    if(mix){
      other[3]=0;
      sample(other,0,chain[level+1],u[k],v[k],light);
      const a=out[i+3]*(16-mix),b=other[3]*mix,total=a+b;
      if(total){
        for(let j=0;j<3;j++)out[i+j]=(a*out[i+j]+b*other[j])/total;
        out[i+3]=total/16;
      }
    }
  }
  if(src){
    // Unused atlas space repeats the nearest painted texel. Resolve it
    // with an integer copy instead of filtering the same color repeatedly.
    const dst=new Uint32Array(data.data.buffer);
    for(let k=0;k<dst.length;k++)if(src[k]!==k)dst[k]=dst[src[k]];
  }
  g.putImageData(data,0,0);return c;
}
// Compare the visible paint against the quantized factory color without
// baking the factory skin into the user's editable layer.
function sampleColor(map,i,layout,k,out){
  const rgb=layout?.swatches?.[layout.source[k]]||0;
  const a=map[i+3]/255;
  out[0]=map[i]*a+(1-a)*(rgb>>11)*255/31;
  out[1]=map[i+1]*a+(1-a)*((rgb>>5)&63)*255/63;
  out[2]=map[i+2]*a+(1-a)*(rgb&31)*255/31;
  return a>0||!!layout?.swatches;
}
function selection(texture,layout,point,tool,brush,tolerance,mirror,mask=null){
  const w=texture.width,h=texture.height,n=w*h;
  const cell=i=>Math.floor((i%w+.5)*size/w)+size*Math.floor((Math.floor(i/w)+.5)*size/h);
  const x=Math.floor(point.x),y=Math.floor(point.y),seed=x+y*w;
  const at=cell(seed),center=layout?.source[at]??at;
  const part=tool==='part'||tool==='face',groups=layout?.parts,links=groups?.[tool];
  const triangles=groups?.labels;
  let component=links?.[triangles[center]];
  // A raster boundary can fall on a different pixel in the GPU and CPU maps.
  if(part&&triangles&&!component){
    for(const delta of [1,-1,size,-size]){
      component=links[triangles[center+delta]];
      if(component)break;
    }
    if(!component)return null;
  }
  const rgbMask=!part&&mask?.getContext('2d').getImageData(0,0,w,h).data;
  const onRGB=rgbMask&&rgbMask[4*seed+3]>0;
  const map=part||onRGB?null:texture.getContext('2d').getImageData(0,0,w,h).data;
  const ref=[0,0,0],rgb=[0,0,0],limit=3*(tolerance*2.55)**2;
  if(!part&&!onRGB&&!sampleColor(map,seed*4,layout,at,ref))return null;
  if(part&&!layout)return null;
  // The part label is sufficient when no second side needs to be matched.
  // Never flood or scan the atlas twice for a plain component selection.
  if(part&&component&&!mirror&&w===size&&h===size){
    const c=canvas(w,h),ctx=c.getContext('2d'),data=ctx.createImageData(w,h);
    const dst=new Uint32Array(data.data.buffer),source=layout.source;
    const rgb=parseInt(brush.slice(1),16);
    const rgba=0xff000000|((rgb&255)<<16)|(rgb&65280)|(rgb>>>16);
    for(let i=0;i<n;i++)if(links[triangles[source[i]]]===component)dst[i]=rgba;
    ctx.putImageData(data,0,0);return c;
  }
  const hit=new Uint8Array(n);
  const valid=i=>{
    const k=cell(i);
    if(layout&&layout.source[k]!==k)return false;
    if(part)return !component||links[triangles[k]]===component;
    if(rgbMask&&(onRGB||rgbMask[4*i+3]))return onRGB&&rgbMask[4*i+3]>0;
    if(!sampleColor(map,i*4,layout,k,rgb))return false;
    return (rgb[0]-ref[0])**2+(rgb[1]-ref[1])**2+(rgb[2]-ref[2])**2<=limit;
  };
  if(tool==='bucket'||part&&!component){
    // Flood only a continuous island, never the atlas gutters.
    const queue=new Int32Array(n);
    let tail=0;
    const add=i=>{if(!hit[i]){if(valid(i)){hit[i]=1;queue[tail++]=i;}else hit[i]=2;}};
    add(seed);
    if(!tail&&layout)add(Math.floor((center%size)*w/size)+Math.floor(Math.floor(center/size)*h/size)*w);
    if(!tail)return null;
    for(let i=0;i<tail;i++){
      const k=queue[i];
      if(k%w)add(k-1);if(k%w<w-1)add(k+1);
      if(k>=w)add(k-w);if(k<n-w)add(k+w);
    }
  }else for(let i=0;i<n;i++)if(valid(i))hit[i]=1;
  if(mirror&&layout){
    // Match the corresponding area on the opposite side. Never mirror by
    // flipping atlas X: the reverse faces can be packed anywhere.
    const {u,v,back}=layout,side=back[center],marks=new Uint8Array(1024*1024);
    const index=k=>(u[k]>>6)+(v[k]>>6)*1024;
    for(let i=0;i<n;i++)if(hit[i]===1){
      const k=cell(i);if(back[k]!==side)continue;
      const j=index(k);marks[j]=1;
      if(j%1024)marks[j-1]=1;if(j%1024<1023)marks[j+1]=1;
      if(j>=1024)marks[j-1024]=1;if(j<marks.length-1024)marks[j+1024]=1;
    }
    for(let i=0;i<n;i++){const k=cell(i);if(back[k]!==side&&marks[index(k)])hit[i]=1;}
  }
  const layer=canvas(w,h),ctx=layer.getContext('2d'),img=ctx.createImageData(w,h);
  const color=parseInt(brush.slice(1),16);
  for(let i=0;i<n;i++){
    let j=i;
    if(layout&&w===size&&h===size)j=layout.source[i];
    if(hit[j]!==1)continue;
    const k=i*4;
    img.data[k]=color>>16;img.data[k+1]=(color>>8)&255;img.data[k+2]=color&255;img.data[k+3]=255;
  }
  ctx.putImageData(img,0,0);return layer;
}
function board(ratio,resolution=designSize){
  const r=Math.max(.06,Math.min(16,ratio));
  return canvas(Math.round(resolution*Math.min(1,r)),Math.round(resolution*Math.min(1,1/r)));
}
function wrap(layout,image,mode,scale,x,y,angle,preview,drag=false){
  const c=board(layout.ratio,drag?768:designSize),g=c.getContext('2d',{willReadFrequently:true});
  if(!drag)g.imageSmoothingQuality='high';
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
  return bake(layout,c,true,null,drag?previewSize:size);
}

// Artwork coordinates are percentages of each weapon's side silhouette,
// independent of the arrangement and scale of islands on its texture.
function apex(weapon,layout,thumbnail=false){
  const c=board(thumbnail?1.6:layout.ratio,thumbnail?240:designSize),g=c.getContext('2d',{willReadFrequently:!thumbnail}),w=c.width,h=c.height;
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
      ctx.save();ctx.imageSmoothingQuality='high';ctx.translate(x,y);if(flip)ctx.scale(-1,1);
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
// Artwork lives in model space. The same vector shapes are used for tiny
// swatches and for the 4096 px source that is filtered into the 2K atlas.
function seedRandom(seed=47){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function tones(hex){
  const n=parseInt(hex.slice(1),16),rgb=[n>>16,(n>>8)&255,n&255];
  const mix=(to,t)=>'#'+rgb.map((v,i)=>Math.round(v+(to[i]-v)*t).toString(16).padStart(2,'0')).join('');
  const lum=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  return [hex,mix([246,249,255],lum>200?.76:.48),mix(lum<62?[147,161,182]:[12,15,29],lum<62?.53:.52),mix(lum<62?[244,247,252]:[4,6,13],.9)];
}
function path(g,points,color,stroke=0){
  g.beginPath();for(let j=0;j<points.length;j+=2)g.lineTo(points[j],points[j+1]);
  if(stroke){g.lineWidth=stroke;g.strokeStyle=color;g.stroke();}
  else{g.closePath();g.fillStyle=color;g.fill();}
}
function polygon(g,x,y,r,n,color,rotation=0,stroke=0){
  const points=[];
  for(let i=0;i<=n;i++){const a=i*2*Math.PI/n+rotation;points.push(x+Math.cos(a)*r,y+Math.sin(a)*r);}
  path(g,points,color,stroke);
}
function pattern(g,type,colors,scale=100,angle=0,seed=47){
  const {width:w,height:h}=g.canvas,rand=seedRandom(seed);
  const [base,light,mid,dark]=colors;
  g.fillStyle=base;g.fillRect(0,0,w,h);
  if(type==='solid')return;
  const unit=Math.max(w,h)/1024*scale/100;
  const rad=angle*Math.PI/180,cs=Math.abs(Math.cos(rad)),sn=Math.abs(Math.sin(rad));
  const W=(w*cs+h*sn)/unit,H=(h*cs+w*sn)/unit;
  g.save();g.translate(w/2,h/2);g.rotate(rad);g.scale(unit,unit);g.translate(-W/2,-H/2);
  const rect=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
  const line=(p,c,d)=>path(g,p,c,d);
  if(type==='camo'){
    for(const [color,r,density] of [[mid,60,1.08],[dark,40,.56],[light,22,.29]]){
      for(let j=0;j<density*(W+100)*(H+100)/(r*r*3);j++){
        g.save();g.translate(rand()*(W+160)-80,rand()*(H+160)-80);g.rotate(rand()*1.7-.85);g.scale(1.7,.91);
        const points=Array.from({length:16},(_,i)=>{
          const a=Math.PI*i/8,radius=r*(.37+rand()*.91);
          return [Math.cos(a)*radius,Math.sin(a)*radius];
        });
        g.beginPath();
        for(let i=0;i<=16;i++){
          const [x,y]=points[i%16],[nx,ny]=points[(i+1)%16];
          if(!i)g.moveTo((x+nx)/2,(y+ny)/2);else g.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2);
        }
        g.fillStyle=color;g.fill();g.restore();
      }
    }
  }else if(type==='digital'){
    for(let i=0;i<(W+80)*(H+80)/970;i++){
      const c=[mid,mid,dark,dark,light,base][Math.floor(rand()*6)];
      let x=Math.floor(rand()*(W/12+10)-5)*12,y=Math.floor(rand()*(H/12+6)-3)*12;
      for(let j=0;j<4;j++){rect(x,y,12*(1+Math.floor(rand()*4)),12*(1+Math.floor(rand()*2)),c);x+=rand()<.5?12:-12;y+=rand()<.5?-12:12;}
    }
  }else if(type==='carbon'){
    rect(0,0,W,H,dark);
    for(let y=-26,row=0;y<H+30;y+=24,row++)for(let x=-26;x<W+30;x+=24){
      g.save();g.translate(x+12,y+12);g.rotate(((row+Math.round((x+26)/24))%2)*Math.PI/2);
      const grad=g.createLinearGradient(-12,0,12,0);
      [dark,mid,base,mid,dark].forEach((c,i)=>grad.addColorStop(i/4,c));
      rect(-12,-11.6,24,23.2,grad);
      g.globalAlpha=.46;for(let i=-9;i<11;i+=5)rect(-10,i,20,1.15,light);g.restore();
    }
  }else if(type==='tiger'){
    // Interleaving tapered stripes with a fork along the grain.
    for(let y=-205;y<H+210;y+=268)for(let x=-170;x<W+165;x+=93){
      g.save();g.translate(x+rand()*22,y+rand()*58);g.rotate(.26+rand()*.21);
      g.scale(.74+rand()*.54,1+rand()*.4);
      const bend=rand()*25-12,branch=rand()>.24;
      for(const [dx,c] of [[-5,light],[6,mid],[0,dark]]){
        g.save();g.translate(dx,0);g.fillStyle=c;g.beginPath();g.moveTo(-33,-150);
        g.bezierCurveTo(-8,-88,27+bend,-85,14,-28);
        if(branch){
          g.quadraticCurveTo(25,-29,46,-84);g.quadraticCurveTo(42,-30,10,-6);
        }
        g.bezierCurveTo(-1,34,32,55,17,142);
        g.bezierCurveTo(16,65,-36,43,-19,-22);
        g.bezierCurveTo(-8,-73,-36+bend,-91,-33,-150);g.fill();g.restore();
      }
      g.restore();
    }
  }else if(type==='hex'){
    rect(0,0,W,H,dark);
    const r=31,d=Math.sqrt(3)*r;
    for(let x=-r,i=0;x<W+r;x+=1.5*r,i++)for(let y=-d+(i%2)*d/2;y<H+d;y+=d){
      polygon(g,x,y,r-1,6,rand()<.4?mid:base);polygon(g,x,y,r-5,6,light,0,1.4);
      if(rand()<.21)polygon(g,x,y,9,6,dark);
    }
  }else if(type==='scale'){
    for(let y=-50,row=0;y<H+64;y+=25,row++)for(let x=-70+(row%2)*32;x<W+70;x+=64){
      for(const [r,c] of [[34,dark],[31,light],[28,mid],[23,base]]){
        g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI);g.fill();
      }
    }
  }else if(type==='circuit'){
    for(let y=-45;y<H+32;y+=62)for(let x=-90;x<W+50;x+=206){
      const offset=rand()*65;
      for(let j=0;j<4;j++){
        const a=x+offset+j*9,b=y+j*10,c=[dark,light,mid,dark][j];
        line([a,b,a+48,b,a+68,b+20,a+136,b+20],c,3.8);
        polygon(g,a,b,5,12,c);polygon(g,a+136,b+20,5,12,c);
      }
    }
  }else if(type==='contour'||type==='wood'){
    const wood=type==='wood';
    for(let y=-110,row=0;y<H+116;y+=wood?8:15,row++){
      const pts=[];
      for(let x=-12;x<W+15;x+=3){
        const t=y*.009;
        const dy=wood?9*Math.sin(x*.013+t*4)+6*Math.cos(x*.023+t)+12*Math.sin(x*.005-t*5):
          42*Math.sin(x*.010+t)+20*Math.sin(x*.021-t*1.6)+9*Math.cos(x*.037+t*2);
        pts.push(x,y+dy);
      }
      line(pts,[mid,light,mid,dark,mid][row%5],wood?.85+rand()*3.5:row%5===0?4:2.4);
    }
  }else if(type==='shards'){
    for(let i=0;i<80+W*H/4300;i++){
      const x=rand()*(W+240)-120,y=rand()*(H+180)-90,l=38+rand()*130;
      path(g,[x,y,x+l*.56,y-l*.06,x+l,y-l*(.3+rand()*.58)],colors[i%4]);
    }
  }else if(type==='star'){
    for(let i=0;i<30+W*H/2200;i++){
      const x=rand()*W,y=rand()*H,r=rand()**3*16+1.5,c=[light,dark,mid,light][i%4];
      if(r<6)polygon(g,x,y,r,10,c);else path(g,[x-r,y,x-r*.22,y-r*.21,x,y-r*1.4,x+r*.22,y-r*.21,x+r,y,x+r*.22,y+r*.21,x,y+r*1.4,x-r*.22,y+r*.21],c);
    }
  }
  g.restore();
}
// The studio owns one isolated projector. The game context is never touched.
// The maps already contain the nearest valid texel in the UV gutters. Let
// hardware sample the same fractional mip levels as the CPU implementation.
let projector,projectorIdle;
function releaseProjector(){
  clearTimeout(projectorIdle);
  projector?.dispose?.();
  projector=null;
}
function createProjector(){
  const target=new OffscreenCanvas(size,size);
  const gl=target.getContext('webgl2',{alpha:false,depth:false,stencil:false,antialias:false,failIfMajorPerformanceCaveat:true});
  if(!gl)return null;
  const dispose=()=>gl.getExtension('WEBGL_lose_context')?.loseContext();
  try{
    const program=gl.createProgram();
    function attach(type,code){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\n'+code);
      gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.);}');
    attach(gl.FRAGMENT_SHADER,`
      precision highp float;
      precision highp usampler2D;
      uniform usampler2D uMap,vMap,light,lodMap;
      uniform sampler2D ink;
      out vec4 color;
      void main(){
        ivec2 at=ivec2(gl_FragCoord.xy);
        at.y=textureSize(uMap,0).y-1-at.y;
        vec2 uv=vec2(texelFetch(uMap,at,0).r,texelFetch(vMap,at,0).r)/65536.;
        float lod=float(texelFetch(lodMap,at,0).r)/16.;
        float intensity=float(texelFetch(light,at,0).r)/255.;
        color=vec4(textureLod(ink,uv,lod).rgb*intensity,1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Projection unavailable');
    gl.useProgram(program);gl.disable(gl.DITHER);
    const T=gl.TEXTURE_2D;
    const maps=['uMap','vMap','light','lodMap','ink'].map((name,i)=>{
      const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(T,tex);
      gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,i===4?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);
      gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,i===4?gl.LINEAR:gl.NEAREST);
      gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program,name),i);return tex;
    });
    let last;
    return {dispose,draw(layout,art){
      if(last!==layout){
        [layout.u,layout.v,layout.shade,layout.footprint].forEach((data,i)=>{
          gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(T,maps[i]);
          gl.texImage2D(T,0,i<2?gl.R16UI:gl.R8UI,size,size,0,gl.RED_INTEGER,i<2?gl.UNSIGNED_SHORT:gl.UNSIGNED_BYTE,data);
        });
        gl.activeTexture(gl.TEXTURE4);last=layout;
      }
      gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);
      gl.generateMipmap(T);gl.drawArrays(gl.TRIANGLES,0,3);
      if(gl.isContextLost()||gl.getError())throw Error('Projection failed');
      const output=canvas(size,size);
      output.getContext('2d').drawImage(target,0,0);
      return output;
    }};
  }catch{dispose();return null;}
}
function projectOpaque(layout,art){
  if(layout.footprint&&projector!==false){
    try{
      projector??=createProjector()||false;
      if(projector){
        clearTimeout(projectorIdle);
        projectorIdle=setTimeout(releaseProjector,12000);
        return projector.draw(layout,art);
      }
    }catch{releaseProjector();projector=false;}
  }
  return bake(layout,art);
}
function material(layout,type,colors,scale,angle){
  const art=board(layout.ratio);pattern(art.getContext('2d'),type,colors,scale,angle);
  return projectOpaque(layout,art);
}
// Fit each paint scheme to the side silhouette. Rotate the composition
// for upright melee weapons, with the accents running along the blade.
const finishes=['Apex','Aurora','Wildfire','Sakura','Glacier','Viper','Circuit','Rally'];
function finish(name,weapon,layout,thumbnail=false){
  if(name==='Apex')return apex(weapon,layout,thumbnail);
  const c=board(thumbnail?1.95:layout.ratio,thumbnail?288:designSize);
  const g=c.getContext('2d',{willReadFrequently:!thumbnail}),vertical=c.height>c.width;
  const w=Math.max(c.width,c.height),h=Math.min(c.width,c.height),H=h/w*1000;
  const seed=Array.from(weapon).reduce((a,ch)=>a*31+ch.charCodeAt(0)>>>0,73),rand=seedRandom(seed);
  if(name==='Circuit')pattern(g,'circuit',['#161435','#852dfa','#404299','#261657'],72,-24,seed);
  if(name==='Viper')pattern(g,'tiger',['#aadd13','#eeff73','#519e29','#061711'],91,-14,seed);
  if(name==='Glacier')pattern(g,'shards',['#e8fbff','#8ce3fb','#33bbd0','#3873b2'],100,7,seed);
  if(vertical){g.translate(0,c.height);g.rotate(-Math.PI/2);}
  g.scale(w/1000,w/1000);
  const gradient=(...colors)=>{
    const l=g.createLinearGradient(0,0,0,H);
    colors.forEach((v,i)=>l.addColorStop(i/(colors.length-1),v));return l;
  };
  const rect=(col,x,y,width,height)=>{g.fillStyle=col;g.fillRect(x,y,width,height);};
  const slash=(x,a,b,d,col)=>path(g,[x,0,x+a,0,x+a+d,H,x+d+b,H],col);
  // Approximate height of the receiver and location of the grip. Banded
  // highlights should meet the upper body, not the empty part of the frame.
  const [rail,grip]=({Shark:[.41,775],Revolver:[.36,807],VITA:[.35,458],SCAR:[.39,432],'MAC-10':[.29,230],'AR-9':[.32,334],Weatie:[.34,292],M60:[.39,675]})[weapon]||[.29,640];
  const y=H*(thumbnail||vertical?.50:rail),black='#090f20',frost='#e7fbff';
  if(name==='Aurora'||name==='Wildfire'){
    const ice=name==='Aurora';
    rect(ice?gradient('#131037','#16284c','#382057','#0c1024'):gradient('#271524','#621914','#210d1c','#0c0b10'),0,0,1000,H);
    const colors=ice?['#9859fd','#2e75fa','#00d1bc','#9dffe2']:['#cf1853','#ff4619','#ff9e22','#ffef91'];
    for(let i=0;i<195;i++)polygon(g,rand()*1000,rand()*H,rand()*2.2+.65,6,ice?frost:colors[i%4]);
    for(let i=0;i<4;i++){
      const drift=(i-1.6)*H*.064;
      const grad=g.createLinearGradient(0,y+drift-H*.35,0,y+drift+H*.22);
      grad.addColorStop(0,colors[i]+'00');grad.addColorStop(.65,colors[i]+'59');grad.addColorStop(1,colors[i]);
      const points=[];
      for(let x=-3;x<=1010;x+=3){
        const z=drift+y+Math.sin(x*.012+i*.62)*H*.105+Math.cos(x*.023)*H*.051;
        points.push(x,z+(ice?0:Math.sin(.067*x+i)*H*.047));
      }
      path(g,points.concat([1008,-5,-5,-5]),grad);path(g,points,colors[i],i===3?4:7);
    }
    const ridge=[-1,H];
    for(let i=0;i<=30;i++)ridge.push(i*34,H*(.38+rand()*.32));
    path(g,ridge.concat([1002,H]),black);path(g,ridge,colors[1],2);
    for(let i=0;i<3;i++)slash(grip+104+i*35,18,3,-H*.48,colors[i]);
  }else if(name==='Sakura'){
    rect(gradient('#ffe5de','#edb2c5','#a97298','#492148'),0,0,1000,H);
    polygon(g,745,y,H*.24,96,'#fa526c');
    for(let j=0;j<3;j++){
      const z=H*(.46+j*.15);
      path(g,[-1,H,-1,z,155,z-27,327,z,482,z-47,540,z-16,702,z-85,883,z-15,1003,z-50,1003,H],['#a65474','#703958','#391831'][j]);
    }
    for(const dir of [1,-1]){
      g.save();if(dir<0){g.translate(1000,0);g.scale(-1,1);}
      const points=[-2,y+22,132,y-17,193,y+5,296,y-32,402,y-10];
      path(g,points,'#261626',11);
      for(let j=0;j<18;j++){
        const i=Math.floor(rand()*4)*2,x=points[i]+rand()*85,z=points[i+1]+rand()*H*.26-H*.13;
        path(g,[points[i],points[i+1],x,z],'#351528',4);
        for(let l=0;l<3;l++){
          const a=x+rand()*53-25,b=z+rand()*50-25,r=5+rand()*12;
          g.save();g.translate(a,b);g.rotate(rand()*Math.PI);
          for(let petal=0;petal<5;petal++){
            g.rotate(2*Math.PI/5);g.fillStyle=['#fff2e4','#fb7c9f','#ffbfc9'][l];
            g.beginPath();g.ellipse(r*.64,0,r*.75,r*.46,0,0,Math.PI*2);g.fill();
          }
          polygon(g,0,0,r*.28,9,'#b5354e');g.restore();
        }
      }
      g.restore();
    }
  }else if(name==='Rally'){
    rect(gradient('#fff9ec','#dad9cc','#f6f2e7','#8096ad'),0,0,1000,H);
    slash(-80,435,0,-H*.55,'#1d334c');slash(245,72,0,-H*.55,'#f96121');
    slash(207,24,0,-H*.55,'#ffb81d');slash(643,245,0,-H*.7,'#e32531');
    for(let i=0;i<3;i++)slash(910+i*38,22,0,-H*.7,black);
    for(let i=0;i<16;i++)for(let j=0;j<3;j++)if((i+j)%2===0)rect(black,383+14*i,y+14*j-16,14,14);
    rect(black,0,y+33,1000,6);rect('#fc5b2b',0,y+40,1000,7);
  }else{
    const accent=name==='Viper'?'#d8ff18':name==='Circuit'?'#1afdf6':frost;
    const edge=name==='Viper'?'#40de80':name==='Circuit'?'#fc49db':'#1675b7';
    slash(0,155,0,-H*.5,black);slash(185,15,0,-H*.5,accent);
    slash(650,345,0,-H*.62,black);slash(622,15,0,-H*.62,edge);
    for(let i=0;i<4;i++)slash(706+i*48,20,0,-H*.62,i===0?accent:edge);
    const steps=[-2,y,230,y,286,y+H*.13,510,y+H*.13,601,y-H*.06,1002,y-H*.06];
    path(g,steps,black,20);path(g,steps,accent,7);
    polygon(g,510,y+H*.13,18,6,black);polygon(g,510,y+H*.13,12,6,edge,0,5);
    for(let i=0;i<5;i++)rect(accent,366+i*26,y-H*.12,13,6);
  }
  return thumbnail?c:projectOpaque(layout,c);
}
window.__KS_SKIN_WRAP__={releaseProjector,tones,pattern,material,finishes,finish,selection,sampleColor,project,wrap,apex,logo,bake,size,previewSize,branded};
})();
