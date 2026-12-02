// One short, quiet mechanical click across native controls and client menus.
(() => {
  'use strict';
  if (!['https://kirka.io','https://www.kirka.io'].includes(location.origin)) return;

  const controlSelector = 'button,a[href],summary,[role="button"],[role="tab"],[role="option"],' +
    '.button,.btn,.tab,.icon-btn,.select-region,.select-mod,.invite-btn,.menu-item,.nav-item, ' +
    '.settings,.soc-group,.custom-modes-btn,.mod-button,.map-button,.spectate-btn,.btn-invite,.friend-invite-btn,label.ks-btn,input[type="checkbox"],input[type="button"],input[type="submit"]';
  const nativeDialog = '.settings-holder,#join-modal-modal,.create-modal,.create-room,.create-game,' +
    '.invite-modal,.party-modal,.play-settings-modal,.user-experiments-modal,.custom-modes-modal,.vm--modal,#view,.pause-menu,.esc-menu,.weapon-select,.weapon-selection';
  const clientControls = '#ks-public-shortcuts,#ks-public-card-actions,.ks-lobby-control,.ks-settings-entry';
  const enabled=()=>!document.documentElement.hasAttribute('data-ks-button-sounds-off');
  let audio, click, hovered, resuming;

  function play(control) {
    if (!enabled()) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'running') {
        if (!click) {
          click=audio.createBuffer(1,Math.round(audio.sampleRate*.017),audio.sampleRate);
          const samples=click.getChannelData(0);
          const smoothing=1-Math.exp(-2*Math.PI*1700/audio.sampleRate);
          let noise=0, seed=5489;
          for (let i=0; i<samples.length; i++) {
            // A filtered noise transient gives the switch click no pitched tail.
            seed=(Math.imul(seed,1664525)+1013904223)>>>0;
            noise+=smoothing*((seed/2147483648-1)-noise);
            const t=i/audio.sampleRate;
            const attack=Math.min(1,t/.0007);
            samples[i]=.07*noise*attack*Math.exp(-t/.003)*(1-i/samples.length);
          }
        }
        const source=audio.createBufferSource();
        source.buffer=click;
        source.connect(audio.destination);
        source.start();
      } else if (!resuming && audio.state === 'suspended') {
        resuming=audio.resume().then(()=>{
          if (hovered === control && control.isConnected && !document.hidden &&
              !document.pointerLockElement && audio.state === 'running') play(control);
        }).catch(()=>{}).finally(()=>{resuming=null;});
      }
    } catch { /* Continue without sound if the audio output is unavailable. */ }
  }

  function enter(event) {
    if (!enabled() || event.pointerType === 'touch' || document.hidden || document.pointerLockElement) return;
    const root=event.currentTarget;
    const control=event.target.closest?.(controlSelector);
    if (!control || control === hovered || control.contains(event.relatedTarget) ||
        control.closest(':disabled,[aria-disabled="true"],[inert]')) return;
    if (root === document && !control.closest(nativeDialog + ',' + clientControls)) {
      if (!control.closest('#app') || /^\/games(?:\/|$)/.test(location.pathname) ||
          control.closest('.game-interface,.desktop-game-interface')) return;
    }
    hovered=control;
    play(control);
  }

  function leave(event) {
    if (hovered?.contains(event.target) && !hovered.contains(event.relatedTarget)) hovered=null;
  }

  function unlockAudio(event) {
    if (event.isTrusted && enabled() && !document.pointerLockElement && audio?.state === 'suspended')
      audio.resume().catch(()=>{});
  }
  document.addEventListener('pointerdown',unlockAudio,{capture:true,passive:true});
  document.addEventListener('keydown',unlockAudio,{capture:true,passive:true});

  for (const root of [document,document.getElementById('ks-client-root')?.shadowRoot,
    document.getElementById('ks-public-stats')?.shadowRoot]) {
    root?.addEventListener('pointerover',enter,{passive:true});
    root?.addEventListener('pointerout',leave,{passive:true});
  }
})();
