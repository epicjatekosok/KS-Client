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
    browser.close()
