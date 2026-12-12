from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright, expect
source=Path(__file__).resolve().parents[1]/'electron-app/overlay/kirka_stats.js'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('KS_CHROMIUM') or None)
    page=browser.new_page()
    page.route('https://kirka.io/**',lambda r:r.fulfill(content_type='text/html',body="""
      <style>
        .offer-item,.inventory-item,.product-card,.listing,.subject{display:inline-block;width:100px;height:53px}
        .profile-page{height:80px;padding-top:34px}
        .scrolling{height:63px;width:210px;overflow:auto}
      </style>
      <div id="app"><div class="interface"><div id="left-icons"></div><div id="lobby-group"></div><div id="play"></div>
        <div id="right-interface"><div id="settings-and-socicons" class="settings-and-socicons">
          <div class="soc-group" title="Reddit"></div><div class="soc-group" title="Client download"></div><button class="settings">Game settings</button>
        </div></div>
      </div></div>
      <div class="clans"><div class="champions-list"><div class="lists"><div class="items"><div class="item">Alpha<div class="stats">123</div></div></div></div></div></div>
      <div class="trade-window"><button class="offer-item"><span class="oi-name">Ice</span></button>
      <div class="inventory-item"><span class="ii-name">Fire</span></div></div>
      <div class="inventory scrolling"><div class="subject"><span class="name-skin">Echo</span></div>
        <div style="height:140px"></div><div class="subject"><span class="subj-title">Onyx</span></div></div>
      <div class="store"><div class="product-card" data-skin-name="Echo" data-weapon-type="LAR"></div></div>
      <div class="market"><a href="#listing" class="listing"><span class="name">onyx</span></a></div>
      <div class="my-clan"><span class="clan-name">Alpha</span></div>
      <div class="profile-page"><span class="nickname">Bravo</span><span class="short-id">ID: #ABC123</span></div>
      <div class="servers">Servers</div><div class="leaderboard-cont">Leaderboard</div>"""))
    page.goto('https://kirka.io/')
    page.evaluate("""()=>{window.reads=[];window.nativeClicks=0;window.__KS_CLIENT__={open(){},translate:label=>label};
      document.querySelector('.offer-item').addEventListener('click',()=>++nativeClicks);
      window.__KS_PUBLIC_STATS__={get:async(k,a)=>{
      reads.push([k,a]);const data={clan:{name:'Alpha',members:[{name:'Bravo',shortId:'ABC123',level:5}]},
      player:{name:'Bravo',shortId:'ABC123',kills:10,deaths:5},
      inventory:[{name:'Ice',type:'LAR',category:'weapon',rarity:'L',amount:3,average:300},
      {name:'Fire',type:'LAR',category:'weapon',rarity:'E',amount:1,average:100,equipped:true},
      {name:'Onyx',type:'Character',category:'character',rarity:'R',amount:1,average:650},
      {name:'Unpriced',type:'Spray',category:'other',amount:1,average:null}],
      market:[{name:'Ice',type:'LAR',average:300,fate:350},{name:'Fire',type:'LAR',average:100,fate:150},
      {name:'Echo',type:'AR9',average:50},{name:'Echo',type:'LAR',average:450},
      {name:'Onyx',type:'LAR',average:900}]};
      return {source:'test',stamp:1,data:data[k]}}}}""")
    page.add_script_tag(path=str(source))
    page.add_script_tag(path=str(source.parent/'lobby_controls.js'))
    dialog=page.get_by_role('dialog')
    launcher=page.get_by_role('button',name='Open Kirka Stats',exact=True)
    expect(launcher).to_be_visible()
    settings=page.get_by_role('button',name='Open KS Client settings',exact=True)
    assert launcher.inner_text()==''
    assert page.get_by_role('button',name='Kirka Stats Discord').inner_text()==''
    for width in (1280,800,285):
        page.set_viewport_size({'width':width,'height':650})
        bounds=settings.bounding_box()
        label=settings.locator('.ks-control-label').bounding_box()
        stats=launcher.bounding_box()
        assert bounds['x']+bounds['width']<=stats['x']
        assert abs(stats['width']-stats['height'])<1
        assert label['height']<bounds['height']
        assert bounds['x']<=label['x']<label['x']+label['width']<=bounds['x']+bounds['width']
        assert label['y']+label['height']<=bounds['y']+bounds['height']
    page.set_viewport_size({'width':1280,'height':800})
    launcher.click()
    expect(dialog.get_by_role('heading',name='Players')).to_be_visible()
    assert page.url=='https://kirka.io/'
    page.keyboard.press('Escape')
    expect(dialog).to_be_hidden()
    expect(launcher).to_be_focused()
    def anchored(button, selector):
        bounds=page.locator(selector).bounding_box()
        action=button.bounding_box()
        assert action['x']>=bounds['x'] and action['y']>=bounds['y']
        assert action['x']+action['width']<=bounds['x']+bounds['width']
        assert action['y']+action['height']<=bounds['y']+bounds['height']
        if button.get_attribute('data-ks-public-action')=='item':
            assert abs(action['x']-bounds['x']-5)<1
            assert abs(bounds['y']+bounds['height']-action['y']-action['height']-5)<1

    assert page.locator('.clans [data-ks-public-action]').count()==0
    for action in ('clans','market','search','servers','leaderboard','clan','profile'):
        expect(page.locator(f'[data-ks-public-action="{action}"]')).to_be_visible()
    profile=page.locator('[data-ks-public-action="profile"]')
    expect(profile).to_be_visible()
    anchored(profile,'.profile-page')
    profile.click()
    expect(dialog.get_by_role('heading',name='Bravo  #ABC123')).to_be_visible()
    expect(dialog.get_by_text('Estimated inventory value',exact=True)).to_be_visible()
    expect(dialog.get_by_role('row',name='Ice LAR Legendary 3 300 900')).to_be_visible()
    expect(dialog.get_by_role('row',name='Unpriced Spray — 1 Unavailable Unavailable')).to_be_visible()
    names=dialog.locator('tbody tr td:first-child')
    expect(names).to_have_text(['Ice','Onyx','Fire','Unpriced'])
    expect(dialog.get_by_role('combobox',name='Sort',exact=True)).to_have_value('value-desc')
    dialog.get_by_role('combobox',name='Sort',exact=True).select_option('price-desc')
    expect(names).to_have_text(['Onyx','Ice','Fire','Unpriced'])
    dialog.get_by_role('combobox',name='Item category',exact=True).select_option('weapon')
    expect(names).to_have_text(['Ice','Fire'])
    dialog.get_by_role('combobox',name='Rarity',exact=True).select_option('E')
    expect(names).to_have_text(['Fire'])
    dialog.get_by_role('combobox',name='Rarity',exact=True).select_option('')
    dialog.get_by_role('combobox',name='Item category',exact=True).select_option('all')
    dialog.get_by_role('searchbox',name='Filter inventory').fill('Unpriced')
    expect(dialog.get_by_role('row',name='Ice LAR Legendary 3 300 900')).to_have_count(0)
    expect(dialog.locator('dd').get_by_text('1,650',exact=True)).to_be_visible()
    dialog.get_by_role('button',name='Unpriced').click()
    expect(dialog.get_by_role('heading',name='Skin details')).to_be_visible()
    page.keyboard.press('Escape')
    page.locator('[data-ks-public-action="clan"]').click()
    expect(dialog.get_by_role('heading',name='Alpha')).to_be_visible()
    page.keyboard.press('Escape')
    page.locator('.champions-list .item').click()
    expect(dialog.get_by_role('heading',name='Alpha')).to_be_visible()
    expect(dialog.locator('nav [aria-current=true]')).to_have_text('Clans')
    dialog.get_by_role('button',name='Bravo').click()
    expect(dialog.get_by_role('heading',name='Bravo  #ABC123')).to_be_visible()
    expect(dialog.get_by_role('heading',name='Performance')).to_be_visible()
    expect(dialog.locator('dd').get_by_text('2',exact=True)).to_be_visible()
    page.keyboard.press('Escape')
    page.set_viewport_size({'width':560,'height':500})
    prices=page.locator('[data-ks-public-action="item"]')
    expect(prices).to_have_count(5)
    ice=page.get_by_role('button',name='Skin details · Ice')
    anchored(ice,'.offer-item')
    anchored(page.get_by_role('button',name='Skin details · Fire'),'.inventory-item')
    anchored(page.locator('[title="Skin details · Echo"]').last,'.product-card')
    for action in ['Inspect: inventory skin', 'Sell', 'Add Market', 'Inspect: market skin']:
        page.evaluate("""action=>{
            const root=document.createElement('div');
            root.className='vm--container';
            root.innerHTML='<div class="vm--overlay" aria-expanded="true"></div><div class="vm--modal" aria-modal="true"></div>';
            root.lastElementChild.textContent=action;
            document.body.append(root);
        }""", action)
        assert not ice.is_visible(), action
        page.locator('.vm--container').evaluate('el=>el.hidden=true')
        expect(ice).to_be_visible()
        page.locator('.vm--container').evaluate('el=>el.remove()')
        expect(ice).to_be_visible()
    assert page.locator('.offer-item [data-ks-public-action]').count()==0
    ice.focus()
    page.keyboard.press('Enter')
    expect(dialog.get_by_role('heading',name='Ice',exact=True)).to_be_visible()
    assert page.evaluate('nativeClicks')==0
    assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth + 2")
    expect(dialog.locator('dd').get_by_text('350',exact=True)).to_be_visible()
    page.keyboard.press('Escape')
    echo=page.get_by_role('button',name='Skin details · Echo')
    echo.first.click()
    expect(dialog.get_by_role('button',name='Echo')).to_have_count(2)
    page.keyboard.press('Escape')
    echo.last.click()
    expect(dialog.locator('dd').get_by_text('450',exact=True)).to_be_visible()
    page.keyboard.press('Escape')
    onyx=page.locator('[title="Skin details · Onyx"]')
    expect(onyx).to_have_count(0)
    page.locator('.inventory').evaluate("(el) => { el.scrollTop=140 }")
    expect(page.locator('.inventory .subject:last-child')).to_be_in_viewport()
    expect(onyx).to_have_count(0)
    page.locator('.inventory').evaluate('(el) => { el.scrollTop=1000 }')
    expect(onyx).to_be_visible()
    anchored(onyx,'.inventory .subject:last-child')
    onyx.click()
    expect(dialog.get_by_role('heading',name='Onyx')).to_be_visible()
    page.keyboard.press('Escape')
    page.locator('.listing').evaluate("(el) => { el.querySelector('.name').firstChild.data='Fire' }")
    expect(page.locator('[title="Skin details · Fire"]')).to_have_count(2)
    page.locator('.profile-page').evaluate('(el) => { el.hidden=true }')
    expect(profile).to_have_count(0)
    for language in ('hu','de','ja','bn'):
        catalog=json.loads((source.parents[1]/'locales'/f'{language}.json').read_text(encoding='utf-8'))
        page.evaluate("""([language,catalog])=>{
          localStorage.setItem('ksclient.settings.alpha',JSON.stringify({language}));
          window.__KS_CLIENT__={translate:text=>catalog[text]||text};
          window.dispatchEvent(new Event('ks-language-changed'));
        }""",[language,catalog])
        price=page.get_by_role('button',name=catalog['Skin details']+' · Ice',exact=True)
        price.click()
        expect(dialog.get_by_role('heading',name=catalog['Skin details'],exact=True)).to_be_visible()
        expect(dialog.get_by_role('heading',name='Ice',exact=True)).to_be_visible()
        page.keyboard.press('Escape')
    assert page.url=='https://kirka.io/'
    assert ['clan','Alpha'] in page.evaluate('reads')
    browser.close()
