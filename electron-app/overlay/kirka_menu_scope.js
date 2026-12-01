// Follow Vue's same-document routes without patching its router or history.
(() => {
  'use strict';
  if (!['https://kirka.io','https://www.kirka.io'].includes(location.origin)) return;

  const menuRoutes = new Set([
    'store', 'shop', 'crafting', 'servers', 'quests', 'friends', 'inventory',
    'hub', 'today', 'ranked', 'clans', 'market', 'kirkatv', 'kirka-tv', 'live',
    'news', 'terms', 'settings', 'leaderboard'
  ]);
  const root = document.documentElement;
  function refresh() {
    const [,section] = location.pathname.toLowerCase().split('/');
    root.toggleAttribute('data-ks-kirka-menu', menuRoutes.has(section));
  }
  refresh();
  window.navigation?.addEventListener('currententrychange', refresh);
  window.addEventListener('popstate', refresh);
  window.__KS_GAME_RUNTIME__?.on('route', refresh);
})();
