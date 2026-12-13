"""Real Chromium WebGL work and menu transitions on an offline fixture."""
from pathlib import Path
from playwright.sync_api import sync_playwright

scripts = Path(__file__).resolve().parents[1] / 'electron-app' / 'overlay'
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox', '--enable-unsafe-swiftshader'])
    page = browser.new_page(device_scale_factor=1.5)
    page.route('https://kirka.io/**', lambda route: route.fulfill(
        content_type='text/html', body='<div class="interface">Lobby</div><div class="crosshair-cont"><i class="crosshair-dot">+</i></div><canvas id="game" width="32" height="32"></canvas>'))
    page.goto('https://kirka.io/')
    page.evaluate("""() => {
      localStorage.setItem('ksclient.settings.alpha',JSON.stringify({fpsLimit:180,showFPS:true,crosshairEnabled:true,lobbyCap:60,limitLobbyFPS:false,settingsCap:30,performancePreset:'Automatic',buttonSounds:true}));
      window.__KS_NATIVE__={post:()=>{}};
    }""")
    for filename in ['frame_pacer.js', 'game_runtime.js', 'overlay.js', 'lobby_controls.js']:
        page.add_script_tag(content=(scripts / filename).read_text())
    page.evaluate("""() => {
      const gl=document.querySelector('canvas#game').getContext('webgl');
      if(!gl)throw Error('Fixture needs WebGL');
      window.draws=0;
      function gameFrame(){
        gl.clearColor((draws%2),0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);draws++;
        window.gameRequest=requestAnimationFrame(gameFrame);
      }
      window.gameRequest=requestAnimationFrame(gameFrame);
    }""")
    def sample():
        return page.evaluate("""async () => {
          const start=performance.now(), before=draws;
          await new Promise(resolve=>setTimeout(resolve,1500));
          return (draws-before)*1000/(performance.now()-start);
        }""")
    # The OS and CI load can reduce throughput. Check real application work and the ceiling.
    cross=page.locator('#ks-crosshair')
    assert not cross.is_visible()
    assert page.locator(".crosshair-dot").is_visible()
    assert page.evaluate('window.__KS_FRAME_PACER__.getStats().effectiveLimit') == 30
    assert page.evaluate("!Object.hasOwn(JSON.parse(localStorage.getItem('ksclient.settings.alpha')), 'buttonSounds')")
    lobby = sample()
    assert 0 < lobby <= 32, lobby
    page.evaluate("""() => {
      const prefs={gpu:'enabled',angle:'default',uncapFps:true};
      window.__KS_CLIENT__.setBrowserConfig(prefs,prefs,true,'');
    }""")
    assert page.evaluate('window.__KS_FRAME_PACER__.getStats().effectiveLimit') == 30
    page.locator('.interface').click()
    assert page.evaluate('window.__KS_FRAME_PACER__.getStats().effectiveLimit') == 30
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('.ks-tab[data-group="Diagnostics / Info"]').click()
    page.locator('.ks-subtab[data-tab="Frame Stability"]').click()
    assert page.evaluate('window.__KS_FRAME_PACER__.getStats().effectiveLimit') == 20
    menu = sample()
    assert 0 < menu <= 22, menu
    page.locator('.ks-tab[data-group="UI"]').click()
    page.locator('.ks-subtab[data-tab="Crosshair"]').click()
    options=page.locator('[data-reticle-field="shape"]')
    assert options.count()==35
    assert all(not text.strip() for text in options.all_text_contents())
    assert len(set(options.locator('svg').evaluate_all('els => els.map(el => el.innerHTML)')))==35
    assert options.locator('svg').first.evaluate('el=>el.getBoundingClientRect().width')>=44
    assert options.locator('svg').first.evaluate('el=>Math.max(el.getBBox().width,el.getBBox().height)')>=60
    chosen=options.filter(has=page.locator('svg')).and_(page.get_by_role('button',name='Tactical double ring'))
    chosen.click()
    assert chosen.get_attribute('aria-pressed')=='true'
    page.locator('input[data-setting="centerDot"]').check()
    centers=page.locator('[data-reticle-field="centerDotShape"]')
    assert centers.count()==15 and centers.locator('svg').count()==15
    heart=page.get_by_role('button',name='Heart',exact=True)
    heart.click()
    assert heart.get_attribute('aria-pressed')=='true'
    assert page.locator('#ks-preview-svg path[d^="M0 .97"]').count()==1
    page.evaluate("""() => {
      window.__KS_CLIENT__.close();
      // Vue may leave lobby markup visible for its outgoing transition.
      history.pushState({},'', '/games/test');
    }""")
    assert page.evaluate('window.__KS_FRAME_PACER__.getStats().effectiveLimit') == 180
    page.evaluate("""() => {
      document.querySelector('.interface').className='desktop-game-interface';
      window.__KS_GAME_RUNTIME__.refresh();
    }""")
    assert page.evaluate('window.__KS_FRAME_PACER__.getStats().effectiveLimit') == 180
    assert page.evaluate('window.__KS_FRAME_PACER__.getStats().nativeWakes') > 0
    page.evaluate("""() => {
      const esc=document.createElement('section');
      esc.className='esc-interface';
      esc.innerHTML='<div class="settings-holder">Settings</div>';
      document.body.append(esc);
    }""")
    cap='window.__KS_FRAME_PACER__.getStats().effectiveLimit'
    page.wait_for_function(cap+'===20')
    native_menu=sample()
    assert 0 < native_menu <= 22, native_menu
    page.evaluate("document.querySelector('.esc-interface').hidden=true")
    page.wait_for_function(cap+'===180')
    page.evaluate("document.querySelector('.esc-interface').hidden=false")
    page.wait_for_function(cap+'===20')
    page.evaluate("document.querySelector('.esc-interface').remove()")
    page.wait_for_function(cap+'===180')
    print(f'Observed game draws/s: lobby {lobby:.1f}, KS Settings {menu:.1f}, native settings {native_menu:.1f}')
    assert cross.is_visible()
    assert not page.locator(".crosshair-dot").is_visible()
    assert cross.locator('svg path').count()==8
    assert cross.locator('svg path[d^="M0 .97"]').count()==1
    page.evaluate("document.querySelector('canvas').style.cssText='position:fixed;left:43.5px;top:19px;width:407px;height:221px'")
    def centered():
        page.wait_for_function('''() => {
          const a=document.querySelector('canvas').getBoundingClientRect();
          const b=document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-crosshair svg').getBoundingClientRect();
          return Math.abs(a.left+a.width/2-b.left-b.width/2)<.05 && Math.abs(a.top+a.height/2-b.top-b.height/2)<.05;
        }''')
    centered()
    page.evaluate("window.__KS_OUTPUT_PIXEL_RATIO__=.72;document.querySelector('canvas').style.width='406px'")
    centered()
    page.evaluate("history.pushState({},'', '/');document.querySelector('.desktop-game-interface').className='interface';window.__KS_GAME_RUNTIME__.refresh()")
    assert not cross.is_visible()
    assert page.locator(".crosshair-dot").is_visible()
    print('PASS: WebGL menu draw limits, match restoration and centered reticle previews')
    # Exercise the actual order used in Electron. The old lobby stays mounted
    # beneath the Hub. Its preview and the podium have distinct animation loops.
    page.goto('https://kirka.io/')
    page.evaluate("""() => {
      localStorage.setItem('ksclient.settings.alpha', JSON.stringify({
        fpsLimit:0, lobbyCap:45, settingsCap:20, backgroundCap:60
      }));
      window.__KS_NATIVE__={post:()=>{}};
      window.__KS_RUNTIME__={engine:'Electron'};
      document.body.innerHTML='<div id="app"></div>';
    }""")
    for name in ['frame_pacer','integration_bootstrap','game_runtime','overlay','kirka_menu_scope','lobby_controls']:
        page.add_script_tag(path=scripts/(name+'.js'))
        assert page.evaluate(cap)==45, name
    page.add_style_tag(path=scripts/'lobby_theme.css')
    page.evaluate("""() => {
      const prefs={gpu:'enabled',angle:'default',uncapFps:true};
      __KS_CLIENT__.setBrowserConfig(prefs,prefs,true,'');
      history.pushState({},'', '/hub/leaderboard');
      document.querySelector('#app').innerHTML=`
        <div class="interface"><div id="left-icons"></div><div id="play"></div>
          <div id="lobby-group"><canvas id="players-lobby"></canvas></div></div>
        <div id="view"><div class="leaderboard-cont"><div class="bg-light"></div>
          <canvas class="leaders-canvas"></canvas></div></div>`;
      window.counts=[0,0,0];window.handles=[];
      function start(index,canvas){
        const gl=canvas?.getContext('webgl');
        if(canvas && !gl)throw Error('Missing fixture context');
        function frame(){
          counts[index]++;
          if(gl)gl.clear(gl.COLOR_BUFFER_BIT);
          handles[index]=requestAnimationFrame(frame);
        }
        handles[index]=requestAnimationFrame(frame);
      }
      start(0,document.querySelector('#players-lobby'));
      start(1,document.querySelector('.leaders-canvas'));
      start(2,null);
    }""")
    assert page.evaluate(cap)==45
    assert page.evaluate("document.documentElement.hasAttribute('data-ks-lobby-ready')")
    page.wait_for_function('counts[2]>=12')
    assert page.evaluate('counts[0]<counts[1] && counts[1]===counts[2]'),page.evaluate('counts')
    page.evaluate("""() => {
      document.querySelector('.interface').insertAdjacentHTML('beforeend',
        '<div class="vm--container"><div class="vm--overlay" data-modal="mode-selection" aria-expanded="true"></div></div>');
    }""")
    assert page.evaluate(cap)==20
    page.evaluate('window.startCounts=counts.slice()')
    page.wait_for_function('counts[2]-startCounts[2]>=10')
    assert page.evaluate('counts[1]-startCounts[1]<counts[2]-startCounts[2]')
    page.evaluate("""() => {
      cancelAnimationFrame(handles[0]);
      window.cancelled=counts[0];
      document.querySelector('.vm--container').remove();
      history.pushState({},'', '/');
    }""")
    assert page.evaluate(cap)==45
    page.wait_for_function('counts[1]>startCounts[1]+10')
    assert page.evaluate('counts[0]===cancelled')
    page.add_style_tag(content='.tab, .hp-progress {transition:all 300ms}')
    page.evaluate("""() => {
      const fixture=document.createElement('div');fixture.id='fixture';
      fixture.innerHTML='<button class="tab">Today</button><div class="loader-container">'+
        '<svg id="L4"><circle r="4"><animate attributeName="opacity" values="0;1;0" dur="1s" repeatCount="indefinite"/></circle></svg></div>';
      document.querySelector('#view').append(fixture);
    }""")
    page.wait_for_function("document.getElementById('L4').animationsPaused()", timeout=2000)
    assert page.locator('#view .tab').first.evaluate('el=>getComputedStyle(el).transitionDuration')=='0s'
    page.evaluate("document.documentElement.removeAttribute('data-ks-quiet-menus')")
    assert not page.evaluate("document.getElementById('L4').animationsPaused()")
    page.evaluate("document.getElementById('fixture').remove()")
    page.evaluate('__KS_CLIENT__.open()')
    assert page.evaluate(cap)==20
    assert page.locator('#ks-panel').evaluate("el=>getComputedStyle(el).animationName")=='none'
    page.evaluate('__KS_CLIENT__.close()')
    page.evaluate("history.pushState({},'', '/settings')")
    assert page.evaluate(cap)==20
    page.evaluate("history.pushState({},'', '/games/demo')")
    assert page.evaluate(cap)==0
    page.evaluate('__KS_CLIENT__.open()')
    page.locator('.ks-tab[data-group="Controls"]').click()
    mode=page.locator('select[data-setting="lookInputMode"]')
    assert mode.locator('option[value="raw4k"]').count()==0
    mode.evaluate("el=>{el.value='raw';el.dispatchEvent(new Event('change',{bubbles:true}))}")
    page.locator('#ks-apply').click()
    assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).lookInputMode")=='raw'
    assert page.evaluate(cap)==0
    # A mounted podium preview must not switch to unlimited rendering
    # behind a locked match. Its original callback resumes on unlock.
    page.evaluate("""()=>{
      Object.defineProperty(document,'pointerLockElement',{value:{id:'game'},configurable:true});
      document.dispatchEvent(new Event('pointerlockchange'));
      window.startCounts=counts.slice();
    }""")
    page.wait_for_function('counts[2]-startCounts[2]>=12')
    assert page.evaluate('counts[1]-startCounts[1]<counts[2]-startCounts[2] && counts[0]===cancelled')
    assert page.evaluate(cap)==0
    page.evaluate("""()=>{
      delete document.pointerLockElement;
      document.dispatchEvent(new Event('pointerlockchange'));
      window.startCounts=counts.slice();
    }""")
    page.wait_for_function('counts[1]-startCounts[1]>=6')
    assert page.evaluate('counts[1]-startCounts[1]===counts[2]-startCounts[2]')
    # Only game HUD rotations are paced. Retain the first and final angles,
    # even when the last input precedes unlock, and release replaced nodes.
    assert page.evaluate("""async ()=>{
      const root=document.createElement('div');
      root.className='damage-indicator-container';
      root.innerHTML='<svg class="damage-svg" viewBox="0 0 200 200"><g class="damage-group"/><g/></svg>';
      document.body.append(root);
      const svg=root.firstChild,other=svg.lastChild,group=svg.firstChild;
      const lock=value=>{
        Object.defineProperty(document,'pointerLockElement',{value,configurable:true});
        document.dispatchEvent(new Event('pointerlockchange'));
      };
      lock({id:'game'});
      const native=Element.prototype.setAttribute;
      if(other.setAttribute!==native || group.setAttribute===native)return false;
      const records=new MutationObserver(()=>{});
      records.observe(group,{attributeFilter:['transform']});
      const rotate=n=>group.setAttribute('transform','rotate('+n+' 100 100)');
      rotate(0);
      if(group.getAttribute('transform')!=='rotate(0 100 100)')return false;
      for(let i=1;i<=2000;i++)rotate(i);
      const writes=records.takeRecords().length;
      records.disconnect();
      group.setAttribute('opacity','0.5');
      await new Promise(r=>setTimeout(r,60));
      if(!writes || writes>50 || group.getAttribute('transform')!=='rotate(2000 100 100)' ||
         group.getAttribute('opacity')!=='0.5')return false;
      const replacement=group.cloneNode();
      svg.append(replacement);
      await Promise.resolve();
      if(replacement.setAttribute===native)return false;
      replacement.remove();
      await Promise.resolve();
      if(replacement.setAttribute!==native)return false;
      rotate(11);rotate(12);lock(null);
      root.remove();
      delete document.pointerLockElement;
      return group.setAttribute===native && group.getAttribute('transform')==='rotate(12 100 100)';
    }""")
    # Feed the diagnostics a deterministic two-second, 4000 Hz stream
    # batched into 250 browser dispatches per second. No system input.
    page.evaluate("""() => {
      const canvas=document.createElement('canvas');canvas.id='game';document.body.append(canvas);
      Object.defineProperty(document,'pointerLockElement',{value:canvas});
      window.motion=new Map();
      const add=document.addEventListener.bind(document), remove=document.removeEventListener.bind(document);
      document.addEventListener=(type,fn,opt)=>{
        if(['mousemove','pointerrawupdate','pointermove'].includes(type))motion.set(type,fn);
        add(type,fn,opt);
      };
      document.removeEventListener=(type,fn,opt)=>{
        if(motion.get(type)===fn)motion.delete(type);
        remove(type,fn,opt);
      };
    }""")
    page.add_script_tag(path=scripts/'game_extras.js')
    assert page.evaluate("""async ()=>{
      if(motion.size)return false;
      const reading=__KS_GAME_EXTRAS__.sampleLook();
      const count=motion.get('pointerrawupdate')||motion.get('pointermove');
      const move=motion.get('mousemove');
      const original=performance.now.bind(performance);
      let t=0;
      performance.now=()=>t;
      for(let i=0;i<500;i++){
        t=i*4;
        count({isTrusted:true,pointerType:'mouse',getCoalescedEvents:()=>Array.from({length:16},(_,j)=>({timeStamp:t+j*.25}))});
        move({isTrusted:true,movementX:1,movementY:0,timeStamp:t-.5});
        if(i%100===0)await new Promise(r=>requestAnimationFrame(r));
      }
      performance.now=original;
      window.dispatchEvent(new Event('blur'));
      const sample=await reading;
      return !motion.size && sample?.relativeMoves===500 && sample.browserSamplesPerSecond===4000 &&
        sample.dispatch95===.5 && sample.drawAge95>=.5 && sample.mouseEventsPerSecond>240;
    }""")
    print('PASS: startup, SPA navigation, covered previews, cancellation and unlimited match recovery')
    browser.close()
