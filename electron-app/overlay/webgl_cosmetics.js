/* KS 1.1.17 – opt-in, render-only WebGL cosmetics.
   Exact image URL match or explicitly calibrated matrix signature is required.
   No packet access, hidden-geometry rendering, depth changes or aim assistance. */
(() => {
'use strict';
if(location.protocol!=='https:'||!['kirka.io','www.kirka.io'].includes(location.hostname)||window.__KS_WEBGL_COSMETICS__)return;
const KEY='ksclient.webgl.v114', hooked=new WeakMap(), records=new Set();
// A map or canvas replacement must release its textures, render buffers and hooks.
// The context owns its record. The iterable index does not keep a context alive.
function* liveRecords(){
 for(const ref of records){
   const record=ref.deref();
   if(record)yield record;else records.delete(ref);
 }
}
const defaults={enabled:false,assetURL:'',skinURL:'',hue:0,saturation:100,brightness:100,scale:100,offsetX:0,offsetY:0,offsetZ:0,matrixSignature:''};
function lowMode(){
 try{
   const settings=JSON.parse(localStorage.getItem('ksclient.settings.alpha')||'{}');
   return settings?.qualityProfile==='Ultra Low'||settings?.customVisualsEnabled===false;
 }
 catch(_){return false;}
}
let cfg={...defaults}, diagnostic='', draws=0, textures=0, transforms=0, contexts=0, missed=0, scanCount=0, candidates=new Map();
const clamp=(v,lo,hi,base)=>Number.isFinite(Number(v))?Math.min(hi,Math.max(lo,Number(v))):base;
const safeURL=s=>{
 if(typeof s!=='string'||!s.trim())return '';
 try{const u=new URL(s,location.href);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u.href:'';}catch(_){return '';}
};
const asset=s=>{const u=safeURL(s);return (remoteName(u)||/^https:\/\/(?:www\.)?kirka\.io\/assets\/(?:img|media|textures|skins|ui)\/[^?#]+$/i.test(u))?u:''};
const skin=s=>typeof s==='string'&&s.length<=480000&&/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(s)?s:safeURL(s);
const uploadHistory=new Map();
let autoTransforms=0;
let hasBoundPoses=false,hasManualPoses=false,discovery=false,weaponPoses={},selectionRoot=null,selectedName='',selectionObserver=null;
const visible=el=>!!el?.getClientRects().length&&getComputedStyle(el).visibility==='visible';
function selectedWeapon(){
 const cards=[...document.querySelectorAll('.weapon-cont .bottom.is-selected')].filter(visible);
 if(cards.length===0){
   const current=[...document.querySelectorAll('.inventory .gun .name-gun')].filter(visible);
   if(current.length!==1)return null;
   const name=current[0].textContent.trim().slice(0,48);
   return name?{name,card:current[0].closest('.gun')}:null;
 }
 if(cards.length!==1)return null;
 const card=cards[0].closest('.weapon-cont');
 const name=card?.querySelector('.weapon-name')?.textContent.trim().slice(0,48);
 return name?{name,card}:null;
}
function refreshSelection(){
 const root=document.querySelector('.inventory .gun')||document.querySelector('.list-weapons')||document.querySelector('.weapon-cont')?.parentElement||null;
 if(root!==selectionRoot){
   selectionObserver?.disconnect();selectionRoot=root;
   if(root){selectionObserver=new MutationObserver(refreshSelection);selectionObserver.observe(root,{subtree:true,attributes:true,attributeFilter:['class','hidden','style'],childList:true,characterData:true});}
 }
 selectedName=selectedWeapon()?.name||'';
}
function previewURL(){
 const selected=selectedWeapon();
 const nodes=selected?[...selected.card.querySelectorAll('img')]:[...document.querySelectorAll('.weapon-preview img,.weapon-card[aria-selected="true"] img')];
 const urls=new Set(nodes.filter(visible).map(img=>asset(img.dataset.ksWorkshopOriginal||img.currentSrc||img.src)).filter(Boolean));
 return urls.size===1?[...urls][0]:'';
}
// Historical public asset fingerprints. Accept only a file uploaded by this game
// session on the allowlisted origin. A changed game asset simply stops matching.
const defaultTextures=Object.freeze({scar:'b3fc7981',ar9:'1794de31',mac10:'36d894bd',m60:'b658c822',
 tomahawk:'397a3f05',vita:'b2a49027',shark:'6c8a6582',revolver:'0bed9187',bayonet:'76c24e59',lar:'d97db214',weatie:'212a85fe'});
const sessionCounts=new Map();
function defaultHash(name){
 const key=String(name||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 return Object.hasOwn(defaultTextures,key)?defaultTextures[key]:'';
}
function observedDefault(name){
 const hash=defaultHash(name);
 if(!hash)return '';
 const hits=[...uploadHistory.keys()].filter(url=>{
   const file=new URL(url).pathname.split('/').pop().toLowerCase();
   return file==='texture.'+hash+'.webp'||file==='texture.'+hash+'.png';
 });
 return hits.length===1?hits[0]:'';
}
function verifiedPreview(){
 const url=previewURL();
 if(url&&(uploadHistory.has(url)||previewProbe?.matched&&previewProbe.url===url))return url;
 return observedDefault(selectedWeapon()?.name);
}
// The lobby can show several loadout cards. Bind by the chosen material,
// never by card order. Inspect uses a different canvas and thumbnail URL.
const stockNames=['LAR','Shark','Bayonet','Revolver','MAC-10','M60','VITA','Weatie','SCAR','AR-9','Tomahawk'];
// Public material filename IDs grouped by weapon, never skin artwork. Mini maps,
// lighting maps and a texture shared by two different weapons are not aliases.
// Build the lookup only when a weapon binding needs it. Family settings inherit
// through the stock URL, so 1.1.2 profiles continue working without conversion.
let families;
function indexedFamily(hash){
 if(!families){
  families=new Map();
  const ids={
  "AR-9":
   "007a8cc70511dd1109e86a33116a18821794de311e3daeb227e51d792cdd7e063c24fb35402fd68b407e2b98434799eb"+
   "447db3954b365c7b57b7e15d5b5b0f225d46180663ea4d0b712520c878cff0b384224ec8898a8a9c8a310b8e8ce6a413"+
   "8e1554e790471bad9b76bd539bfb1956a4f53be0a57010faa7010aeaa73f043aa7d9306aab532b56aeda089eb30d3b56"+
   "bb991ea9c124f5f2c627323ec63d4963c8045b38d309dc06d383d67fe1207d0be5c5cea5e6493ba4f253a712ff8451b7",
  "Bayonet":
   "028542000313bdc80516c979054a47d305622ddb071fdd6807fe5d3d08379d8a08575901092946a2095db02c09652c4c"+
   "09998c000c3e145e0d0e6afa0d627beb0f3cf451137fe5301db8047620df26d023b9555e24c8965d25337fa62d9358f1"+
   "2e5a9caa2feb8f60308abab131331ee431c7afd43293e221337d4c7234030475340800bb347e0f6634a9f6483641c7d4"+
   "36ea80c438a7cde839f1bb443afc455f3b3ccc543c1c1d8a3c3e7f7e3c88c1cd4116406941b9ab29425b0f4c42de6109"+
   "42e20418458d5cdc475bc8d447cab826490c79634ff918f45394ef0154efdeac58ec980e5db7e15a5dcc59535f4dfc15"+
   "6505bfe065a361a9692fc4936a2e03e56b6deb976c337e436c9823787053eab772b0916772f8f2417330acc2750b0963"+
   "7540514d76c24e5976cf863f776025797779e15877e1e295796d0aa87a3706a37aff8e6c7b45cc847bda431f7d987fe7"+
   "7ddc569a8060ab6e8176e35781c3b6338465ee3986751ae0879963be8a28ebec8c0d6fd390f2f8d8916f12b491b6942b"+
   "93c2ef17940fb3929478f8619588750d959babf9979d785697c59a97980c57199a2ba5889c9503809de19189a09a31bd"+
   "a2838521aa8083d7aba9d9c1ac7b8455b10da164b254099fb37589dcbd9a7f52bf80c032c22d628dc41b6bb6c4fda2f6"+
   "c56dd194c5b78cf7c6d21d01c7965f06ca74820fcae40b42cb2eec3ecc279290cd5e52adce106229ce1daf47d21aad57"+
   "d3493a39d52d0780d607631ad629c96cd9b571a7dbd62944dc76627edfad0879e04bb966e7c26331e8493f6ae8df4123"+
   "eb218563ec42bd6ded4679c6f201b63cf27c6b0bf3b92124f8fdb8b4f90a7614f9907930f9db8bb0fdf63403",
  "LAR":
   "042c08c60531b12f055d626c0895d4600b5482590cc42136158475bb28058b1129a2d3572ca8fec72ea0151a31b19729"+
   "4233f12f4da4e4524e91684e516969de56df6104577e71755c31594c5f7978a16178eac471e7902076f02d7c7ccaded5"+
   "83803a8187d4bcc29746a9bb9c4d759f9fe7409bae2c32d8aec33e85af4b2f98b417f6a2c14c4dc0c33a6837c982112d"+
   "cc007da5cf16a61ad15e1130d97db214d9b0e8b6d9c659f8df576343e5920945e62ef98ee6466ba4f0368ca2f2591376"+
   "fb74207cff1f09d1",
  "M60":
   "0075f1730bcb8bc10ee565db139291b4147808d8150b5e8b198e2a9e19b1c3351c7c0ef02ba27f412d6830e731508319"+
   "3f65a1fa412b6a0b4901b1134bd56e1459365c095bd0bb6d5d7627906b03ac7d7bfc47f47e8ea2b38463498e8c3a8be1"+
   "9d3eab7ea5a23535b0311b84b658c822ba093fb9e0742d21e327d87ae37ba9b0e5b7d39be6b0278bec556990ed91e73a"+
   "f30be892",
  "MAC-10":
   "016cc28a03822f6210e5a6051123424b12f541891522c96a170f1c4c1842fd3b222162fb2679e4f72751893530aa91f0"+
   "3618efb036d894bd37a0597d392714143946b87a447306c74dcbe03f4f34e782507053615318d43f57576da25b267791"+
   "61d0c9476ad30f6f6cc90494708af03a7ddc610d82dc84208655fb358e28c87292bb920f963aedb7a3dbc512a8ff78e2"+
   "b2b88217b36182e9b581cb81b7bbd9e2c3724579ccb5ce93d3adef11d81aaa6ad8ac4f7bda86af9fdc1f481be9eff9fe"+
   "ec953141f011b25f",
  "Revolver":
   "006664a4033cb7a109c23d4a0bed91870f3130080fb69ea211663e7011e7e02313fe4b0e1499aeba178a0b961c026589"+
   "1cdaa3191d1bb2231e7c8ef7243cff9027612fbb2f927bbf3562d69a38f9092941c2223045cb10514948561555b189f3"+
   "5ca570f65dc2514063e5e23e6fa321f37538ae7679fcf7a9827c029f86b004be87719b178c78f9858ed7832f8eff4809"+
   "8fee292b9007590d93551b1da6616c9dafccd8ddb1b092f1c3f9b8b5c86a6ab3d209e4f3d31916b5d46d7e76d7b7a9b9"+
   "d887e504d98ccb8fddcda273e0a5e09fe1697a4de6010f69e82f6e1feb2a2fd6eedc3823eef5ef74f5b6f02aff5b697c",
  "SCAR":
   "025c48df082f1b290cc519dc0f00c5fa11703c1814e76408169657c316d0d738228a7fa522b5838b2909338c2cc657c1"+
   "2dab79ca340c5a403674ccc03bbf12563cd56e693d232bcb45c269e24bac2dbf4f6543bb52e52b535f54c4876484c238"+
   "676d0b086eddde9370fb8f2f7914208b7f9249d57fb290088d44d9a098db1163a08b6252a77fc965afbb06a4b019ec6c"+
   "b3fc7981bf0f54cac0ebe037c14b67f7c716577ec800de1dc88d489ece95708dd12855b6d18b0ee5d22d73fddd509c82"+
   "e6a3a557ec0dbccff1d8ee7df4cdc391f5a0fd99f7468052fc42a65fffc6076d",
  "Shark":
   "0137dc7107a4d4e3084685ca08869f0a09be60d50a71f68d0c413c400f4dae2c156d427d1642522b173a735218399781"+
   "1f51473024738f5d24ea5b02299dc29d30e7f67e35fcbbe838f2b0133c9213413cffa5c23d2167473dc0a71641443a9b"+
   "437045e54389c1444d075a124e509f8c505ff44752b3a9815903b9565c1256f8667b7bc76a67b5c56c8a65826ece1087"+
   "708483c9730b228174c78eb8773c16e47b0ba4368077c6028177571b81dbb57585e75e6c8d492f2a916f63cd9191820b"+
   "95426ad598a2ba479c728db99d4126b8a05e5a7aa372308fa411f41aa4cfca5aa69dbeb8a6cba627a7bdabd2a8c46327"+
   "ae410225af7fe802b0526123b08af907b1274ff6b22fef67b2478864bd5eaf75c5db6cd3c627bcc8c86f9155ce29b6bb"+
   "cf1ce7bcd4de5b25d5a9744bd778968cd84086a1d8bd0bcadbf4a5b0dc5ac59be6e60fe1e8dc4fecec34644cf0dd4291"+
   "f32964cef37f57c5f3fb3a84f80bd393fa12e042fb6f6083fe30bcb3",
  "Tomahawk":
   "087d56410906ce320d7ba3af129200121351a8bd138b818224036079273a703735a5d845397a3f05428f6c8a43c02dda"+
   "49d097f256f2b41d65314bed6768bccd71135d5a719d1dbf8506219b8620377b88aaf4d288ae76fa8ba45f738ed8e0b2"+
   "919bf21f94f9243da4782cf0ac105d0fb095be8db2d07fa3b6863c95e1d793e4e54330dcef08a8e8f0d17401f2375ac3"+
   "f5027930",
  "VITA":
   "0114f302013b4936029e582f064ee79e083e4bb010028eac118d130d11b63cf915cd460c1640309a164aadd41a0a51f1"+
   "1d81e7a01f92e8a022c7c91b260ff1c3279c442a27b557f7286a4f502b30a4df2e2a57773035a0c535770b90364a1f2a"+
   "37d2ff1539306db33ab2c2593fd3ec143fe9ba9240f5e4e7418f78ac4211f16042acf0d4432c94c2449f442b45215615"+
   "452cb96647202c0b4b0216444d4cb64d4f869af84fc20b345159542455c3f5765b0ea0825b363e085ebd9b7e5ff5c8dc"+
   "61f1b0de667ff4c366f47bcf67faf6716ad6a64a6cd2ce3e6ebfbda66f5f8ca7712b1e0f727a040872890e447442f838"+
   "74d78c1179566d547d6c666d80fc9c6d822b8fbc82af3cef84518460856aa7c887737c828ad4c97c8b66103e8bc6427f"+
   "8c56c7aa8c7a041f8c9c55778d392c008f6447bb93f4f41d97cd94f19d71277d9f06ee68a2ac54d2a370d730a42170f7"+
   "a5039865a5fbd91ea80c0991a9e4ea9cac52267aaf822d2dafe0df37b17f5b02b2a49027b3b1cdd0b44df763b5fd8a94"+
   "b617ccaeb80eeb88b858952bb918b7edbad76532bd57e840bd9c1161be21a709c05688fdc066ed8ac865d308ca33dc57"+
   "cb09342fcb1758e1d0ae7c29d0d15ce2d167dda9d2aff57ed6b757cbdada529fdee61982df40e2abe28fd614e4be1f8d"+
   "e9701eb0f077d21ef5083f82f52d369ff65ad748f6f06f59f7042e33f887b1c3f8e28e85fb0e518ffd5e97c0",
  "Weatie":
   "00f31be903822b23212a85fe29bbade0307d3ebc3d8057f74136dd12496fae2453cb1ebd640e59c768000c0b6aa95796"+
   "6dcb59218f39898d9213d32a9533134f9812d8349a6eeedfa080820ea2603e1aa64eb661a9f184b9c6dc5171cd3ca15d"+
   "d471899adce633f2df364a25e07f0311e5f4bb71ea621165eacb0ea9ec4439c0f4defa7af700138df8037cdaf9aafb3a"
  };
  for(const [weapon,keys] of Object.entries(ids))
   for(let i=0;i<keys.length;i+=8)families.set(keys.slice(i,i+8),weapon);
 }
 return families.get(hash);
}
const learnedKey='ksclient.weapon-materials.v113', learned=new Map();
function remoteName(url){
 const match=/^https:\/\/api2?\.kirka\.io\/api\/skin-texture\/([^/?#]+)\/v\d+\.webp$/i.exec(url);
 try{return match?decodeURIComponent(match[1]):'';}catch{return '';}
}
function weaponKey(url){
 const name=remoteName(url);
 return name?'skin:'+name:/\/texture\.[a-z0-9_-]+\.(png|webp|jpe?g)$/i.test(url)?url:'';
}
try{
 const entries=JSON.parse(localStorage.getItem(learnedKey)||'[]');
 if(Array.isArray(entries))for(const pair of entries.slice(-1024)){
  if(Array.isArray(pair)&&typeof pair[0]==='string'&&pair[0].length<=350&&stockNames.includes(pair[1]))learned.set(pair[0],pair[1]);
 }
}catch{}
function remember(key,weapon){
 if(!key||!stockNames.includes(weapon)||learned.get(key)===weapon)return false;
 learned.set(key,weapon);
 if(learned.size>1024)learned.delete(learned.keys().next().value);
 return true;
}
function persistBindings(){
 try{localStorage.setItem(learnedKey,JSON.stringify([...learned]));}catch{/* Session still works. */}
}
function familySource(url){
 const hash=/\/texture\.([\da-f]{8})\.webp$/.exec(url)?.[1];
 let name=learned.get(weaponKey(url))||(hash&&indexedFamily(hash));
 // Two legacy skins (Bar and Chocowaffle) share an identical asset.
 // Use the equipped thumbnail when possible. Never pick an arbitrary family.
 if(hash==='070e8fac'){
   const equipped=document.querySelectorAll('.inventory .gun-img[src$="render-mini.bdc40e39.webp"],.inventory .gun-img[src$="render-mini.bd83c6eb.webp"]');
   if(equipped.length===1)name=equipped[0].src.endsWith('bdc40e39.webp')?'Shark':'Bayonet';
   if(!name){
     const choices=['Shark','Bayonet'].filter(n=>{
       const key=defaultSource(n);
       return autoByImage.has(key)||images.has(key)||originalFilters.has(key);
     });
     if(choices.length===1)name=choices[0];
   }
 }
 return name?'https://kirka.io/assets/img/texture.'+defaultHash(name)+'.webp':'';
}
const stockWeapon=url=>stockNames.find(n=>defaultHash(n)&&url==='https://kirka.io/assets/img/texture.'+defaultHash(n)+'.webp');
// Some current skins are served by name and revision on the game's image
// host. Learn the owning weapon from inventory cards, not the skin's name.
function indexCards(root){
 let changed=false;
 for(const el of root.querySelectorAll('.subject.weapon-skin')){
   const item=inventoryTarget(el);
   if(item&&remember('skin:'+item.name,item.weapon))changed=true;
 }
 const shared=root.closest('.inventory')?.querySelectorAll('.gun-img[src$="render-mini.bdc40e39.webp"],.gun-img[src$="render-mini.bd83c6eb.webp"]');
 if(shared?.length===1){
   const weapon=shared[0].src.endsWith('bdc40e39.webp')?'Shark':'Bayonet';
   if(remember('https://kirka.io/assets/img/texture.070e8fac.webp',weapon))changed=true;
 }
 if(changed)persistBindings();
}
let inventoryObserver,inventoryRoot;
function watchInventory(){
 const root=document.querySelector('.inventory .subjects');
 if(root===inventoryRoot)return;
 inventoryObserver?.disconnect();inventoryRoot=root;
 if(!root)return;
 indexCards(root);
 inventoryObserver=new MutationObserver(()=>indexCards(root));
 inventoryObserver.observe(root,{childList:true});
}
const inspected=new Map(),watched=new WeakSet();
let inspectRequest=null;
function safePreview(src){
 const url=safeURL(src);
 return /^https:\/\/api2?\.kirka\.io\/api\/skin-(?:render|preview|icon)[\w-]*\/[^/?#]+\/v\d+\.webp$/i.test(url)?url:'';
}
function inventoryTarget(card){
 const img=card.querySelector('.subj-img');
 const name=card.querySelector('.item-name')?.textContent?.trim().slice(0,48);
 const icon=asset(img?.currentSrc||img?.src)||safePreview(img?.currentSrc||img?.src);
 if(!name)return null;
 const weapon=stockNames.find(n=>card.classList.contains(n));
 return {name,icon,weapon:weapon||''};
}
function requestedInspection(e){
 const card=e.target.closest?.('.inventory .subject.weapon-skin .inspect-btn')?.closest('.subject');
 if(card)inspectRequest={item:inventoryTarget(card),until:performance.now()+8000};
}
document.addEventListener('click',requestedInspection,true);
function observeInspection(gl,canvas){
 const item=inspectRequest?.item;
 if(!item||watched.has(gl)||performance.now()>inspectRequest.until||canvas.id!=='canvas'||
    canvas.parentElement?.id!=='cont'||!canvas.closest('.container-card'))return;
 const label=canvas.closest('.container-card').querySelector('.name')?.firstChild?.textContent?.trim();
 if(!label||!label.endsWith(item.name))return;
 inspectRequest=null;watched.add(gl);
 const matches=new Set(),hooks=[];
 // Inspect creates its material before the Studio borrows the canvas.
 // The added uniforms remain zero when the Studio isn't drawing.
 const link=gl.linkProgram;
 function previewLink(p){return linkMotion(gl,link,p);}
 gl.linkProgram=previewLink;hooks.push(['linkProgram',link,previewLink]);
 let firstId;
 for(const key of ['texImage2D','texSubImage2D']){
   const base=gl[key];if(typeof base!=='function')continue;
   function capture(){
     const out=Reflect.apply(base,this,arguments);
     const img=arguments[arguments.length-1];
     if(this===gl&&canvas.isConnected&&arguments[0]===gl.TEXTURE_2D&&arguments[1]===0&&img instanceof HTMLImageElement){
       const url=asset(img.currentSrc||img.src);
       if(weaponKey(url)){
         matches.add(url);
         if(matches.size===1){
           firstId=item.icon||url;
           inspected.set(firstId,{...item,source:url});
           if(inspected.size>64)inspected.delete(inspected.keys().next().value);
         }else if(matches.has(inspected.get(firstId)?.source))inspected.delete(firstId);
       }
     }
     return out;
   }
   gl[key]=capture;hooks.push([key,base,capture]);
 }
 // Only watch this new inspection, never a game frame loop.
 setTimeout(()=>{
   if(matches.size===1&&remember(weaponKey([...matches][0]),item.weapon))persistBindings();
   for(const [key,base,capture] of hooks)if(gl[key]===capture)gl[key]=base;},8000);
}
function defaultSource(name){
 const hash=defaultHash(name);
 return observedDefault(name)||(hash?'https://kirka.io/assets/img/texture.'+hash+'.webp':'');
}
function targets(){
 const all=new Map(stockNames.map(name=>[name,{name,source:defaultSource(name)}]));
 const byMaterial=new Map([...all.values()].map(t=>[t.source,t.name]));
 for(const item of inspected.values()){
   const known=byMaterial.get(item.source);
   if(known){all.get(known).icon=item.icon;continue;}
   all.set(item.icon||item.source,{...item,name:(item.weapon?item.weapon+' · ':'')+item.name});
 }
 return [...all.values()];
}
let autoByImage=new Map();
let slots=[],images=new Map(),imageGeneration=0;
const translucent=new WeakSet();
const originalFilters=new Map();

// Keep the original material intact. Only the local foreground pass may
// temporarily enable the animated shader or sample its fallback texture.
const motions=new Map();
let motionDraws=0,shaderDraws=0,hdDraws=0,hdUploads=0,localSkins=false;
function paintMotion(ctx,source,mode,t){
 const {width:w,height:h}=ctx.canvas;
 ctx.save();
 ctx.clearRect(0,0,w,h);
 if(mode==='cycle')ctx.filter='hue-rotate('+t*360+'deg)';
 if(mode==='pulse')ctx.filter='brightness('+(1+.50*Math.sin(2*Math.PI*t))+')';
 if(source)ctx.drawImage(source,0,0,w,h);
 if(mode==='sweep'){
   // A texture-only renderer has no object coordinates. Give the entire
   // surface a single glint rather than sweeping each UV island separately.
   ctx.globalCompositeOperation='source-atop';
   ctx.globalAlpha=.72*Math.pow(Math.sin(Math.PI*t),6);
   ctx.fillStyle='#d7faff';ctx.fillRect(0,0,w,h);
 }
 ctx.restore();
}
// Some world materials sample the map in a helper BEFORE main. Changing
// that helper used to reference ksWeaponFx before its declaration.
const mainBlock=/\bvoid\s+main\s*\(\s*(?:void\s*)?\)\s*\{/;
const tap=/\bvec4\s+texelColor\s*=\s*(?:texture(?:2D)?\(\s*map\s*,\s*\w+\s*\)|textureGrad\(\s*map\s*,\s*ksModelUV\s*,\s*ksModelX\s*,\s*ksModelY\s*\))\s*;/;
// Keep the diffuse and the RGB mask on one texture unit. Only RGB skins
// allocate a second tile, once per upload. Other materials retain their UVs.
function packRGB(image,mask,canvas=document.createElement('canvas')){
 if(!mask)return image;
 const w=image.width,h=image.height;
 if(canvas.width!==2*w)canvas.width=2*w;
 if(canvas.height!==h)canvas.height=h;
 const ctx=canvas.getContext('2d');
 ctx.clearRect(0,0,2*w,h);
 ctx.drawImage(image,0,0,w,h);ctx.drawImage(mask,w,0,w,h);
 return canvas;
}
function rgbShader(stmt){
 const uv=stmt.match(/map\s*,\s*(\w+)/)[1];
 const tapAt=shift=>stmt.slice(stmt.indexOf('=')+1).trim().replace(/map\s*,\s*\w+/,
    'map,vec2(clamp('+uv+'.x,.00025,.99975)*.5+'+shift+','+uv+'.y)')
    .replace(/ksModel[XY]\b/g,'($&*vec2(.5,1.))');
 return 'vec4 texelColor; if(ksWeaponFx.w>0.5){texelColor='+tapAt('0.')+
   'vec4 ksMask='+tapAt('.5')+
   'mediump float ksA=mix(texelColor.a,1.,ksMask.a);'+
   'mediump vec3 ksRainbow=clamp(abs(fract(ksWeaponFx.w+vec3(0.,.666667,.333333))*6.-3.)-1.,0.,1.);'+
   'texelColor=vec4(mix(texelColor.rgb,ksRainbow,ksMask.a/max(.0001,ksA)),ksA);'+
   '}else{texelColor'+stmt.slice(stmt.indexOf('='))+'}';
}
function animatedMaterial(text,spatial=false){
 const start=text.search(mainBlock),sample=text.search(tap);
 if(start<0||sample<start||text.includes('ksWeaponFx'))return text;
 const input=spatial?(/^\s*#version 300 es/.test(text)?'in':'varying')+' highp float ksWeaponAlong;\n':'';
 const prefix=input+'uniform mediump vec4 ksWeaponFx;\n';
 return text.replace(mainBlock,prefix+'$&').replace(tap,stmt=>rgbShader(stmt)+`
   if(ksWeaponFx.x > 0.5){
     mediump vec3 rgb=texelColor.rgb;
     if(ksWeaponFx.x < 1.5){
       mediump float gray=dot(rgb,vec3(.213,.715,.072));
       mediump vec3 axis=vec3(dot(rgb,vec3(-.213,-.715,.928)),
         dot(rgb,vec3(.143,.140,-.283)),dot(rgb,vec3(-.787,.715,.072)));
       rgb=gray+(rgb-gray)*ksWeaponFx.y+axis*ksWeaponFx.z;
     }else if(ksWeaponFx.x < 2.5){
       rgb*=ksWeaponFx.y;
     }else{
       highp float center=ksWeaponFx.y*1.50-.25;
       highp float distanceToBand=abs(${spatial?'(ksWeaponFx.x<3.5?ksWeaponAlong:0.5)':'0.5'}-center);
       mediump float a=1.-smoothstep(.0,.24,distanceToBand);
       rgb=mix(rgb,mix(vec3(.576,.925,1.),vec3(.843,.98,1.),a),.753*a);
     }
     texelColor.rgb=clamp(rgb,0.,1.);
   }`);
}
// Link a candidate only for a paired, recognized diffuse pass. Keep the
// original shaders intact so a driver/link failure can use the native pair.
const positionInit=/\bvec3\s+transformed\s*=\s*vec3\s*\(\s*(\w+)\s*\)\s*;/;
const sweepPrograms=new WeakMap();
let nativeFallbacks=0;
function linkMotion(gl,link,p){
 sweepPrograms.delete(p);
 const attached=gl.getAttachedShaders(p)||[];
 if(attached.length!==2)return link.call(gl,p);
 const vs=attached.find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.VERTEX_SHADER);
 const fs=attached.find(s=>s!==vs);
 if(!vs||!fs||attached.some(s=>gl.getShaderParameter(s,gl.DELETE_STATUS)))return link.call(gl,p);
 const fragment=gl.getShaderSource(fs);
 if(!fragment||!fragment.includes('texelColor')||!/\buniform\s+(?:(?:lowp|mediump|highp)\s+)?sampler2D\s+map\s*;/.test(fragment))return link.call(gl,p);
 const vertex=gl.getShaderSource(vs)||'',pos=vertex.match(positionInit);
 const spatial=!!pos&&vertex.search(mainBlock)>=0&&pos.index>vertex.search(mainBlock);
 const next=animatedMaterial(fragment,spatial);
 if(next===fragment)return link.call(gl,p);
 const stages=[[fs,next]];
 if(spatial){
   const out=/^\s*#version 300 es/.test(vertex)?'out':'varying';
   stages.push([vs,vertex.replace(mainBlock,'uniform highp vec4 ksWeaponPlane;\n'+out+' highp float ksWeaponAlong;\n$&')
     .replace(positionInit,'$&\nksWeaponAlong=dot(ksWeaponPlane,vec4(transformed,1.));')]);
 }
 let ready=false;
 const swaps=[];
 try{
   for(const [old,code] of stages){
     const sh=gl.createShader(gl.getShaderParameter(old,gl.SHADER_TYPE));
     if(!sh)break;
     try{
       gl.shaderSource(sh,code);gl.compileShader(sh);
       if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))break;
       gl.detachShader(p,old);gl.attachShader(p,sh);swaps.push([old,sh]);
     }finally{gl.deleteShader(sh);}
   }
   if(swaps.length===stages.length){
     link.call(gl,p);
     ready=gl.getProgramParameter(p,gl.LINK_STATUS);
   }
 }catch{/* Fall back to the untouched pair. */}
 finally{
   for(const [old,sh] of swaps){gl.detachShader(p,sh);gl.attachShader(p,old);}
 }
 if(!ready){nativeFallbacks++;return link.call(gl,p);}
 if(spatial)sweepPrograms.set(p,pos[1]);
}

// Derive a plane from the longest local mesh axis, not the skin atlas.
// Only the first sweep on a material inspects its position range. Retain
// four coefficients only. No geometry copies or GL queries in the hot path.
function sweepPlane(gl,program){
 const name=sweepPrograms.get(program);
 const loc=name&&gl.getUniformLocation(program,'ksWeaponPlane');
 if(!loc||!gl.getBufferSubData)return null;
 const at=gl.getAttribLocation(program,name);
 if(at<0)return null;
 const attr=key=>gl.getVertexAttrib(at,key);
 const buffer=attr(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);
 if(!buffer||attr(gl.VERTEX_ATTRIB_ARRAY_TYPE)!==gl.FLOAT||attr(gl.VERTEX_ATTRIB_ARRAY_SIZE)!==3)return null;
 const stride=(attr(gl.VERTEX_ATTRIB_ARRAY_STRIDE)||12)/4;
 const offset=gl.getVertexAttribOffset(at,gl.VERTEX_ATTRIB_ARRAY_POINTER)/4;
 const prior=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
 try{
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   const length=gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE);
   if(!length||length%4||length>2097152||stride<3||offset<0)return null;
   const data=new Float32Array(length/4);
   gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let i=offset;i+2<data.length;i+=stride)for(let k=0;k<3;k++){
     const v=data[i+k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);
   }
   const axes=[0,1,2].sort((a,b)=>(hi[b]-lo[b])-(hi[a]-lo[a]));
   const [long,side]=axes,span=hi[long]-lo[long]+.32*(hi[side]-lo[side]);
   if(!Number.isFinite(span)||span<1e-6)return null;
   const plane=new Float32Array(4);
   plane[long]=1/span;plane[side]=-.32/span;plane[3]=(.32*hi[side]-lo[long])/span;
   return {loc,plane};
 }catch{return null;}
 finally{gl.bindBuffer(gl.ARRAY_BUFFER,prior);}
}
function startSweep(gl,program,cache,fx,t,rgb=0){
 if(cache.program!==program){
   cache.planes??=new WeakMap();
   if(!cache.planes.has(program))cache.planes.set(program,sweepPlane(gl,program));
   cache.program=program;cache.axis=cache.planes.get(program);
 }
 if(cache.axis){
   gl.uniform4fv(cache.axis.loc,cache.axis.plane);
   gl.uniform4f(fx,3,t,0,rgb);
 }else gl.uniform4f(fx,4,t,0,rgb);
}
function motionFrames(gl){
 // Raw context methods avoid registering the preview textures as game
 // assets and leave the game's texture unit and pixel-store tracking intact.
 const raw=Object.getPrototypeOf(gl);
 const T=gl.TEXTURE_2D;
 let swapped=false,formats=new WeakMap(),sources=new WeakMap(),active=null,frame=null,dest=null,stamp=-1,uniform=null;
 let sourceCount=0;
 const unpack=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_COLORSPACE_CONVERSION_WEBGL];
 const flags=[false,false,gl.BROWSER_DEFAULT_WEBGL];
 function dispose(){
   if(frame)gl.deleteTexture(frame);
   active=frame=dest=uniform=null;stamp=-1;
 }
 // Already-linked or unfamiliar shaders use one reusable animated texture.
 // The sampling cadence is independent of playback speed.
 function prepare(info,now,t){
   if(active!==info){
     dispose();active=info;
     dest=document.createElement('canvas');
     const size=Math.max(info.image.width,info.image.height),scale=Math.min(1,512/size);
     dest.width=Math.max(1,Math.round(info.image.width*scale));
     dest.height=Math.max(1,Math.round(info.image.height*scale));
   }
   const tick=Math.floor(now*.06);
   if(frame&&tick===stamp)return frame;
   const ctx=dest.getContext('2d');
   paintMotion(ctx,info.image,info.mode,t);
   if(info.mask){
     const layer=info.tint??=document.createElement('canvas');
     if(layer.width!==dest.width||layer.height!==dest.height){layer.width=dest.width;layer.height=dest.height;}
     const c=layer.getContext('2d');
     c.globalCompositeOperation='copy';c.drawImage(info.mask,0,0,layer.width,layer.height);
     c.globalCompositeOperation='source-in';c.fillStyle='hsl('+360*t+' 100% 50%)';c.fillRect(0,0,layer.width,layer.height);
     ctx.drawImage(layer,0,0);
   }
   const tex=frame||gl.createTexture();
   if(!tex)return null;
   try{
     raw.bindTexture.call(gl,T,tex);
     for(let i=0;i<3;i++)if(flags[i]!==info.flags[i])raw.pixelStorei.call(gl,unpack[i],info.flags[i]);
     const pot=n=>(n&(n-1))===0,mip=!!gl.texStorage2D||(pot(dest.width)&&pot(dest.height));
     if(!frame){
       raw.texImage2D.call(gl,T,0,info.format,gl.RGBA,gl.UNSIGNED_BYTE,dest);
       raw.texParameteri.call(gl,T,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
       raw.texParameteri.call(gl,T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
       raw.texParameteri.call(gl,T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     }else raw.texSubImage2D.call(gl,T,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,dest);
     if(mip)raw.generateMipmap.call(gl,T);
     stamp=tick;frame=tex;
     return tex;
   }catch(error){gl.deleteTexture(tex);frame=null;throw error;}
   finally{for(let i=0;i<3;i++)if(flags[i]!==info.flags[i])raw.pixelStorei.call(gl,unpack[i],flags[i]);}
 }
 return {
   reset(){dispose();sources=new WeakMap();sourceCount=0;},
   get needed(){return sourceCount>0;},
   has(tex){return sources.has(tex);},
   storage(tex,fmt){if(tex)formats.set(tex,fmt);},
   store(k,v){const i=unpack.indexOf(k);if(i>=0)flags[i]=v;},
   forget(tex){
     const old=tex&&sources.get(tex);
     if(!old)return;
     if(old.hd)raw.deleteTexture.call(gl,old.hd);
     if(active===old)dispose();
     if(sources.delete(tex))sourceCount--;
   },
   capture(tex,url,image,internal,high){
     const m=motions.get(url);
     if(!tex||!image||(!m&&!high))return;
     const fmt=internal??formats.get(tex);
     const format=gl.SRGB8_ALPHA8&&fmt===gl.SRGB8_ALPHA8?gl.SRGB8_ALPHA8:gl.RGBA;
     const info={...m,image:high||image,flags:flags.slice(),format,hd:null};
     // The game's immutable allocation must keep its original extent. Upload
     // the HD layer once on this same unit with the same unpack flags.
     if(info.mask){
       high=packRGB(info.image,info.mask);
     }
     if(high){
       try{
         const hd=info.hd=gl.createTexture();
         if(hd){
           raw.bindTexture.call(gl,T,hd);
           raw.texImage2D.call(gl,T,0,format,gl.RGBA,gl.UNSIGNED_BYTE,high);
           raw.texParameteri.call(gl,T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
           raw.texParameteri.call(gl,T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
           raw.texParameteri.call(gl,T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
           raw.texParameteri.call(gl,T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
           raw.generateMipmap.call(gl,T);
           hdUploads++;
         }
       }catch{
         if(info.hd)raw.deleteTexture.call(gl,info.hd);
         info.hd=null;diagnostic='HD upload unavailable. Using the original texture size.';
       }finally{raw.bindTexture.call(gl,T,tex);}
     }
     if(m||info.hd){
       if(!sources.has(tex))sourceCount++;
       sources.set(tex,info);
     }
   },
   begin(tex,sampler,unit,program,meta){
     const info=sources.get(tex);
     if(!info||document.hidden)return false;
     swapped=false;
     if(info.mode&&meta.fx===undefined)meta.fx=gl.getUniformLocation(program,'ksWeaponFx');
     if(info.hd&&(!info.mode||meta.fx)){
       if(unit!==sampler)raw.activeTexture.call(gl,gl.TEXTURE0+sampler);
       raw.bindTexture.call(gl,T,info.hd);swapped=true;hdDraws++;
     }
     if(!info.mode)return swapped;
     const now=performance.now(),t=(now*info.speed/120000)%1;
     if(meta.fx&&(!info.mask||info.hd)){
       const angle=t*2*Math.PI,rgb=info.mask?1+t:0;
       uniform=meta.fx;
       if(info.mode==='cycle')gl.uniform4f(uniform,1,Math.cos(angle),Math.sin(angle),rgb);
       else if(info.mode==='pulse')gl.uniform4f(uniform,2,1+.5*Math.sin(angle),0,rgb);
       else if(info.mode==='sweep')startSweep(gl,program,info,uniform,t,rgb);
       else gl.uniform4f(uniform,0,0,0,rgb);
       motionDraws++;shaderDraws++;
       return true;
     }
     if(unit!==sampler)raw.activeTexture.call(gl,gl.TEXTURE0+sampler);
     try{
       const frame=prepare(info,now,t);
       if(frame){swapped=true;raw.bindTexture.call(gl,T,frame);motionDraws++;return true;}
     }catch{if(sources.delete(tex))sourceCount--;diagnostic='Animated preview unavailable. Using the static skin.';}
     raw.bindTexture.call(gl,T,tex);
     if(unit!==sampler)raw.activeTexture.call(gl,gl.TEXTURE0+unit);
     return false;
   },
   end(tex,sampler,unit){
     if(uniform){gl.uniform4f(uniform,0,0,0,0);uniform=null;}
     if(!swapped)return;
     raw.bindTexture.call(gl,T,tex);
     if(unit!==sampler)raw.activeTexture.call(gl,gl.TEXTURE0+unit);
   }
 };
}

// No per-frame player work. Only a complete, level-zero character atlas on
// the game canvas qualifies. Reuse its alpha so hats keep their silhouette.
let players=null,playerUploads=0,painted=new WeakMap();
function playerSettings(){
 let s;try{s=JSON.parse(localStorage.getItem('ksclient.settings.alpha'));}catch{}
 if(s?.playerColorsEnabled!==true||s.customVisualsEnabled===false||s.qualityProfile==='Ultra Low')return null;
 const color=(x,fallback)=>/^#[0-9a-f]{6}$/i.test(x)?x:fallback;
 const body=color(s.playerBodyColor,'#2fd1af');
 return {body,head:s.playerHeadSeparate?color(s.playerHeadColor,'#ffb32e'):body};
}
// Character skins use a 64-unit head/body layout, sometimes at a multiple
// of that resolution. Item artwork can share the CDN, so size alone is
// insufficient. Never recolor a known weapon or a generic square sprite.
function playerAtlas(src){
 const n=src.naturalWidth;
 if(n!==src.naturalHeight||(n!==64&&n!==128&&n!==256))return null;
 const url=src.currentSrc||src.src;
 const path=url.startsWith('https:')?url.split(/[?#]/,1)[0]:url;
 const remote=remoteName(path);
 const packed=/^https:\/\/(?:www\.)?kirka\.io\/assets\/img\/texture\.[\da-f]+\.(?:png|webp)$/i.test(path);
 if(!remote&&!packed&&!url.startsWith('data:image/')&&!url.startsWith('blob:https://kirka.io/'))return null;
 const cached=painted.get(src);
 if(cached?.url===url)return cached.canvas;
 if((remote||packed)&&(familySource(path)||stockWeapon(path)))return null;
 let canvas=null;
 try{
   const c=document.createElement('canvas');c.width=c.height=n;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(src,0,0);
   const pixels=ctx.getImageData(0,0,n,n).data;
   const s=n/64;
   // Check groups of face, torso and limb pixels. A transparent eye,
   // filled hat corner or missing limb must not veto an entire character.
   const solid=(x,y)=>pixels[4*(y*s*n+x*s)+3]>32;
   const coverage=(x,y)=>Number(solid(x-2,y-2))+Number(solid(x+1,y-2))+
     Number(solid(x-2,y+1))+Number(solid(x+1,y+1));
   const head=coverage(12,4)+coverage(12,12)+coverage(4,12)+coverage(20,12)+coverage(28,12);
   const torso=coverage(24,25)+coverage(31,25)+coverage(36,25);
   const limbs=coverage(6,25)+coverage(46,25);
   const gaps=coverage(4,4)+coverage(28,4)+coverage(12,20)+coverage(36,20)+coverage(60,20);
   const layout=head>=10&&torso>=5&&limbs>=2&&gaps<=14;
   // The skin service also sends fully opaque base skins. Packed game
   // textures and inline images must still pass the layout check.
   if(layout||(remote&&n===64)){
     ctx.globalCompositeOperation='source-atop';
     ctx.fillStyle=players.head;ctx.fillRect(0,0,n,n/4);
     ctx.fillStyle=players.body;ctx.fillRect(0,n/4,n,3*n/4);
     c.dataset.ksPlayerAtlas='1';
     canvas=c;
   }
 }catch{/* CORS-restricted and unsupported images stay native. */}
 painted.set(src,{url,canvas});return canvas;
}
function exactKey(url){return remoteName(url)?weaponKey(url):url;}
function skinBinding(url){
 const key=exactKey(url);
 if(images.has(key)||originalFilters.has(key))return key;
 return familySource(url);
}

function read(){
 let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(_){}
 const next=playerSettings();
 if(next?.body!==players?.body||next?.head!==players?.head)painted=new WeakMap();
 players=next;
 discovery=o.discover===true;
 weaponPoses=Object.create(null);
 for(const b of (Array.isArray(o.weaponPoses)?o.weaponPoses:[]).slice(0,32)){
   if(typeof b?.name!=='string'||!b.name.trim()||b.name.length>48||!(b.auto===true&&asset(b.source)||typeof b.signature==='string'&&/^[-\d., ]{1,90}$/.test(b.signature)))continue;
   weaponPoses[b.auto?asset(b.source):b.name]={auto:b.auto===true,source:asset(b.source),signature:b.auto?'':b.signature,scale:clamp(b.scale,50,150,100),x:clamp(b.x,-80,80,0)/100,y:clamp(b.y,-80,80,0)/100,z:clamp(b.z,-80,80,0)/100,angles:['rx','ry','rz'].map(k=>clamp(b[k],-180,180,0)*Math.PI/180)};
 }
 hasBoundPoses=Object.keys(weaponPoses).length>0;
 hasManualPoses=Object.values(weaponPoses).some(p=>!p.auto);
 // An open inventory is not required in a match. Only a unique exact material
 // in the foreground pass may identify a saved automatic binding.
 autoByImage=new Map();
 for(const binding of Object.values(weaponPoses))if(binding.auto){
   const key=exactKey(binding.source);autoByImage.set(key,autoByImage.has(key)?null:binding);
 }
 slots=Array.isArray(o.slots)?o.slots.slice(0,32).filter(p=>p&&asset(p.assetURL)&&(skin(p.skinURL)||p.original===true)):[];
 cfg={motion:o.motion,speed:o.speed,enabled:o.enabled===true,original:o.original===true,assetURL:asset(o.assetURL),skinURL:skin(o.skinURL),inkURL:skin(o.inkURL),rgbURL:skin(o.rgbURL),
 hue:clamp(o.hue,0,360,0),saturation:clamp(o.saturation,20,300,100),
 brightness:clamp(o.brightness,20,250,100),scale:clamp(o.scale,50,150,100),
 offsetX:clamp(o.offsetX,-2,2,0),offsetY:clamp(o.offsetY,-2,2,0),offsetZ:clamp(o.offsetZ,-2,2,0),
 matrixSignature:/^[\d., -]{1,90}$/.test(String(o.matrixSignature||''))?String(o.matrixSignature):''};
}
let previewProbe=null,probeTimeout=null;
function syncTexture(r){
 const needed=!!(previewProbe&&!previewProbe.matched&&performance.now()<=previewProbe.until)||cfg.enabled||!!players||discovery;
 if(r.origSub){
   if(needed&&r.gl.texSubImage2D===r.origSub)r.gl.texSubImage2D=r.sub;
   if(!needed&&r.gl.texSubImage2D===r.sub)r.gl.texSubImage2D=r.origSub;
 }
 if(needed&&r.gl.texImage2D===r.origTex)r.gl.texImage2D=r.tex;
 if(!needed&&r.gl.texImage2D===r.tex)r.gl.texImage2D=r.origTex;
}
function updateTextureHooks(){for(const r of liveRecords())syncTexture(r);}

function matchVisiblePreview(){
 if(lowMode())return 'Custom WebGL visuals are suspended.';
 const url=previewURL();
 clearTimeout(probeTimeout);
 if(!url){previewProbe=null;updateTextureHooks();return 'Open a single visible weapon preview to identify its image.';}
 previewProbe={url,until:performance.now()+15000,matched:uploadHistory.has(url)};
 if(previewProbe.matched)return 'Confirmed by an earlier game texture upload.';
 updateTextureHooks();
 probeTimeout=setTimeout(()=>{if(!previewProbe?.matched)previewProbe=null;updateTextureHooks();},15000);
 return 'Watching game texture uploads for this exact preview image for 15 seconds.';
}
// Avoid a full 16 MiB alpha readback for an opaque 2K export. Inspect just
// the WebP chunk header. Unknown and alpha-bearing files take the pixel path.
function opaqueSkin(url){
 if(!url?.startsWith('data:image/webp;base64,')||url.length<63)return false;
 try{
   const bytes=atob(url.slice(23,63));
   if(bytes.slice(0,4)!=='RIFF'||bytes.slice(8,12)!=='WEBP')return false;
   switch(bytes.slice(12,16)){
     case 'VP8 ':return true;
     case 'VP8X':return !(bytes.charCodeAt(20)&0x12);
     case 'VP8L':return bytes.charCodeAt(20)===0x2f&&!(bytes.charCodeAt(24)&16);
   }
 }catch{}
 return false;
}
function loadImage(){
 images=new Map();originalFilters.clear();motions.clear();localSkins=false;
 const generation=++imageGeneration;
 if(!cfg.enabled)return;
 // The active form takes priority over saved bindings for the same source.
 const mappings=new Map();
 for(const p of [...slots,cfg])if(asset(p.assetURL)&&(skin(p.skinURL)||p.original===true))mappings.set(exactKey(p.assetURL),p);
 for(const [url,p] of mappings){
   if(['cycle','pulse','sweep'].includes(p.motion))motions.set(url,{mode:p.motion,speed:clamp(p.speed,25,200,100)});
   if(p.original===true&&!skin(p.skinURL)){
     originalFilters.set(url,p);continue;
   }
   const decode=src=>new Promise((resolve,reject)=>{
     const img=new Image();img.crossOrigin='anonymous';img.onload=()=>resolve(img);img.onerror=reject;img.src=src;
   });
   const overlay=skin(p.inkURL),rgb=skin(p.rgbURL);
   const masked=rgb.startsWith('data:image/webp;base64,');
   if(masked&&!motions.has(url))motions.set(url,{mode:'rgb',speed:clamp(p.speed,25,200,100)});
   if(p.skinURL?.startsWith('data:')||overlay.startsWith('data:'))localSkins=true;
   Promise.all([decode(p.skinURL),overlay.startsWith('data:image/webp;base64,')?decode(overlay):null,masked?decode(rgb):null]).then(([img,layer,mask])=>{
     if(generation!==imageGeneration)return;
     if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth>2048||img.naturalHeight>2048){diagnostic='Image outside 1–2048px bounds';return;}
     if(mask&&mask.width<=2048&&mask.height<=2048)motions.get(url).mask=mask;
     const opaque=opaqueSkin(p.skinURL);
     const hue=clamp(p.hue,0,360,0),sat=clamp(p.saturation,20,300,100),light=clamp(p.brightness,20,250,100);
     const tint=hue!==0||sat!==100||light!==100;
     if(opaque&&!layer&&!tint){
       images.set(url,img);diagnostic='Cosmetic image ready';return;
     }
     const c=document.createElement('canvas');
     c.width=Math.min(2048,Math.max(img.naturalWidth,layer?.naturalWidth||0));
     c.height=Math.min(2048,Math.max(img.naturalHeight,layer?.naturalHeight||0));
     const ctx=c.getContext('2d');if(!ctx)return;
     if(tint)ctx.filter='hue-rotate('+hue+'deg) saturate('+sat+'%) brightness('+light+'%)';
     // Older bases can be smaller than the new, separately saved ink.
     ctx.drawImage(img,0,0,c.width,c.height);
     if(layer)ctx.drawImage(layer,0,0,c.width,c.height);
     if(!opaque){
       const pixels=ctx.getImageData(0,0,c.width,c.height).data;
       for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255){translucent.add(c);break;}
     }
     images.set(url,c);diagnostic='Cosmetic image ready';
   }).catch(()=>{if(generation===imageGeneration)diagnostic='Could not load custom skin layers';});
 }
}
const pairs=[[4,8],[8,0],[0,4]],basis=[0,1,2,4,5,6,8,9,10];
function posedMatrix(m,bound,copy=new Float32Array(16)){
 copy.set(m);
 for(let axis=0;axis<bound.angles.length;axis++){
   const angle=bound.angles[axis];
   if(!angle)continue;
   const [a,b]=pairs[axis],c=Math.cos(angle),s=Math.sin(angle);
   for(let i=0;i<3;i++){const u=copy[a+i],v=copy[b+i];copy[a+i]=c*u+s*v;copy[b+i]=c*v-s*u;}
 }
 for(const j of basis)copy[j]*=bound.scale/100;
 copy[12]+=bound.x;copy[13]+=bound.y;copy[14]+=bound.z;
 return copy;
}
// Observe the default framebuffer's separate foreground pass. Match its active
// material sampler, selected weapon, and model-view uniform before altering a
// single draw. All game state is restored synchronously after that draw.
function foregroundPose(gl,canvas,rawMatrix){
 const scratch=new Float32Array(16),motion=motionFrames(gl);
 let active=false,wrappers=[],materials,programs,locations,units,program,unit,phase,worldDraw,screen,epoch=0;
 function reset(){
   motion.reset();materials=new WeakMap();programs=new WeakMap();locations=new WeakMap();units=new Map();
   program=null;unit=0;phase=0;worldDraw=false;screen=false;epoch++;
 }
 reset();
 function hook(name,observe){
   const original=gl[name];if(typeof original!=='function')return;
   function wrapped(){const result=Reflect.apply(original,this,arguments);if(active&&this===gl)observe(arguments,result);return result;}
   gl[name]=wrapped;wrappers.push([name,original,wrapped]);
 }
 // Do not pass an arguments object to a second JS function on every
 // material change. Keep the receiver and forward the original arguments.
 function trackBinding(name,observe){
   const original=gl[name];if(typeof original!=='function')return;
   function wrapped(a,b){
     const result=Reflect.apply(original,this,arguments);
     if(active&&this===gl)observe(a,b);
     return result;
   }
   gl[name]=wrapped;wrappers.push([name,original,wrapped]);
 }
 function setEnabled(on){
   if(on===active)return;
   if(!on){
     active=false;
     for(const [name,original,wrapped] of wrappers)if(gl[name]===wrapped)gl[name]=original;
     wrappers=[];reset();return;
   }
   active=true;
   try{
     unit=gl.getParameter(gl.ACTIVE_TEXTURE)-gl.TEXTURE0;
     screen=gl.getParameter(gl.FRAMEBUFFER_BINDING)===null;
     hook('texStorage2D',a=>{if(a[0]===gl.TEXTURE_2D)motion.storage(units.get(unit),a[2]);});
     hook('deleteTexture',a=>motion.forget(a[0]));
     trackBinding('pixelStorei',(k,v)=>motion.store(k,v));
     trackBinding('activeTexture',value=>{unit=value-gl.TEXTURE0;});
     trackBinding('bindTexture',(target,texture)=>{if(target===gl.TEXTURE_2D)units.set(unit,texture);});
     for(const name of ['compressedTexImage2D','compressedTexSubImage2D','copyTexImage2D','copyTexSubImage2D']){
       hook(name,a=>{const texture=units.get(unit);if(texture&&a[0]===gl.TEXTURE_2D&&a[1]===0){materials.delete(texture);motion.forget(texture);}});
     }
     hook('bindFramebuffer',a=>{
       if(a[0]!==gl.FRAMEBUFFER&&a[0]!==gl.DRAW_FRAMEBUFFER)return;
       const next=a[1]===null;if(next!==screen){phase=0;worldDraw=false;}screen=next;
     });
     hook('clear',a=>{
       if(!screen)return;
       // A static skin that fits the original allocation is already in the
       // game texture. It needs no foreground pass or per-frame microtask.
       if(!autoByImage.size&&!motion.needed){phase=0;worldDraw=false;return;}
       if(a[0]&gl.COLOR_BUFFER_BIT){phase=1;worldDraw=false;epoch++;}
       else if(phase===1&&worldDraw&&a[0]===gl.DEPTH_BUFFER_BIT){
         phase=2;const tag=++epoch;queueMicrotask(()=>{if(tag===epoch)phase=0;});
       }else phase=0;
     });
     trackBinding('useProgram',value=>{program=value;});
     // Find the model-view input by its role in the vertex program once,
     // since Kirka now changes uniform names between builds.
     const modelNames=new WeakMap();
     const link=gl.linkProgram;
     function linkWeapon(p){
       const result=active&&motions.size&&this===gl?linkMotion(gl,link,p):Reflect.apply(link,this,arguments);
       if(active&&this===gl)identifyProgram(p);
       return result;
     }
     gl.linkProgram=linkWeapon;wrappers.push(['linkProgram',link,linkWeapon]);
     function identifyProgram(p){
       programs.delete(p);modelNames.delete(p);
       try{
         for(const shader of gl.getAttachedShaders(p)||[]){
           const source=gl.getShaderSource(shader);
           if(!source?.includes('gl_Position'))continue;
           const matches=[...source.matchAll(/^\s*mvPosition\s*=\s*(\w+)\s*\*\s*mvPosition\s*;/gm)];
           if(matches.length){
             const role=matches.at(-1)[1];
             if(new RegExp('\\buniform\\s+mat4\\s+'+role+'\\s*;').test(source))modelNames.set(p,role);
           }
         }
       }catch{/* Literal WebGL names still work. */}
     }
     hook('getUniformLocation',(a,loc)=>{
       const semantic=a[1]===modelNames.get(a[0])?'modelViewMatrix':a[1];
       if(!loc||(semantic!=='modelViewMatrix'&&semantic!=='map'))return;
       let meta=programs.get(a[0]);
       if(!meta){meta={mapUnit:null,model:null,modelLoc:null};programs.set(a[0],meta);}
       locations.set(loc,{semantic,program:a[0],meta});
     });
     trackBinding('uniform1i',(location,value)=>{
       const u=locations.get(location);if(u?.semantic==='map'&&u.program===program)u.meta.mapUnit=value;
     });
     for(const name of ['drawElements','drawArrays']){
       const original=gl[name];if(typeof original!=='function')continue;
       function draw(){
         if(active&&screen&&phase===1)worldDraw=true;
         if(!active||!screen||phase!==2)return Reflect.apply(original,this,arguments);
         const meta=program&&programs.get(program);
         const texture=meta?.modelLoc&&meta.tag===epoch&&units.get(meta.mapUnit);
         if(!texture)return Reflect.apply(original,this,arguments);
         const bound=autoByImage.size&&meta.model&&autoByImage.get(materials.get(texture));
         const effect=motion.has(texture);
         if(!bound&&!effect)return Reflect.apply(original,this,arguments);
         const lock=document.pointerLockElement;
         if(!lock||(lock!==canvas&&lock!==document.body)||
            (window.__KS_GAME_RUNTIME__?.scene??window.__KS_GAME_RUNTIME__?.getStatus?.().scene)!=='match')return Reflect.apply(original,this,arguments);
         const animated=effect&&motion.begin(texture,meta.mapUnit,unit,program,meta);
         try{
           if(bound){rawMatrix.call(gl,meta.modelLoc,false,posedMatrix(meta.model,bound,scratch));autoTransforms++;transforms++;}
           return Reflect.apply(original,this,arguments);
         }finally{
           if(animated)motion.end(texture,meta.mapUnit,unit);
           if(bound)rawMatrix.call(gl,meta.modelLoc,false,meta.model);
         }
       }
       gl[name]=draw;wrappers.push([name,original,draw]);
     }
   }catch{setEnabled(false);diagnostic='Automatic pose pass unavailable';}
 }
 return {setEnabled,reset,stopMotion:motion.reset,
   animate(url,image,format,high){if(active)motion.capture(units.get(unit),url,image,format,high);},
   image(args,url){if(!active||args[0]!==gl.TEXTURE_2D||args[1]!==0)return;
     const texture=units.get(unit);
     if(texture){
       motion.forget(texture);
       const key=url&&exactKey(url);
       const binding=key&&(autoByImage.has(key)?key:familySource(url));
       if(binding)materials.set(texture,binding);else materials.delete(texture);
     }},
   matrix(loc,transpose,data,offset=0,length=0){
     if(!active||!screen||phase!==2)return;const u=locations.get(loc);
     if(u?.semantic!=='modelViewMatrix'||u.program!==program)return;
     if(transpose||!data||(length||data.length-offset)!==16){u.meta.modelLoc=null;return;}
     // Skin-only effects need the current draw's identity, not a copy of
     // the 16 matrix elements. Only a pose override changes the matrix.
     if(autoByImage.size){
       if(!u.meta.model)u.meta.model=new Float32Array(16);
       for(let i=0;i<16;i++)u.meta.model[i]=data[offset+i];
     }else u.meta.model=null;
     u.meta.modelLoc=loc;u.meta.tag=epoch;
   }};
}
function syncMatrix(record){
 if(!cfg.enabled||(!localSkins&&!motions.size))record.pass.stopMotion();
 record.pass.setEnabled(cfg.enabled&&(localSkins||motions.size>0||autoByImage.size>0));
 const {gl,matrix,origMatrix}=record;
 const needsMatrix=cfg.enabled&&(localSkins||motions.size||hasBoundPoses||cfg.matrixSignature||discovery);
 if(needsMatrix&&gl.uniformMatrix4fv===origMatrix)gl.uniformMatrix4fv=matrix;
 if(!needsMatrix&&gl.uniformMatrix4fv===matrix)gl.uniformMatrix4fv=origMatrix;
}
function reload(){
 read();
 if(lowMode()){
   cfg.enabled=false;discovery=false;hasBoundPoses=false;
   clearTimeout(probeTimeout);previewProbe=null;
 }
 if(cfg.enabled&&hasManualPoses)refreshSelection();
 else{selectionObserver?.disconnect();selectionRoot=null;selectedName='';}
 loadImage();
 for(const record of liveRecords()){syncMatrix(record);syncTexture(record);}
}
reload();
let fallbackOriginal=null, fallbackWrapped=null, unsubscribe=null, hookup='not-installed';
function install(gl,canvas){
 if(!gl||hooked.has(gl))return;
 contexts++;
 const rawTex=gl.texImage2D, rawMatrix=gl.uniformMatrix4fv;
 const pass=foregroundPose(gl,canvas,rawMatrix);
 const rawSub=gl.texSubImage2D;
 const origMatrix=(...args)=>Reflect.apply(rawMatrix,gl,args);
 // Avoid allocating a rest array for the game's frequent numeric uploads.
 function tex(){
   if(!(arguments[arguments.length-1] instanceof HTMLImageElement)){
     if(cfg.enabled&&(localSkins||motions.size||autoByImage.size))pass.image(arguments,'');
     return Reflect.apply(rawTex,this,arguments);
   }
   return upload(rawTex,arguments,false);
 }
 function sub(){
   if(!(arguments[arguments.length-1] instanceof HTMLImageElement)){
     if(cfg.enabled&&(localSkins||motions.size||autoByImage.size))pass.image(arguments,'');
     return Reflect.apply(rawSub,this,arguments);
   }
   return upload(rawSub,arguments,true);
 }
 const scaled=new WeakMap(),tinted=new WeakMap();
 function upload(original,args,partial){
   // Do not touch typed arrays, PBO offsets or atlas subrectangles.
   const index=args.length===(partial?7:6)?args.length-1:args.length===9?8:-1;
   const src=args[index];
   const full=(!partial||args[2]===0&&args[3]===0)&&args[0]===gl.TEXTURE_2D&&args[1]===0;
   const isImage=index>=0&&typeof HTMLImageElement!=='undefined'&&src instanceof HTMLImageElement;
   const at=partial?4:3;
   const whole=full&&isImage&&(index!==8||args[at]===src.naturalWidth&&args[at+1]===src.naturalHeight);
   const url=isImage&&(cfg.enabled||discovery||previewProbe)?asset(src.currentSrc||src.src):'';
   if(cfg.enabled&&(localSkins||motions.size||hasBoundPoses))pass.image(args,whole?url:'');
   if(isImage){
     if(players&&whole&&src.naturalWidth<=256){
       const paintedAtlas=playerAtlas(src);
       if(paintedAtlas){
         const copy=Array.from(args);copy[index]=paintedAtlas;
         const result=Reflect.apply(original,gl,copy);playerUploads++;return result;
       }
     }
     if(url){
       if(discovery||previewProbe||cfg.enabled){
         uploadHistory.delete(url);uploadHistory.set(url,true);
         if(uploadHistory.size>256)uploadHistory.delete(uploadHistory.keys().next().value);
       }
       if(previewProbe&&performance.now()<=previewProbe.until&&previewProbe.url===url)previewProbe.matched=true;
       const source=cfg.enabled&&whole&&skinBinding(url);
       let replacement=source&&images.get(source);
       // Tint the real source once at upload time. A local file is optional.
       const tint=source&&!replacement&&originalFilters.get(source);
       const cached=tint&&tinted.get(src);
       if(cached&&cached.url===url&&cached.tint===tint)replacement=cached.canvas;
       if(tint&&!replacement&&src.naturalWidth&&src.naturalHeight&&Math.max(src.naturalWidth,src.naturalHeight)<=4096){
         try{
           const c=document.createElement('canvas');c.width=src.naturalWidth;c.height=src.naturalHeight;
           const ctx=c.getContext('2d');
           ctx.filter='hue-rotate('+clamp(tint.hue,0,360,0)+'deg) saturate('+clamp(tint.saturation,20,300,100)+'%) brightness('+clamp(tint.brightness,20,250,100)+'%)';
           ctx.drawImage(src,0,0);ctx.getImageData(0,0,1,1);
           tinted.set(src,{url,tint,canvas:c});replacement=c;
         }catch{diagnostic='Image unavailable for local processing';}
       }
       if(replacement&&full&&args[0]===gl.TEXTURE_2D){
         // Keep the original upload geometry on sized WebGL2 subresources.
         const width=src.naturalWidth,height=src.naturalHeight,at=partial?4:3;
         if(!width||!height||width>4096||height>4096||index===8&&(args[at]!==width||args[at+1]!==height))missed++;
         else try{
           let image=replacement;
           // Composite once at upload. Game pixels stay in the renderer.
           if(translucent.has(replacement)||width!==image.width||height!==image.height){
             const cached=scaled.get(replacement);
            const transparent=translucent.has(replacement);
            image=cached&&(!transparent||cached.url===url&&cached.src===src)?cached.image:null;
             if(!image||image.width!==width||image.height!==height){
               image=document.createElement('canvas');image.width=width;image.height=height;
               const ctx=image.getContext('2d');
               if(transparent)ctx.drawImage(src,0,0,width,height);
               ctx.drawImage(replacement,0,0,width,height);
               scaled.set(replacement,{image,url,src:transparent?src:null});
             }
           }
           const copy=Array.from(args);copy[index]=image;
           const output=Reflect.apply(original,gl,copy);
           let high=null;
           if(localSkins&&(replacement.width>width||replacement.height>height)&&
              (gl.texStorage2D||!(replacement.width&(replacement.width-1)||replacement.height&(replacement.height-1)))){
             high=replacement;
             if(translucent.has(replacement)){
               high=document.createElement('canvas');high.width=replacement.width;high.height=replacement.height;
               const ctx=high.getContext('2d');ctx.imageSmoothingEnabled=false;
               ctx.drawImage(src,0,0,high.width,high.height);ctx.drawImage(replacement,0,0);
             }
           }
           if(high||motions.size)pass.animate(source,image,partial?null:args[2],high);
           textures++;sessionCounts.set(url,(sessionCounts.get(url)||0)+1);if(sessionCounts.size>128)sessionCounts.delete(sessionCounts.keys().next().value);return output;}
         catch{missed++;diagnostic='Upload rejected; using original image';}
       }
     }
   }
   return Reflect.apply(original,gl,args);
 }
 const fingerprint=m=>[0,5,10,12,13,14].map(i=>Number(m[i]).toFixed(3)).join(',');
 function matrix(location,transpose,data,offset,length){
   // Observe only the game's own canvas. Do not probe other 3D objects,
   // rewrite depth state, or transform anything without manual signature.
   if(!cfg.enabled)return Reflect.apply(rawMatrix,this,arguments);
   pass.matrix(location,transpose,data,offset,length);
   // Automatic bindings already matched the foreground pass. Skip
   // inventory DOM access and fingerprint handling for world matrices.
   if((discovery||(hasBoundPoses?hasManualPoses:cfg.matrixSignature))&&data&&data.length>=16){
     try{
       const base=Number.isInteger(offset)?offset:0;
       const bound=selectionRoot?.isConnected&&weaponPoses[selectedName];
       const signature=hasBoundPoses?(bound?.signature||''):cfg.matrixSignature;
       const sample=discovery&&scanCount++%80===0 && candidates.size<45;
       if((length?length===16:data.length-base===16) && !transpose && (sample||signature)){
         const m=Array.prototype.slice.call(data,base,base+16);
         const fp=fingerprint(m);
         if(sample){
           candidates.set(fp,(candidates.get(fp)||0)+1);
         }
         if(cfg.enabled&&signature&&fp===signature){
           const copy=posedMatrix(m,bound||{angles:[],scale:cfg.scale,x:cfg.offsetX,y:cfg.offsetY,z:cfg.offsetZ});
           try{const value=origMatrix(location,transpose,copy);transforms++;return value}
           catch(e){missed++;diagnostic='Matrix fallback: '+String(e.message).slice(0,100)}
         }
       }
     }catch(_){}
   }
   return Reflect.apply(rawMatrix,this,arguments);
 }
 try{
  const record={gl,origTex:rawTex,origSub:rawSub,sub,origMatrix:rawMatrix,tex,matrix,pass};
  hooked.set(gl,record);records.add(new WeakRef(record));syncMatrix(record);syncTexture(record);
 }catch(e){diagnostic='Read-only WebGL context; hook refused: '+String(e.message).slice(0,100)}
 canvas.addEventListener('webglcontextlost',()=>{pass.reset();imageGeneration++;images.clear();diagnostic='Context lost, awaiting recovery'},{passive:true});
 canvas.addEventListener('webglcontextrestored',()=>reload(),{passive:true});
}
// Prefer the shared early observer. It replays contexts which already existed
// before the cosmetic module loaded, so no late getContext() call is necessary.
function connect(){
 const shared=window.__KS_RENDER_OBSERVER__;
 if(shared?.onContext&&hookup!=='shared'){
   unsubscribe?.();
   unsubscribe=shared.onContext((gl,canvas)=>{try{install(gl,canvas)}catch(e){diagnostic='Renderer attach error: '+String(e.message).slice(0,100)}});
   hookup='shared';
   // If a fallback wrapper was installed first, it remains in the chain but
   // WeakSet prevents duplicate hooks; no existing GPU contexts are created.
 }
}
function installFallback(){
 if(window.__KS_RENDER_OBSERVER__?.onContext)return connect();
 fallbackOriginal=HTMLCanvasElement.prototype.getContext;
 fallbackWrapped=function(kind,...args){
   const gl=Reflect.apply(fallbackOriginal,this,[kind,...args]);
   if((kind==='webgl'||kind==='webgl2'||kind==='experimental-webgl')&&this.id==='game')try{install(gl,this)}catch(_){}
   return gl;
 };
 try{
   HTMLCanvasElement.prototype.getContext=fallbackWrapped;
   hookup='late-fallback';
   diagnostic='Early render registry unavailable: late fallback observes future context calls only';
 }catch(e){diagnostic='WebGL fallback hook failed: '+String(e.message).slice(0,100)}
}
connect();
if(hookup!=='shared')installFallback();
let refreshOff;
function startInventory(){
 watchInventory();
 refreshOff=window.__KS_GAME_RUNTIME__?.on?.('refresh',({scene})=>{
   if(scene==='match')return;
   if(!inventoryRoot?.isConnected)watchInventory();
   if(cfg.enabled&&hasManualPoses&&!selectionRoot?.isConnected)refreshSelection();
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startInventory,{once:true});
else queueMicrotask(startInventory);
window.addEventListener('ks-render-observer-ready',connect);
window.addEventListener('ks-webgl-settings',reload);
window.addEventListener('ks-performance-mode',reload);
window.__KS_WEBGL_COSMETICS__=Object.freeze({
 packRGB,paintMotion,animatedMaterial,startSweep,posedMatrix,exactKey,familySource,targets,observeInspection,stockWeapon,safePreview,remoteName,
 selectedWeapon:()=>selectedWeapon()?.name||'',
 verifiedPreview,
 bindingSource:()=>{const observed=verifiedPreview();if(observed)return observed;
   const hash=defaultHash(selectedWeapon()?.name);
   return hash?'https://kirka.io/assets/img/texture.'+hash+'.webp':'';},
 compatibility:()=>{const url=verifiedPreview();return {gameCanvasContexts:contexts,weapon:selectedWeapon()?.name||null,observedTexture:!!url,observedFile:url?new URL(url).pathname.split('/').pop():null,replacementsForTexture:sessionCounts.get(url)||0,automaticForegroundDraws:autoTransforms,allMatrixTransforms:transforms,uploadFallbacks:missed};},
 getStatus:()=>({selectedWeapon:selectedWeapon()?.name||'',observedImages:uploadHistory.size,discovery,enabled:cfg.enabled,contexts,hookup,hdDraws,hdUploads,animatedDraws:motionDraws,animatedShaderDraws:shaderDraws,textureReplacements:textures,playerUploads,matrixTransforms:transforms,
  fallbacks:missed,nativeFallbacks,ready:images.size>0,readyMappings:images.size,diagnostic,assetURL:cfg.assetURL,signature:cfg.matrixSignature,
  sampledSignatures:[...candidates.entries()].map(([signature,count])=>({signature,count})).slice(0,20)}),
 matchVisiblePreview,
 matchedPreview:verifiedPreview,
 refresh:reload,
 restore:()=>{inventoryObserver?.disconnect();document.removeEventListener('DOMContentLoaded',startInventory);document.removeEventListener('click',requestedInspection,true);refreshOff?.();selectionObserver?.disconnect();clearTimeout(probeTimeout);unsubscribe?.();window.removeEventListener('ks-render-observer-ready',connect);window.removeEventListener('ks-webgl-settings',reload);window.removeEventListener('ks-performance-mode',reload);for(const r of liveRecords()){r.pass.setEnabled(false);if(r.gl.texSubImage2D===r.sub)r.gl.texSubImage2D=r.origSub;if(r.gl.texImage2D===r.tex)r.gl.texImage2D=r.origTex;if(r.gl.uniformMatrix4fv===r.matrix)r.gl.uniformMatrix4fv=r.origMatrix;}if(fallbackWrapped&&HTMLCanvasElement.prototype.getContext===fallbackWrapped)HTMLCanvasElement.prototype.getContext=fallbackOriginal;}
});
})();
