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
      uniform usampler2D uMap,vMap,light,lodMap,sideMap;
      uniform sampler2D ink,rearInk;
      uniform bool lettered;
      out vec4 color;
      void main(){
        ivec2 at=ivec2(gl_FragCoord.xy);
        at.y=textureSize(uMap,0).y-1-at.y;
        vec2 uv=vec2(texelFetch(uMap,at,0).r,texelFetch(vMap,at,0).r)/65536.;
        float lod=float(texelFetch(lodMap,at,0).r)/16.;
        float intensity=float(texelFetch(light,at,0).r)/255.;
        bool rear=lettered&&texelFetch(sideMap,at,0).r!=0u;
        vec3 paint=rear?textureLod(rearInk,uv,lod).rgb:textureLod(ink,uv,lod).rgb;
        color=vec4(paint*intensity,1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Projection unavailable');
    gl.useProgram(program);gl.disable(gl.DITHER);
    const T=gl.TEXTURE_2D;
    const lettered=gl.getUniformLocation(program,'lettered');
    const maps=['uMap','vMap','light','lodMap','ink','sideMap','rearInk'].map((name,i)=>{
      const artwork=i===4||i===6;
      const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(T,tex);
      gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,artwork?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);
      gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,artwork?gl.LINEAR:gl.NEAREST);
      gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      // Complete the optional samplers without allocating a second full atlas.
      if(i===5)gl.texImage2D(T,0,gl.R8UI,1,1,0,gl.RED_INTEGER,gl.UNSIGNED_BYTE,null);
      if(i===6)gl.texImage2D(T,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.uniform1i(gl.getUniformLocation(program,name),i);return tex;
    });
    let last,side;
    return {dispose,draw(layout,art,reverse){
      if(last!==layout){
        [layout.u,layout.v,layout.shade,layout.footprint].forEach((data,i)=>{
          gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(T,maps[i]);
          gl.texImage2D(T,0,i<2?gl.R16UI:gl.R8UI,size,size,0,gl.RED_INTEGER,i<2?gl.UNSIGNED_SHORT:gl.UNSIGNED_BYTE,data);
        });
        last=layout;
      }
      gl.uniform1i(lettered,reverse?1:0);
      if(reverse){
        if(side!==layout.back){
          gl.activeTexture(gl.TEXTURE5);
          gl.texImage2D(T,0,gl.R8UI,size,size,0,gl.RED_INTEGER,gl.UNSIGNED_BYTE,layout.back);
          side=layout.back;
        }
        gl.activeTexture(gl.TEXTURE6);
        gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,reverse);
        gl.generateMipmap(T);
      }
      gl.activeTexture(gl.TEXTURE4);
      gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);
      gl.generateMipmap(T);gl.drawArrays(gl.TRIANGLES,0,3);
      if(gl.isContextLost()||gl.getError())throw Error('Projection failed');
      const output=canvas(size,size);
      output.getContext('2d').drawImage(target,0,0);
      return output;
    }};
  }catch{dispose();return null;}
}
function projectOpaque(layout,art,reverse=null){
  if(layout.footprint&&projector!==false){
    try{
      projector??=createProjector()||false;
      if(projector){
        clearTimeout(projectorIdle);
        projectorIdle=setTimeout(releaseProjector,12000);
        return projector.draw(layout,art,reverse);
      }
    }catch{releaseProjector();projector=false;}
  }
  return bake(layout,art,true,reverse);
}
function material(layout,type,colors,scale,angle){
  const art=board(layout.ratio);pattern(art.getContext('2d'),type,colors,scale,angle);
  return projectOpaque(layout,art);
}
// The graphic collection draws in the same 1000-unit side view as the
// illustrated finishes. All ornaments are rendered at selection time.
function pixels(g,rows,colors,unit){
  for(const [j,row] of rows.entries()){
    for(let i=0;i<row.length;i++){
      const ink=colors[row[i]];
      if(ink){
        g.fillStyle=ink;
        g.fillRect((i-row.length/2)*unit,(j-rows.length/2)*unit,unit+.14,unit+.14);
      }
    }
  }
}
const graphics={
  Glitch({g,X,Y,H,R,rand,bg,at,glow,maskAngle}){
    bg('#08091e','#101635','#090314');
    const rgb=['#fb0057','#50f994','#00cfff'];
    for(let i=0;i<112;i++){
      const x=rand()*1000,y=i<48?Y+(rand()-.5)*R*1.35:rand()*H;
      const s=3+rand()**2*20,w=rand()<.64?s:s*3.3;
      for(let j=0;j<3;j++){
        g.fillStyle=rgb[j]+(i%3===0?'ee':'70');
        g.fillRect(x+j*s*.45,y+s*.12*j,w,s);
      }
      g.fillStyle='#0c0a23';g.fillRect(x-w,y+s*.35,w*1.6,s*.24);
    }
    const mask=['...#####...','..#######..','.#########.','###########',
      '###########','##..###..##','#....#....#','##..###..##',
      '.####.####.','...#####...','...#.#.#...'];
    at(X,Y,R/100,maskAngle,()=>{
      glow(0,0,147,'#3800dfb0');
      for(const [shift,ink] of [[-13,'#ff0050'],[13,'#00edff'],[0,'#e6ffff']]){
        for(let i=0;i<mask.length;i++){
          const dx=i===3?17:i===8?-14:0;
          at(dx+shift,(i-5)*14,1,0,()=>pixels(g,[mask[i]],{'#':ink},14));
        }
      }
      g.fillStyle='#050916';g.fillRect(-94,-21,199,3);g.fillRect(-115,33,197,4);
      g.fillStyle='#ff3d8d';g.fillRect(43,39,89,5);g.fillRect(-126,-51,78,5);
    });
  },
  'Comic Boom'({g,X,Y,R,H,rand,bg,tile,at,star,tau,mark,vertical}){
    const ink='#150d26';
    bg('#ff3154','#fb1643','#ba1245');
    tile(24,22,t=>{
      t.fillStyle='#63084495';t.beginPath();t.arc(12,12,6,0,tau);t.fill();
    });
    function burst(x,y,r,n,col,aspect){
      const pts=[];
      for(let i=0;i<2*n;i++){
        const a=i*Math.PI/n,l=r*(i%2 ? .54 : .81+rand()*.32);
        pts.push(x+Math.cos(a)*l*aspect,y+Math.sin(a)*l);
      }
      pts.push(pts[0],pts[1]);path(g,pts,col);path(g,pts,ink,r*.035);
    }
    for(const dir of [-1,1]){
      const x=X+dir*(dir===1?1000-X:X)*.78;
      burst(x,Y,R*.86,9,'#20d7ff',1.31);
      star(x,Y,31,'#fffdf5');
    }
    for(let i=0;i<27;i++)star(rand()*1000,rand()*H,4+rand()*12,'#fff7dd');
    burst(X,Y,R*1.48,15,'#fffefa',1.62);burst(X,Y,R*1.24,13,'#ff9400',1.64);
    burst(X,Y,R*.93,12,'#ffec27',1.77);
    // Hand-lettered outlines. Flip the lettering separately on the rear.
    at(X,Y,R/100,-.13,()=>mark(0,0,ctx=>{
      ctx.transform(1,0,-.17,1,0,0);ctx.lineJoin='round';
      ctx.scale(vertical ? .76 : 1,1);
      const word=new Path2D('M-108 -31H-87Q-65 -32 -66 -16Q-66 -5 -74 -2Q-63 2 -64 14Q-64 31 -86 31H-108Z M-94 -19V-7H-88Q-80 -7 -80 -14Q-80 -20 -94 -19Z M-94 5V19H-88Q-78 19 -78 12Q-78 5 -94 5Z M30 31V-31H48L56 1L66 -31H83V31H70V-3L62 31H51L43 -3V31Z M92 -31H111L105 11H93Z M91 17H106V31H91Z');
      for(const x of [-41,4]){
        word.moveTo(x+21,0);word.ellipse(x,0,21,32,0,0,Math.PI*2);
        word.moveTo(x+7,0);word.ellipse(x,0,7,18,0,0,Math.PI*2);
      }
      ctx.translate(4,7);ctx.lineWidth=10;ctx.strokeStyle=ink;ctx.stroke(word);
      ctx.translate(-4,-7);ctx.lineWidth=9;ctx.stroke(word);
      ctx.fillStyle='#ff3154';ctx.fill(word,'evenodd');
      ctx.translate(0,-3);ctx.fillStyle='#fffef9';ctx.fill(word,'evenodd');
    }));
  },
  Origami({g,X,Y,R,H,rand,bg,at,linear,maskAngle}){
    bg('#f8ebd3','#fffbf6','#b0c5d5');
    // A continuous folded sheet with matching vertices on neighbouring facets.
    const paper=['#fffaf0','#cddee4','#fff4d8','#efc2a8','#a7bbcd','#eee9e7'];
    const step=127;
    const row=j=>Array.from({length:11},(_,i)=>[(i-1)*step+rand()*57,j*step+rand()*67]);
    let prev=row(-1);
    for(let j=0;j<=Math.ceil(H/step);j++){
      const next=row(j);
      for(let i=0;i<10;i++){
        const a=prev[i],b=prev[i+1],c=next[i],d=next[i+1];
        const shade=()=>paper[Math.floor(rand()*paper.length)];
        path(g,[...a,...b,...c],linear(...a,...c,shade(),'#fffcf2'));
        path(g,[...b,...d,...c],linear(...b,...d,'#acb8ca',shade()));
        path(g,[...b,...c],'#ffffffbe',1.6);
      }
      prev=next;
    }
    at(X,Y,R/100,maskAngle,()=>{
      const fold=(points,col)=>path(g,points,col);
      fold([-118,-4,-74,1,-17,32,104,-55,44,55,18,96,-12,56,-75,18],'#3b1b303a');
      fold([-9,43,-88,-83,-21,-44,34,13],'#b72732');
      fold([-88,-83,-4,19,-21,-44],'#ff8b67');
      fold([-117,-16,-84,-45,-9,24,-19,44,-81,-27],'#df393a');
      fold([-117,-16,-84,-45,-81,-27],'#78182e');
      fold([-84,-45,-19,44,-7,22],'#ff7965');
      fold([-32,28,111,1,17,60],'#92213b');
      fold([-21,24,106,-82,35,36,13,57],'#f43636');
      fold([-21,24,106,-82,7,29],'#ff9780');
      fold([7,29,106,-82,35,36],linear(9,24,72,6,'#cb1729','#fa5238'));
      fold([-32,28,7,29,17,78],'#fd6048');
      fold([7,29,35,36,17,78],'#c51a37');
    });
  },
  'X-Ray'({g,X,Y,R,H,at,bg,glow,oval,dot,tau}){
    bg('#020c23','#06284a','#010d21');
    const ice='#d7feff',blue='#2690ed',mist='#7be6ff9e';
    function wheel(x,y,r,turn){
      glow(x,y,r*1.6,'#158bff91');
      at(x,y,r/100,turn,()=>{
        dot(0,0,85,'#041831c0');
        const edge=[];
        for(let i=0;i<14;i++){
          for(const [a,d] of [[0,84],[.16,100],[.57,100],[.73,84]]){
            const angle=tau*(i+a)/14;
            edge.push(Math.cos(angle)*d,Math.sin(angle)*d);
          }
        }
        edge.push(84,0);
        path(g,edge,mist,9);path(g,edge,ice,2.7);
        for(const n of [11,25,66,74])oval(0,0,n,n,n===66?ice:mist,0,3.8);
        for(let i=0;i<6;i++){
          g.rotate(tau/6);
          oval(43,0,12,16,ice,0,2.8);
        }
      });
    }
    for(const dir of [-1,1]){
      const len=(dir>0?1000-X:X);
      at(X,Y,1,0,()=>{
        g.scale(dir,1);
        for(const dy of [-.61,0,.61]){
          const y=dy*R;
          for(const [w,col] of [[R*.26,'#2cbbff66'],[R*.19,'#051c39'],[R*.055,mist]])
            path(g,[0,y,len,y],col,w);
        }
        if(dir<0){
          for(let i=R*1.46;i<len*.8;i+=Math.max(12,R*.17)){
            path(g,[i,-R*.24,i+R*.12,R*.24],blue,7);
            path(g,[i,-R*.24,i+R*.12,R*.24],ice,2.3);
          }
        }else{
          const x=len*.46;
          path(g,[x,-R*.31,len*.8,-R*.31,len*.8,R*.31,x,R*.31,x,-R*.31],mist,4);
          for(let i=0;i<5;i++){
            const cx=x+R*.14+i*len*.056;
            glow(cx,0,R*.25,'#4abcffba');oval(cx,0,R*.065,R*.21,ice,0,2.5);
          }
        }
        for(let i=0;i<3;i++)path(g,[len*.81+i*9,-R*.27,len*.81+i*9,R*.27],ice,3);
      });
    }
    wheel(X,Y,R*.86,.26);wheel(X+R*1.02,Y-R*.58,R*.43,0);
    wheel(X-R*.94,Y+R*.8,R*.5,.1);
    for(let i=0;i<4;i++){
      const x=X-R*(.38+i*.47);
      path(g,[x,Y+R*1.1,x-R,H],mist,6);
      path(g,[x+1,Y+R*1.1,x-R+1,H],ice,1.8);
    }
    for(let i=0;i<2;i++){
      const x=X+R*(1.15+i*.45);
      path(g,[x,Y+R*.61,x+R*.55,Y+R*1.75,x+R*1.05,H],mist,5);
    }
  },
  Aquarium({g,X,Y,R,H,at,bg,glow,oval,dot,linear,shape,rand,maskAngle}){
    bg('#58f6e2','#079aca','#055099','#06225d','#070f39');
    for(let i=0;i<13;i++){
      const x=rand()*1200;
      path(g,[x,0,x+rand()*97,0,x-H*.29,H,x-H*.54,H],linear(0,0,0,H,'#a8fff950','#baf8ff00'));
    }
    for(let i=0;i<64;i++){
      const x=rand()*1000,y=rand()*H,r=2+rand()**3*10;
      oval(x,y,r,r,'#c7ffff92',0,1.4);dot(x-r*.36,y-r*.42,r*.19,'#efffff');
    }
    function fish(x,y,r,turn,main){
      at(x,y,r/100,turn,()=>{
        const ink='#071842',orange=main?'#ff7b12':'#ffce23';
        if(!main)g.scale(-1,1);
        shape('M-65 -3Q-129 -70 -111 -4Q-129 66 -65 10Z',orange,ink,4);
        shape('M-44 -29Q-3 -97 42 -35L23 -22Z',orange,ink,4);
        shape('M-30 27Q-3 80 22 35Z',orange,ink,4);
        const body='M-81 1C-35 -56 32 -67 77 -14Q95 9 68 23C17 58 -43 43 -81 1Z';
        shape(body,linear(0,-39,0,39,'#fff78b',orange,main?'#f34306':'#ff9b0a'),ink,5);
        if(main){
          g.save();g.clip(new Path2D(body));
          for(const d of ['M-65 -22Q-42 -6 -58 25','M-23 -47Q-37 -7 -12 47','M36 -48Q9 -5 36 52']){
            shape(d,null,ink,24);shape(d,null,'#fffdf3',15);
          }
          g.restore();
          shape('M8 5Q-39 -8 -23 18Q-12 30 8 5Z','#ff9916',ink,3.5);
        }
        dot(52,-8,11,ink);dot(56,-12,4,'#ffffff');
        shape('M58 10Q66 17 77 9',null,ink,3);
      });
    }
    for(let i=0;i<43;i++){
      const x=rand()*1000;
      at(x,H,.4+rand()*.95,rand()*.8-.4,()=>{
        shape('M0 12Q-51 -66 -9 -96Q19 -121 0 -162Q51 -127 16 -79Q-9 -52 14 7Z',i%3?'#00767b':'#04b69c');
      });
    }
    for(const dir of [-1,1]){
      const x=X+dir*(dir===1?1000-X:X)*.49;
      for(let j=0;j<4;j++)fish(x+dir*(j%2)*R*.93,Y+R*(j*.44-.52),R*(.42-j*.044),maskAngle-.15,false);
    }
    glow(X,Y,R*1.5,'#00edff80');fish(X,Y,R*.87,maskAngle-.12,true);
    for(let i=0;i<4;i++)oval(X+R*(.86+i*.1),Y-R*(.09+i*.26),4+i,4+i,'#f2ffffda',0,2);
  },
  Circuit({g,X,Y,R,H,at,rand,bg,glow,linear,dot,shape}){
    bg('#001a19','#011118','#011317','#052827');
    const mint='#42ffbb',bright='#c5ffe7',teal='#087d66';
    function trace(pts,lit){
      if(lit)path(g,pts,'#06ff9970',7);
      path(g,pts,lit?mint:teal,lit?2.7:1.9);
      const x=pts[pts.length-2],y=pts[pts.length-1];
      dot(x,y,5.9,lit?bright:'#c49149');dot(x,y,2.8,'#02302e');
      if(lit)glow(x,y,22,'#17ffbba0');
    }
    for(let i=0;i<64;i++){
      const x=Math.floor(rand()*50)*20,y=Math.floor(rand()*H/15)*15;
      trace([x,y,x+42,y,x+73,y+31,x+108,y+31],i%7===0);
    }
    for(let a=0;a<4;a++)at(X,Y,R/100,a*Math.PI/2,()=>{
      for(let i=-5;i<=5;i++){
        const d=i*11,len=126+rand()*92,bend=d*.86;
        trace([d,-61,d,-len,d+bend,-len-Math.abs(bend),d+bend,-len-38-rand()*260],i%3!==0);
        path(g,[d,-64,d,-83],'#f6ce69',5.3);
      }
    });
    glow(X,Y,R*1.7,'#12ffb270');
    at(X,Y,R/100,0,()=>{
      shape('M-67 -67H67V67H-67Z','#08171b','#abffe9',3);
      shape('M-52 -52H52V52H-52Z',linear(-50,-45,42,50,'#069072','#013438','#1eda86'),mint,3);
      polygon(g,0,0,40,6,bright,0,3);
      polygon(g,0,0,23,6,mint,0);
      dot(-59,-59,3.5,'#ffec93');glow(0,0,68,'#77ffcf90');
    });
  },
  'Candy Rush'({g,X,Y,H,R,rand,bg,linear,oval,dot,at,tau,shape}){
    bg('#85fff1','#41e7ed','#ffe689','#ffa67a','#f181cd');
    const sweets=['#f4459e','#ffe176','#ffffff','#80ffeb','#975aff'];
    function drip(y,depth,top,bottom){
      g.beginPath();g.moveTo(-2,-2);g.lineTo(-2,y);
      let x=-2;
      while(x<1002){
        const d=(.2+rand()*.8)*depth,w=15+rand()*22;
        g.bezierCurveTo(x+w*.6,y,x,y+d,x+w,y+d);
        g.bezierCurveTo(x+2*w,y+d,x+1.4*w,y,x+2*w,y);
        x+=w*2;
      }
      g.lineTo(x,-2);g.closePath();g.lineWidth=12;g.strokeStyle='#aa326554';g.stroke();
      g.lineWidth=5;g.strokeStyle='#fff9f1';g.stroke();
      g.fillStyle=linear(0,y,0,y+depth,top,bottom);g.fill();
    }
    drip(Y+R*.37,R*1.12,'#fff2bc','#ff9cca');
    drip(Y-R*.36,R*1.24,'#fe81be','#f93f99');
    for(let i=0;i<100;i++){
      const x=rand()*1000,y=rand()*H;
      oval(x,y,10,3.8,sweets[i%5],rand()*tau);
    }
    function candy(x,y,r,turn){
      at(x,y,r/100,turn,()=>{
        dot(4,8,98,'#a8046870');dot(0,0,100,'#ffffff');
        for(let j=0;j<8;j++){
          g.rotate(tau/8);
          shape('M0 0Q41 -3 13 -94Q33 -91 53 -78Q58 -4 0 0Z',j%2?'#ee3489':'#ff829a');
        }
        dot(0,0,94,linear(-25,-89,28,95,'#ffffff5e','#ffffff00','#cf1a6352'));
        oval(-36,-58,30,9,'#ffffffd2',-.5);
      });
    }
    for(const dir of [-1,1]){
      const x=X+dir*(dir===1?1000-X:X)*.66;
      candy(x,Y,R*.43,.5);
    }
    candy(X,Y,R*.83,-.2);
  },
  Graffiti({g,X,Y,H,R,bg,rand,at,shape,dot,maskAngle,tau}){
    const dark='#110925',paints=['#ff2087','#923fff','#05e5ec','#ffe007'];
    bg('#1c1031','#302054','#150a2e');
    function splash(x,y,r,col){
      dot(x,y,r*.54,col);
      for(let j=0;j<29;j++){
        const a=rand()*tau,l=rand()*r*1.27;
        dot(x+Math.cos(a)*l,y+Math.sin(a)*l,1+rand()**3*r*.18,col);
      }
      const dx=x+(rand()-.5)*r*.58;
      path(g,[dx,y,dx,y+r*1.8],col,5);dot(dx,y+r*1.8,5,col);
    }
    for(let i=0;i<23;i++)splash(rand()*1000,rand()*H,32+rand()*51,paints[i%3]);
    for(let x=28,i=0;x<1040;x+=134,i++){
      at(x,Y,Math.min(1.25,R/84),rand()*.5-.25,()=>{
        const tag='M-81 17L-19 -62L-43 10L45 -39L4 34L88 -10M-60 61Q25 23 84 34';
        shape(tag,null,dark,32);shape(tag,null,paints[i%3],18);
        shape('M-80 13L-23 -59M-32 1L41 -42M33 16L84 -11',null,'#ffffffbe',3);
      });
    }
    for(const dir of [-1,1]){
      at(X+dir*(dir===1?1000-X:X)*.5,Y,R*.005,dir*.4,()=>{
        shape('M-42 -37L-14 -14L4 -57L21 -15L52 -38L37 29L-38 29Z','#ffde23',dark,12);
        path(g,[-30,45,33,45],dark,11);
      });
    }
    at(X,Y,R/100,maskAngle-.18,()=>{
      dot(5,9,90,dark);dot(0,0,90,'#fff');dot(0,0,82,dark);dot(0,0,76,'#ddff32');
      for(const x of [-30,30]){
        path(g,[x-12,-39,x+10,-9],dark,11);path(g,[x+12,-39,x-13,-8],dark,11);
      }
      shape('M-51 9Q-9 78 52 3Q13 105 -51 9Z',dark);
      shape('M-1 35Q5 66 8 41L18 37Q14 130 6 80L-5 49Z',dark);
      shape('M11 68L29 69L18 97Z','#cbc6ed');
    });
  },
  Doodle({g,X,Y,R,H,bg,rand,at,shape,dot,oval,maskAngle}){
    const ink='#121214',paper='#fffefa';
    bg('#ffffff',paper);
    const line=d=>shape(d,paper,ink,4.7);
    function ghost(){
      line('M-42 45Q-58 -44 -14 -49C33 -58 43 -11 48 41Q40 52 24 32Q8 57 -4 33Q-27 56 -29 34Z');
      oval(-15,-12,4,10,ink);oval(13,-15,4,10,ink);
      shape('M-9 1Q7 7 11 0Q10 19 2 17Q-5 17 -9 1Z',ink);
      shape('M-36 6Q-26 -10 -20 11M20 6Q27 -10 36 -2',null,ink,4);
    }
    const icons=[
      ()=>{oval(0,0,32,32,ink,0,5);oval(0,0,53,11,ink,-.5,4);dot(8,-21,5,ink);},
      ()=>line('M-18 -29L19 -46L10 -5L33 -12L-14 46L-4 12L-29 17Z'),
      ()=>{for(let i=0;i<6;i++){g.rotate(Math.PI/3);oval(0,-25,13,18,ink,0,4);}dot(0,0,16,ink);dot(0,0,12,paper);},
      ()=>line('M-43 -17L-14 -15L4 -44L12 -14L46 -11L17 9L25 40L-3 23L-33 42L-21 7Z'),
      ()=>{line('M-34 -8L-35 -43L-13 -23Q0 -28 15 -23L36 -41L34 -7Q55 35 1 36Q-56 34 -34 -8Z');dot(-15,-3,4,ink);dot(16,-3,4,ink);shape('M-9 10Q-4 19 0 10Q6 17 10 10M-22 8L-53 4M20 9L54 11',null,ink,4);},
      ()=>{line('M0 39C-86 -19 -20 -64 -1 -26C25 -64 76 -16 0 39Z');shape('M-31 -8Q-15 -1 -10 20',null,ink,4);},
      ()=>{oval(0,0,40,40,ink,0,5);shape('M-21 8Q3 35 22 5',null,ink,4);dot(-11,-12,4,ink);dot(14,-12,4,ink);},
      ghost
    ];
    const step=Math.max(66,Math.min(116,R*.96));
    for(let j=-1;j<Math.ceil(H/step)+1;j++)for(let i=0;i<1000/step+1;i++){
      const x=(i+.28+Math.abs(j%2)*.44)*step,y=Y+j*step+(rand()-.5)*step*.31;
      if(Math.hypot(x-X,y-Y)>R*1.06)at(x,y,step*(.006+rand()*.002),maskAngle+rand()-.5,icons[(i+j*3+80)%8]);
      at(x-step*.36,y+step*.4,.66,rand(),()=>{
        shape('M-19 6L-13 -6L-8 7L0 -7L6 5L13 -4',null,ink,4);
        dot(21,-2,3.5,ink);
      });
    }
    at(X,Y,R/60,maskAngle-.14,ghost);
  },
  'Retro Arcade'({g,X,Y,H,R,rand,at,bg,maskAngle}){
    bg('#100b36','#5c1a8b','#ed389d','#210c53');
    const unit=Math.max(6,Math.round(R/13));
    const box=(x,y,w,h,ink)=>{g.fillStyle=ink;g.fillRect(x,y,w,h);};
    for(let i=0;i<130;i++){
      const x=Math.floor(rand()*1000/unit)*unit,y=Math.floor(rand()*H/unit)*unit;
      box(x,y,unit,unit,i%2?'#fa77bc':'#b8ffff');
      if(i%9===0){box(x-unit,y,unit*3,unit,'#fff');box(x,y-unit,unit,unit*3,'#fff');}
    }
    for(let i=-10;i<=10;i++){
      const n=Math.round(Math.sqrt(114-i*i));
      if(i<3||i%2===0)box(X-unit*n,Y+i*unit,2*unit*n,unit+.2,['#ffeb51','#ff983e','#fe485c','#ff1d9e'][Math.floor((i+10)/6)]);
    }
    for(let x=0;x<1000;){
      const w=unit*(3+Math.floor(rand()*6)),y=Y+R*.6+unit*Math.floor(rand()*11);
      box(x,y,w+.2,H,'#0e0a37');box(x,y,w,unit,'#5835b7');
      for(let j=x+unit;j<x+w-1;j+=unit*2)for(let k=y+unit*2;k<H;k+=unit*2)
        if(rand()<.43)box(j,k,unit,unit,rand()<.52?'#21d9fa':'#ff3485');
      x+=w;
    }
    const ship=['......k......','.....kwk.....','.....kwk.....','....kwwck....','....kwbck....','..k.kcbck.k..',
      '..kkwcbcwkk..','.krwwcccwwrk.','krrwccwccwrrk','kkkcckkkcckkk','..krk...krk..','..kyk...kyk..','...r.....r...'];
    const saucer=['...kkk...','..kwwwk..','.kccbcck.','krrrrrrrk','.kyryryk.','..kkkkk..'];
    const palette={k:'#100628',w:'#fffde6',c:'#34efff',b:'#2846d5',r:'#ff2767',y:'#ffed48'};
    for(const dir of [-1,1]){
      const x=X+dir*(dir===1?1000-X:X)*.59;
      at(x,Y,1,maskAngle,()=>pixels(g,saucer,palette,unit*1.12));
      for(let i=1;i<=3;i++)box(x+dir*i*unit*9,Y-2*unit,unit*2,unit,'#fced58');
    }
    at(X,Y,1,maskAngle,()=>pixels(g,ship,palette,R/8.5));
  },
  Porcelain({g,X,Y,R,H,rand,bg,linear,shape,at,dot,tau,sideCracks}){
    bg('#dce5ed','#fffef9','#f8fbff','#c6d6ec');
    const navy='#102972',cobalt='#104eab';
    function flower(x,y,r,turn){
      at(x,y,r/100,turn,()=>{
        for(let i=0;i<9;i++){
          g.rotate(tau/9);
          shape('M0 0Q-58 -75 -24 -81Q-17 -98 4 -90Q34 -104 28 -69Q19 -28 0 0Z',
            linear(0,0,9,-90,navy,'#bddfff','#fcfdff','#2471c6'),navy,2.1);
          shape('M-16 -65Q-21 -48 -4 -28M-4 -80L1 -32M13 -66L5 -32',null,cobalt,2);
        }
        for(let i=0;i<6;i++){
          g.rotate(tau/6);
          shape('M0 24C-33 8 -36 -30 0 -49Q13 -21 44 -24Q42 -8 0 24Z',
            linear(0,-39,0,6,'#eff7ff',cobalt,navy),'#f8f6df',2);
        }
        dot(0,0,17,navy);
        for(let i=0;i<9;i++){g.rotate(tau/9);dot(0,11,2.4,'#fff9de');}
      });
    }
    for(let y=Y-Math.ceil(Y/135)*135;y<H+88;y+=135){
      for(let x=-80;x<1050;x+=214){
        at(x,y+rand()*53-26,1,rand()*.56-.28,()=>{
          shape('M-32 19Q41 -42 93 -11C239 72 238 -80 150 -56C102 -43 144 25 170 -22',null,cobalt,3.8);
          for(let j=0;j<4;j++)at(28+j*25,-14,1,j%2 ? .43 : 3.34,()=>{
            shape('M0 0Q-34 -34 -44 -12Q-44 -52 -66 -52Q-60 -5 0 0Z',cobalt);
            shape('M-4 -2Q-22 -62 12 -52Q2 -36 32 -72Q29 -26 -4 -2Z',linear(0,-62,0,0,navy,'#68a0e3'));
          });
        });
      }
    }
    for(const dir of [-1,1])flower(X+dir*(dir===1?1000-X:X)*.57,Y,R*.57,rand());
    flower(X,Y,R*.98,.2);
    sideCracks(['#8b5616','#ffce46','#fffacc'],2);
  },
  Holographic({g,X,Y,H,R,rand,linear,glow,star}){
    const hues=['#ff69da','#9271ff','#5deaff','#56ffb7','#fff484','#ff9761','#ff61c9','#9393ff','#64ffec'];
    g.fillStyle=linear(0,H,1000,0,...hues);g.fillRect(0,0,1000,H);
    // Prismatic reflections cross the whole surface, not the individual UV islands.
    for(let i=0;i<16;i++){
      const x=rand()*1000,y=rand()*H,w=80+rand()*210;
      glow(x,y,w,hues[(i+3)%hues.length]+'78');
    }
    for(let i=0;i<17;i++){
      const x=rand()*1000,y=rand()*H;
      path(g,[x,y,x+rand()*270-130,y-H*.7,x+rand()*270-130,y+H*.8],
        linear(x,y,x+66,y+71,'#ffffff41',hues[i%hues.length]+'37','#ffffff00'));
    }
    g.fillStyle=linear(0,Y-R*1.2,0,Y+R*1.5,'#c7caff44','#fff7ff93','#ffffff08','#4744bf54','#ffffff56','#ffdcfb64');
    g.fillRect(0,0,1000,H);
    for(let i=0;i<47;i++){
      const x=i?rand()*1000:X,y=i?rand()*H:Y,r=i?1+rand()**3*16:R*.28;
      glow(x,y,r*3.4,'#ffffffc0');star(x,y,r,'#ffffff');
    }
  }
};
const illustrations=[...Object.keys(graphics),
  'Whiteout','Obsidian','Carbon X','Royal Gold','Ice Chrome','Monochrome','Phantom','Blueprint',
  'Sakura','Oni','Ronin','Kitsune','Shinigami','Tokyo Nights','Great Wave',
  'Black Hole','Solar Flare','Frostbite','Dragon Soul','Void Walker',
  'Blood Moon','Dark Matter','Supernova','Venom','God Slayer'];
