/* KS Client 1.1.14 – visible-state event hub and native Kirka UI integration.
   Never reads hidden player coordinates, cookies, tokens or private endpoints. */
(() => {
'use strict';
if(location.protocol!=='https:'||!['kirka.io','www.kirka.io'].includes(location.hostname)||window.__KS_DEEP__)return;
const listeners=new Map(), tracked=new WeakSet(), observers=new Map();
let unsubscribeScene=null, runtimeSubscriptions=[];
const emit=(name,detail)=>{for(const fn of listeners.get(name)||[]){try{fn(detail)}catch(_){}}};
const on=(name,fn)=>{if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);return()=>listeners.get(name)?.delete(fn)};
const trim=(x,n=100)=>String(x??'').replace(/\s+/g,' ').trim().slice(0,n);
const safeRoom=v=>{
 try{const u=new URL(v);return u.protocol==='https:'&&['kirka.io','www.kirka.io'].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&
 /^\/(?:games\/|hub\/ranked|servers\/)/.test(u.pathname)?u.href:'';}catch(_){return ''}
};
const nativePost=message=>{try{
 if(window.__KS_NATIVE__?.post){window.__KS_NATIVE__.post(message);return true;}
 }catch(_){}return false;};
let lastError='',lastJoin='',joinMode='none',matchId='',stats={kills:null,deaths:null,assists:null,headshotPercent:null},seenKills=0,seenAssists=0,seenHS=0,viewState='';
function scene(){return window.__KS_GAME_RUNTIME__?.scene||window.__KS_INTEGRATION__?.getStatus()?.scene||'unknown';}
function number(sel){const el=document.querySelector(sel);if(!el)return null;const n=Number(trim(el.textContent,16).replace('%',''));return Number.isFinite(n)&&n>=0?n:null}
function readStats(){
 if(window.__KS_GAME_RUNTIME__){stats={...window.__KS_GAME_RUNTIME__.getSnapshot().stats};return;}
 const prev=JSON.stringify(stats);
 stats={kills:number('.ui-cell.kill .cell-value,.kill-death .kill .cell-value'),
 deaths:number('.ui-cell.death .cell-value,.kill-death .death .cell-value'),
 assists:number('.ui-cell.assists .cell-value'),
 headshotPercent:number('.ui-cell.hsp .cell-value,.hs-percentage')};
 if(JSON.stringify(stats)!==prev)emit('stats',{...stats,source:'visible HUD'});
}
function ingestFeed(root,kind){
 const previous=observers.get(kind);
 previous?.disconnect();
 observers.delete(kind);
 if(!root)return;
 const parse=node=>{
   if(!(node instanceof Element)||tracked.has(node))return;
   if(node.matches('.kill-bar-item,.ach-item,.achievement,.slide-fade-enter-active')||node.querySelector('.kill-bar-item,.ach-item,.achievement,.slide-fade-enter-active')){
      tracked.add(node);
      const message=trim(node.textContent,180);
      if(!message)return;
      if(kind==='ach'){
        if(/\bassist\b/i.test(message)){seenAssists++;emit('assist',{source:'visible achievement',message});}
        if(/\bheadshot\b/i.test(message)){seenHS++;emit('headshot',{source:'visible achievement',message});}
      }else {
        seenKills++;emit('killfeed',{source:'visible killfeed',message});
      }
   }
 };
 const observer=new MutationObserver(changes=>{for(const c of changes)for(const node of c.addedNodes)parse(node)});
 observer.observe(root,{childList:true,subtree:true});observers.set(kind,observer);
}
let feedRoot=null,achRoot=null;
function attachFeeds(){
 if(window.__KS_GAME_RUNTIME__)return;
 const f=document.querySelector('.kill-bar-cont'),a=document.querySelector('.ach-cont');
 if(f!==feedRoot){feedRoot=f;ingestFeed(f,'kill');}
 if(a!==achRoot){achRoot=a;ingestFeed(a,'ach');}
}
function detachFeeds(){
 feedRoot=null;achRoot=null;
 for(const watcher of observers.values())watcher.disconnect();
 observers.clear();
}
function shown(el){return !!el?.getClientRects().length && getComputedStyle(el).visibility==='visible';}
function profileSnapshot(){
 const panel=document.querySelector('.profile-cont,.card-profile,.profile-page');
 if(!shown(panel))return null;
 return {nickname:trim(panel.querySelector('.nickname,.username,.player-name')?.textContent,60)||null,
  stats:[...panel.querySelectorAll('.stat,.stat-row')].filter(shown).slice(0,12).map(el=>trim(el.textContent,90)).filter(Boolean),
  visibleBadges:[...panel.querySelectorAll('[title],[aria-label]')].map(x=>trim(x.getAttribute('title')||x.getAttribute('aria-label'),50)).filter(Boolean).slice(0,12)};
}
function visibleLink(row){
 for(const a of row?.querySelectorAll('a[href]')||[]){
   try{const u=new URL(a.href);if(shown(a)&&u.origin===location.origin&&/^\/profile(?:\/|$)/.test(u.pathname))return u.pathname+u.search;}
   catch{}
 }
 return null;
}
let scannedFriends=null, scanRunning=false;
function friendScope(){
 const panel=document.querySelector('.friends');
 if(!shown(panel))return null;
 return {panel,list:panel.querySelector('.list')||panel,
   tab:panel.querySelector('.tab.active,.tab.is-active,.tab[aria-selected="true"]'),
   filter:[...panel.querySelectorAll('input')].map(input=>input.value).join('\n')};
}
function sameScope(a,b){return !!a&&!!b&&a.panel===b.panel&&a.list===b.list&&a.tab===b.tab&&a.filter===b.filter;}
function currentFriends(){
 const rows=document.querySelectorAll('.friends .nickname,.friends .username,.friends .player-name');
 const entries=[];
 for(const label of rows){
   if(!shown(label))continue;
   const name=trim(label.textContent,60),row=label.closest('.friend,.friend-item,[data-friend-id],li');
   if(!name)continue;
   const id=trim(row?.querySelector('.friend-id')?.textContent||row?.dataset.friendId,60);
   const state=row?.classList.contains('is-online')||shown(row?.querySelector('.online'))?'online':
     row?.classList.contains('is-offline')||shown(row?.querySelector('.offline'))?'offline':null;
   entries.push({name,id,state,profile:visibleLink(row)});
 }
 return entries;
}
function friendsSnapshot(){
 const live=currentFriends(),scope=friendScope();
 if(!sameScope(scope,scannedFriends?.scope))scannedFriends=null;
 const known=new Map(scannedFriends?.rows||[]);
 for(const row of live)known.set(row.id||row.profile||row.name,row);
 const entries=[...known.values()];
 return {names:entries.map(row=>row.name),entries,scannedCount:scannedFriends?.rows.size||0,source:'visible friends panel'};
}
async function scanFriends(){
 const scope=friendScope();
 if(!scope)return 'Open the Kirka friends list first.';
 if(scanRunning)return 'Friend list scan already running.';
 scanRunning=true;
 const {panel}=scope,rows=new Map();
 const pause=ms=>new Promise(done=>setTimeout(done,ms));
 const inTab=()=>{const now=friendScope();return now?.panel===panel&&now.tab===scope.tab&&now.filter===scope.filter;};
 function scrollBox(){
   const list=friendScope()?.list;if(!list)return null;
   const first=list.querySelector('.friend,.friend-item,[data-friend-id]');
   for(let el=first?.parentElement||list;el&&panel.contains(el);el=el.parentElement){
     if(el.scrollHeight>el.clientHeight+1 && ['auto','scroll','overlay'].includes(getComputedStyle(el).overflowY))return el;
   }
   return list;
 }
 function pageButton(direction){
   const nav=panel.querySelector('.pagination,.pager,nav[aria-label*="pagin" i]');
   const label=direction==='next'?/^(next|next page|következő|következő oldal)$/i:/^(previous|previous page|prev|előző|előző oldal)$/i;
   return [...(nav?.querySelectorAll('button,a[href],[role="button"]')||[])].find(el=>
     shown(el)&&!el.disabled&&el.getAttribute('aria-disabled')!=='true'&&!el.classList.contains('disabled')&&
     (el.getAttribute('rel')===direction||label.test(trim(el.getAttribute('aria-label')||el.title||el.textContent,40))));
 }
 function pageIdentity(){
   const marker=panel.querySelector('.pagination [aria-current="page"],.pager [aria-current="page"]');
   const ids=currentFriends().map(row=>row.id||row.name);
   return JSON.stringify([marker?.textContent||'',ids[0],ids.at(-1),ids.length]);
 }
 let interrupted=false,relativePage=0,completed=false;
 const box=scrollBox(),start=box.scrollTop,deadline=Date.now()+45000;
 const cancel=event=>{if(event.isTrusted)interrupted=true;};
 async function move(direction){
   if(interrupted||!inTab())return false;
   const button=pageButton(direction);if(!button)return false;
   const before=pageIdentity();button.click();
   for(let attempt=0;attempt<20;attempt++){
     await pause(100);if(interrupted||!inTab())return false;
     if(before!==pageIdentity()&&currentFriends().length){
       relativePage+=direction==='next'?1:-1;return true;
     }
   }
   return false;
 }
 for(const event of ['wheel','touchstart','click'])panel.addEventListener(event,cancel,{passive:true});
 try{
   let rewindOk=true;
   while(inTab()&&pageButton('prev')&&relativePage> -40&&Date.now()<deadline){
     if(!await move('prev')){rewindOk=false;break;}
   }
   if(inTab()&&pageButton('prev'))rewindOk=false;
   let pages=0;
   while(!interrupted&&inTab()&&pages++<80&&Date.now()<deadline){
     const current=scrollBox();
     current.scrollTop=0;
     let stable=0,oldSize=-1,oldHeight=-1;
     while(!interrupted&&inTab()&&current.isConnected&&Date.now()<deadline){
       await pause(160);
       if(interrupted||!inTab())break;
       for(const row of currentFriends())rows.set(row.id||row.profile||row.name,{...row,observedEarlier:true});
       if(current.scrollTop+current.clientHeight>=current.scrollHeight-2){
         stable=oldSize===rows.size&&oldHeight===current.scrollHeight?stable+1:0;
         if(stable>=4)break;
       }else{stable=0;current.scrollTop+=Math.max(1,Math.floor(current.clientHeight*.8));}
       oldSize=rows.size;oldHeight=current.scrollHeight;
     }
     if(interrupted||!inTab()||Date.now()>=deadline||!current.isConnected)break;
     if(!pageButton('next')){completed=rewindOk;break;}
     if(!await move('next'))break;
   }
 }finally{
   try{
     while(relativePage!==0&&!interrupted&&inTab()){
       if(!await move(relativePage>0?'prev':'next'))break;
     }
     if(!interrupted&&inTab()&&relativePage===0)scrollBox().scrollTop=start;
   }finally{
     for(const event of ['wheel','touchstart','click'])panel.removeEventListener(event,cancel);
     scanRunning=false;
   }
 }
 if(!inTab())return 'Kirka changed the open friend list. Scan again.';
 scannedFriends={scope:friendScope(),rows};
 return rows.size+' friends read from this Kirka tab. '+(completed?'Reached the end of its loaded list.':'Partial scan.');
}
function inventorySnapshot(){
 const rows=[...document.querySelectorAll('.inventory .item-card,.inventory-item,.inventory .item,.inventory .subjects > .subject')].slice(0,150);
 const items=[],entries=[];
 for(const row of rows){
  if(!shown(row))continue;
  if(row.querySelector('.price,.item-price,.cost,.price-value'))continue;
  const img=row.querySelector('.subj-img')||row.querySelector('img');
  const name=trim(row.querySelector('.name,.item-name,.name-skin,.subj-title,.subject-name')?.textContent||img?.alt||row.getAttribute('title'),70);
  if(!name)continue;
  const src=img?.currentSrc||img?.src||'';
  let image=null;try{const u=new URL(src);if(u.origin===location.origin&&u.pathname.startsWith('/assets/'))image=u.href;}catch{}
  entries.push({name,image,type:trim(row.querySelector('.item-type,.rarity')?.textContent,40)});
  if(!items.includes(name))items.push(name);
 }
 return {available:shown(document.querySelector('.inventory,.inventory-item')),visibleCount:items.length,items:items.slice(0,50),entries,source:'visible inventory elements, not a market API'};
}
function marketSnapshot(){
 const rows=[...document.querySelectorAll('.market .listing,.market .item-card,.marketplace .listing,.market-card,.market .subject,.marketplace .subject,.inventory .subjects>.subject')].slice(0,100);
 const listings=[];
 for(const row of rows){
  if(!shown(row))continue;
  const item=trim(row.querySelector('.name,.item-name,.name-skin,.subj-title,.subject-name')?.textContent||row.querySelector('img')?.alt||row.getAttribute('title'),70);
  const price=trim(row.querySelector('.price,.item-price,.cost,.price-value')?.textContent,55);
  const unitNode=row.querySelector('.price img,.item-price img,.cost img,.price-value img');
  const unit=trim(unitNode?.alt||unitNode?.title,32);
  if(item&&price)listings.push({item,price,unit,source:'visible market listing'});
 }
 return {available:!!listings.length||shown(document.querySelector('.market,.marketplace,.market-card')),visibleCount:listings.length,listings:listings.slice(0,50),note:'Read-only visible listings; not a quote or account valuation'};
}
function serverSnapshot(){
 const rows=[...document.querySelectorAll('.server-item,.servers .list > *, .server')].filter(shown).slice(0,70);
 return {visibleCount:rows.length,items:rows.map(el=>trim(el.textContent,90)).filter(Boolean).slice(0,25)};
}
function getSnapshot(){
 return {scene:scene(),stats:{...stats},observed:{assists:seenAssists,headshotAchievements:seenHS,killfeedItems:seenKills},
  profile:profileSnapshot(),friends:friendsSnapshot(),inventory:inventorySnapshot(),market:marketSnapshot(),servers:serverSnapshot(),
  render:window.__KS_WEBGL_COSMETICS__?.getStatus?.()||null,
  input:{pointerLocked:!!document.pointerLockElement},
  compatibility:window.__KS_GAME_RUNTIME__?.getStatus?.()?.compatibility||null,
  graphics:window.__KS_RENDER_TELEMETRY__?.getStatus?.()||null,
  source:'visible Kirka.io DOM; absence means unavailable'};
}
function showError(message){lastError=trim(message,190);emit('notice',{message:lastError});}
function waitFor(selector,ms=1600){
 return new Promise(resolve=>{
  const current=document.querySelector(selector);if(current){resolve(current);return;}
  let done=false;
  const finish=node=>{if(done)return;done=true;clearTimeout(timer);o.disconnect();resolve(node)};
  const o=new MutationObserver(()=>{const n=document.querySelector(selector);if(n)finish(n)});
  o.observe(document.documentElement,{subtree:true,childList:true});
  const timer=setTimeout(()=>finish(null),ms);
 });
}
function setInput(el,value){
 const descriptor=Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value');
 if(descriptor?.set)descriptor.set.call(el,value);else el.value=value;
 el.dispatchEvent(new Event('input',{bubbles:true}));
 el.dispatchEvent(new Event('change',{bubbles:true}));
}
let joining=false;
async function join(value,spectate=false){
 const room=safeRoom(value);if(!room){showError('Invalid Kirka.io room URL');return false;}
 if(joining)return false;
 joining=true;lastJoin=room;joinMode=spectate?'spectate':'join';
 try{
  // Prefer the game's own Join UI, including its real spectator choice.
  const open=document.querySelector('#join-btn');
  if(open){
    open.click();
    const input=await waitFor('#join-modal-modal .input, #join-modal-modal input');
    if(!input){showError('Native Kirka join modal did not open');return false;}
    setInput(input,room);
    await new Promise(resolve=>setTimeout(resolve,80));
    const modal=document.querySelector('#join-modal-modal');
    if(!modal){showError('Join modal closed before submission');return false;}
    const buttons=[...modal.querySelectorAll('button,.btn')].filter(el=>el.getClientRects().length);
    let button=spectate?buttons.find(x=>/spectat|watch|néz/i.test(trim(x.textContent,40))):buttons.find(x=>/\bjoin\b|csatlako/i.test(trim(x.textContent,40)));
    if(spectate&&!button){showError('This Kirka version has no visible native Spectate button');return false;}
    if(button?.disabled)button=null;
    if(!button){showError('Native join button unavailable');return false;}
    button.click();emit(spectate?'spectate':'join',{room,through:'native Kirka dialog'});return true;
  }
  if(spectate){showError('Spectate needs Kirka native join modal; plain navigation would join as a player');return false;}
  if(!nativePost({type:'game-join',url:room})){showError('Room navigation unavailable');return false;}emit('join',{room,through:'validated native navigation'});return true;
 }catch(e){showError('Join UI unavailable: '+trim(e.message,120));return false}
 finally{joining=false}
}
function addProfileNote(){
 const el=document.querySelector('.profile-cont,.card-profile,.profile-page');if(!el)return;
 const note=el.querySelector('[data-ks-deep-profile]')||document.createElement('div');
 const message='KS Client: visible profile integration active';
 const text=window.__KS_CLIENT__?.translate?.(message) ?? message;
 if(note.textContent!==text)note.textContent=text;
 if(!note.isConnected){
  note.dataset.ksDeepProfile='true';
  note.style.cssText='color:#e8b657;font:11px Segoe UI,Arial;margin:5px 0;pointer-events:none';
  el.appendChild(note);
 }
}
let inventoryCountNote;
function addInventoryCount(){
 if(!document.querySelector('.inventory'))return;
 if(!inventoryCountNote){
  inventoryCountNote=document.createElement('div');
  inventoryCountNote.dataset.ksDeepInventory='true';
  document.body.append(inventoryCountNote);
 }
 const note=inventoryCountNote;
 const count=inventorySnapshot().visibleCount;
 note.hidden=!count;
 const label=window.__KS_CLIENT__?.translate?.('KS Client: {0} visible inventory items (not account total)',count)
   ?? ('KS Client: '+count+' visible inventory items (not account total)');
 if(note.textContent!==label)note.textContent=label;
}
let timer=null;
function refresh(){
 if(document.documentElement.hasAttribute('data-ks-ultra-low')){
   detachFeeds();if(inventoryCountNote)inventoryCountNote.hidden=true;return;
 }
 const current=scene();
 if(matchId!==location.pathname){matchId=location.pathname;seenAssists=0;seenHS=0;seenKills=0;stats={kills:null,deaths:null,assists:null,headshotPercent:null};}
 if(current!==viewState){if(viewState==='match'){detachFeeds();seenAssists=seenKills=seenHS=0;stats={kills:null,deaths:null,assists:null,headshotPercent:null};}emit('scene',{from:viewState,to:current});viewState=current;}
 if(current==='match'){readStats();attachFeeds();}
 if(current==='profile')addProfileNote();
 if(current==='inventory')addInventoryCount();
 else if(inventoryCountNote)inventoryCountNote.hidden=true;
}
function destroy(){clearInterval(timer);unsubscribeScene?.();for(const unsub of runtimeSubscriptions)unsub();runtimeSubscriptions=[];inventoryCountNote?.remove();detachFeeds();listeners.clear();}
window.__KS_DEEP__=Object.freeze({getSnapshot,inventorySnapshot,marketSnapshot,scanFriends,friendsSnapshot,profileSnapshot,getStatus:()=>({scene:scene(),lastError,lastJoin,joinMode,observers:observers.size}),join,on,refresh,destroy});
// Prefer instant transitions from the shared integration core; keep a
// lightweight timer because Kirka's SPA changes DOM without changing routes.
if(window.__KS_GAME_RUNTIME__?.on){
 const shared=window.__KS_GAME_RUNTIME__;
 runtimeSubscriptions.push(shared.on('refresh',refresh));
 runtimeSubscriptions.push(shared.on('stats',event=>{stats={...event.detail};emit('stats',{...stats,source:'shared visible HUD'});}));
 runtimeSubscriptions.push(shared.on('killfeed',event=>{seenKills++;emit('killfeed',{source:'shared visible killfeed',message:event.detail.text});}));
 runtimeSubscriptions.push(shared.on('achievement',event=>{
   const message=event.detail.text||'';
   if(/\bassist\b/i.test(message)){seenAssists++;emit('assist',{source:'shared visible achievement',message});}
   if(/\bheadshot\b/i.test(message)){seenHS++;emit('headshot',{source:'shared visible achievement',message});}
 }));
}else unsubscribeScene=window.__KS_INTEGRATION__?.on?.('scene-change',refresh)||null;
if(!window.__KS_GAME_RUNTIME__)timer=setInterval(refresh,1300);
if(document.body)refresh();else document.addEventListener('DOMContentLoaded',refresh,{once:true});
})();
