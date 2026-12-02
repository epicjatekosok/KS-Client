// One quiet hover cue across native controls and the client's shadow-root menus.
(() => {
  'use strict';
  if (!['https://kirka.io','https://www.kirka.io'].includes(location.origin)) return;

  const controlSelector = 'button,a[href],summary,[role="button"],[role="tab"],[role="option"],' +
    '.button,.btn,.tab,.icon-btn,.select-region,.select-mod,.invite-btn,.menu-item,.nav-item, ' +
    '.settings,.soc-group,.custom-modes-btn,input[type="button"],input[type="submit"]';
  const nativeDialog = '.settings-holder,#join-modal-modal,.create-modal,.create-room,.create-game,' +
    '.invite-modal,.party-modal,.play-settings-modal,.user-experiments-modal,.custom-modes-modal';
  const clientControls = '#ks-public-shortcuts,#ks-public-card-actions,.ks-lobby-control,.ks-settings-entry';
  let audio, tone, hovered, resuming;

  function play(control) {
    try {
      audio ??= new AudioContext();
      if (audio.state === 'running') {
        if (!tone) {
          tone = audio.createBuffer(1,Math.round(audio.sampleRate * .046),audio.sampleRate);
          const samples = tone.getChannelData(0);
          for (let i=0; i<samples.length; i++) {
            const progress=i/samples.length;
            samples[i]=.075 * Math.sin(2*Math.PI*progress*(26-4*progress)) *
              Math.sin(Math.PI*progress) ** 2;
          }
        }
        const source = audio.createBufferSource();
        source.buffer=tone;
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
    if (event.pointerType === 'touch' || document.hidden || document.pointerLockElement) return;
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

  for (const root of [document,document.getElementById('ks-client-root')?.shadowRoot,
    document.getElementById('ks-public-stats')?.shadowRoot]) {
    root?.addEventListener('pointerover',enter,{passive:true});
    root?.addEventListener('pointerout',leave,{passive:true});
  }
})();