// The illustrated finishes share the same 4096px side projection as imported
// art. Find room for the focal detail on the actual side profile, independent
// of how a weapon packs its UV islands or which end points up.
const focusCache=new WeakMap();
function findFocus(layout,vertical,H){
  if(!layout)return {x:500,y:H/2,r:H*.32};
  if(focusCache.has(layout))return focusCache.get(layout);
  const W=144,rows=Math.max(2,Math.round(W*H/1000)),step=W+2;
  const occupied=new Uint8Array((rows+2)*step),{u,v,shade,source}=layout;
  for(let i=0;i<u.length;i+=7){
    if(source[i]!==i||shade[i]<172)continue;
    const px=vertical?65535-v[i]:u[i],py=vertical?u[i]:v[i];
    occupied[(1+((rows*py)>>16))*step+1+((W*px)>>16)]=1;
  }
  // Close sampling gaps, then measure approximate distance from the outline.
  const dist=new Float32Array(occupied.length);
  for(let y=1;y<=rows;y++)for(let x=1;x<=W;x++){
    const i=x+y*step;
    if(occupied[i]||(occupied[i-1]&&occupied[i+1])||(occupied[i-step]&&occupied[i+step]))
      dist[i]=Math.min(dist[i-1]+1,dist[i-step]+1,dist[i-step-1]+1.414,dist[i-step+1]+1.414);
  }
  let best=0,focus={x:500,y:H*.45,r:H*.25};
  for(let y=rows;y;y--)for(let x=W;x;x--){
    const i=x+y*step;
    const d=dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+step]+1,dist[i+step+1]+1.414,dist[i+step-1]+1.414);
    // Favour a receiver over a wide buttstock or the end of a magazine.
    const score=d/(1+5*((x-.5)/W-.5)**2+1.5*((y-.5)/rows-.36)**2);
    if(score>best){
      best=score;
      focus={x:(x-.5)*1000/W,y:(y-.5)*H/rows,r:Math.max(14,Math.min(180,(d-.36)*1000/W))};
    }
  }
  // Fit a small legend entirely on a solid patch, away from cutouts and
  // trigger guards. Keep only the coarse distance grid in the cached helper.
  focus.legend=(x,y,width,height,range)=>{
    const scale=W/1000;
    let best=null,travel=range*range;
    const half=Math.ceil(width*.5*scale);
    for(let j=1;j<=rows;j++)for(let i=1+half;i<=W-half;i++){
      const cx=(i-.5)/scale,cy=(j-.5)*H/rows;
      const d=(cx-x)**2+(cy-y)**2;
      if(d>=travel)continue;
      let ok=true;
      for(let k=i-half;k<=i+half;k++){
        if(dist[j*step+k]<height*.5*scale+1){ok=false;break;}
      }
      if(ok){travel=d;best={x:cx,y:cy};}
    }
    return best;
  };
  focusCache.set(layout,focus);
  return focus;
}
function illustrate(name,weapon,layout,thumbnail){
  const c=board(thumbnail?2.65:layout.ratio,thumbnail?318:designSize);
  const g=c.getContext('2d');
  const vertical=c.height>c.width,w=Math.max(c.width,c.height),H=1000*Math.min(c.width,c.height)/w;
  const {x:X,y:Y,r:R,legend}=findFocus(thumbnail?null:layout,vertical,H);
  if(vertical){g.translate(0,c.height);g.rotate(-Math.PI/2);}
  g.scale(w/1000,w/1000);
  g.lineJoin='round';g.lineCap='round';
  const rand=seedRandom(Array.from(name+' '+weapon).reduce((a,ch)=>a*31+ch.charCodeAt(0)>>>0,73));
  const tau=Math.PI*2,{sin,cos}=Math;
  const stops=(grad,colors)=>{
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  };
  const linear=(x,y,a,b,...colors)=>stops(g.createLinearGradient(x,y,a,b),colors);
  const radial=(x,y,r,...colors)=>stops(g.createRadialGradient(x,y,0,x,y,r),colors);
  function paint(color,width){
    if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke();}
    else{g.fillStyle=color;g.fill();}
  }
  function oval(x,y,r,h,color,a=0,width=0){
    g.beginPath();g.ellipse(x,y,r,h,a,0,tau);paint(color,width);
  }
  const dot=(x,y,r,color)=>oval(x,y,r,r,color);
  const glow=(x,y,r,color)=>dot(x,y,r,radial(x,y,r,color,color.slice(0,7)+'00'));
  const bg=(...colors)=>{g.fillStyle=linear(0,0,0,H,...colors);g.fillRect(0,0,1000,H);};
  function at(x,y,scale,angle,draw){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);draw();g.restore();
  }
  function star(x,y,r,col){
    path(g,[x-r,y,x-.14*r,y-.14*r,x,y-1.42*r,x+.14*r,y-.14*r,x+r,y,x+.14*r,y+.14*r,x,y+1.42*r,x-.14*r,y+.14*r],col);
  }
  function dust(count,colors,max=3){
    for(let i=0;i<count;i++){
      const x=rand()*1000,y=rand()*H,r=.45+rand()**3*max;
      const col=colors[i%colors.length];
      if(i%13===0){glow(x,y,r*6,col.slice(0,7)+'80');star(x,y,r*2.7,col);}
      else dot(x,y,r,col);
    }
  }
  // Jagged, tapering branches for fracture networks in stone and obsidian.
  function crack(x,y,length,angle,width,palette,depth=2){
    const points=[x,y],n=7+Math.floor(rand()*6);
    for(let i=0;i<n;i++){
      const a=angle+(rand()-.5)*1.6;
      x+=cos(a)*length/n;y+=sin(a)*length/n;points.push(x,y);
      if(depth&&i%5===3)crack(x,y,length*(.2+.22*rand()),angle+(rand()<.5?-1:1)*(.5+rand()),width*.54,palette,depth-1);
    }
    for(let i=0;i<palette.length;i++)
      path(g,points,palette[i],width*[3.4,1,.34][i]);
  }
  function sideCracks(colors,width){
    // Keep fractures on the barrel and stock even on very thin profiles.
    for(const side of [-1,1]){
      const span=side<0?X:1000-X;
      for(let i=0;i<3;i++){
        const x=X+side*span*(.35+.25*i),y=Y+R*(rand()-.5);
        const angle=(rand()-.5)*1.3;
        for(const sign of [-1,1])crack(x,y,Math.min(290,H*.64),angle+sign*Math.PI/2,width,colors,1);
      }
    }
  }
  function space(a,b,cloud){
    bg(a,b,a);
    for(let i=0;i<52;i++){
      const x=rand()*1000,y=Y+sin(x*.013)*H*.19+(rand()-.5)*H*.68;
      glow(x,y,25+rand()*120,cloud[i%cloud.length]);
    }
    dust(thumbnail?100:350,['#ffffff','#c3ceff','#fce0ff','#b38bff'],2.1);
  }
  function blackHole(){
    space('#050313','#10082b',['#6314ab92','#3739ae85','#d831e63f']);
    glow(X,Y,R*3.1,'#8126ffbb');
    at(X,Y,R/100,-.21,()=>{
      for(let j=0;j<6;j++){
        g.rotate(tau/6);
        for(let i=0;i<15;i++){
          const d=rand()*14;
          g.beginPath();g.moveTo(52+d,0);
          g.bezierCurveTo(57,92+d,-71,170,-233-d*4,84-d*3);
          g.bezierCurveTo(-85,175-i*1.1,56-d,88,52+d,0);
          paint(i%4?'#b46aff26':'#653aff60');
        }
      }
      for(let i=0;i<120;i++){
        const a=rand()*tau,d=78+rand()**2*170,x=cos(a)*d,y=sin(a)*d*.72;
        oval(x,y,1+rand()*7,.8,['#fcddff','#b377f3','#6e57ff'][i%3],a+1.34);
      }
      dot(0,0,116,radial(0,0,116,'#000009','#02000d','#c16aff','#5216b890','#27105000'));
      dot(0,0,57,'#02000a');
      oval(0,0,58,58,'#ffecff',0,2.4);
      // The far half of the luminous disk appears bent over the shadow.
      g.beginPath();g.moveTo(-287,5);
      g.bezierCurveTo(-44,-1,-97,-78,0,-78);g.bezierCurveTo(97,-78,44,-1,287,5);
      g.bezierCurveTo(30,8,90,-60,0,-60);g.bezierCurveTo(-90,-60,-30,8,-287,5);
      paint(linear(-240,0,240,0,'#742cff00','#ba80ff','#fffaff','#a578ff','#570aff00'));
      const disk=linear(-340,0,340,0,'#7249ff00','#d64eff','#ffeaff','#884cff','#6c59ff00');
      for(let i=0;i<6;i++){
        g.beginPath();g.moveTo(-350,i*1.3);
        g.bezierCurveTo(-99,-4+i,40,47-i*7,350,-4+i);
        paint(disk,i===4?5:1.75);
      }
      glow(82,9,38,'#f781ff');star(82,9,11,'white');
    });
  }
  function solar(){
    bg('#2c0715','#bc2409','#460514','#130a19');
    for(let j=0;j<68;j++)glow(rand()*1000,rand()*H,20+rand()*130,j%2?'#ff3e0485':'#130516ac');
    const obsidian=['#ff720790','#130714','#080512'];
    for(let j=0;j<7;j++)crack(rand()*1000,rand()*H,80+rand()*210,rand()*tau,3+rand()*6,obsidian);
    sideCracks(obsidian,7);
    glow(X,Y,R*3,'#ff8200');
    at(X,Y,R/114,-.16,()=>{
      for(let j=0;j<13;j++){
        g.rotate(.48);
        const h=85+rand()*160;
        for(let i=0;i<7;i++){
          const a=h+rand()*32;
          g.beginPath();g.moveTo(50,-28);
          g.bezierCurveTo(98,-43,a*.95,67,a,-58);
          g.bezierCurveTo(a-25,10,122,-80,50,-8);
          paint(['#ff520d78','#ffab177e','#ffda4542'][i%3]);
        }
      }
      dot(0,0,96,radial(-16,-9,109,'#b52105','#ef3700','#ff6d00','#ffca14','#fffbd5'));
      g.save();g.clip();
      for(let i=0;i<275;i++){
        const a=rand()*tau,d=rand()*95;
        oval(cos(a)*d,sin(a)*d,rand()*11,rand()*4,i%3?'#ffc32178':'#a00a006c',a+.94);
      }
      g.restore();
      oval(0,0,96,96,'#fff78a',0,3.8);
      for(let i=0;i<5;i++){
        g.rotate(1.256);
        g.beginPath();g.moveTo(62,-47);g.bezierCurveTo(140,-134,215,56,85,11);
        paint('#ff7102a1',13);paint('#fff5a2',2);
      }
    });
    dust(225,['#fff995','#ffc318','#ff6c14'],3);
  }
  function frost(){
    bg('#2058a1','#63dffe','#2471b1','#0a1e4b');
    for(let i=0;i<60;i++)glow(rand()*1000,rand()*H,30+rand()*130,i%2?'#ddffff73':'#00389170');
    function crystal(x,y,h,a,wide){
      at(x,y,h/100,a,()=>{
        const l=-wide,r=wide,m=wide*.23;
        path(g,[l,10,l,-71,m,-100,r,-75,r,0],linear(l,-74,r,0,'#e1ffff','#29bfff','#1443a2'));
        path(g,[l,10,l,-71,m,-60,m,4],linear(l,-74,m,5,'#ffffff','#3fcffa','#02519b'));
        path(g,[m,4,m,-60,r,-75,r,0],linear(r,-80,m,0,'#6fedff','#1162c9','#23307b'));
        path(g,[l,-71,m,-100,m,-60],'#e8ffff');path(g,[m,-60,m,-100,r,-75],'#97ffff');
        path(g,[l,-71,r,-19,m,-47],'#ffffff65');path(g,[r,-75,m,-13,l,-34],'#b8ffff5c');
        path(g,[l,0,l,-71,m,-100,r,-75,m,-60,l,-71],'#edffff',1.25);
        path(g,[m,-60,m,-1],'#97faff',.95);
      });
    }
    for(let i=0;i<36;i++){
      const x=rand()*1000,y=i%2?H+12:Y+rand()*H*.35;
      crystal(x,y,44+rand()*H*.62,(rand()-.5)*1.75,9+rand()*22);
    }
    glow(X,Y,R*1.6,'#12f9ff');
    for(let j=-3;j<=3;j++)crystal(X,Y+R*.77,R*(1.9-Math.abs(j)*.25),j*.39,17);
    for(let i=0;i<22;i++){
      const x=rand()*1000,y=rand()*H;
      glow(x,y,25,'#ffffffa0');star(x,y,3+rand()*12,'#fcffff');
    }
    dust(160,['#f6ffff','#aaffff'],1.6);
  }
  function dragon(){
    bg('#08080e','#221610','#09090e');
    // Overlapping shields, with a warm bevel on each individual scale.
    const size=Math.max(32,Math.min(68,R*.61));
    for(let i=Math.ceil(H/(size*.63))+1;i>=-1;i--)for(let j=-1;j<1000/size+1;j++){
      const x=(j+i%2*.5)*size,y=i*size*.63;
      at(x,y,size/100,.09*sin(x*.02),()=>{
        g.beginPath();g.moveTo(-52,-12);g.quadraticCurveTo(-52,46,0,85);
        g.quadraticCurveTo(51,46,52,-12);g.closePath();
        paint(linear(-50,0,45,57,'#131522','#07080e','#231d23','#090911'));
        paint('#140c09',9);
        paint(linear(-48,0,40,40,'#563317','#f1a939','#fff0a8','#8d4013','#ffbd42'),4+rand()*2);
        path(g,[-32,24,-3,44,0,73,-17,50],'#ffe7a022');
        if(rand()<.24)path(g,[-12,41,0,49,9,38,0,69],'#ffc754b8');
      });
    }
    glow(X,Y,R*1.95,'#ff3500bd');
    at(X,Y,R/112,-.12,()=>{
      const gold=linear(0,-96,0,94,'#73330c','#ffe693','#da7214','#fff0af','#974414');
      for(const f of [-1,1]){
        g.save();g.scale(f,f);
        for(let i=0;i<3;i++){
          const a=i*25;
          path(g,[-45,-52-a,-225+a,-88-a,-154,-28-a,-60,-5-a],gold);
          path(g,[-54,-55-a,-196+a,-79-a,-118,-35-a],'#331b12');
        }
        g.restore();
      }
      g.beginPath();g.moveTo(-170,-11);g.bezierCurveTo(-74,-23,-58,-109,157,-45);
      g.bezierCurveTo(88,76,15,114,-170,-11);
      paint('#080406',29);paint(gold,17);paint('#11050b',5);
      g.save();g.clip();
      dot(0,0,200,radial(0,0,123,'#fff180','#ff5305','#ec0900','#810310','#10010a'));
      for(let j=0;j<125;j++){
        const a=rand()*tau,d=22+rand()*22;
        path(g,[d*cos(a),d*sin(a),102*cos(a+.08),102*sin(a+.08)],j%2?'#ffcd4460':'#b404096b',rand()*3+.6);
      }
      const slit=()=>{g.beginPath();g.moveTo(6,-80);g.quadraticCurveTo(-34,4,-6,77);g.quadraticCurveTo(34,-4,6,-80);};
      slit();paint('#ffe843',6);paint('#110008');
      oval(25,-25,19,7,'#fff0c8',-.38);dot(4,-11,4,'#ffffff');
      g.restore();
    });
  }
  function walker(){
    space('#090427','#330864',['#8836ff94','#df0fe665','#0dadf842']);
    // Floating cut amethysts with two different facet planes.
    function gem(x,y,r,a){
      at(x,y,r/100,a,()=>{
        path(g,[0,-100,56,-17,0,100,-56,-17],linear(-45,-65,38,70,'#fdacff','#a025fe','#280257','#780ddb'));
        path(g,[0,-100,-56,-17,-9,-41],'#f4baff');
        path(g,[-56,-17,-9,-41,0,100],linear(-62,0,-1,50,'#c7ffff','#9f49ff','#310877'));
        path(g,[0,100,56,-17,12,8],'#2d075f');
        path(g,[0,-100,56,-17,12,8],'#6311ba');
        path(g,[0,100,-9,-41,0,-100,56,-17,0,100,-56,-17,0,-100],'#e8cfff',2);
        path(g,[-56,-17,-9,-41,12,8,56,-17],'#ffa8ff',2.4);
      });
    }
    for(let i=0;i<62;i++)gem(rand()*1000,rand()*H,5+rand()**3*44,rand()*3);
    glow(X,Y,R*2.7,'#4800ff');glow(X,Y,R*1.6,'#ed24ff');
    at(X,Y,R/125,0,()=>{
      polygon(g,0,0,137,6,'#150737ad',.52);
      polygon(g,0,0,131,6,'#bd80ff',.52,2.4);
      polygon(g,0,0,117,3,'#40eafd',-.5*Math.PI,3);
      polygon(g,0,0,112,3,'#ee70ff',.5*Math.PI,2);
      gem(0,0,103,0);
      glow(-11,-33,41,'#f91cff');star(-11,-33,17,'white');
      for(const f of [-1,1])gem(139*f,-7,44,f*.25);
    });
  }
  function moon(){
    bg('#390919','#c41732','#ee4843','#690e25','#1c0817');
    const ink='#0e0815';
    glow(X,Y,R*2.7,'#ff401e');
    for(let j=0;j<4;j++){
      const level=Y+R*.8+H*j*.13,points=[-5,H];
      for(let i=0;i<=100;i++)points.push(i*10,level+H*(.07*sin(i*.27+j*2)+.06*cos(i*.15+j)+rand()*.04));
      path(g,points.concat([1005,H]),['#7c132b','#57142a','#311125',ink][j]);
    }
    dot(X,Y,R*.95,linear(X,Y-R,X,Y+R,'#ff9265','#ff2a20','#e5091e'));
    g.save();g.clip();
    for(let i=0;i<78;i++)dot(X+(rand()-.5)*2*R,Y+(rand()-.5)*2*R,R*(.012+rand()*.13),'#8f062319');
    g.restore();
    for(let i=0;i<19;i++)oval(rand()*1000,rand()*H,30+rand()*140,1+rand()*4,'#ffc59a29');
    // Windswept pine silhouettes, distant flocks and a torii on the ridge.
    function pine(x,y,height,dir){
      at(x,y,height/100,0,()=>{
        g.scale(dir,1);
        path(g,[-6,0,4,-40,-6,-65,14,-93,0,-65,10,-40,4,0],ink);
        for(let i=0;i<8;i++){
          const s=i%2?1:-1,z=-26-i*9,l=33-i*2;
          const cx=(i<3?6:i<6?-2:9)+l*s;
          path(g,[i<3?6:i<6?-2:9,z,cx*.62,z-10,cx,z-13],ink,2.4);
          for(let k=0;k<8;k++)oval(cx+(rand()-.5)*l,z-13-rand()*6,3+rand()*10,2+rand()*4,ink);
        }
      });
    }
    for(let i=0;i<19;i++){
      const x=(i+rand())*1000/19;
      const h=R*(.52+rand()*1.5);
      if(Math.abs(x-X)>R+h*.49)pine(x,Y+R*1.12,h,i%2?1:-1);
    }
    for(const dir of [-1,1])pine(X+dir*R*1.57,Y+R*1.11,R*1.53,-dir);
    at(X,Y,R/100,0,()=>{
      for(let i=0;i<7;i++){
        const x=-76+rand()*118,y=-40-rand()*39;
        path(g,[x-9,y-2,x-3,y,x,y+3,x+4,y-2,x+10,y-4],ink,1.8);
      }
      path(g,[-165,96,-59,65,-32,57,9,61,46,55,142,88,164,203,-160,201],ink);
      for(const d of [-1,1])path(g,[d*29,-20,d*35,72],ink,8);
      path(g,[-58,-27,-25,-22,27,-22,58,-27,52,-17,27,-13,-27,-13,-52,-17],ink);
      path(g,[-44,-3,44,-3],ink,5);path(g,[0,-15,0,-4],ink,9);
    });
    for(let i=0;i<120;i++)oval(rand()*1000,rand()*H,1+rand()*5,1.8,'#ff5142',-.54);
  }
  function matter(){
    bg('#161821','#060609','#1b1923','#090912');
    for(let i=0;i<94;i++){
      const x=rand()*1000,y=rand()*H,d=25+rand()*95;
      path(g,[x-d,y+d*.46,x+d*.27,y-d,x+d,y+d*.26],linear(x,y-d,x,y+d,'#32313f56','#04040810'));
    }
    for(let i=0;i<18;i++){
      const a=i*tau/18,x=X+cos(a)*R*.42,y=Y+sin(a)*R*.42;
      crack(x,y,(i%3===0?590:240)*(.6+rand()*.8),a,rand()*3+1.5,['#7808ff6e','#aa32fe','#e6befd']);
    }
    glow(X,Y,R*1.5,'#7008ec');
    for(let i=0;i<37;i++){
      const a=rand()*tau,d=R*(.52+rand()*.65);
      const r=R*(.18+rand()*.21);
      const x=X+cos(a)*d,y=Y+sin(a)*d;
      polygon(g,x,y,r,5,linear(x,y-r,x,y+r,'#554578','#141320','#09080f'),a);
      path(g,[x-r*.56,y-r*.56,x+r*.23,y-r*.33,x+r*.6,y+r*.72],'#392455');
    }
    dot(X,Y,R*.62,radial(X-R*.1,Y-R*.16,R*.67,'#392454','#141226','#07040c','#8c26eb'));
    oval(X,Y,R*.61,R*.61,'#bf5cff',0,2.3);
    dust(132,['#da9cff','#9a49ff'],1.5);
  }
  function nova(){
    space('#090a26','#240c39',['#f4217760','#095ef597','#9306ce80']);
    for(let i=0;i<78;i++){
      const a=rand()*tau,d=R*(.53+rand()*1.28);
      const x=X+cos(a)*d*1.25,y=Y+sin(a)*d;
      glow(x,y,R*(.22+rand()*.65),sin(a+.72)>0?'#0068ff83':'#ff087b80');
    }
    at(X,Y,R/100,-.29,()=>{
      for(let j=0;j<90;j++){
        g.save();
        const a=rand()*tau,l=65+rand()**3*390,k=rand()*30;
        g.rotate(a);
        const pink=sin(a+.37)<0;
        g.beginPath();g.moveTo(5,0);g.quadraticCurveTo(l*.48,k,l,-k*.4);
        g.quadraticCurveTo(l*.52,-k*.47,5,0);
        paint(linear(0,0,l,0,'#ffffff','#fba2f9b5',pink?'#fc1676a2':'#00e7ffad',pink?'#fe006500':'#0154ff00'));
        if(j%4===0)path(g,[0,0,l*.86,0],pink?'#ff8fd9':'#7fefff',1.2);
        g.restore();
      }
      glow(0,0,89,'#ffbaff');glow(0,0,63,'#ffffff');
      star(0,0,74,'#ffffff');dot(0,0,26,'#ffffff');
    });
    dust(224,['#ff8ed4','#8dffff','#ffffff'],3.8);
  }
  function venom(){
    bg('#020f0f','#113030','#051318','#070b12');
    const acid=linear(0,-H*.1,0,H,'#185b13','#c0ff00','#34f604','#077822','#82fc16');
    // Build one continuous viscous silhouette with rounded tips of different
    // lengths. Draw the wet rim against the recessed dark underlayer.
    g.beginPath();g.moveTo(-10,-5);g.lineTo(-10,H*.35);
    let x=-10;
    while(x<1005){
      const w=17+rand()*65,y=H*(.07+rand()*.31),d=y+H*(.12+rand()*.42);
      g.bezierCurveTo(x,y-w*.4,x+w*.35,y-w*.49,x+w*.35,y);
      g.bezierCurveTo(x+w*.35,y+w*.65,x+w*.12,d-w*.39,x+w*.12,d);
      g.bezierCurveTo(x+w*.12,d+w*.53,x+w*.88,d+w*.51,x+w*.88,d);
      g.bezierCurveTo(x+w*.88,d-w*.5,x+w*.65,y+w*.75,x+w*.65,y);
      g.quadraticCurveTo(x+w*.65,y-w*.46,x+w,y-w*.46);
      x+=w;
    }
    g.lineTo(1010,-5);g.closePath();paint('#36ff0050',24);paint('#9bff24',7);paint(acid);
    for(let i=0;i<74;i++){
      const x=rand()*1000,y=rand()*H,r=2+rand()**3*24;
      const col=y<Y?'#01131a':'#63ef11';
      dot(x,y,r,radial(x-r*.26,y-r*.33,r*1.32,col,'#062f14',col));
      oval(x-r*.31,y-r*.53,r*.35,r*.11,'#ebffafa5',-.42);
    }
    at(X,Y,R/100,.18,()=>{
      glow(0,0,157,'#99ff03');
      g.beginPath();g.moveTo(-67,-36);g.bezierCurveTo(-52,-91,53,-88,65,-40);
      g.bezierCurveTo(94,57,38,12,30,75);g.lineTo(8,52);g.lineTo(0,78);g.lineTo(-10,52);g.lineTo(-31,71);
      g.bezierCurveTo(-35,21,-95,42,-67,-36);paint('#c5ff2c',12);paint('#031712');
      for(const d of [-1,1]){
        g.save();g.scale(d,1);
        g.beginPath();g.moveTo(9,7);g.quadraticCurveTo(32,-9,58,-26);g.bezierCurveTo(55,3,33,29,9,7);
        paint('#caff09');dot(33,1,6,'#efffad');g.restore();
      }
      path(g,[-8,34,0,18,8,34],'#94ff04');
    });
  }
  function marble(){
    bg('#fdfdfd','#cfd6dd','#fcfaf2','#bac6d4');
    for(let i=0;i<34;i++){
      const x=rand()*1000,y=rand()*H;
      glow(x,y,28+rand()*115,i%2?'#ffffffca':'#68718a51');
      crack(x,y,50+rand()*230,rand()*3,1+rand()*3,['#74859a1a','#60627e49','#ffffff95'],1);
    }
    sideCracks(['#b78d5446','#9b570f','#ffda67'],4.5);
    for(let i=0;i<6;i++)
      crack(rand()*1000,rand()*H,165+rand()*205,rand()*tau,2+rand()*4,['#b78d5446','#9b570f','#ffda67']);
    at(X,Y,R/112,0,()=>{
      const gold=linear(0,-118,20,105,'#67320c','#ffbe1d','#fff3b3','#ae5c09','#ffdb5c','#733502');
      for(const d of [-1,1]){
        g.save();g.scale(d,1);
        for(let i=0;i<7;i++){
          const x=267-23*i,y=-113+32*i;
          g.beginPath();g.moveTo(30,33);g.quadraticCurveTo(63,-26,x,y);
          g.quadraticCurveTo(x-25,y+42,30,33);paint('#805327',4);paint(gold);
          g.beginPath();g.moveTo(46,27);g.quadraticCurveTo(80,0,x-14,y+11);paint('#fffddd',2.6);
        }
        g.restore();
      }
      dot(0,0,90,'#252137');
      oval(0,0,90,90,gold,0,9);oval(0,0,79,79,'#ffc540',0,1.8);
      for(let i=0;i<12;i++){
        const a=i*tau/12;
        star(65*cos(a),65*sin(a),5,'#fff2bb');
      }
      path(g,[0,-93,15,-58,7,-46,12,-26,64,-34,33,-11,11,-10,0,83,-11,-10,-33,-11,-64,-34,-12,-26,-7,-46,-15,-58],gold);
      path(g,[0,-40,6,-6,0,68,-6,-6],'#fffae7');
      polygon(g,0,-23,10,4,'#a34110');star(0,-23,9,'white');
    });
  }
  // Paths are in local drawing units. Paired details share one contour so
  // both halves of a mask stay aligned on very narrow weapon surfaces.
  function shape(d,fill,edge,width=1){
    const p=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(p);}
    if(edge){g.lineWidth=width;g.strokeStyle=edge;g.stroke(p);}
  }
  function paired(draw){
    g.save();draw();g.scale(-1,1);draw();g.restore();
  }
  // Keep the masks upright on the blade. The scenery still follows its length.
  const maskAngle=vertical?Math.PI/2:0;
  function sakura(){
    bg('#fffafa','#ffffff','#fff6fa','#f6eaf0','#fffcfc');
    const twig='#512845',petal='M0 5C-21 -10 -40 -54 -18 -78Q-9 -87 0 -73Q13 -89 22 -75C40 -51 21 -10 0 5Z';
    function blossom(x,y,r,angle,tone){
      at(x,y,r/85,angle,()=>{
        const pink=linear(0,-82,0,1,...tone);
        for(let i=0;i<5;i++){
          shape(petal,pink,'#ce397984',1.8);
          shape('M-16 -72Q-30 -54 -10 -26Q-20 -50 -16 -72','#ffffff98');
          shape('M0 0L-8 -40L0 -29L6 -46Z','#bd1e661e');
          g.rotate(tau/5);
        }
        dot(0,0,17,'#d72f66');
        for(let j=0;j<12;j++){
          g.rotate(tau/12);
          const z=j%2?28:21;
          path(g,[0,0,3,-z],'#fff4dd',1.5);dot(3,-z,2.9,'#ffc450');
        }
      });
    }
    const tones=[['#ffb8d7','#fc74aa','#e72875'],['#ffffff','#ffcfdf','#f45387'],['#fff1f4','#ff9fc5','#e63d78']];
    // Smaller buds and floating petals continue down the grips.
    for(let i=0;i<97;i++){
      const x=rand()*1000,y=rand()*H;
      at(x,y,.045+rand()*.16,rand()*tau,()=>shape(petal,i%4?'#f68bb282':'#f05088b3'));
    }
    for(const dir of [-1,1]){
      g.save();g.translate(X,Y);g.scale(dir,dir);
      const span=dir>0?1000-X:X;
      const branch=(fraction,z)=>[span*fraction,R*z];
      let [x,y]=branch(1.09,.38);
      for(let j=0;j<8;j++){
        const [u,v]=branch(1-j*.135,j===7?0:.43*cos(j*1.53)+rand()*.36-.26);
        const t=(9-j)*1.24;
        path(g,[x,y-t,u,v-t*.74,u,v+t*.74,x,y+t],twig);
        path(g,[x,y-t*.69,u,v-t*.57],'#b86a73',1.6);
        for(const side of [-1,1]){
          const a=u-(.13+rand()*.33)*R,b=v+side*(.21+rand()*.45)*R;
          path(g,[u,v,u-R*.16,(b+v)*.5,a,b],twig,t*.4);
          oval(a+5,b+side*7,5,11,'#e94884',.41*side);
          if(j%2||dir===side)blossom(a,b,(.19+rand()*.2)*R,rand()*tau,tones[(j+side+3)%3]);
        }
        x=u;y=v;
      }
      g.restore();
    }
    for(let i=0;i<10;i++){
      const t=i*tau/10;
      blossom(X+cos(t)*R*1.19,Y+sin(t)*R*.58,R*(.27+rand()*.28),rand()*tau,tones[i%3]);
    }
    blossom(X,Y,R*.75,-.18,tones[0]);
    blossom(X-.63*R,Y+.34*R,R*.4,.26,tones[1]);
    for(let i=0;i<10;i++){
      const a=i/10;
      blossom(1000*a+rand()*65,H*(.62+rand()*.34),R*(.17+rand()*.15),rand()*tau,tones[i%3]);
    }
  }
  function oni(){
    const ink='#100b15',bronze='#b67938';
    bg('#0e0c12','#30121a','#0d0b10','#07070d');
    // Scrolled cloud banks in red lacquer and recessed gold.
    for(let i=0;i<31;i++){
      const x=rand()*1000,y=i<13?Y+R*sin(i*2):rand()*H;
      at(x,y,.32+rand()*.79,rand()*.38-.19,()=>{
        if(i%2)g.scale(-1,1);
        shape('M-118 16Q-101 -4 -68 0Q-70 -29 -35 -26C-13 -87 64 -47 41 -6Q76 -13 100 16Z',
          linear(0,-48,0,17,'#a32327','#3e0c17','#150c12'),bronze,2.2);
        shape('M-83 8H17Q56 0 28 -28C-1 -54 -35 -11 -7 -5Q15 0 10 -16',null,'#fdb645b5',2);
      });
    }
    dust(132,['#f9b843','#fa4a27','#ffdd8f'],2.3);
    glow(X,Y,2*R,'#ec1403');
    at(X,Y,R/121,maskAngle,()=>{
      const gold=linear(33,-101,90,-18,'#fff6b8','#ffca62','#ae5413','#ffe8a4','#8d420b');
      const red=linear(0,-68,0,80,'#f83d23','#a20716','#fd4221','#690615');
      const mask='M0 -77Q56 -77 77 -38L95 -47L84 6L68 24L44 77L0 99L-44 77L-68 24L-84 6L-95 -47L-77 -38Q-56 -77 0 -77Z';
      shape(mask,red,ink,13);shape(mask,null,'#f4af48',3);
      paired(()=>{
        shape('M33 -51Q63 -61 82 -107Q86 -65 64 -33Z',gold,ink,5);
        shape('M51 -50L76 -86L59 -47Z','#ffedaa');
        shape('M10 -44L44 -60L22 -37L54 -52L35 -24Z','#74101b');
        shape('M6 -11Q43 -43 83 -38L65 -27Q69 0 23 0L12 -4Z',ink);
        shape('M18 -11Q33 -23 58 -24Q46 -3 18 -11','#ffdc55');
        oval(38,-16,3,7,ink,.2);
        shape('M10 -14L27 -35L75 -38Q46 -34 10 -14','#ff9164');
        shape('M18 7L61 -2L72 -10L57 23L44 17L31 26L26 16Z','#690514');
        shape('M17 8L62 -3L41 9Z','#ff7142');
        shape('M6 -17Q6 0 23 13L7 20L0 16L0 -13Z','#e92919');
        shape('M4 13Q5 3 19 10L8 16Z',ink);
        shape('M87 -20L106 -38L87 14L67 34L75 11Z',red,ink,3);
        oval(83,27,9,16,gold,.13);
        oval(83,27,5,11,ink,.13);
      });
      shape('M-59 15Q0 42 59 15L36 58L0 78L-36 58Z',ink,'#f46333',3);
      paired(()=>{
        shape('M24 28L44 22L29 58Z',gold);
        shape('M46 51L66 8Q66 43 46 61Z','#fff2c6',ink,2.5);
        shape('M2 32L19 29L15 43L3 41Z','#fff4d8');
        shape('M1 65L7 48L18 60L23 43L32 52Z','#ffdf99');
      });
      path(g,[0,-67,7,-54,0,-36,-7,-54],'#ffcf60');
      path(g,[-27,73,0,80,27,73,0,91],'#ef4423');
    });
  }
  function ronin(){
    const ink='#171923';
    bg('#f7ecd5','#fff5dc','#ddd5c4','#aa9f93');
    dot(X+R*.18,Y-R*.12,R*.96,'#ce1d29');
    // Washed mountains and dry brush flecks on warm paper.
    for(let j=0;j<4;j++){
      const ridge=[-5,H];
      for(let i=0;i<=200;i++){
        const x=i*5,y=Y+R*(.17+j*.31+.31*sin(x*.02+j*2)+.18*cos(x*.046+j)+.08*rand());
        ridge.push(x,y);
      }
      path(g,ridge.concat([1005,H]),['#39354138','#28273566','#1a1b29aa','#1c1924'][j]);
    }
    for(let i=0;i<41;i++){
      const x=rand()*1000,y=Y+R*(rand()*1.25+.12);
      if(Math.abs(x-X)<R)continue;
      at(x,y,.36+rand()*R/85,0,()=>{
        path(g,[1,5,0,-64,-3,3],ink);
        for(let j=0;j<7;j++){
          const a=j*3.1,h=-60+j*8;
          path(g,[-a,h+7,2,h-7,a,h+9,0,h+4],ink);
        }
      });
    }
    for(let i=0;i<340;i++){
      const x=rand()*1000,y=rand()*H,r=rand()**5*6+.4;
      dot(x,y,r,i%6?'#100f1c96':'#b30f26');
    }
    at(X,Y,R/100,-.05,()=>{
      shape('M-138 149L-95 68L-57 42L-27 37L-17 10L24 0L43 32L76 46L143 150L74 113L103 151L9 128L-26 174L-68 113Z',ink);
      shape('M-41 -20L32 -24L28 13L12 40L-25 34L-25 23L-39 21L-40 7L-49 3Z','#0a0b11');
      shape('M20 -2Q35 36 94 0Q124 -17 149 5Q126 -8 108 7Q48 56 21 24Z',ink);
      shape('M-98 -9Q-41 -29 -10 -62L5 -60Q24 -35 73 -18L87 -11L31 -9L-22 -14Z','#11121a');
      for(let k=0;k<16;k++){
        const x=k*10-79;
        path(g,[-4,-55,x,-16,x+rand()*3,-16],'#c1aa7a84');
      }
      path(g,[-45,-7,-24,-4,-37,-1],'#fff1ce');
      shape('M-26 26Q7 39 38 14L71 22L38 27L-8 47L-32 40Z','#b30920');
      shape('M8 29C69 -5 83 63 160 19Q187 4 227 9Q188 10 151 44Q98 67 43 35Z','#dd1e22');
      shape('M-54 42L1 83L53 40L17 84L8 103L-29 70Z','#514a49');
      shape('M-96 71L-56 49L-30 67L-64 61Z','#e4dac3');
      shape('M56 52L195 -68L62 65Z','#17151b');
      path(g,[81,31,96,44],ink,5);
      for(let i=0;i<8;i++)path(g,[108+i*7,10-i*6,110+i*7,14-i*6],'#ece4d6',2);
    });
    for(let i=0;i<7;i++){
      const x=X-R*(1.5+rand()*1.7),y=Y-R*(.2+rand()*.48);
      at(x,y,.38+rand()*.46,-.3+rand()*.5,()=>shape('M-18 -6Q-7 -8 0 0Q7 -9 18 -8Q5 -4 0 5Q-4 -1 -18 -6',ink));
    }
  }
  function kitsune(){
    const ink='#0c1631',vermilion='#da293d';
    bg('#110c28','#062e46','#092038','#100d29');
    function spirit(x,y,r,angle){
      at(x,y,r/100,angle,()=>{
        glow(0,-12,134,'#00ffe58c');
        shape('M-16 51C-78 3 19 -20 -10 -105C13 -93 20 -56 17 -38L33 -60Q40 -34 26 -18Q24 1 43 -11Q44 63 -16 51Z',
          linear(0,-90,0,45,'#1092e500','#03ffc9','#0d81f2'),'#38efeaca',2.2);
        shape('M-7 42Q-35 22 -12 -15Q-10 -1 0 0L12 -47C18 -7 42 13 13 41Z','#76fff2');
        shape('M2 32Q-12 21 5 -5L16 22Z','#fbffff');
      });
    }
    for(let i=0;i<32;i++){
      const x=rand()*1000,y=i<14?Y+rand()*R:rand()*H;
      if(Math.abs(x-X)>R*.77)spirit(x,y,(.24+rand()*.82)*R,(x<X?-1:1)*(.38+rand()*.97));
    }
    dust(153,['#43ffe4','#83cbff','#8dffff'],2.3);
    glow(X,Y,R*1.77,'#00ffda');
    for(const dir of [-1,1])spirit(X+dir*R*1.1,Y+R*.4,R*1.33,dir*.68);
    at(X,Y,R/111,maskAngle+.07,()=>{
      const face='M0 -63L31 -58Q53 -88 76 -98L67 -34Q97 5 41 45L17 84Q0 103 -17 84L-41 45Q-97 5 -67 -34L-76 -98Q-53 -88 -31 -58Z';
      shape(face,linear(-77,0,77,5,'#b4dce4','#fffef0','#fefefb','#e4eff7','#79c7d7'),ink,5);
      paired(()=>{
        shape('M40 -50L69 -85L60 -29Q57 -41 40 -50Z',vermilion);
        shape('M47 -49L65 -73L57 -37Z','#650e34');
        shape('M15 5Q25 -22 60 -27Q37 -25 28 -7L54 -13Q31 -8 15 5Z',vermilion);
        shape('M12 16Q33 -1 49 -6L65 -16Q45 21 12 16Z',ink);
        shape('M25 12L49 -1Q39 11 25 12Z','#27f5db');
        shape('M20 24Q49 21 63 7Q48 28 20 24M20 30L45 27L23 36Z',vermilion);
        shape('M3 -22L23 -43L18 -24L7 -18L13 -12L3 1Z',vermilion);
        shape('M11 68Q22 51 46 39L22 74Z','#9dd6e699');
        shape('M0 68Q9 74 25 59Q20 78 0 75Z','#851332');
        path(g,[62,16,85,41,85,56],'#ffc653',2.6);
        dot(85,57,9,'#fead2a');dot(83,54,3,'#fffada');
        path(g,[85,64,76,108,93,105],'#dd153e');
      });
      path(g,[0,-53,7,-38,0,-23,-7,-38],vermilion);
      shape('M-12 53Q0 48 12 53L0 63Z',ink);
    });
  }
  function reaper(){
    const night='#07080d',bone='#f5f6ef',ash='#8e979f';
    bg('#151722','#07080e','#242936','#050508');
    for(let i=0;i<48;i++){
      const x=rand()*1000,y=Y+R*(sin(x*.012)*.59+rand()-.5);
      glow(x,y,40+rand()*128,'#d7e5f663');
    }
    // Ravens emerge from a bank of pale smoke behind the hood.
    for(const side of [-1,1]){
      g.save();g.translate(X,Y);g.scale(side,1);
      const span=side>0?1000-X:X;
      for(let i=0;i<17;i++){
        const x=R*.8+rand()*span,y=(rand()-.54)*2.1*R;
        at(x,y,i===0 ? .65 : .08+rand()*.35,rand()*1.25-.65,()=>{
          shape('M-103 -40Q-63 -48 -45 -36L-54 -47Q-18 -37 -5 -8L0 -16L8 -14L13 -10Q41 -58 92 -60L72 -50L100 -48Q73 -36 66 -21L47 -26L55 -18L31 -20L8 14L18 34L-13 34L-6 14L-32 -6L-56 -10L-49 -17L-76 -13L-67 -21Z',night);
        });
      }
      for(let i=0;i<19;i++)at(rand()*span,rand()*H-Y,.1+rand()*.39,rand()*tau,()=>{
        shape('M-30 4Q10 -42 202 -18L146 -3L115 -9L135 2L83 11L52 7L63 14Q16 32 -30 4Z',
          linear(0,-30,3,18,ash,'#414858','#080911'),night,2.4);
      });
      g.restore();
    }
    dust(170,['#f8f5e9','#acacac','#f1273b'],2.3);
    at(X,Y,R/107,maskAngle,()=>{
      shape('M-190 100Q-188 -114 111 -87Q-140 -66 -190 100Z',bone,night,5);
      path(g,[88,-104,58,150],night,10);
      shape('M-132 93Q-102 44 -88 -12Q-77 -83 0 -105Q77 -83 88 -12Q102 44 132 93L65 67L26 106L-26 106L-65 67Z',
        linear(-94,0,94,0,'#cacbd2','#1d202d','#090912','#1b2029','#a4a8ba'),night,4);
      paired(()=>{
        shape('M0 -99Q70 -76 100 48L78 15L86 62L41 40L0 -66Z','#2e3340');
        shape('M3 -89Q74 -51 88 37L43 79L0 95Z',night);
        shape('M31 -78Q81 -55 83 -3Q67 -44 31 -78Z',bone);
      });
      shape('M-56 -17Q-63 -56 0 -60Q63 -56 56 -17L47 4L54 21L31 35L23 64L0 80L-23 64L-31 35L-54 21L-47 4Z',
        linear(-55,0,55,0,'#636879',bone,'#fafbf5','#bcc3c8','#484959'));
      paired(()=>{
        shape('M7 3L44 -18Q54 13 23 19Q9 17 7 3Z',night);
        shape('M5 -1L22 -21L48 -27L30 -20L15 -7Z','#767c8b');
        shape('M26 27L49 16L36 27L26 45L24 36Z','#343241');
        glow(27,3,23,'#ff111b');
        oval(27,2,11,5,'#ff001b',-.36);dot(27,2,3.8,'#fff6d8');
        shape('M24 43L5 49L0 50L0 62L21 55Z',night);
        for(let i=0;i<3;i++)path(g,[i*7+1,47-i,i*7+6,46-i,i*7+4,55-i],bone);
        path(g,[5,13,12,29,6,32,1,29],night);
        path(g,[13,70,26,63,40,44,32,66,8,83],ash);
      });
      path(g,[-2,-60,-8,-39,0,-43,-3,-23,10,-49,2,-44,6,-60],night);
    });
  }
  function tokyo(){
    const water=Y+R*.84,blue='#42e9ff',pink='#ff4cb7';
    bg('#080937','#36278f','#d63198','#100933','#051738');
    glow(X,Y,Math.max(R*3,170),'#ff3eae');
    dot(X+R*.28,Y-R*.23,R*.68,linear(0,Y-R,0,Y+R*.5,'#ffb8db','#ff4ca4','#f11967'));
    dust(100,['#65f0ff','#ffe2fc'],1.15);
    const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
    for(let j=0;j<3;j++){
      let x=-15;
      while(x<1000){
        const w=17+rand()*33,h=R*(.45+rand()*1.25)+j*8;
        const top=water-(Math.abs(x+w*.5-X)<R*.83?w*.36+R*.26:h);
        const neon=rand()<.52?pink:blue;
        rect(x,top,w,water-top,['#563689','#222060','#080d37'][j]);
        rect(x+w*.68,top,w*.32,water-top,'#06093377');
        rect(x,top,w,1.8,neon);rect(x,top,1.6,water-top,neon+'a9');
        if(rand()<.4){
          rect(x+w*.26,top-14,w*.1,14,'#140c39');dot(x+w*.31,top-14,2,'#ff60bb');
        }
        const gap=j===2?10:8;
        for(let y=top+6;y<water-3;y+=gap)
          for(let k=x+4;k<x+w-5;k+=7)if(rand()>.36)
            rect(k,y,3.8,4.6,rand()<.14?'#fdfae7':neon+(rand()<.5?'a3':'ff'));
        if(j===2&&rand()<.42){
          const l=Math.min(52,water-top-6);
          rect(x+w*.6,top+3,13,l,neon);
          rect(x+w*.6+2,top+5,9,l-4,'#22134b');
          for(let m=top+11;m<top+l-3;m+=10)polygon(g,x+w*.6+6.5,m,3,4,neon);
        }
        x+=w+2;
      }
    }
    // Steel lattice and the two illuminated viewing decks.
    at(X,Y,R/100,0,()=>{
      glow(0,-29,106,'#fb30a0a8');
      path(g,[0,-98,0,-40],'#ffb3dc',3);
      dot(0,-98,4,'#fefaff');
      paired(()=>{
        shape('M2 -58L10 -29Q17 50 51 86H26Q25 37 0 36Z','#25184d',pink,4);
        path(g,[4,-25,19,28,44,82],'#fff4ea',2.6);
        for(let i=0;i<6;i++)path(g,[0,-26+11*i,9+1.6*i,-21+11*i,0,-15+11*i],'#ffe4ee',2);
      });
      for(const [w,y] of [[15,-38],[27,14]]){
        rect(-w,y,w*2,12,'#150e39');rect(-w,y,2*w,3,blue);
        rect(-w+4,y+6,w*2-8,3,'#ffb9e8');
      }
    });
    rect(0,water,1000,H-water,linear(0,water,0,H,'#39206d','#090927','#151744'));
    for(let i=0;i<210;i++){
      const x=rand()*1000,y=water+(H-water)*rand(),w=rand()*25;
      const col=Math.abs(x-X)<R||i%3===0?pink:blue;
      rect(x,y,w,rand()*3+1,col+(i%3?'75':'d9'));
    }
    for(let i=0;i<26;i++){
      const x=rand()*1000,y=Y+R*(rand()*1.12-.25),col=i%2?pink:blue;
      glow(x,y,rand()*49+19,col+'9c');star(x,y,rand()*6+2,'#fcfaff');
    }
  }
  function wave(){
    const foam='#fffae7',navy='#092653',azure='#1361a0';
    bg('#dbc8a3','#fff1d2','#f4e3c4','#99c3ca');
    dot(X+R*.98,Y-R*.29,R*.43,'#e25336');
    function breaker(x,y,r,flip){
      at(x,y,r/100,0,()=>{
        if(flip)g.scale(-1,1);
        // Curling body, blue undercut and the tapering foam fingers.
        shape('M-325 164C-143 134 -148 -56 -41 -84Q41 -114 87 -41C-24 -66 -40 83 180 77L310 67V255H-325Z',
          linear(0,-85,0,135,'#49b6be','#13669f','#052754','#1d78ac'),navy,3);
        shape('M-252 149C-111 100 -138 -96 54 -63C-92 -58 -54 101 160 85Q16 110 -68 49L-74 115L-91 74L-115 128Z',navy);
        shape('M-228 140C-90 89 -147 -57 28 -62C-132 -29 -69 104 -228 140','#b0e1dc');
        shape('M-148 124Q-100 91 -86 8Q-84 69 -148 124M-38 -31Q-75 63 89 87Q-57 60 -38 -31','#4aa9c3');
        shape('M-160 45Q-145 1 -117 -6Q-116 -39 -87 -46Q-89 -68 -53 -74Q-20 -114 8 -91Q33 -103 53 -78Q86 -85 99 -47L84 -58Q100 -35 91 -16Q82 -44 68 -38L56 -24Q55 -51 34 -43Q32 -65 0 -49Q-16 -75 -44 -46Q-66 -49 -79 -20Q-103 -31 -111 3Q-132 -6 -160 45Z',foam,navy,2.1);
        shape('M-112 -16Q-107 -45 -75 -41Q-63 -74 -31 -71Q-7 -91 27 -75Q54 -77 68 -56Q41 -69 25 -57Q-4 -80 -24 -54Q-61 -65 -72 -34Q-98 -36 -112 -16','#8dd5d2');
        for(let i=0;i<10;i++){
          const a=i/9*Math.PI*.92;
          const u=sin(a)*110-11,v=-cos(a)*53-26;
          shape('M'+u+' '+v+'q11 -7 17 10q-8 -8 -17 -2Z',foam);
        }
        for(let i=0;i<80;i++){
          const a=rand()*Math.PI*1.37-.49,d=rand()*52+82;
          dot(cos(a)*d-14,-sin(a)*d*.78-13,1.1+rand()*3.2,foam);
        }
      });
    }
    for(let x=X-R*2.3;x>-R;x-=R*(2+rand()))breaker(x,Y+R*.3,R*(.52+rand()*.38),true);
    for(let x=X+R*4.15;x<1000+R;x+=R*(2+rand()))breaker(x,Y+R*.4,R*(.52+rand()*.3),false);
    at(X+R*1.94,Y+R*.48,R/100,0,()=>{
      path(g,[-162,8,-51,-25,-14,-65,9,-68,58,-26,153,5,160,50,-160,50],azure);
      path(g,[-45,-33,-14,-65,9,-68,46,-34,19,-42,25,-31,0,-48,-11,-35,-16,-41],foam);
    });
    breaker(X-R*.23,Y,R*1.07,false);
    for(let j=0;j<4;j++){
      const z=Y+R*.68+(H-Y-R*.68)*j*.27,d=j%2?58:83;
      g.beginPath();g.moveTo(-5,z);
      for(let x=-5;x<1000;x+=d*2)g.bezierCurveTo(x+d*.64,z-32,x+d*.95,z+24,x+d*2,z);
      g.lineTo(1200,H);g.lineTo(-5,H);g.closePath();
      paint([azure,navy,'#237ab0','#15427e'][j]);paint(foam,3);
      for(let i=0;i<15;i++){
        const x=rand()*1000,y=z+rand()*22;
        oval(x,y,rand()*18+1,rand()*2+.5,i%2?foam:'#87cbd2',-.16);
      }
    }
  }
  // These finishes are painted once. The same highlights and surface detail
  // are present in saved textures, exported PNGs and the in-game atlas.
  function tile(span,angle,draw){
    const t=canvas(256,256),ctx=t.getContext('2d');
    ctx.scale(256/span,256/span);
    draw(ctx);
    const pattern=g.createPattern(t,'repeat');
    pattern.setTransform(new DOMMatrix().rotate(angle).scale(span/256));
    g.fillStyle=pattern;g.fillRect(0,0,1000,H);
  }
  function whiteout(){
    bg('#fafbfc','#ffffff','#ffffff','#f7f9fb');
    // White ceramic body with small recessed fasteners and a snow crystal.
    const ink='#11151c';
    at(X,Y,R/100,maskAngle,()=>{
      for(let i=0;i<6;i++){
        path(g,[0,0,0,-33],ink,4);
        path(g,[-7,-26,0,-19,7,-26],ink,3.6);
        g.rotate(tau/6);
      }
      polygon(g,0,0,10,6,'#ffffff',0,3);
      dot(0,0,4,ink);
    });
    for(const side of [-1,1]){
      const x=X+side*R*.95;
      dot(x,Y,R*.064,'#e1e4e9');
      dot(x,Y,R*.046,ink);
      polygon(g,x,Y,R*.023,6,'#798391',.3);
      const vent=X+side*(side===1 ? 1000-X : X)*.71;
      for(let i=-1;i<=1;i++){
        const d=vent+i*R*.105;
        path(g,[d,Y-R*.08,d,Y+R*.08],ink,R*.038);
      }
    }
  }
  function obsidian(){
    bg('#10111a','#030407','#13151f','#020305');
    // Overlapping curved fracture faces, with a bright lip on the fresh breaks.
    const lips=['#8c93ac','#9ea6be','#796f97','#54596a'];
    const shard='M-125 36 Q-72 -50 24 -64 Q66 -39 131 -42 Q78 -29 12 38 Q-44 66 -125 36Z';
    function flake(x,y,r,angle,lit){
      at(x,y,r/120,angle,()=>{
        const lip=lips[Math.floor(rand()*lips.length)];
        const p=new Path2D(shard);
        g.fillStyle=linear(-21,-60,14,55,lit?lip:'#31323d','#161923','#06070a','#010104','#0d0e16');g.fill(p);
        g.clip(p);
        shape('M-145 39Q-85 28 -65 -61L73 -76Q-101 -22 -74 82Z',
          linear(-110,-38,-58,42,lit?'#dadffba0':'#48516b70','#24283630','#04050b00'));
        shape('M-15 58Q-2 5 131 -42L132 60Z',linear(55,-20,66,21,'#06070a','#454a60','#10131c'));
        shape('M-125 36 Q-72 -50 24 -64 Q66 -39 131 -42',null,
          linear(-115,5,97,-53,'#24243200',lit?'#dce4ff':lip,'#41495b00'),lit?3:1.6);
        shape('M-114 34Q-70 -20 -6 -37Q-75 -14 -114 34',lit?'#aaaed461':'#62677b40');
      });
    }
    for(let row=0;row<Math.ceil(H/80)+1;row++){
      for(let x=-35;x<1120;x+=110+rand()*95)
        flake(x,row*80+rand()*44-25,83+rand()*110,rand()*2.9-1.6,rand()<.31);
    }
    flake(X,Y,R*1.14,-.38,true);
    flake(X+R*.74,Y+R*.3,R*.6,.9,false);
    glow(X-R*.5,Y-R*.24,R*.75,'#bfceff28');
  }
  function carbonX(){
    // Two-over-two twill. Repeat one small tile instead of stroking the
    // individual filaments across the entire high-resolution canvas.
    const step=thumbnail?18:11;
    tile(step*4,32,t=>{
      t.fillStyle='#08090c';t.fillRect(0,0,step*4,step*4);
      for(let row=-1;row<5;row++)for(let col=-1;col<5;col++){
        const phase=(row-col+8)%4;
        if(phase!==1&&phase!==2)continue;
        t.save();t.translate(col*step,row*step);
        if(phase===2){t.translate(step,0);t.rotate(Math.PI/2);}
        const shine=t.createLinearGradient(0,0,2*step,0);
        const tones=phase===2?['#0b0c0e','#25272b','#111215']:['#15161b','#494c54','#1d1f24'];
        tones.forEach((v,i)=>shine.addColorStop(i/2,v));
        t.fillStyle=shine;t.fillRect(0,.35,2*step,step-.7);
        t.fillStyle='#ffffff12';
        for(let i=1;i<4;i++)t.fillRect(0,step*i/4,2*step,.45);
        t.restore();
      }
    });
    g.fillStyle=linear(0,H,1000,0,'#00000085','#efefff10','#00000090','#ffffff0e','#00000070');
    g.fillRect(0,0,1000,H);
    at(X,Y,R/100,0,()=>{
      const red=linear(-88,-70,62,81,'#7f0012','#ff122c','#ff4645','#bc001f');
      paired(()=>{
        path(g,[1,-3,92,-79,110,-79,27,-4,115,74,89,74], '#090a0d');
        path(g,[0,-6,89,-79,100,-79,14,-4,102,74,82,74,0,5],red);
        const line=[1300,-25,130,-25,65,-5,130,16,1300,16];
        path(g,line,'#0b090df0',10);path(g,line,red,4.7);
      });
    });
  }
  function royalGold(){
    bg('#151519','#0c0c10','#19191c','#070709');
    // Polished end caps frame a matte receiver. The reflection line follows
    // the receiver instead of the centre of the rectangular texture.
    const spread=vertical?R*.53:R;
    const metal=linear(0,-spread*1.35,0,spread*1.88,'#984607','#ffbf27','#ffee8f','#fffeea',
      '#ffce42','#ad6006','#743704','#e89911','#fff5a9','#bc6809','#f8ca53');
    for(const side of [-1,1]){
      const span=side<0 ? X : 1000-X;
      at(X+side*span*.56,Y,1,0,()=>{
        g.scale(side,1);
        const trim='M25 -1050 L1200 -1050 L1200 1050 L-105 1050 L-56 130 Q-44 56 18 27 Q78 -4 49 -88Z';
        shape(trim,metal,'#fff0a7',3);
        g.translate(-13,0);shape(trim,null,metal,4);
        g.translate(13,0);
        g.clip(new Path2D(trim));
        g.fillStyle=linear(0,0,span*.48,110,'#3917028a','#fffed366','#fceb7e00','#3d180376','#fffadd9e');
        g.fillRect(-120,-1050,1250,2100);
      });
    }
    at(X,Y,R/100,maskAngle,()=>{
      const gold=linear(-56,-46,58,56,'#ac5403','#ffcc3c','#ffffc4','#d8840f','#ffe272','#fff4ba','#985108');
      const crown='M-58 -30L-30 -8L-19 -37L-9 -19L0 -53L9 -19L19 -37L30 -8L58 -30L40 19H-40Z';
      shape(crown,gold,'#ffe898',1.3);
      shape('M-39 24H39L36 32H-36Z',gold);
      shape('M0 -16L9 1L0 14L-9 1Z','#100f10');
      shape('M0 -9L5 1L0 8L-5 1Z',gold);
      for(const [x,y] of [[-60,-35],[60,-35],[0,-60]])dot(x,y,4.5,gold);
      paired(()=>{
        shape('M-16 74Q98 52 71 -47',null,gold,2.4);
        for(let i=0;i<8;i++){
          const a=i*.225-.42;
          at(76*cos(a),68*sin(a),.94-i*.03,a,()=>{
            shape('M0 5Q-4 -9 14 -19Q19 -7 0 5Z',gold);
            shape('M0 6Q-15 -1 -12 -15Q1 -10 0 6Z',gold);
          });
        }
      });
      star(0,71,7,gold);
      glow(50,-22,27,'#fff8ca86');star(50,-22,7,'#fffce2');
    });
  }
  function iceChrome(){
    // A cold studio sky above a curved, sharply defined reflected horizon.
    bg('#638aa9','#ffffff','#b0d5f4','#f4fcff','#516c8a','#d2f3ff','#ffffff');
    at(X,Y,R/100,0,()=>{
      const sky=linear(0,-153,0,25,'#537996','#a4cae5','#fdfefe','#79a4c6','#c1e6ff','#faffff');
      g.fillStyle=sky;g.fillRect(-8000,-8000,16000,8050);
      const horizon='M-8000 0L-500 -14C-315 -37 -225 37 -48 9S240 -8 314 -7S542 20 810 -8L8000 0L8000 1600H-8000Z';
      const floor=linear(0,-11,0,179,'#131f36','#385172','#87a8c6','#b9d8ec','#ffffff','#e6f4ff','#6995c0','#d3f1ff');
      shape(horizon,floor,'#f5feff',4);
      shape('M-900 -50Q-369 -146 -117 -28Q-340 -83 -900 -50Z','#ffffff92');
      shape('M-500 158Q-280 7 28 31Q-219 33 -500 158Z','#dbf6ff90');
      shape('M88 17Q290 47 483 91Q364 31 88 17Z','#effeff73');
    });
    // Broad softboxes break up the reflection on long barrels and blades.
    g.fillStyle=linear(0,H,1000,0,'#2e5e8a70','#fcfeffad','#649bcc30','#ffffff05','#203d6057',
      '#efffff8f','#ffffff24','#0b345250','#edffff84','#467ea450');
    g.fillRect(0,0,1000,H);
    for(const [x,y] of [[X-R*.65,Y+R*.105],[X+R*1.6,Y-R*.084]]){
      glow(x,y,R*.66,'#ccf6ffed');glow(x,y,R*.21,'#ffffff');
      at(x,y,R/100,-.19,()=>{g.scale(1.7,.7);star(0,0,22,'#ffffff');});
    }
  }
  function monochrome(){
    // Reversible solid/negative cubes with interlocking cut-outs.
    const side=thumbnail?72:Math.max(31,Math.min(63,R*.58));
    const dx=side*Math.sqrt(3)/2;
    bg('#fdfdfd','#ffffff');
    for(let row=-1;row*side*1.5<H+side;row++){
      for(let col=-1;col*2*dx<1000+dx;col++){
        const x=(2*col+Math.abs(row%2))*dx;
        at(x,1.5*side*row,side,0,()=>{
          const black='#08080a',white='#ffffff';
          const a=Math.sqrt(3)/2;
          const invert=(col+row+101)%3===0;
          path(g,[0,0,-a,-.5,0,-1,a,-.5],invert?white:black);
          path(g,[0,0,a,-.5,a,.5,0,1],invert?black:white);
          path(g,[0,0,-a,-.5,-a,.5,0,1],invert?white:black);
          path(g,[0,0,-a,-.5,-a,.5],invert?black:white);
          path(g,[0,0,0,1,a,.5],invert?white:black);
        });
      }
    }
  }
  const legends=[];
  function mark(x,y,draw){
    legends.push({matrix:g.getTransform().translate(x,y),draw});
  }
  function label(value,x,y,height,color){
    mark(x,y,ctx=>{
      ctx.font='bold '+height+'px monospace';ctx.fillStyle=color;
      ctx.fillText(value,0,0);
    });
  }
  function printLegends(ctx,reverse){
    ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';
    for(const {matrix:m,draw} of legends){
      // Mirror only glyphs around their own centres in the side projection.
      // This also flips the correct axis when the artwork runs along a blade.
      ctx.setTransform(reverse?-m.a:m.a,m.b,reverse?-m.c:m.c,m.d,m.e,m.f);
      draw(ctx);
    }
    ctx.restore();
  }
  function phantom(){
    bg('#2a2e33','#1f2226','#292c32');
    // Broken groups of coarse and fine pixels mimic a subdued field print.
    const tones=['#15181d','#3a3f45','#1b1e23','#30343a','#45494d'];
    const cell=thumbnail?14:Math.max(7,R*.105);
    for(let i=0;i<Math.ceil(24*H/cell);i++){
      let x=Math.floor(rand()*(1000/cell+6))-3,y=Math.floor(rand()*(H/cell+3))-2;
      g.fillStyle=tones[i%5];
      for(let j=0;j<6;j++){
        g.fillRect(x*cell,y*cell,cell*(1+Math.floor(rand()*3)),cell);
        x+=Math.floor(rand()*4)-1;y+=rand()<.25?-1:1;
      }
    }
    at(X,Y,R/100,maskAngle,()=>{
      const ink='#a9aeae';
      const badge='M0 -88L75 -55L63 28L0 90L-63 28L-75 -55Z';
      shape(badge,'#111419e6','#585e62',4);
      shape('M-51 -28Q0 -95 51 -28L39 18L15 28L0 59L-15 28L-39 18Z',ink);
      paired(()=>{
        shape('M-48 -20L-5 -3Q-7 14 -33 6Z','#16191e');
        shape('M-22 8L-11 13L-6 44L-15 30Z','#16191e');
        path(g,[-60,0,-55,24,-19,60],'#707679',3);
      });
      shape('M0 7L5 20L0 16L-5 20Z','#16191e');
    });
    const id=Array.from(weapon).reduce((n,c)=>n+c.charCodeAt(0),0)%1000;
    const height=Math.min(26,R*.33),x=X+(X>660?-1:1)*R*1.94;
    const spot=thumbnail?{x,y:Y}:legend(x,Y,height*3.1,height,R*.55);
    if(spot)label('P-'+String(id).padStart(3,'0'),spot.x,spot.y,height,'#b9bec5bd');
  }
  function blueprint(){
    bg('#082b69','#0b54a3','#0e438a','#092f68');
    const ink='#f5fbff',muted='#a3dffd';
    tile(100,0,t=>{
      for(let x=0;x<100;x+=20){
        t.fillStyle=x?'#b4eaff27':'#c6f7ff5c';
        t.fillRect(x,0,x?1:1.55,100);t.fillRect(0,x,100,x?1:1.55);
      }
    });
    function dimension(x,y,length,value,scale){
      at(x,y,scale,0,()=>{
        const end=length/(2*scale);
        for(const sign of [-1,1]){
          const tip=end*sign;
          path(g,[sign*44,0,tip,0],ink,2.2);
          path(g,[tip,-17,tip,22],ink,2.2);
          path(g,[tip,0,tip-14*sign,-5,tip-14*sign,5],ink);
        }
        label(value,0,0,25,ink);
      });
    }
    const s=R/100;
    at(X,Y,s,maskAngle,()=>{
      for(const r of [12,35,55,78])oval(0,0,r,r,r===78?muted:ink,0,r===78?1.5:2.4);
      for(let i=0;i<12;i++){
        g.rotate(tau/12);
        shape('M-12 -54L-9 -68H9L12 -54',null,ink,2.7);
        if(i%2===0)oval(0,-45,5,5,ink,0,2);
      }
      for(let i=0;i<4;i++){path(g,[0,-93,0,-18],muted,1.8);g.rotate(tau/4);}
      path(g,[-10,0,10,0],ink,2);path(g,[0,-10,0,10],ink,2);
    });
    for(const dir of [-1,1]){
      const span=dir<0?X:1000-X;
      const units=Math.min(span/450,s),x=X+dir*span*.52;
      const spot=thumbnail?{x,y:Y}:legend(x,Y,units*76,units*29,span*.14);
      if(!spot||Math.abs(spot.x-X)<R*.87+units*70)continue;
      dimension(spot.x,spot.y,span*.48,dir<0?'128.0':'64.0',units);
      at(spot.x,spot.y,units,0,()=>{
        path(g,[-123,-35,123,-35,123,33,-123,33,-123,-35],muted,1.4);
        for(let i=-5;i<=5;i++)path(g,[20*i,34,20*i,34+(i%5===0?13:6)],muted,1.6);
      });
    }
    for(const dir of [-1,1]){
      const x=X+dir*R*1.34,y=Y+R*1.13;
      const spot=thumbnail?{x,y}:legend(x,y,69*s,32*s,R*.8);
      if(!spot||spot.y<Y+R*.82)continue;
      const px=spot.x,py=spot.y+18*s;
      path(g,[X+dir*R*.28,Y+R*.28,px-dir*41*s,py,px+dir*41*s,py],ink,2.5*s);
      dot(X+dir*R*.28,Y+R*.28,4*s,ink);
      label(dir===1?'R 35':'A–A',px,spot.y,24*s,ink);
    }
  }
  const styles={
    Whiteout:whiteout,Obsidian:obsidian,'Carbon X':carbonX,'Royal Gold':royalGold,'Ice Chrome':iceChrome,
    Monochrome:monochrome,Phantom:phantom,Blueprint:blueprint,
    Sakura:sakura,Oni:oni,Ronin:ronin,Kitsune:kitsune,Shinigami:reaper,'Tokyo Nights':tokyo,'Great Wave':wave,
    'Black Hole':blackHole,'Solar Flare':solar,Frostbite:frost,'Dragon Soul':dragon,
    'Void Walker':walker,'Blood Moon':moon,'Dark Matter':matter,Supernova:nova,Venom:venom,'God Slayer':marble};
  if(graphics[name]){
    graphics[name]({g,X,Y,H,R,vertical,maskAngle,tau,rand,at,bg,linear,glow,star,shape,dot,oval,tile,mark,sideCracks});
  }else styles[name]();
  if(!legends.length)return thumbnail?c:projectOpaque(layout,c);
  const reverse=thumbnail?null:canvas(c.width,c.height);
  if(reverse){
    const rear=reverse.getContext('2d');
    rear.drawImage(c,0,0);printLegends(rear,true);
  }
  printLegends(g,false);
  return thumbnail?c:projectOpaque(layout,c,reverse);
}

