(function installLobbyLayout(stylesheet, brandLogo) {
  'use strict';
  if (!['https://kirka.io', 'https://www.kirka.io'].includes(location.origin) ||
      !window.__KS_CLIENT__ || document.getElementById('ks-lobby-layout-style')) return;

  const style = document.createElement('style');
  style.id = 'ks-lobby-layout-style';
  style.textContent = stylesheet;
  document.head.append(style);

  const brand = document.createElement('div');
  brand.className = 'ks-lobby-brand';
  const logo = new Image();
  logo.src = brandLogo;
  logo.alt = '';
  const identity = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = 'KS Client';
  const caption = document.createElement('span');
  caption.textContent = window.__KS_CLIENT__.translate('Enhanced Kirka.io experience');
  identity.append(name, caption);
  const partner = document.createElement('span');
  partner.className = 'ks-lobby-partner';
  partner.textContent = 'Kirka.io';
  brand.append(logo, identity, partner);

  const interactive = '#left-icons .icon-btn, #settings-and-socicons > .card-cont, #play .select-region, #play .select-mod, .quests .tab';
  const labelled = [
    ['#settings-and-socicons > .settings', 'Kirka.io Settings'],
    ['#settings-and-socicons > .soc-group:has(.svg-icon--__reddit__)', 'Kirka.io Reddit']
  ];

  let lobby = null;
  let observedApp = null;
  let observedLobby = null;
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; refresh(); });
  }
  const appObserver = new MutationObserver(schedule);
  const lobbyObserver = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node instanceof Element))) schedule();
  });

  function refresh() {
    const app = document.getElementById('app');
    if (app !== observedApp) {
      appObserver.disconnect();
      if (app) appObserver.observe(app, {childList:true});
      observedApp = app;
    }

    const onHub = (location.pathname === '/' || location.pathname === '/hub') && !document.pointerLockElement;
    const candidate = onHub && window.__KS_GAME_RUNTIME__?.scene !== 'match'
      ? app?.querySelector(':scope > .interface:has(> #left-icons):has(> #play):has(> #lobby-group):has(> #right-interface)') : null;
    // Component changes within the lobby can add quest tabs and profile cards.
    // Watching the active lobby only avoids processing the match HUD.
    if (candidate !== observedLobby) {
      lobbyObserver.disconnect();
      if (candidate) lobbyObserver.observe(candidate, {childList:true, subtree:true});
      observedLobby = candidate;
    }
    if (candidate !== lobby) {
      lobby?.removeEventListener('keydown', onKey);
      lobby?.classList.remove('ks-lobby-layout');
      brand.remove();
      lobby = candidate;
      if (lobby) {
        lobby.prepend(brand);
        lobby.classList.add('ks-lobby-layout');
        lobby.addEventListener('keydown', onKey);
      }
    }
    if (!lobby) return;

    for (const control of lobby.querySelectorAll(interactive)) {
      if (control.matches('a,button,input,[tabindex]')) continue;
      control.tabIndex = 0;
      if (!control.hasAttribute('role')) control.setAttribute('role','button');
    }
    for (const [selector, label] of labelled) {
      const control = lobby.querySelector(selector);
      if (control && !control.hasAttribute('aria-label'))
        control.setAttribute('aria-label', window.__KS_CLIENT__.translate(label));
    }
  }

  function onKey(event) {
    if (!lobby?.contains(event.target) || !event.target.matches(interactive) ||
        event.target.matches('a,button,input,[aria-disabled="true"]') ||
        event.defaultPrevented || event.repeat || !['Enter',' '].includes(event.key)) return;
    event.preventDefault();
    event.target.click();
  }

  refresh();
  window.__KS_GAME_RUNTIME__?.on('refresh', refresh);
  window.addEventListener('popstate', refresh);
  window.addEventListener('ks-language-changed', () => {
    caption.textContent = window.__KS_CLIENT__.translate('Enhanced Kirka.io experience');
  });
  document.addEventListener('pointerlockchange', refresh);
})
