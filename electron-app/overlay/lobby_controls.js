// Mount KS controls in Kirka's native lobby and settings navigation.
(() => {
  'use strict';
  if (!['https://kirka.io','https://www.kirka.io'].includes(location.origin) ||
      !window.__KS_CLIENT__ || document.getElementById('ks-lobby-controls-style')) return;
  const style = document.createElement('style');
  style.id = 'ks-lobby-controls-style';
  style.textContent = `
    html:not([data-ks-ultra-low],[data-ks-visuals-off]) .settings-and-socicons [data-ks-native-slot] {display:none!important}
    html:is([data-ks-ultra-low],[data-ks-visuals-off]) .ks-lobby-control {display:none!important}
    html:not([data-ks-ultra-low],[data-ks-visuals-off]) .settings-and-socicons:has(> .ks-settings-control) {
      --ks-tile:clamp(34px,14vw,62px);
      display:grid;grid-template-columns:var(--ks-tile) minmax(0,1fr) var(--ks-tile);
      inline-size:min(379px,100vw);gap:8px;align-items:stretch;
    }
    html:not([data-ks-ultra-low],[data-ks-visuals-off]) .settings-and-socicons:has(> .ks-settings-control):has(> .ks-stats-control) {
      grid-template-columns:var(--ks-tile) minmax(0,1fr) repeat(2,var(--ks-tile));
    }
    .settings-and-socicons > .ks-lobby-control,
    html:not([data-ks-ultra-low],[data-ks-visuals-off],[data-ks-native-base]) #settings-and-socicons:has(> .ks-settings-control) > :is(.settings,[data-ks-gear]) {
      display:grid;place-items:center;min-inline-size:0;inline-size:100%;block-size:var(--ks-tile,52px);
      box-sizing:border-box;margin:0;padding:0;cursor:pointer;
      overflow:hidden;
      color:var(--ks-visual-text,#f8f8fb);background:var(--ks-visual-control,#23252a) !important;
      border:1px solid var(--ks-visual-border,#42444d) !important;border-radius:12px;
      box-shadow:inset 0 1px #ffffff10,0 2px 6px #0004;
    }
    .settings-and-socicons > .ks-settings-control {
      display:flex;justify-content:center;align-items:center;gap:9px;padding-inline:8px;
      color:var(--ks-visual-accent-contrast,#15100b);background:var(--ks-visual-accent,#ffad20) !important;
      border-color:var(--ks-visual-accent-top,#ffbd55) !important;
    }
    .ks-settings-control .ks-control-label {
      font:800 14px/1.05 'Segoe UI',Arial,sans-serif;text-align:start;white-space:nowrap;letter-spacing:.015em;
    }
    .ks-settings-control .ks-control-label small {display:block;font:inherit}
    .ks-lobby-control svg {width:26px;height:26px;flex:none}
    html:not([data-ks-ultra-low],[data-ks-visuals-off]) #settings-and-socicons:has(> .ks-settings-control) .settings-icon {width:27px;height:27px}
    @media (max-width:310px) {
      .ks-settings-control svg {display:none}
      .ks-settings-control .ks-control-label {font-size:12px}
    }
    .ks-settings-entry {cursor:pointer;white-space:nowrap}
    .ks-lobby-control:hover {filter:brightness(1.22)}
    .ks-lobby-control:focus-visible,.ks-settings-entry:focus-visible {outline:3px solid var(--ks-visual-accent,#ffbf54);outline-offset:-3px}
  `;
  document.head.append(style);
  // Discord's brand mark, distributed by Simple Icons.
  const icons = {
    stats:'<path d="M3 21h18M5 18v-5h3v5M11 18V8h3v10M17 18V3h3v15"/>',
    settings:'<path d="M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2"/><circle cx="13" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
    community:'<path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/>'
  };
  function openSettings(event) {
    event.preventDefault();
    event.stopPropagation();
    window.__KS_CLIENT__.open();
  }
  function button(kind) {
    const b=document.createElement('button');
    b.type='button';
    b.className='ks-lobby-control ks-'+kind+'-control';
    b.dataset.ksEntry=kind;
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" data-ks-icon="'+(kind==='community'?'discord':kind)+'" '+(kind==='community'?'fill="currentColor"':'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"')+'>'+icons[kind]+'</svg>';
    if(kind==='settings'){
      const label=document.createElement('span');
      label.className='ks-control-label';
      label.append('KS CLIENT',document.createElement('small'));
      b.append(label);
    }
    b.addEventListener('click',kind==='settings'?openSettings:event=>{
      event.preventDefault();event.stopPropagation();
      if(kind==='stats')window.__KS_KIRKA_STATS__?.open('search');
      else window.__KS_CLIENT__.openCommunity();
    });
    return b;
  }
  const settingsRoot='.settings-holder,#settings-modal,.game-settings-holder,.in-game-settings';
  const settingsHeader=':is('+settingsRoot+') :is(.tab-header,[role="tablist"],.settings-tabs)';
  const tabStates=/^(active|selected|current|disabled|is-active|is-selected|is-disabled|active-tab)$/i;
  function refreshSettings() {
    for(const header of document.querySelectorAll(settingsHeader)){
      if(header.querySelector(':scope > .ks-settings-entry'))continue;
      const nativeTabs=[...header.querySelectorAll(':scope > .tab, :scope > [role="tab"], :scope > button')];
      const stock=nativeTabs.find(tab=>![...tab.classList].some(name=>tabStates.test(name)))||nativeTabs[0];
      if(!stock)continue;
      const tab=document.createElement(stock.tagName==='BUTTON'?'button':'div');
      if(tab.tagName==='BUTTON')tab.type='button';
      else{
        tab.setAttribute('role','button');
        tab.tabIndex=0;
        tab.addEventListener('keydown',event=>{
          if(event.key==='Enter'||event.key===' ')openSettings(event);
        });
      }
      tab.classList.add('tab','ks-settings-entry',...[...stock.classList].filter(name=>!tabStates.test(name)));
      // Vue's scoped stylesheet uses these attributes on the native tabs.
      for(const name of stock.getAttributeNames())if(name.startsWith('data-v-'))tab.setAttribute(name,stock.getAttribute(name));
      if(stock.style.cssText)tab.style.cssText=stock.style.cssText;
      tab.dataset.ksEntry='tab';
      tab.textContent='KS Client';
      tab.title=window.__KS_CLIENT__.translate('Open KS Client settings');
      tab.setAttribute('aria-label',tab.title);
      tab.addEventListener('click',openSettings);
      header.append(tab);
    }
  }
  // The ESC panel and teleported modal roots mount immediately below a few
  // stable containers. Avoid observing live HUD text or level updates.
  const settingsContainers='#app,#app > .interface,#view,.game-interface,.esc-interface,.esc-interface .right-container,.esc-interface .settings-cont,.modals-container,.vm--container';
  const panelSelector='.esc-interface,#mode-selection-modal,.play-settings-modal,.vm--overlay[data-modal="mode-selection"],.vm--overlay[data-modal="settings"],'+settingsRoot;
  const modalSelector='.vm--container > .vm--overlay,dialog';
  let watchedPanels=[], watchedModals=[];
  function setPanelOpen(value,modal=false){
    const html=document.documentElement;
    if(value===html.hasAttribute('data-ks-native-menu-open') && modal===html.hasAttribute('data-ks-modal-open'))return;
    html.toggleAttribute('data-ks-native-menu-open',value);
    html.toggleAttribute('data-ks-modal-open',modal);
    window.dispatchEvent(new Event('ks-native-menu-visibility'));
  }
  function updatePanelVisibility(){
    const visible=el=>el.isConnected && !el.matches('[aria-expanded="false"],dialog:not([open])') &&
      el.getClientRects().length && getComputedStyle(el).visibility==='visible';
    setPanelOpen(watchedPanels.some(visible),watchedModals.some(visible));
  }
  const panelVisibility=new MutationObserver(updatePanelVisibility);
  // Kirka's three-dot SVG uses SMIL, independent of CSS and the rAF cap.
  // Pause only the loader timeline. Never observe the match HUD subtree.
  const loaders='.loader-container > svg#L4';
  const paused=new Set();
  function pauseLoader(svg){
    if(svg.isConnected && svg.querySelector('circle > animate') && svg.animationsPaused?.()===false){
      svg.pauseAnimations();
      paused.add(svg);
    }
  }
  const loaderObserver=new MutationObserver(records=>{
    for(const svg of paused)if(!svg.isConnected){svg.unpauseAnimations();paused.delete(svg);}
    for(const record of records)for(const node of record.addedNodes){
      if(node.nodeType!==1)continue;
      if(node.matches(loaders))pauseLoader(node);
      else if(node.childElementCount)node.querySelectorAll(loaders).forEach(pauseLoader);
    }
  });
  function observeLoaders(){
    loaderObserver.disconnect();
    const quiet=document.documentElement.hasAttribute('data-ks-quiet-menus') && !document.pointerLockElement;
    for(const svg of paused)if(!quiet || !svg.isConnected){
      svg.unpauseAnimations();paused.delete(svg);
    }
    if(!quiet)return;
    for(const root of document.querySelectorAll('#view,.vm--container,.esc-interface')){
      root.querySelectorAll(loaders).forEach(pauseLoader);
      loaderObserver.observe(root,{childList:true,subtree:true});
    }
  }
  new MutationObserver(observeLoaders).observe(document.documentElement,{attributeFilter:['data-ks-quiet-menus']});
  const settingsObserver=new MutationObserver(records=>{
    const markers=settingsContainers+','+panelSelector+',.vm--overlay,dialog,.tab-header,.settings-tabs,[role="tablist"]';
    const relevant=node=>node.nodeType===1 && !node.hasAttribute('data-ks-entry') &&
      (node.matches(markers) || (node.childElementCount && node.querySelector(markers)));
    if(records.some(r=>Array.from(r.addedNodes).some(relevant) ||
      Array.from(r.removedNodes).some(relevant)))observeSettingsRoots();
    else if(records.some(r=>r.target.matches?.(settingsHeader)))refreshSettings();
  });
  function observeSettingsRoots(){
    settingsObserver.disconnect();
    panelVisibility.disconnect();
    observeLoaders();
    if(document.pointerLockElement||document.hidden){setPanelOpen(false);return;}
    settingsObserver.observe(document.body,{childList:true});
    const panels=document.querySelectorAll(panelSelector);
    watchedPanels=Array.from(panels);
    watchedModals=Array.from(document.querySelectorAll(modalSelector));
    const visibilityRoots=new Set();
    for(const panel of [...panels,...watchedModals])for(let el=panel;el&&el!==document.body;el=el.parentElement)
      visibilityRoots.add(el);
    const containers=new Set(document.querySelectorAll(settingsContainers));
    for(const root of new Set([...containers,...panels]))
      settingsObserver.observe(root,{childList:true,subtree:root.matches('.vm--container,.settings-cont,'+settingsRoot)});
    for(const root of visibilityRoots)
      panelVisibility.observe(root,{attributes:true,attributeFilter:['class','hidden','style','open','aria-expanded']});
    updatePanelVisibility();
    refreshSettings();
  }
  window.navigation?.addEventListener('currententrychange',observeSettingsRoots);
  document.addEventListener('pointerlockchange',observeSettingsRoots);
  document.addEventListener('visibilitychange',observeSettingsRoots);
  observeSettingsRoots();
  function bindSlot(bar, source, kind) {
    let b=bar.querySelector('[data-ks-entry="'+kind+'"]');
    if(!b)b=button(kind);
    // Keep Vue's own links in place so remounts and the stock gear remain intact.
    if(source.dataset.ksNativeSlot!==kind)source.dataset.ksNativeSlot=kind;
    if(source.previousElementSibling!==b)source.before(b);
    return b;
  }
  function refresh() {
    const bar=document.querySelector('.settings-and-socicons');
    if(bar){
      const groups=[...bar.querySelectorAll('.soc-group')];
      // Some game builds wrap the entire button in a navigation link.
      const control=el=>el?.closest('a,button') && bar.contains(el.closest('a,button'))?el.closest('a,button'):el;
      const description=el=>[el.textContent,el.getAttribute('href'),el.closest('a')?.getAttribute('href'),
        el.title,el.getAttribute('aria-label'),el.querySelector('use')?.getAttribute('href'),
        el.querySelector('use')?.getAttribute('xlink:href'),el.querySelector('svg')?.getAttribute('class'),
        el.querySelector('img')?.getAttribute('src')].filter(Boolean).join(' ');
      const client=groups.find(el=>/download|client|letölt|gamepad/i.test(description(el)));
      const social=groups.find(el=>el!==client&&/discord|reddit/i.test(description(el))) ||
        (groups.length===2&&client?groups.find(el=>el!==client):null);
      if(client && social && control(client)!==control(social)){
        bindSlot(bar,control(social),'community');bindSlot(bar,control(client),'settings');
      }else{
        for(const node of bar.querySelectorAll('.ks-settings-control,.ks-community-control'))node.remove();
        for(const node of bar.querySelectorAll('[data-ks-native-slot]'))delete node.dataset.ksNativeSlot;
      }
      const lobby=bar.closest('#app > .interface:has(> #left-icons):has(> #lobby-group):has(> #play)');
      const stats=bar.querySelector('.ks-stats-control');
      // Avoid invalidating every link and button in large server lists
      // when a descendant changes elsewhere on the page.
      const gear=bar.querySelector('.settings')?.closest('a,button')||bar.querySelector('.settings');
      if(gear?.parentElement===bar)gear.toggleAttribute('data-ks-gear',true);
      const available=lobby && !/^\/games(?:\/|$)/.test(location.pathname) && window.__KS_KIRKA_STATS__;
      if(available && !stats){
        const entry=button('stats');
        if(gear && bar.contains(gear))gear.before(entry);
        else bar.append(entry);
      }else if(!available)stats?.remove();
    }
    refreshSettings();
    for(const b of document.querySelectorAll('[data-ks-entry]')){
      const label=b.dataset.ksEntry==='community' ? 'Kirka Stats Discord' :
        window.__KS_CLIENT__.translate(b.dataset.ksEntry==='stats'?'Open Kirka Stats':'Open KS Client settings');
      if(b.title!==label){b.title=label;b.setAttribute('aria-label',label);}
      const subtitle=b.querySelector('small');
      const settings=window.__KS_CLIENT__.translate('SETTINGS');
      if(subtitle&&subtitle.textContent!==settings)subtitle.textContent=settings;
    }
  }
  refresh();
  window.__KS_GAME_RUNTIME__?.on('refresh',event=>{
    if(!document.pointerLockElement && !document.hidden){
      // A Vue route can replace a wrapper deeper than the observed containers.
      const panels=document.querySelectorAll(panelSelector);
      if(panels.length!==watchedPanels.length || watchedPanels.some((el,i)=>el!==panels[i]))observeSettingsRoots();
    }
    if(event.detail?.scene!=='match'&&!document.documentElement.hasAttribute('data-ks-ultra-low'))refresh();
  });
  window.addEventListener('ks-language-changed',refresh);
  window.addEventListener('ks-performance-mode',refresh);
})();
