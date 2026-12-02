// Mount KS controls in Kirka's native lobby and settings navigation.
(() => {
  'use strict';
  if (!['https://kirka.io','https://www.kirka.io'].includes(location.origin) ||
      !window.__KS_CLIENT__ || document.getElementById('ks-lobby-controls-style')) return;
  const style = document.createElement('style');
  style.id = 'ks-lobby-controls-style';
  style.textContent = `
    .settings-and-socicons [data-ks-native-slot] {display:none!important}
    .settings-and-socicons .ks-lobby-control,.settings-holder .ks-settings-entry {
      font:760 calc(16px * var(--ks-visual-scale,1))/1.1 var(--ks-visual-font,'Segoe UI',Arial,sans-serif);cursor:pointer;color:var(--ks-visual-text,#f8f8fb);
      background:var(--ks-visual-control,#26272d);border:1px solid var(--ks-visual-border,#ff9a3266);border-radius:var(--ks-visual-radius,11px);display:inline-flex;
      justify-content:center;align-items:center;gap:10px;padding:8px 13px;min-width:0;
      box-shadow:inset 0 1px #ffffff16,0 5px 16px #0005;
    }
    .settings-and-socicons .ks-lobby-control {align-self:stretch}
    .settings-and-socicons .ks-settings-control {flex:1 1 auto;color:var(--ks-visual-accent-contrast,#15100b);
      background:var(--ks-visual-accent,#ff9600);border-color:var(--ks-visual-accent,#ffbc26);
      box-shadow:inset 0 1px #fff6,0 5px 17px color-mix(in srgb,var(--ks-visual-accent,#ff8f00) 23%,transparent)}
    .settings-and-socicons .ks-community-control {flex:0 0 73px;color:var(--ks-visual-text,#fff4de)}
    .ks-settings-control .ks-control-label {font-size:calc(15px * var(--ks-visual-scale,1));line-height:1.04;text-align:left;white-space:nowrap}
    .ks-settings-control .ks-control-label small {display:block;font-size:.74em;font-weight:600}
    .ks-lobby-control svg {width:26px;height:26px;flex:none}
    .settings-holder .ks-settings-entry {align-self:stretch;font-size:1rem;padding:0 .6rem;white-space:nowrap}
    .ks-lobby-control:hover,.ks-settings-entry:hover {filter:brightness(1.22)}
    .ks-lobby-control:focus-visible,.ks-settings-entry:focus-visible {outline:3px solid var(--ks-visual-accent,#ffbf54);outline-offset:-3px}
  `;
  document.head.append(style);
  // Discord's brand mark, distributed by Simple Icons.
  const icons = {
    settings:'<path d="M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2"/><circle cx="13" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
    community:'<path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/>'
  };
  function button(kind, tab=false) {
    const b=document.createElement('button');
    b.type='button';
    b.className=tab?'ks-settings-entry':'ks-lobby-control ks-'+kind+'-control';
    b.dataset.ksEntry=tab?'tab':kind;
    if(!tab)b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" data-ks-icon="'+(kind==='community'?'discord':'settings')+'" '+(kind==='community'?'fill="currentColor"':'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"')+'>'+icons[kind]+'</svg>';
    if(tab)b.append('KS Client');
    else if(kind==='settings'){
      const label=document.createElement('span');
      label.className='ks-control-label';
      label.append('KS CLIENT');
      const subtitle=document.createElement('small');
      label.append(subtitle);
      b.append(label);
    }
    b.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();
      if(kind==='community')window.__KS_CLIENT__.openCommunity();
      else window.__KS_CLIENT__.open();
    });
    return b;
  }
  function bindSlot(bar, source, kind) {
    let b=bar.querySelector('[data-ks-entry="'+kind+'"]');
    if(!b)b=button(kind);
    // Keep Vue's own links in place so remounts and the stock gear remain intact.
    source.dataset.ksNativeSlot=kind;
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
        for(const node of bar.querySelectorAll('.ks-lobby-control'))node.remove();
        for(const node of bar.querySelectorAll('[data-ks-native-slot]'))delete node.dataset.ksNativeSlot;
      }
    }
    const header=document.querySelector('.settings-holder .tab-header,.settings-holder [role="tablist"]');
    if(header&&!header.querySelector('[data-ks-entry="tab"]'))header.append(button('settings',true));
    for(const b of document.querySelectorAll('[data-ks-entry]')){
      const label=b.dataset.ksEntry==='community' ? 'Kirka Stats Discord' :
        window.__KS_CLIENT__.translate('Open KS Client settings');
      if(b.title!==label){b.title=label;b.setAttribute('aria-label',label);}
      const subtitle=b.querySelector('small');
      const settings=window.__KS_CLIENT__.translate('SETTINGS');
      if(subtitle&&subtitle.textContent!==settings)subtitle.textContent=settings;
    }
  }
  refresh();
  window.__KS_GAME_RUNTIME__?.on('refresh',event=>{if(event.detail?.scene!=='match')refresh();});
  window.addEventListener('ks-language-changed',refresh);
})();
