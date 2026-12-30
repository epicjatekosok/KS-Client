'use strict';
const $=id=>document.getElementById(id),rpc=window.gallery.request;
let catalog=[],updating=null,packs=[],limit=36,detailID=0,previewURL=null;
let messages={};
const t=value=>Object.hasOwn(messages,value)?messages[value]:value;
const thumbs=new Map(),pendingImages=[];
let fetching=0;
function drain(){
  while(fetching<2&&pendingImages.length){
    const {img,key,id,file}=pendingImages.shift();
    if(!img.isConnected)continue;
    fetching++;
    rpc('thumbnail',id,file).then(url=>{
      if(thumbs.size>=160)thumbs.delete(thumbs.keys().next().value);
      thumbs.set(key,url);if(img.isConnected)img.src=url;
    }).catch(()=>{}).finally(()=>{fetching--;drain();});
  }
}
const visibleImages=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    const img=entry.target;visibleImages.unobserve(img);
    pendingImages.push({img,...img.dataset});
  }
  drain();
},{rootMargin:'100px'});

function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;}
async function task(fn){try{$('status').textContent='';await fn();}catch(e){$('status').textContent=t(e.message);}}
function button(label,fn){const b=node('button',t(label));b.onclick=()=>task(fn);return b;}
function cleanup(){detailID++;$('detail').replaceChildren();if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;}
function applyAppearance(appearance){
  if(!appearance)return;
  const style=document.documentElement.style;
  for(const key of ['accent','bg','panel','text','muted','card','control','hover','input','border','link']){
    const color=appearance.theme?.[key];
    if(typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color))style.setProperty('--ks-visual-'+key,color);
  }
  if(['Segoe UI','Arial','Verdana','Tahoma','Consolas'].includes(appearance.font)){
    style.setProperty('--ks-visual-font','"'+appearance.font+'", sans-serif');
  }
  if(Number.isFinite(appearance.fontScale))style.setProperty('--ks-visual-scale',Math.min(1.5,Math.max(.9,appearance.fontScale)));
  if(Number.isFinite(appearance.radius))style.setProperty('--ks-visual-radius',Math.min(24,Math.max(6,appearance.radius))+'px');
}
async function refresh(){
  const d=await rpc('list');
  packs=d.packs;catalog=d.catalog||[];
  applyAppearance(d.appearance);
  $('paths').replaceChildren(...d.observed.map(p=>node('option',p.slice(8))));
  render();
}
function category(file){return /\.(mp3|ogg|wav)$/i.test(file)?'Sounds':/\.(otf|ttf|woff2?)$/i.test(file)?'Fonts':'Images';}
function render(){
  const q=$('query').value.toLowerCase(),kind=$('category').value,root=$('rows');root.replaceChildren();
  visibleImages.disconnect();pendingImages.length=0;
  let total=0;
  for(const p of packs){
    const files=p.details.filter(f=>(p.name+' '+f.path).toLowerCase().includes(q)&&(kind==='All'||kind===category(f.path)||kind==='Favorites'&&f.favorite));
    if(!files.length)continue;
    const pack=node('article'),title=node('strong',p.name);pack.append(title,node('small','  '+[p.author,p.revision,p.description].filter(Boolean).join(' · ')));
    const change=op=>async()=>{await rpc(op,p.id);cleanup();await refresh();};
    pack.append(button(p.enabled?'Disable pack':'Enable pack',change('toggle')),button('Highest priority',change('first')),button('Export',()=>rpc('export',p.id)),button('Update from pack',()=>{updating=p.id;$('import').value='';$('import').click();}));
    const name=node('input');name.value=p.name;name.setAttribute('aria-label',t('Pack name'));pack.append(name,button('Rename',async()=>{await rpc('rename',p.id,null,name.value);await refresh();}),button('Remove',async()=>{if(confirm(t('Remove this managed pack?')))await change('remove')();}));
    root.append(pack);
    for(const f of files){
      if(++total>limit)continue;
      const row=node('div');pack.append(row);
      if(category(f.path)==='Images'){
        const img=node('img');img.alt='';row.append(img);const key=p.id+'/'+f.path;
        if(thumbs.has(key))img.src=thumbs.get(key);
        else{Object.assign(img.dataset,{key,id:p.id,file:f.path});visibleImages.observe(img);}
      }
      row.append(button(f.path,()=>detail(p,f)),button(f.favorite?'★':'☆',async()=>{await rpc('favorite',p.id,f.path);await refresh();}),
        button(f.enabled?'Restore original':'Use replacement',async()=>{await rpc('enable',p.id,f.path);await refresh();}));
    }
  }
  for(const style of catalog){
    const group=style.kind==='css'?'CSS':'Themes';
    const label=style.kind==='builtin'?t(style.name):style.name;
    if((kind!=='All'&&kind!==group)||!(label+' '+style.name+' '+style.author).toLowerCase().includes(q))continue;
    if(++total>limit)continue;
    const row=node('article'),title=node('strong',label);if(style.accent)title.style.color=style.accent;
    const use=button(style.active?'Stop':group==='CSS'?'Run scoped style':'Apply theme',async()=>{await rpc('style',style.kind,style.name,style.author);await refresh();});
    use.disabled=!style.enabled;row.append(title,node('small',' · '+t(group)+' · '+style.author+' '+style.version+' '),use);root.append(row);
  }
  $('more').hidden=total<=limit;
  if(!total)root.append(node('p',t('No matching pack files.')));
}
async function detail(p,f){
  cleanup();const version=detailID,section=$('detail'),type=category(f.path);
  const target=node('input');target.value=f.path;target.setAttribute('aria-label',t('Replacement asset path'));
  section.append(node('h2',f.path),button('Close',cleanup),target,button('Rename asset path',async()=>{await rpc('retarget',p.id,f.path,target.value);cleanup();await refresh();}));
  if(type==='Fonts')return;
  const data=await rpc('media',p.id,f.path);
  if(version!==detailID)return;
  previewURL=URL.createObjectURL(new Blob([data]));
  if(type==='Images'){const img=node('img');img.src=previewURL;section.append(img);return;}
  const player=node('audio');player.controls=true;player.src=previewURL;
  player.onerror=()=>{$('status').textContent=t('This audio file cannot be decoded.');};
  const volume=node('input');volume.type='range';volume.min=0;volume.max=100;volume.value=f.gain;
  const label=node('label'),out=node('output');
  volume.oninput=()=>{player.volume=Number(volume.value)/100;out.textContent=volume.value+'%';};volume.oninput();
  label.append(t('Volume')+' ',volume,out);
  async function apply(percent){
    const bytes=percent===100?null:await scaledAudio(data,percent);
    if(detailID!==version)return;
    await rpc('gain',p.id,f.path,{percent,bytes});await refresh();$('status').textContent=t('Saved. Reload the game to apply this sound preset.');
  }
  section.append(player,label,button('Apply volume',()=>apply(+volume.value)),button('Mute',()=>{volume.value=0;volume.oninput();return apply(0);}),button('Restore volume',()=>{volume.value=100;volume.oninput();return apply(100);}));
}
async function scaledAudio(data,percent){
  const context=new AudioContext({sampleRate:44100});
  try{
    const clip=await context.decodeAudioData(new Uint8Array(data).buffer);
    const channels=clip.numberOfChannels, size=clip.length*channels*2;
    if(channels>2||44+size>12*1024*1024)throw Error('Use a short mono or stereo effect (maximum 12 MiB decoded).');
    const buf=new ArrayBuffer(44+size),v=new DataView(buf),write=(offset,str)=>[...str].forEach((c,i)=>v.setUint8(offset+i,c.charCodeAt(0)));
    write(0,'RIFF');v.setUint32(4,36+size,true);write(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);
    v.setUint16(22,channels,true);v.setUint32(24,clip.sampleRate,true);v.setUint32(28,clip.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,size,true);
    for(let c=0;c<channels;c++){const source=clip.getChannelData(c);for(let i=0;i<clip.length;i++)v.setInt16(44+2*(i*channels+c),Math.round(Math.max(-1,Math.min(1,source[i]))*32767*percent/100),true);}
    return new Uint8Array(buf);
  }finally{await context.close();}
}
async function ingest(file){
  if(!file||file.size>17*1024*1024)throw Error('Choose one pack or media file up to 17 MiB.');
  let doc;
  if(file.name.toLowerCase().endsWith('.json'))doc=JSON.parse(await file.text());
  else{
    const path=$('target').value.trim().replace(/^\/assets\//,'');
    if(!path)throw Error('Select the exact original Kirka asset path first.');
    const uri=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
    doc={format:'ks-resource-pack',version:1,name:file.name,files:[{path,data:uri.split(',')[1]}]};
  }
  const id=updating;updating=null;
  if(id&&!confirm(t('Replace the selected managed pack with this import?')))return;
  await rpc('pack',id,null,doc);await refresh();$('status').textContent=t(id?'Updated. Reload the game to apply.':'Imported and disabled. Review the pack before enabling it.');
}
$('import').onchange=e=>task(()=>ingest(e.target.files[0]));
$('import').oncancel=()=>{updating=null;};
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{e.preventDefault();updating=null;task(()=>ingest(e.dataTransfer.files[0]));});
$('folder').onclick=()=>task(async()=>{await rpc('folder');await refresh();});
$('more').onclick=()=>{limit+=36;render();};
for(const id of ['query','category'])$(id).oninput=()=>{limit=36;render();};
window.addEventListener('pagehide',cleanup);
for(const [id,action] of [['themes','theme-manager'],['styles','plugin-manager'],['weapons','weapon-studio']]){
  $(id).onclick=()=>task(()=>rpc('style',action,'',''));
}
task(async()=>{
  const locale=await rpc('locale');
  messages=locale.messages;
  document.documentElement.lang=locale.code;
  document.title=t(document.title);
  for(const option of $('category').options)option.value=option.textContent;
  $('category').setAttribute('aria-label',t('Category'));
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n; (n=walker.nextNode());){
    const text=n.data.trim();
    if(text&&n.parentElement.tagName!=='SCRIPT')n.data=n.data.replace(text,()=>t(text));
  }
  await refresh();
});
