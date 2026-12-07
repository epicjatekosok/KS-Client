/* KS Client 1.1.14 – shared game integration modules.
   Supports visible UI only; does not read private state, game packets or tokens.
   No automatic gameplay actions. Errors are isolated to individual modules. */
(() => {
  'use strict';
  if (location.protocol !== 'https:' || !['kirka.io','www.kirka.io'].includes(location.hostname)) return;
  if (window.__KS_INTEGRATION__) return;

  const KEY='ksclient.settings.alpha';
  const modules=new Map(), events=new Map(), status={started:false,scene:'unknown',healthy:[],errors:{},checks:0,lastChange:0};
  let settings={};
  let previousSettingsText;
  function read(){
    try{
      const text=localStorage.getItem(KEY);
      if(text!==previousSettingsText){settings=JSON.parse(text||'{}')||{};previousSettingsText=text;}
    }catch{settings={};previousSettingsText=undefined;}
    return settings;
  }
  const isMatch=()=>/^\/(games\/|hub\/ranked)/.test(location.pathname);
  const safeRoom=value=>{
    try{const u=new URL(String(value).trim());return u.protocol==='https:'&&
      ['kirka.io','www.kirka.io'].includes(u.hostname)&&!u.username&&!u.password&&!u.port&&
      /^\/(games\/|hub\/ranked|servers\/)/.test(u.pathname)?u.href:null}catch(_){return null}
  };
  const emit=(name,data)=>{for(const fn of events.get(name)||[]){try{fn(data)}catch(_){}}};
  const on=(name,fn)=>{
    if(typeof fn!=='function')return ()=>{};
    if(!events.has(name))events.set(name,new Set());
    events.get(name).add(fn);
    return ()=>events.get(name)?.delete(fn);
  };
  function register(name,detect,start,findAnchor){
    modules.set(name,{detect,start,findAnchor,dispose:null,active:false});
  }
  function scene(){
    const shared=window.__KS_GAME_RUNTIME__?.scene;
    if(shared && shared!=='unknown')return shared;
    if(isMatch() || document.querySelector('.desktop-game-interface,.game-interface canvas#game'))return 'match';
    if(document.querySelector('.create-modal,.create-room,.create-game'))return 'room-creation';
    if(document.querySelector('.friends .list'))return 'friends';
    if(document.querySelector('.profile-cont,.card-profile'))return 'profile';
    if(document.querySelector('.inventory .item-card,.inventory-item'))return 'inventory';
    if(document.querySelector('.servers .list'))return 'servers';
    return document.querySelector('.interface,#app')?'lobby':'loading';
  }
  function attach(name,module){
    if(module.active)return;
    try{
      const cleanup=module.start();
      // If the relevant Kirka DOM is not ready, retry on the next scan.
      if(typeof cleanup!=='function')return;
      module.dispose=cleanup;
      module.active=true;
      module.selector={'hud-stats':'.script-ui .ui-row,.kill-death','room-link-drop':'.interface,.servers','friend-spectate':'.friends .list'}[name];
      module.anchor=module.findAnchor?module.findAnchor():module.selector?document.querySelector(module.selector):null;
      delete status.errors[name];
    }catch(e){
      module.active=false;
      status.errors[name]=String(e?.message||e).slice(0,180);
    }
  }
  function detach(name,module){
    if(!module.active)return;
    try{module.dispose?.()}catch(e){status.errors[name]=String(e?.message||e).slice(0,180)}
    module.dispose=null;module.active=false;module.anchor=null;
  }
  function refresh(){
    settings=read();status.checks++;
    const next=scene();
    if(status.scene!==next){const before=status.scene;status.scene=next;status.lastChange=Date.now();emit('scene-change',{before,scene:next});}
    const low=document.documentElement.hasAttribute('data-ks-ultra-low');
    for(const [name,m] of modules){
      if(low && name!=='pointer-lock-diagnostics'){detach(name,m);continue;}
      if(m.active && m.anchor && m.anchor!==(m.findAnchor?m.findAnchor():document.querySelector(m.selector)))detach(name,m);
      let wanted=false;
      try{wanted=Boolean(m.detect(next))}catch(e){status.errors[name]=String(e?.message||e).slice(0,180)}
      if(wanted)attach(name,m);else detach(name,m);
    }
    status.healthy=[...modules].filter(([,m])=>m.active).map(([name])=>name);
  }
  function observeText(selector,callback){
    let previous=null;
    const scan=()=>{
      const el=document.querySelector(selector);
      if(!el)return;
      const value=String(el.textContent||'').trim().slice(0,180);
      if(value!==previous){previous=value;callback(value,el);}
    };
    const observer=new MutationObserver(scan);
    observer.observe(document.body,{subtree:true,childList:true,characterData:true});
    scan();
    return ()=>observer.disconnect();
  }

  // Room links can be dropped into the existing visible lobby.
  register('room-link-drop',s=>s==='lobby'||s==='servers',()=>{
    const target=document.querySelector('.interface,.servers');
    if(!target)return;
    function drag(event){if(event.dataTransfer?.types?.includes('text/plain'))event.preventDefault();}
    function drop(event){
      if(!event.isTrusted||!event.dataTransfer?.types?.includes('text/plain'))return;
      const url=safeRoom(event.dataTransfer.getData('text/plain'));
      if(!url)return;
      // Existing client navigation already validates the URL on the native side.
      event.preventDefault();event.stopPropagation();
      if(window.__KS_DEEP__?.join)window.__KS_DEEP__.join(url,false);
      else if(window.__KS_NATIVE__?.post)window.__KS_NATIVE__.post({type:'game-join',url});
      emit('quick-join',{url});
    }
    target.addEventListener('dragover',drag);
    target.addEventListener('drop',drop);
    return ()=>{target.removeEventListener('dragover',drag);target.removeEventListener('drop',drop)};
  });

  // Attach controls beside the native list so Kirka keeps ownership of its rows and buttons.
  const nativeLists={
    friends:{list:'.friends .list',rows:'.friend',fields:'.nickname,.friend-id,.username,.player-name',
      label:['Find a friend by name or ID','Barát keresése név vagy azonosító alapján']},
    servers:{list:'.servers .list',rows:'.server,.server-item',
      label:['Search rooms','Szobák keresése']}
  };
  function startListFilter(kind,list){
    const spec=nativeLists[kind];
    const bar=document.createElement('div');
    bar.dataset.ksListFilter=kind;
    bar.style.cssText='display:flex;align-items:center;gap:.6em;flex-wrap:wrap;padding:.35em;';
    const search=document.createElement('input');
    search.type='search';
    search.maxLength=100;
    bar.append(search);
    const unlocked=document.createElement('input');
    const filterLabel=document.createTextNode('');
    function translateFilter(){
      const tr = window.__KS_CLIENT__?.translate;
      const language = read().language;
      const choose = (english,hungarian) => language==='hu' ? hungarian : tr?.(english) ?? english;
      search.placeholder=choose(...spec.label);
      search.setAttribute('aria-label',search.placeholder);
      filterLabel.textContent=' '+choose('Hide locked rooms','Zárolt szobák elrejtése');
    }
    window.addEventListener('ks-language-changed',translateFilter);
    translateFilter();
    if(kind==='servers'){
      unlocked.type='checkbox';
      const label=document.createElement('label');
      label.append(unlocked,filterLabel);
      bar.append(label);
    }
    const style=document.createElement('style');
    style.textContent=spec.list+' [data-ks-search-miss]{display:none!important}';
    bar.append(style);
    list.before(bar);
    const marked=new Set();
    const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    function clearMark(row){row.removeAttribute('data-ks-search-miss');marked.delete(row);}
    function apply(){
      const query=normalize(search.value);
      for(const row of marked)if(!list.contains(row)||!row.matches(spec.rows))clearMark(row);
      for(const row of list.querySelectorAll(spec.rows)){
        const fields=spec.fields?Array.from(row.querySelectorAll(spec.fields),el=>el.textContent):[row.textContent];
        const miss=(unlocked.checked&&row.classList.contains('is-locked'))||
          (query&&!fields.some(value=>normalize(value).includes(query)));
        if(miss&&!marked.has(row)){row.setAttribute('data-ks-search-miss','');marked.add(row);}
        else if(!miss&&marked.has(row))clearMark(row);
      }
    }
    const observer=new MutationObserver(apply);
    function change(){
      observer.disconnect();
      if(search.value.trim()||unlocked.checked){
        apply();
        observer.observe(list,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});
      }else for(const row of marked)clearMark(row);
    }
    search.addEventListener('input',change);
    unlocked.addEventListener('change',change);
    for(const type of ['keydown','keyup'])search.addEventListener(type,event=>event.stopPropagation());
    return ()=>{window.removeEventListener('ks-language-changed',translateFilter);observer.disconnect();for(const row of marked)clearMark(row);bar.remove();};
  }
  for(const [kind,spec] of Object.entries(nativeLists)){
    const visibleList=()=>Array.from(document.querySelectorAll(spec.list)).find(el=>
      el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
    register(kind+'-filter',scene=>scene===kind&&settings.gameListFilters!==false,
      ()=>{const list=visibleList();if(list)return startListFilter(kind,list)},visibleList);
  }

  // Only show a spectate shortcut when the existing friend UI exposes a valid
  // game link. No inferred/private links, no account API or auto-join.
  register('friend-spectate',s=>s==='friends',()=>{
    const list=document.querySelector('.friends .list');
    if(!list)return;
    const tracked=new Map();
    function roomFor(card){
      const online=card.querySelector('.online');
      if(!card.classList.contains('is-online')||!online||!/in game/i.test(online.textContent||''))return null;
      const link=online.querySelector('a[href]')?.href ||
        (online.textContent||'').match(/https:\/\/(?:www\.)?kirka\.io\/(?:games\/|hub\/ranked|servers\/)[^\s)]+/)?.[0];
      return safeRoom(link);
    }
    function scan(){
      for(const [card,button] of tracked){
        if(!list.contains(card)||!card.contains(button)||!roomFor(card)){
          button.remove();tracked.delete(card);
        }
      }
      for(const card of list.querySelectorAll('.friend')){
        if(tracked.has(card)||!roomFor(card))continue;
        const button=document.createElement('button');
        button.type='button';button.dataset.ksSpectate='1';button.textContent=window.__KS_CLIENT__?.translate('Spectate') ?? 'Spectate';
        button.style.cssText='margin-left:8px;font:600 11px Segoe UI;color:#f0aa35;background:#141a25;border:1px solid #f0aa35;border-radius:4px;padding:4px 6px;cursor:pointer;';
        button.addEventListener('click',e=>{
          if(!e.isTrusted)return;
          e.stopPropagation();
          // Spectate must use Kirka's actual spectator action, never plain Join.
          const current=roomFor(card);
          if(current && list.contains(card))window.__KS_DEEP__?.join?.(current,true);
        });
        card.querySelector('.online').insertAdjacentElement('afterend',button);tracked.set(card,button);
      }
    }
    const observer=new MutationObserver(scan);
    observer.observe(list,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','class']});
    scan();
    return ()=>{observer.disconnect();for(const el of tracked.values())el.remove()};
  });

  register('pointer-lock-diagnostics',s=>s==='match',()=>{
    let last=Boolean(document.pointerLockElement);
    const report=message=>{
      const payload={type:'game-input-diagnostics',message};
      try{
        if(window.__KS_NATIVE__?.post)window.__KS_NATIVE__.post(payload);
      }catch(_){}
    };
    const changed=()=>{
      last=Boolean(document.pointerLockElement);
      report(last?'locked':'released');
      emit('pointer-lock',{locked:last});
    };
    const failed=()=>{status.errors.pointerLock='Native browser or game rejected pointer lock';report('pointerlockerror');emit('pointer-lock',{locked:false,error:true})};
    document.addEventListener('pointerlockchange',changed);
    document.addEventListener('pointerlockerror',failed);
    return ()=>{document.removeEventListener('pointerlockchange',changed);document.removeEventListener('pointerlockerror',failed)};
  });

  let observer=null, timer=null, queued=false, unsubscribeRuntime=null;
  function schedule(){if(queued)return;queued=true;setTimeout(()=>{queued=false;if(status.started&&document.body&&!document.hidden)refresh()},120)}
  function start(){
    if(status.started||!document.body)return;
    status.started=true;
    observer=new MutationObserver(schedule);
    // Only watch top-level page children. A deep body observer fires on
    // nearly every gameplay HUD update and can harm FPS.
    observer.observe(document.body,{subtree:false,childList:true});
    window.addEventListener('ks-performance-mode',refresh);
    window.addEventListener('popstate',schedule);
    window.addEventListener('hashchange',schedule);
    unsubscribeRuntime=window.__KS_GAME_RUNTIME__?.on?.('refresh',schedule)||null;
    if(!unsubscribeRuntime)timer=setInterval(refresh,1200);
    refresh();
  }
  function stop(){
    observer?.disconnect();clearInterval(timer);unsubscribeRuntime?.();unsubscribeRuntime=null;
    window.removeEventListener('ks-performance-mode',refresh);
    window.removeEventListener('popstate',schedule);
    window.removeEventListener('hashchange',schedule);
    for(const [name,m] of modules)detach(name,m);
    status.started=false;
  }
  window.__KS_INTEGRATION__=Object.freeze({
    getStatus:()=>({scene:status.scene,active:[...status.healthy],errors:{...status.errors},
      checks:status.checks,started:status.started,render:window.__KS_RENDER_OBSERVER__?.getStatus?.()||null,
      gameRuntime:window.__KS_GAME_RUNTIME__?.getStatus?.()||null,
      drawTelemetry:window.__KS_RENDER_TELEMETRY__?.getStatus?.()||null}),
    on, refresh, stop, safeRoom
  });
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();