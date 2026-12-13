"""Exercise real focus, button hit testing and transient menu state in Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright

scripts = Path(__file__).resolve().parents[1] / 'electron-app' / 'overlay'
with sync_playwright() as pw, pw.chromium.launch() as browser:
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.set_default_timeout(3000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://kirka.io/**', lambda route: route.fulfill(
        content_type='text/html', body='<main id="app"><canvas id="game"></canvas><dialog id="native"><button>Back</button></dialog></main>'))
    page.goto('https://kirka.io/')
    page.evaluate("""() => {
        window.__KS_NATIVE__={post:()=>{}};
        window.__KS_PUBLIC_STATS__={get:async()=>({data:null})};
        window.__KS_FRAME_CLOCK__={wake:async()=>true};
        window.locked=null;
        Object.defineProperty(document,'pointerLockElement',{get:()=>window.locked});
        window.lock=element=>{
          window.locked=element;
          document.dispatchEvent(new Event('pointerlockchange'));
        };
        document.exitPointerLock=()=>lock(null);
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify({
          lobbyCap:30,settingsCap:20,limitLobbyFPS:true,limitSettingsFPS:true,limitUnfocusedFPS:false
        }));
    }""")
    for name in ['frame_pacer', 'game_runtime', 'overlay', 'kirka_stats', 'lobby_controls']:
        page.add_script_tag(path=scripts / (name + '.js'))
    page.evaluate("""() => {
      window.client=__KS_CLIENT__;window.pacer=__KS_FRAME_PACER__;
      const active={gpu:'enabled',angle:'default',uncapFps:true};
      client.setBrowserConfig(active,active,false,'');
    }""")
    visible = lambda: page.locator('#ks-close').is_visible()
    limit = lambda: page.evaluate('pacer.getStats().effectiveLimit')
    assert limit() == 30
    page.evaluate('__KS_KIRKA_STATS__.open()')
    assert limit() == 20
    page.evaluate('client.open()')
    assert not page.evaluate('__KS_KIRKA_STATS__.isOpen()')
    page.locator('#ks-menu-search').focus()
    page.keyboard.press('F1')
    assert not visible() and limit() == 30
    page.add_style_tag(content='.animate-cont{transition:opacity 300ms linear}')
    page.add_style_tag(content='.endurance-progress{transition:width 600ms linear}')
    page.add_style_tag(path=scripts / 'lobby_theme.css')
    page.evaluate("""() => {
      document.querySelector('#app').insertAdjacentHTML('beforeend',
        '<div class="game-interface"><div class="animate-cont"></div>' +
        '<div class="desktop-game-interface"><div class="cont-endurance">' +
        '<div class="endurance-progress"></div></div></div></div>');
    }""")
    duration = lambda: page.locator('.animate-cont').evaluate('el=>getComputedStyle(el).transitionDuration')
    for route in ['/', '/games/test']:
        page.evaluate('p=>history.pushState({}, "", p)', route)
        page.evaluate('native.showModal()')
        page.evaluate('client.open()')
        page.locator('[data-group="Graphics"]').click()
        page.locator('#ks-close').click()
        assert page.evaluate('native.open') and not visible()
        page.evaluate('native.close()')
        for key in ['Escape', 'F1', 'ShiftRight'] * 4:
            page.evaluate('client.open()')
            assert visible() and limit() == 20
            page.evaluate('lock(game)')
            assert not page.evaluate('!!document.pointerLockElement')
            if route.startswith('/games/'):
                assert duration() == '0s'
            page.locator('#ks-menu-search').focus()
            page.keyboard.press(key)
            assert not visible()
            assert duration() == '0.3s'
        page.evaluate('client.open()')
        page.locator('#ks-panel .ks-select-trigger').first.click()
        page.keyboard.press('F1')
        assert not visible() and not page.locator('.ks-select-popup').count()
        page.evaluate('client.open()')
        page.locator('#ks-reset-main').click()
        page.keyboard.press('Escape')
        assert visible() and not page.locator('#ks-reset-dialog').is_visible()
        page.locator('#ks-cancel').click()
    page.evaluate("""() => {
      window.__KS_GAME_EXTRAS__={refresh(){throw Error('test restore failure')}};
      client.open();
    }""")
    page.keyboard.press('Escape')
    assert not visible()
    result = page.evaluate("""async () => {
      window.__KS_GAME_EXTRAS__=null;
      pacer.setLimit(280); lock(game);
      const el=document.querySelector('.animate-cont');
      let done=false, ended=0, paused=false, frames=0;
      el.addEventListener('transitionend',()=>ended++);
      const opacity=getComputedStyle(el).opacity;
      el.style.opacity='0.2';
      function frame(){
        frames++;
        if(el.getAnimations().some(a=>a.playState==='paused'))paused=true;
        if(!done)requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      await new Promise(resolve=>setTimeout(resolve,560));
      done=true;
      const final=getComputedStyle(el).opacity;
      el.style.opacity='1';
      await new Promise(resolve=>setTimeout(resolve,90));
      lock(null);
      await new Promise(resolve=>setTimeout(resolve,480));
      return {ended,paused,frames,final,restored:getComputedStyle(el).opacity};
    }""")
    assert result['paused'] and result['frames'] > 2 and result['ended'] == 2, result
    assert result['final'] == '0.2' and result['restored'] == '1', result
    page.add_style_tag(content='@keyframes enterResult{from{opacity:0}to{opacity:1}} .death-cont{animation:enterResult 400ms linear forwards}')
    result = page.evaluate("""async () => {
      lock(game);
      const el=document.createElement('div');
      let endCount=0, sampled=false, running=true;
      el.className='death-cont';
      el.addEventListener('animationend',()=>endCount++);
      document.querySelector('.game-interface').appendChild(el);
      requestAnimationFrame(function tick() {
        sampled ||= el.getAnimations().some(a=>a.playState==='paused');
        if(running)requestAnimationFrame(tick);
      });
      await new Promise(resolve=>setTimeout(resolve,700));
      running=false;
      lock(null);
      return [sampled,endCount,getComputedStyle(el).opacity];
    }""")
    assert result == [True, 1, '1'], result
    result = page.evaluate("""async () => {
      pacer.setLimit(60); lock(game);
      const el=document.createElement('span');
      document.querySelector('#ks-client-root').shadowRoot.appendChild(el);
      const create=()=>el.animate([{opacity:1,transform:'scale(.6)'},
        {opacity:0,transform:'translateY(-45%) scale(1.7)'}],{duration:480,easing:'ease-out'});
      const symbol=create();
      let ended=0;
      symbol.onfinish=()=>ended++;
      pacer.paceOverlayAnimation(symbol);
      const sampled=symbol.playState==='paused';
      requestAnimationFrame(function tick() {
        if(!ended)requestAnimationFrame(tick);
      });
      await new Promise(resolve=>setTimeout(resolve,720));
      const interrupt=create();
      pacer.paceOverlayAnimation(interrupt);
      pacer.setLimit(0);
      const normal=create();
      pacer.paceOverlayAnimation(normal);
      const result=[sampled,ended,interrupt.playState,normal.playState];
      interrupt.cancel();normal.cancel();el.remove();lock(null);
      return result;
    }""")
    assert result == [True, 1, 'running', 'running'], result
    assert page.evaluate("""() => {
      const count=()=>document.querySelectorAll('body > [data-ks-input-tick]').length;
      const duration=()=>getComputedStyle(document.querySelector('.endurance-progress')).transitionDuration;
      pacer.setLimit(280); lock(game);
      if(count()!==1 || duration()!=='0s')return false;
      const layer=document.querySelector('[data-ks-input-tick]');
      if(layer.getAnimations().length || layer.style.transform)return false;
      document.dispatchEvent(new MouseEvent('mousemove'));
      if(!layer.style.transform || layer.getBoundingClientRect().right>0)return false;
      for (let i=0;i<20;i++) {
        pacer.setMenuLimited(true,20);
        if(count())return false;
        pacer.setMenuLimited(false);
        if(count()!==1)return false;
      }
      pacer.setLimit(0);if(count() || duration()!=='0.6s')return false;
      // A software WebGL context needs the same passive input updates under
      // a cap. No persistent animation or ticks in menus or unlimited mode.
      const softwareGL={canvas:game,fenceSync(){},clientWaitSync(){}};
      pacer.trackGameContext(softwareGL);
      for(const cap of [60,180,280,360,600]){
        pacer.setLimit(cap);
        const tick=document.querySelector('[data-ks-input-tick]');
        if(count()!==1 || tick.getAnimations().length)return false;
        const previous=tick.style.transform;
        document.dispatchEvent(new MouseEvent('mousemove'));
        if(tick.style.transform===previous)return false;
        pacer.setDisplaySync(true);
        if(count())return false;
        pacer.setDisplaySync(false);
        pacer.setMenuLimited(true,20);
        if(count())return false;
        pacer.setMenuLimited(false);
        if(count()!==1)return false;
        pacer.setLimit(0);
        if(count())return false;
      }
      pacer.setLimit(280);
      lock(null);
      pacer.trackGameContext(null);
      return !count();
    }""")
    page.route('https://www.youtube.com/**', lambda route: route.fulfill(content_type='text/html', body='fixture'))
    page.add_script_tag(path=scripts / 'kirka_menu_scope.js')
    page.evaluate("""() => {
      history.pushState({}, '', '/hub/live');
      window.dispatchEvent(new Event('popstate'));
      app.insertAdjacentHTML('beforeend', '<div class="card"><div class="img-cont">' +
        '<iframe id="near" class="image" src="https://www.youtube.com/embed/near"></iframe>' +
        '<iframe id="far" class="image" style="position:absolute;top:2000px" src="https://www.youtube.com/embed/far"></iframe>' +
        '<iframe id="changed" class="image" style="position:absolute;top:2400px" src="https://www.youtube.com/embed/old"></iframe>' +
        '</div></div>');
    }""")
    assert page.evaluate("near.src.endsWith('/near') && !far.hasAttribute('src') && !changed.hasAttribute('src')")
    page.evaluate("""() => {
      changed.src='about:blank';
      far.style.top=changed.style.top='80px';
    }""")
    page.wait_for_function("far.src.endsWith('/far')")
    assert page.evaluate("changed.src==='about:blank'")
    assert not errors, errors
    print('PASS: KS/Stats focus, overlay recovery, menu caps and compositor lifecycle')
