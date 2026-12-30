/* Static Workshop preview meshes. Parse only local files, off the game thread.
   Resources in glTF resolve against the user's file selection, never via fetch. */
(() => {
'use strict';
function reader(){
 const maxTriangles=120000,maxBytes=24*1024*1024;
 function check(test,code='invalid'){if(!test)throw Error(code);}
 const uint=n=>Number.isSafeInteger(n)&&n>=0;
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
 function unit(v){const l=Math.hypot(...v);check(Number.isFinite(l));return l>0?v.map(x=>x/l):null;}
 function geometry(){
   const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
   let count=0,buf=new Float32Array(27*1024);
   function triangle(a,b,c){
     check(count+27<=27*maxTriangles,'size');
     const flat=unit(cross(sub(b.p,a.p),sub(c.p,a.p)));
     if(!flat)return;
     if(count+27>buf.length){
       const larger=new Float32Array(Math.min(27*maxTriangles,buf.length*2));larger.set(buf);buf=larger;
     }
     for(const {p,n,t} of [a,b,c]){
       check(p.every(Number.isFinite)&&t.every(Number.isFinite));
       for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);}
       buf.set(p,count);buf.set(n||flat,count+3);buf.set(t,count+6);count+=9;
     }
   }
   function finish(){
     check(count>0);
     const extent=sub(hi,lo),center=lo.map((x,i)=>x+extent[i]*.5);
     const size=Math.max(...extent);check(Number.isFinite(size)&&size>0);
     for(let i=0;i<count;i+=9)for(let k=0;k<3;k++)buf[i+k]=(buf[i+k]-center[k])/size;
     const vertices=buf.slice(0,count);check(vertices.every(Number.isFinite));
     return {vertices,extent:extent.map(v=>v/size)};
   }
   return {triangle,finish};
 }
 function obj(text,out){
   const positions=[],uvs=[],normals=[];
   const at=(list,value)=>{
     const i=Number(value);check(Number.isInteger(i)&&i!==0);
     const v=list[i<0?list.length+i:i-1];check(v);return v;
   };
   function vertex(token){
     const [a,b,c]=token.split('/');check(b,'uv');
     return {p:at(positions,a),t:at(uvs,b),n:c?at(normals,c):null};
   }
   let elements=0;
   for(let start=0;start<text.length;){
     const end=text.indexOf('\n',start);
     const line=text.slice(start,end<0?text.length:end);
     start=end<0?text.length:end+1;
     check(line.length<131072,'size');
     const [key,...args]=line.split('#',1)[0].trim().split(/\s+/);
     if(!['v','vn','vt','f'].includes(key))continue;
     check(++elements<1000000,'size');
     if(key==='f'){
       check(args.length>=3&&args.length<=2048);
       const a=vertex(args[0]);let b=vertex(args[1]);
       for(let i=2;i<args.length;i++){const c=vertex(args[i]);out.triangle(a,b,c);b=c;}
     }else{
       const size=key==='vt'?2:3,v=args.slice(0,size).map(Number);
       check(v.length===size&&v.every(Number.isFinite));
       if(key==='vt')uvs.push([v[0],1-v[1]]);
       else if(key==='vn')normals.push(unit(v)||[0,0,1]);
       else positions.push(v);
     }
   }
 }
 const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 function matrix(node){
   const tuple=(v,len)=>{check(Array.isArray(v)&&v.length===len&&v.every(Number.isFinite));return v;};
   if(node.matrix)return tuple(node.matrix,16);
   const [x,y,z,w]=tuple(node.rotation||[0,0,0,1],4);
   const [a,b,c]=tuple(node.scale||[1,1,1],3);
   const [i,j,k]=tuple(node.translation||[0,0,0],3);
   return [
     a*(1-2*(y*y+z*z)),a*2*(x*y+w*z),a*2*(x*z-w*y),0,
     b*2*(x*y-w*z),b*(1-2*(x*x+z*z)),b*2*(y*z+w*x),0,
     c*2*(x*z+w*y),c*2*(y*z-w*x),c*(1-2*(x*x+y*y)),0,i,j,k,1
   ];
 }
 const mul=(a,b)=>identity.map((_,i)=>{
   const r=i%4,c=i-r;return a[r]*b[c]+a[4+r]*b[c+1]+a[8+r]*b[c+2]+a[12+r]*b[c+3];
 });
 const xyz=(m,[x,y,z],w)=>[0,1,2].map(r=>m[r]*x+m[r+4]*y+m[r+8]*z+(w?m[r+12]:0));
 function glb(bytes){
   const v=new DataView(bytes);
   check(v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===bytes.byteLength);
   let json,bin;
   for(let p=12;p<bytes.byteLength;){
     const len=v.getUint32(p,true),type=v.getUint32(p+4,true);p+=8;
     check(len%4===0&&p+len<=bytes.byteLength);
     if(type===0x4e4f534a)json=new TextDecoder().decode(new Uint8Array(bytes,p,len));
     if(type===0x004e4942)bin=bytes.slice(p,p+len);
     p+=len;
   }
   return [JSON.parse(json),bin];
 }
 async function gltf(doc,bin,files,out){
   check(doc?.asset?.version==='2.0'&&Array.isArray(doc.buffers)&&doc.buffers.length<=64);
   const buffers=[];
   let total=0;
   async function load(uri){
     check(typeof uri==='string');
     if(uri.startsWith('data:')){
       const i=uri.indexOf(',');check(i>=0&&i<80&&uri.slice(0,i).endsWith(';base64'));
       const s=atob(uri.slice(i+1));
       const bytes=new Uint8Array(s.length);
       for(let j=0;j<s.length;j++)bytes[j]=s.charCodeAt(j);
       return bytes.buffer;
     }
     check(!/^(?:\w+:|[\\/])/.test(uri),'local');
     const name=decodeURIComponent(uri.split('/').pop()),file=files.find(f=>f.name===name);
     check(files.filter(f=>f.name===name).length===1,'local');
     check(file,'local');return file.arrayBuffer();
   }
   for(const [i,b] of doc.buffers.entries()){
     const bytes=i===0&&b.uri===undefined?bin:await load(b.uri);
     check(bytes&&uint(b.byteLength)&&b.byteLength<=bytes.byteLength);
     check((total+=bytes.byteLength)<=maxBytes,'size');buffers.push(bytes);
   }
   function view(index){
     check(uint(index));const v=doc.bufferViews[index],b=buffers[v.buffer],from=v.byteOffset??0;
     check(uint(from)&&uint(v.byteLength)&&from+v.byteLength<=b.byteLength);
     return new DataView(b,from,v.byteLength);
   }
   const types={5121:[1,'getUint8',255],5123:[2,'getUint16',65535],5125:[4,'getUint32',4294967295],5126:[4,'getFloat32',1]};
   function attr(index,type,n){
     check(uint(index));const a=doc.accessors[index];
     check(!a.sparse&&a.type===type&&Object.hasOwn(types,a.componentType),'format');
     const [size,read,div]=types[a.componentType],b=view(a.bufferView),stride=doc.bufferViews[a.bufferView].byteStride??size*n;
     const offset=a.byteOffset??0;
     check(uint(stride)&&stride>=size*n&&uint(offset)&&uint(a.count)&&a.count>0);
     check(offset+stride*(a.count-1)+size*n<=b.byteLength);
     return {count:a.count,read(i){
       check(uint(i)&&i<a.count);
       const values=[];
       for(let k=0;k<n;k++)values.push(b[read](offset+i*stride+k*size,true)/(a.normalized?div:1));
       return values;
     }};
   }
   let imageIndex,triangles=0,parts=0;
   function primitive(p,m){
     check(++parts<=4096,'size');
     check((p.mode??4)===4&&!p.extensions?.KHR_draco_mesh_compression,'format');
     const tex=doc.materials?.[p.material]?.pbrMetallicRoughness?.baseColorTexture;
     if(tex){
       const source=doc.textures[tex.index].source;
       check(uint(source),'format');
       check(imageIndex===undefined||imageIndex===source,'atlas');imageIndex=source;
     }
     const transform=tex?.extensions?.KHR_texture_transform;
     const uv=p.attributes['TEXCOORD_'+(transform?.texCoord??tex?.texCoord??0)];
     check(uint(uv),'uv');
     const pos=attr(p.attributes.POSITION,'VEC3',3),coord=attr(uv,'VEC2',2);
     const normals=p.attributes.NORMAL===undefined?null:attr(p.attributes.NORMAL,'VEC3',3);
     const indices=p.indices===undefined?null:attr(p.indices,'SCALAR',1);
     const count=indices?.count??pos.count;
     check(count%3===0);check((triangles+=count/3)<=maxTriangles,'size');
     const a=m.slice(0,3),b=m.slice(4,7),c=m.slice(8,11);
     const cofactor=[...cross(b,c),0,...cross(c,a),0,...cross(a,b),0];
     const sign=Math.sign(a.reduce((sum,x,i)=>sum+x*cofactor[i],0));
     const nm=cofactor.map(x=>x*sign);
     const rot=transform?.rotation||0,cs=Math.cos(rot),sn=Math.sin(rot);
     function vertex(i){
       i=indices?indices.read(i)[0]:i;
       const t=coord.read(i);
       if(transform){
         const u=t[0]*(transform.scale?.[0]??1),v=t[1]*(transform.scale?.[1]??1);
         t[0]=cs*u-sn*v+(transform.offset?.[0]??0);t[1]=sn*u+cs*v+(transform.offset?.[1]??0);
       }
       return {p:xyz(m,pos.read(i),true),t,n:normals?unit(xyz(nm,normals.read(i),false)):null};
     }
     for(let i=0;i<count;i+=3)out.triangle(vertex(i),vertex(i+1),vertex(i+2));
   }
   const visited=new Set();
   function walk(index,parent,depth){
     check(uint(index)&&!visited.has(index)&&depth<96&&visited.size<4096);visited.add(index);
     const node=doc.nodes[index],m=mul(parent,matrix(node));
     if(node.mesh!==undefined){
       check(node.skin===undefined,'format');
       for(const p of doc.meshes[node.mesh].primitives)primitive(p,m);
     }
     for(const child of node.children||[])walk(child,m,depth+1);
   }
   if(doc.nodes?.length){
     let roots=doc.scenes?.[doc.scene??0]?.nodes;
     if(!roots){
       const children=new Set(doc.nodes.flatMap(n=>n.children||[]));
       roots=doc.nodes.map((_,i)=>i).filter(i=>!children.has(i));
     }
     for(const i of roots)walk(i,identity,0);
   }else for(const mesh of doc.meshes)for(const p of mesh.primitives)primitive(p,identity);
   if(imageIndex===undefined)return null;
   const img=doc.images[imageIndex],data=img.uri?await load(img.uri):view(img.bufferView);
   const type=img.mimeType||img.uri?.match(/^data:(image\/\w+)/)?.[1]||
     files.find(f=>f.name===decodeURIComponent(img.uri?.split('/').pop()))?.type;
   check(/^image\/(?:png|jpeg|webp)$/.test(type),'format');
   return new Blob([data],{type});
 }
 self.onmessage=async({data:files})=>{
   try{
     check(files.length<=64&&files.reduce((sum,f)=>sum+f.size,0)<=maxBytes,'size');
     const models=files.filter(f=>/\.(glb|gltf|obj)$/i.test(f.name));
     check(models.length===1,'select');
     const file=models[0],out=geometry();
     let image=null;
     if(/\.obj$/i.test(file.name))obj(await file.text(),out);
     else{
       const [doc,bin]=/\.glb$/i.test(file.name)?glb(await file.arrayBuffer()):[JSON.parse(await file.text()),null];
       image=await gltf(doc,bin,files,out);
     }
     const pics=files.filter(f=>/^image\/(?:png|jpeg|webp)$/.test(f.type));
     if(!image){check(pics.length<=1,'atlas');image=pics[0]||null;}
     if(image)check(image.size<=8*1024*1024,'size');
     const model={name:file.name,image,...out.finish()};
     self.postMessage(model,[model.vertices.buffer]);
   }catch(err){self.postMessage({error:err.message});}
 };
}
window.__KS_READ_MODEL__=(files,signal)=>new Promise((resolve,reject)=>{
 const url=URL.createObjectURL(new Blob(['(',reader.toString(),')()'],{type:'text/javascript'}));
 let worker;
 try{worker=new Worker(url,{name:'KS local model'});}finally{URL.revokeObjectURL(url);}
 const end=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);worker.terminate();};
 const cancel=()=>{end();reject(Error('aborted'));};
 const timer=setTimeout(()=>{end();reject(Error('size'));},12000);
 signal.addEventListener('abort',cancel,{once:true});
 worker.onmessage=({data})=>{end();if(data.error)reject(Error(data.error));else resolve(data);};
 worker.onerror=()=>{end();reject(Error('invalid'));};
 worker.postMessage(files);
});
})();