// Fit each paint scheme to the side silhouette. Rotate the composition
// for upright melee weapons, with the accents running along the blade.
const finishes=[...illustrations,'Apex','Aurora','Wildfire','Sakura Classic','Glacier','Viper','Circuit Classic','Rally'];
function finish(name,weapon,layout,thumbnail=false){
  if(name==='Apex')return apex(weapon,layout,thumbnail);
  if(illustrations.includes(name))return illustrate(name,weapon,layout,thumbnail);
  const c=board(thumbnail?1.95:layout.ratio,thumbnail?288:designSize);
  const g=c.getContext('2d',{willReadFrequently:!thumbnail}),vertical=c.height>c.width;
  const w=Math.max(c.width,c.height),h=Math.min(c.width,c.height),H=h/w*1000;
  const seed=Array.from(weapon).reduce((a,ch)=>a*31+ch.charCodeAt(0)>>>0,73),rand=seedRandom(seed);
  if(name==='Circuit Classic')pattern(g,'circuit',['#161435','#852dfa','#404299','#261657'],72,-24,seed);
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
  }else if(name==='Sakura Classic'){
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
    const accent=name==='Viper'?'#d8ff18':name==='Circuit Classic'?'#1afdf6':frost;
    const edge=name==='Viper'?'#40de80':name==='Circuit Classic'?'#fc49db':'#1675b7';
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
