// Follow Vue's same-document routes without patching its router or history.
(() => {
  'use strict';
  if (!['https://kirka.io','https://www.kirka.io'].includes(location.origin)) return;

  const menuRoutes = new Set([
    'store', 'shop', 'crafting', 'servers', 'quests', 'friends', 'inventory',
    'hub', 'today', 'ranked', 'clans', 'my-clan', 'clan-war', 'clan-wars', 'market', 'auctions', 'kirkatv', 'kirka-tv', 'live',
    'news', 'terms', 'settings', 'leaderboard', 'profile', 'player', 'trade', 'trades', 'daily-streak', 'experiments'
  ]);
  const root = document.documentElement;
  // The six blue surface tokens are renamed at each Kirka build. Identify
  // the complete family by its default colors, never by a player/rarity hue.
  // Read once per page (plus load if the stylesheet wasn't ready yet).
  function bindMenuPalette(){
    if(!document.body||document.getElementById('ks-kirka-surfaces'))return;
    const style=getComputedStyle(document.body);
    const colors=['#2f3957','#37477c','#202639','#3c4b68','#3b4975','#26335b'];
    const roles=['card','control','panel','hover','card','bg'];
    for(let i=0;i<style.length;i++){
      const key=style.item(i);
      if(!/^--[a-zA-Z0-9_-]+-1$/.test(key))continue;
      const base=key.slice(0,-1);
      if(!colors.every((hex,j)=>style.getPropertyValue(base+(j+1)).trim().toLowerCase()===hex))continue;
      const sheet=document.createElement('style');
      sheet.id='ks-kirka-surfaces';
      sheet.textContent='html[data-ks-game-theme]:not([data-ks-visuals-off],[data-ks-ultra-low]) '+
        ':is(#view,.vm--modal,.settings-holder,#settings-modal,.game-settings-holder,.in-game-settings,'+
        '.trade-overlay,.trade-window,.chest-odds,.live-feed,.chest-opening,.chest-open,.open-chest,'+
        '.auctions,.quests-container,.hub-container,#app > .interface){'+
        roles.map((role,j)=>base+(j+1)+':var(--ks-game-'+role+')').join(';')+'}';
      document.head.append(sheet);
      return;
    }
  }
  bindMenuPalette();
  if(document.readyState!=='complete')window.addEventListener('load',bindMenuPalette,{once:true});
  // Kirka inserts hundreds of controls under .interface during a settings
  // mount. Resolve the shell once per structural change, outside style
  // matching. Watch only the immediate children that can change the shell.
  let appRoot, lobbyRoot, gameRoot;
  const shellObserver=new MutationObserver(records=>{
    // Ignore transient body notifications and particles, especially in play.
    if(records.some(r=>r.target!==document.body) || !appRoot?.isConnected)syncShell();
  });
  function syncShell(){
    const app=document.getElementById('app');
    const lobby=app?.querySelector(':scope > .interface');
    const game=app?.querySelector(':scope > .game-interface');
    if(app!==appRoot || lobby!==lobbyRoot || game!==gameRoot){
      shellObserver.disconnect();
      for(const node of [document.body,app,lobby,game])if(node)shellObserver.observe(node,{childList:true});
      appRoot=app;lobbyRoot=lobby;gameRoot=game;
    }
    const mounted=!!lobby?.querySelector(':scope > #lobby-group');
    root.toggleAttribute('data-ks-lobby-mounted',mounted);
    root.toggleAttribute('data-ks-lobby-ready',mounted && !!lobby.querySelector(':scope > #left-icons') && !!lobby.querySelector(':scope > #play'));
    root.toggleAttribute('data-ks-match-mounted',!!app?.querySelector('.desktop-game-interface,.game-interface canvas#game'));
  }
  const cosmeticsOff=()=>root.matches('[data-ks-ultra-low],[data-ks-visuals-off],[data-ks-native-base]');
  const clanPanels = '.clans,.my-clan,.champions-list,.champions-container,.list-top:has(.clan-name)';
  const rosterLists = '.items,.list,.clan-list,.clan-members,.member-list,.members-list,.members,[role="list"],ul';
  const skinLists = '.subjects,.items,.item-list,.skins,.skin-list,.skin-grid,.inventory-grid,.inventory-list,.inventory-items,.inv-list';
  const gearGroups = '.equipped-weapons,.equipped-items,.weapon-slots,.selected-weapons,.loadout,.equipment,.inventory-equipment,.equipped,.weapons';
  function write(el,key,value) {
    if (el.style.getPropertyValue(key) !== value) el.style.setProperty(key,value);
  }
  function scale(el,rect,axis) {
    return axis==='height' ? (el.offsetHeight ? rect.height/el.offsetHeight : 1)
      : (el.offsetWidth ? rect.width/el.offsetWidth : 1);
  }
  const lobbySelector='#app > .interface:has(> #left-icons):has(> #lobby-group):has(> #play)';
  const plazaProperties=['--ks-plaza-size','--ks-plaza-top','--ks-plaza-light-x','--ks-plaza-light-y','--ks-plaza-light-radius'];
  let background,team;
  const lobbySize=new ResizeObserver(fitLobbyFloor);
  function fitLobbyFloor() {
    if (!background?.isConnected || !team?.isConnected) return;
    const box=background.getBoundingClientRect(),stage=team.getBoundingClientRect();
    const width=background.clientWidth,height=background.clientHeight;
    if (!width || !height || !stage.width || !stage.height || !box.width || !box.height) return;
    const styling=getComputedStyle(team);
    const feet=(parseFloat(styling.getPropertyValue('--ks-lobby-feet'))||84)/100;
    const y=(stage.top+stage.height*feet-box.top)*height/box.height;
    if (y<=0 || y>=height) return;
    // Keep the intended spot on the pavement under the avatar at every window size.
    const floor=.76;
    const imageHeight=Math.ceil(Math.max(height,width*844/1500,y/floor,(height-y)/(1-floor)));
    write(background,'--ks-plaza-size','auto '+imageHeight+'px');
    write(background,'--ks-plaza-top',(y-imageHeight*floor)+'px');
    const offset=parseFloat(styling.getPropertyValue('--ks-lobby-player-offset'))||110;
    const stageScale=scale(team,stage,'width');
    const x=(stage.left+stage.width/2+offset*stageScale-box.left)*width/box.width;
    const ringWidth=Math.min(324,Math.max(144,innerWidth*.1875));
    write(background,'--ks-plaza-light-x',x+'px');
    write(background,'--ks-plaza-light-y',y+'px');
    write(background,'--ks-plaza-light-radius',ringWidth*stageScale*.52*width/box.width+'px');
  }
  function findLobbyFloor() {
    const lobby=document.querySelector(lobbySelector);
    const nextBackground=lobby?.querySelector(':scope > .background');
    const nextTeam=lobby?.querySelector('#lobby-group #team-section:has(> .player-cont > #players-lobby)');
    if (background!==nextBackground || team!==nextTeam) {
      lobbySize.disconnect();
      if(background)for(const property of plazaProperties)background.style.removeProperty(property);
      background=nextBackground;
      team=nextTeam;
      if (background && team) {
        lobbySize.observe(background);
        lobbySize.observe(team);
      }
      fitLobbyFloor();
    }
  }
  function fitRosters() {
    const app = document.getElementById('app');
    if (!app) return;
    const lists = new Set();
    for (const panel of app.querySelectorAll(clanPanels)) {
      for (const list of panel.querySelectorAll(rosterLists)) {
        if (!list.querySelector(rosterLists) && list.childElementCount>1) lists.add(list);
      }
    }
    const measurements=[];
    for (const list of lists) {
      const rect = list.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      let bottom = innerHeight - 8;
      for (let parent=list.parentElement; parent && parent!==document.body; parent=parent.parentElement) {
        if (!/^(hidden|clip|auto|scroll)$/.test(getComputedStyle(parent).overflowY)) continue;
        const box = parent.getBoundingClientRect();
        bottom=Math.min(bottom,box.top+(parent.clientTop+parent.clientHeight)*scale(parent,box,'height')-2);
      }
      const available = Math.floor((bottom-rect.top)/scale(list,rect,'height'));
      if (available >= 48) measurements.push([list,available]);
    }
    for (const [list,available] of measurements) {
      list.toggleAttribute('data-ks-fit-roster',true);
      write(list,'--ks-roster-height',available+'px');
    }
  }
  function fitInventory() {
    const inventory=document.querySelector('#app .inventory');
    if (!inventory || inventory.querySelector(':scope > .left > .bottom > .gun')) return;
    const cards='.inv-item,.item-card,.name-skin,.item-name,.subject';
    const skins=[...inventory.querySelectorAll(skinLists)].find(el=>
      el.querySelector(cards)&&el.getBoundingClientRect().width);
    if (!skins) return;
    const gear=[...inventory.querySelectorAll(gearGroups)].find(el=>
      !skins.contains(el)&&!el.contains(skins)&&el.childElementCount>=2&&el.getBoundingClientRect().width);
    if (!gear) return;
    const a=gear.getBoundingClientRect(), b=skins.getBoundingClientRect();
    const sameHeight=a.bottom>b.top&&b.bottom>a.top;
    // Fit the equipped row inside the character column when the skins sit beside it.
    const room=Math.floor((b.left-a.left-8)/scale(gear,a,'width'));
    if (sameHeight&&room>=64&&(a.right>b.left-8||gear.hasAttribute('data-ks-fit-equipment'))) {
      gear.toggleAttribute('data-ks-fit-equipment',true);
      write(gear,'--ks-equipment-width',room+'px');
    } else {
      gear.removeAttribute('data-ks-fit-equipment');
    }
    // At narrow widths the inventory may stack. Reserve vertical space above its cards.
    const stacked=sameHeight&&room<64&&a.left<b.right&&a.right>b.left;
    gear.toggleAttribute('data-ks-stacked-equipment',stacked);
    if (stacked) {
      skins.toggleAttribute('data-ks-inventory-clearance',true);
      write(skins,'--ks-inventory-clearance',Math.ceil((a.bottom-b.top+8)/scale(skins,b,'height'))+'px');
    } else skins.removeAttribute('data-ks-inventory-clearance');
  }
  function layoutKind() {
    const path=location.pathname.toLowerCase();
    if (cosmeticsOff()) return;
    if (path==='/') return 'lobby';
    if (path==='/hub' || /^\/(?:hub\/clans|clans)(?:\/|$)/.test(path)) return 'clans';
    if (/^\/inventory(?:\/|$)/.test(path)) return 'inventory';
  }
  function layout() {
    const kind=layoutKind();
    if(!cosmeticsOff()){
      if(kind==='lobby'||kind==='clans'||background)findLobbyFloor();
    }else if(background){
      lobbySize.disconnect();
      for(const property of plazaProperties)background.style.removeProperty(property);
      background=team=null;
    }
    if (kind==='clans') fitRosters();
    if (kind==='inventory') fitInventory();
  }
  let layoutTimer;
  const lobbyNodes='.interface,.background,#lobby-group,#team-section,#players-lobby';
  const fitNodes='#view,.inventory,.clans,.my-clan,.champions-list,.items-container,.inventory .subjects,.inventory > .left > .bottom';
  const observer = new MutationObserver(records=>{
    if(layoutTimer||document.hidden)return;
    const selector=observedLayout==='lobby'?lobbyNodes:fitNodes;
    if(!records.some(({target,addedNodes,removedNodes})=>
      target.matches?.(selector) || [...addedNodes,...removedNodes].some(node=>
        node.nodeType===1 && (node.matches(selector)||node.querySelector(selector)))))return;
    layoutTimer=setTimeout(()=>{
      layoutTimer=0;
      if(!document.hidden)layout();
    },150);
  });
  let observedApp, observedLayout;
  // The main TV player starts normally. Space out the newly mounted
  // YouTube cards so their renderers don't all start with the player.
  const pendingVideos=new Map(), visibleVideos=new Set();
  const videoCards='.card .img-cont > iframe.image';
  const tvPage=()=>/^\/hub\/(?:live|kirkatv|kirka-tv)(?:\/|$)/.test(location.pathname);
  let previewTimer=0;
  function loadPreview(frame){
    const url=pendingVideos.get(frame);
    pendingVideos.delete(frame);
    visibleVideos.delete(frame);
    videoViewport?.unobserve(frame);
    if(url && !frame.hasAttribute('src') && !frame.hasAttribute('srcdoc'))frame.src=url;
  }
  function queuePreview(){
    if(previewTimer || !visibleVideos.size || !tvPage())return;
    previewTimer=setTimeout(()=>{
      previewTimer=0;
      if(!tvPage())return;
      for(const frame of visibleVideos){
        if(!frame.isConnected){loadPreview(frame);continue;}
        loadPreview(frame);
        break;
      }
      queuePreview();
    },750);
  }
  const videoViewport=typeof IntersectionObserver==='function' && new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting && pendingVideos.has(entry.target))visibleVideos.add(entry.target);
      else visibleVideos.delete(entry.target);
    }
    queuePreview();
  },{rootMargin:'80px 0px'});
  function deferPreview(frame){
    if(!frame.isConnected || pendingVideos.has(frame) || frame.hasAttribute('srcdoc') ||
       !frame.src.startsWith('https://www.youtube.com/embed/'))return;
    pendingVideos.set(frame,frame.src);
    frame.removeAttribute('src');
    videoViewport.observe(frame);
  }
  const lazyVideos=new MutationObserver(records=>{
    for(const frame of pendingVideos.keys())if(!frame.isConnected)loadPreview(frame);
    if(!tvPage())return;
    for (const record of records) for(const node of record.addedNodes) {
      if(node.nodeType!==1)continue;
      if(node.matches(videoCards))deferPreview(node);
      else if(node.childElementCount)node.querySelectorAll(videoCards).forEach(deferPreview);
    }
  });
  let videoRoot;
  function refresh() {
    syncShell();
    const path=location.pathname.toLowerCase();
    const videos=videoViewport && tvPage()?appRoot:null;
    if(videoRoot!==videos){
      lazyVideos.disconnect();
      clearTimeout(previewTimer);previewTimer=0;
      // Vue may leave the outgoing tab mounted until after navigation.
      // Do not start its off-screen players while switching to another tab.
      for(const frame of pendingVideos.keys())if(!frame.isConnected)loadPreview(frame);
      if(pendingVideos.size)setTimeout(()=>{
        for(const frame of pendingVideos.keys())if(!frame.isConnected)loadPreview(frame);
      },500);
      videoRoot=videos;
      if(videos){
        lazyVideos.observe(videos,{childList:true,subtree:true});
        queuePreview();
      }
    }
    const isMenu=menuRoutes.has(path.split('/')[1]);
    root.toggleAttribute('data-ks-kirka-menu',isMenu&&!cosmeticsOff());
    const kind=layoutKind();
    const app=kind?document.getElementById('app'):null;
    if(observedApp!==app || observedLayout!==kind) {
      observer.disconnect();
      clearTimeout(layoutTimer);layoutTimer=0;
      if(app)observer.observe(app,{childList:true,subtree:true});
      if(!kind){
        for(const node of document.querySelectorAll('[data-ks-fit-roster],[data-ks-fit-equipment],[data-ks-stacked-equipment],[data-ks-inventory-clearance]')){
          for(const attribute of ['data-ks-fit-roster','data-ks-fit-equipment','data-ks-stacked-equipment','data-ks-inventory-clearance'])node.removeAttribute(attribute);
        }
      }
      observedApp=app;
      observedLayout=kind;
    }
    layout();
  }
  refresh();
  window.navigation?.addEventListener('currententrychange', refresh);
  window.addEventListener('popstate', refresh);
  window.addEventListener('ks-performance-mode',refresh);
  window.addEventListener('ks-menu-base',refresh);
  window.addEventListener('resize', layout);
  window.__KS_GAME_RUNTIME__?.on('route', refresh);
})();
