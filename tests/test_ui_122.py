"""Offline Chromium verification for the 1.0.0 KS Settings dashboard."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1]
release_messages = [line[2:] for line in (r/'RELEASE_BETA_180_EN.md').read_text(encoding='utf-8').splitlines() if line.startswith('- ')]
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True)
 for engine in ('Electron',):
  page=browser.new_page(viewport={'width':1600,'height':900})
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('dialog',lambda d:d.accept())
  page.set_content('<html><head></head><body><main>Mock Kirka</main><aside style="position:fixed;right:45px;bottom:75px"><a id="game-discord" href="https://discord.gg/other">Discord</a></aside></body></html>')
  page.evaluate("""() => {
   window.__KS_TEST_LOCATION__={hostname:'kirka.io',protocol:'https:',pathname:'/',href:'https://kirka.io/'};
   window.__out=[];window.__KS_NATIVE__={post:m=>window.__out.push(m)};
   const store=new Map();Object.defineProperty(window,'localStorage',{configurable:true,value:{
    getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)
   }});
  }""")
  js=(r/('electron-app/overlay/overlay.js')).read_text()
  locales={p.stem:json.loads(p.read_text(encoding='utf8')) for p in (r/'electron-app/locales').glob('*.json')}
  for code, messages in json.loads((r/'electron-app/settings-locales.json').read_text(encoding='utf8')).items():
   locales[code].update(messages)
  page.evaluate("catalogs => {window.__KS_LOCALES__=catalogs}",locales)
  page.add_script_tag(content=js.replace("  'use strict';","  'use strict'; const location=window.__KS_TEST_LOCATION__;",1))
  page.wait_for_function("!!window.__KS_CLIENT__")
  page.evaluate('window.__KS_CLIENT__.open()')
  info=page.evaluate("""() => {
   const s=document.querySelector('#ks-client-root').shadowRoot;
   const p=s.querySelector('#ks-panel'),tabs=[...s.querySelectorAll('#ks-sidebar-groups .ks-tab')];
   return {title:s.querySelector('#ks-brand-main').textContent,groups:tabs.length,
    icons:tabs.filter(x=>x.querySelector('svg')).length,selected:tabs.find(x=>x.classList.contains('active'))?.dataset.group,
    presets:s.querySelectorAll('.ks-graphic-preset').length,width:p.getBoundingClientRect().width,
    bg:getComputedStyle(p).backgroundColor};
  }""")
  assert info['title']=='Settings' and info['groups']==10 and info['selected']=='Display',info
  assert info['icons']==info['groups'] and info['presets']==0 and info['width']>1100,info
  assert info['bg']=='rgb(9, 10, 15)',info
  page.locator('[data-group="Graphics"]').click()
  assert page.locator('[data-action="quality-preset"]').count()==4
  for preset, resolution, smooth, filtering, custom in [
    ('Performance','720',False,0,False),('Balanced','native',True,4,True),('High','native',True,8,True),
  ]:
   page.evaluate('window.__out.length=0')
   page.locator(f'[data-preset="{preset}"]').click()
   saved=page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha'))")
   assert (saved['gameResolution'],saved['smoothGameEdges'],saved['textureFiltering'],saved['customVisualsEnabled'])==(resolution,smooth,filtering,custom),saved
   assert page.evaluate("__out.some(m=>m.type==='game-resolution')")
   assert page.locator("html").evaluate("el=>el.hasAttribute('data-ks-ultra-low')")== (preset=='Performance')
   if preset=='Balanced':
    assert saved['killStyle']=='Ripple' and saved['shotStyle']=='Game' and saved['lobbyCap']==45
   if preset=='High':
    assert saved['crosshairEnabled'] and all(saved[k]!='Game' for k in ('killStyle','markerStyle','shotStyle','trailStyle','damageStyle','indicatorStyle','holeStyle'))
  page.locator('[data-preset="Custom"]').click()
  saved=page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha'))")
  assert (saved['qualityProfile'],saved['gameResolution'],saved['customVisualsEnabled'])==('Custom','native',True)
  page.locator('[data-preset="Performance"]').click()
  page.locator('#ks-cancel').click()
  assert not page.evaluate("window.__KS_CLIENT__.isSettingsOpen()")
  assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).qualityProfile")=='Custom'
  page.evaluate('window.__KS_CLIENT__.open()')
  page.locator('[data-preset="High"]').click()
  page.locator('#ks-apply').click()
  page.locator('#ks-theme-restart-later').click()
  assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).qualityProfile")=='High'
  page.evaluate('window.__KS_CLIENT__.open()')
  page.locator('[data-group="Display"]').click()
  # Monitor sync and unlimited both store the numeric cap as zero.
  # Changing just the mode must still detach the saved quality preset.
  page.locator('select[data-setting="fpsLimit"]').evaluate('el => {el.value="unlimited"; el.dispatchEvent(new Event("change",{bubbles:true}));}')
  saved=page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha'))")
  assert (saved['qualityProfile'],saved['fpsMode'],saved['fpsLimit'])==('Custom','fixed',0)
  page.locator('select[data-setting="gameResolution"]').evaluate('el => {el.value="1440"; el.dispatchEvent(new Event("change",{bubbles:true}));}')
  page.locator('[data-group="Graphics"]').click()
  page.locator('[data-preset="Performance"]').click()
  assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).gameResolution")=='720'
  page.locator('[data-preset="Custom"]').click()
  assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).gameResolution")=='1440'
  page.locator('#ks-cancel').click()
  page.evaluate('window.__KS_CLIENT__.open()')
  categories={}
  for name in ('Display','Graphics','UI','Controls','Effects','Workshop','KS Client Settings','Updates','Diagnostics / Info','Other'):
   categories[name]=page.evaluate("""name => {
    const s=document.querySelector('#ks-client-root').shadowRoot;
    s.querySelector('[data-group="'+name+'"]').click();
    return [...s.querySelectorAll('.ks-subtab')].map(x=>x.dataset.tab);
   }""",name)
  assert categories['Graphics']==['Performance','Browser Graphics']
  assert categories['Display']==['Display','Eye Comfort']
  assert categories['Other']==['Lobby','Friends & Profiles','Other']
  assert categories['Effects']==['Kill Animation','Hitmarker','Bullet','Bullet Trail','Damage numbers','Damage Indicator','Bullet Holes']
  assert categories['Controls']==['Controls']
  assert categories['KS Client Settings']==['General','Sharing']
  assert categories['Updates']==['Updates','Version History']
  assert categories['Diagnostics / Info']==['Frame Stability','Browser GPU Info','Diagnostics']
  page.locator('[data-group="KS Client Settings"]').click()
  page.locator('.ks-subtab[data-tab="Sharing"]').click()
  language=page.locator('#ks-sidebar-bottom select[data-setting="language"]')
  assert language.is_visible()
  assert language.locator('option[value="de"]').text_content()=='Deutsch'
  assert language.locator('option').count()==15
  assert language.evaluate("el => el.getBoundingClientRect().bottom <= el.closest('#ks-sidebar-bottom').querySelector('.ks-sidebar-foot').getBoundingClientRect().top")
  for width,height in [(800,500),(620,680),(1600,900)]:
   page.set_viewport_size({'width':width,'height':height})
   assert language.evaluate('''el => {
      const a=el.getBoundingClientRect(), b=el.closest('#ks-nav').getBoundingClientRect();
      return a.height>0 && a.top>=b.top && a.bottom<=b.bottom+1;
   }''')

  assert page.locator('#ks-body [data-setting="language"]').count()==0
  picker = language.element_handle()
  page.locator('button[data-group="UI"]').click()
  assert picker.evaluate("el => el === el.getRootNode().querySelector('#ks-language')")
  language.select_option('de')
  page.locator('button[data-group="Display"]').click()
  page.locator('.ks-subtab[data-tab="Display"]').click()
  assert locales['de']['Game resolution preset'] in page.locator('#ks-body').inner_text()
  assert 'Game resolution preset' not in page.locator('#ks-body').inner_text()
  for code,label in [('de','Einstellungen'),('hi','सेटिंग्स'),('bn','সেটিংস'),('id','Pengaturan'),('ko','설정'),('hu','Beállítások'),('fr','Paramètres'),('es','Configuración'),('pt','Configurações'),('it','Impostazioni'),('ru','Настройки'),('zh','设置'),('ja','設定'),('tr','Ayarlar')]:
   language.select_option(code)
   assert page.locator('#ks-brand-main').text_content()==label
   assert page.locator('#ks-panel').get_attribute('lang')==code
   page.locator('[data-group="Graphics"]').click()
   description=page.locator('[data-preset="Performance"] .ks-preset-detail').inner_text()
   key=next(key for key in locales[code] if key.startswith('720p, uncapped match FPS, no extra edge smoothing'))
   assert description==locales[code][key] and description!=key, code
   page.locator('[data-group="Updates"]').click()
   page.locator('[data-tab="Version History"]').click()
   history=page.locator('.ks-release').filter(has_text='Beta 1.0.80').first
   history.locator('summary').click()
   assert 'Beta 1.0.80' in history.locator('summary').inner_text()
   assert history.locator('li').all_text_contents() == [locales[code][message] for message in release_messages], code
  page.locator('button[data-group="Display"]').click()
  assert 'yeniden başlat' in page.locator('#ks-unlimited-restart-note').text_content()
  page.locator('button[data-group="UI"]').click()
  page.locator('.ks-subtab[data-tab="Interface"]').click()
  language.select_option('en')
  page.locator('button[data-group="Display"]').click()
  assert 'restart KS Client when you enable Unlimited FPS again' in page.locator('#ks-unlimited-restart-note').text_content()
  page.evaluate("""() => document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-discord-menu').click()""")
  assert page.evaluate("window.__out.some(m=>m.type==='discord-community')")
  page.evaluate("""() => window.__KS_CLIENT__.setCommunityStatus('KS Discord invite handed to Windows default browser.')""")
  assert 'default browser' in page.evaluate("""() => document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-community-status').textContent""")
  page.evaluate("""() => document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-close').click()""")
  assert not page.evaluate("window.__KS_CLIENT__.isSettingsOpen()")
  assert page.evaluate("""() => document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-discord-quick').style.display""")=='inline-flex'
  page.locator('#game-discord').click()
  assert len(page.evaluate("window.__out.filter(m=>m.type==='discord-community')"))>=2
  assert not errors,errors
  page.close()
  print('PASS 1.0.0 full orange gamer UI, categories, presets, Cancel/Apply and Discord',engine)
 # Existing Balanced selections migrate; a manual 1080p selection survives.
 for profile, resolution in [('Balanced','native'),('Custom','1080')]:
  page=browser.new_page()
  page.route('https://kirka.io/',lambda route:route.fulfill(body='<body>Stored settings fixture</body>',content_type='text/html'))
  page.goto('https://kirka.io/')
  page.evaluate("""profile=>{
   localStorage.setItem('ksclient.resolution-auto-alpha105','1');
   localStorage.setItem('ksclient.settings.alpha',JSON.stringify({qualityProfile:profile,qualityRevision:1,gameResolution:'1080'}));
  }""",profile)
  page.add_script_tag(content=js)
  assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).gameResolution")==resolution
  page.close()
 # Run the actual refresh subscription with a known slow match, then a CPU-bound trial.
 page=browser.new_page()
 page.set_content('<canvas id="game"></canvas>')
 page.evaluate("""() => {
   window.__KS_TEST_LOCATION__={hostname:'kirka.io',protocol:'https:',pathname:'/games/test',href:'https://kirka.io/games/test'};
   const saved={gameResolution:'adaptive',qualityProfile:'Custom',fpsLimit:180};
   const storage=new Map([['ksclient.settings.alpha',JSON.stringify(saved)]]);
   Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
   window.targets=[];window.__KS_NATIVE__={post:m=>{if(m.type==='game-resolution')targets.push(m.preset)}};
   window.tick=1000;performance.now=()=>tick;
   window.__KS_GAME_RUNTIME__={scene:'match',on:(event,fn)=>{if(event==='refresh')window.refreshMatch=fn}};
   window.__KS_FRAME_PACER__={getStats:()=>({estimatedCallbackFPS:70}),setLimit:()=>true};
   window.__KS_RENDER_OBSERVER__={getGameBufferHeight:()=>1440};
   document.hasFocus=()=>true;
 }""")
 page.add_script_tag(content=js.replace("  'use strict';","  'use strict'; const location=window.__KS_TEST_LOCATION__;",1))
 page.wait_for_function('!!window.refreshMatch && !!window.__KS_CLIENT__')
 def advance(n):
  page.evaluate("n=>{for(let i=0;i<n;i++){window.tick+=1100;window.refreshMatch()}}",n)
 advance(10)
 assert page.evaluate("targets.at(-1)")=='1080'
 advance(12)
 assert page.evaluate("targets.at(-1)")=='native'
 advance(15)
 assert page.evaluate("targets.filter(x=>x==='1080').length")==1
 page.evaluate("__KS_GAME_RUNTIME__.scene='lobby';refreshMatch();__KS_GAME_RUNTIME__.scene='match'")
 advance(10)
 assert page.evaluate("targets.at(-1)")=='1080'
 page.evaluate("__KS_GAME_RUNTIME__.scene='lobby';refreshMatch()")
 assert page.evaluate("targets.at(-1)")=='native'
 # Fast bursts can mask persistent stutters. A single stall must never
 # trigger a resize. A sustained improvement should keep the lower size.
 page.evaluate("""()=>{
   __KS_GAME_RUNTIME__.scene='match';
   window.weighted=80;
   __KS_FRAME_PACER__.getStats=()=>({estimatedCallbackFPS:185,timeWeightedCallbackFPS:weighted});
 }""")
 advance(5)
 page.evaluate("weighted=180")
 advance(6)
 assert page.evaluate("targets.at(-1)")=='native'
 page.evaluate("weighted=85")
 advance(6)
 assert page.evaluate("targets.at(-1)")=='1080'
 page.evaluate("weighted=172")
 advance(15)
 assert page.evaluate("targets.at(-1)")=='1080'
 page.evaluate("""()=>{
   __KS_GAME_RUNTIME__.scene='lobby';refreshMatch();__KS_GAME_RUNTIME__.scene='match';
   __KS_RENDER_OBSERVER__.getGameBufferHeight=()=>720;
   weighted=65;
 }""")
 advance(11)
 assert page.evaluate("targets.at(-1)")=='native'
 page.evaluate("weighted=178")
 advance(1)
 page.evaluate("weighted=37")
 advance(6)
 assert page.evaluate("targets.at(-1)")=='540'
 advance(12)
 assert page.evaluate("targets.at(-1)")=='native'
 # A persistently slow GPU should bypass the intermediate 900p allocation.
 # Verify reversion, cooldown and a new trial after a substantial load change.
 page.evaluate("""()=>{
   __KS_GAME_RUNTIME__.scene='lobby';refreshMatch();__KS_GAME_RUNTIME__.scene='match';
   __KS_RENDER_OBSERVER__.getGameBufferHeight=()=>1080;
   weighted=34;
   __KS_FRAME_PACER__.getStats=()=>({estimatedCallbackFPS:weighted,timeWeightedCallbackFPS:weighted});
 }""")
 advance(4)
 assert page.evaluate("targets.at(-1)")=='native'
 advance(1)
 assert page.evaluate("targets.at(-1)")=='720'
 advance(6)
 assert page.evaluate("targets.at(-1)")=='native'
 advance(32)
 assert page.evaluate("targets.at(-1)")=='native'
 page.evaluate("weighted=20")
 advance(3)
 assert page.evaluate("targets.at(-1)")=='540'
 page.evaluate("__KS_GAME_RUNTIME__.scene='lobby';refreshMatch()")
 assert page.evaluate("targets.at(-1)")=='native'
 page.evaluate("__KS_GAME_RUNTIME__.scene='match';weighted=34")
 advance(5)
 assert page.evaluate("targets.at(-1)")=='720'
 page.evaluate("__KS_RENDER_OBSERVER__.getGameBufferHeight=()=>720; weighted=42")
 advance(5)
 assert page.evaluate("targets.at(-1)")=='540'
 advance(6)
 assert page.evaluate("targets.at(-1)")=='720'
 page.close()
 browser.close()
