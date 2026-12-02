from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect
source=Path(__file__).resolve().parents[1]/'electron-app/overlay/kirka_stats.js'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('KS_CHROMIUM') or None)
    page=browser.new_page()
    page.route('https://kirka.io/**',lambda r:r.fulfill(content_type='text/html',body="""
      <div class="clans"><div class="champions-list"><div class="lists"><div class="items"><div class="item">Alpha<div class="stats">123</div></div></div></div></div></div>
      <div class="trade-window"><div class="offer-item"><span class="oi-name">Ice</span></div>
      <div class="offer-item"><span class="oi-name">Fire</span></div></div>
      <div class="my-clan"><span class="clan-name">Alpha</span></div>
      <div class="profile-page"><span class="nickname">Bravo</span><span class="short-id">ID: #ABC123</span></div>
      <div class="servers">Servers</div><div class="leaderboard-cont">Leaderboard</div>"""))
    page.goto('https://kirka.io/')
    page.evaluate("""()=>{window.reads=[];window.__KS_PUBLIC_STATS__={get:async(k,a)=>{
      reads.push([k,a]);const data={clan:{name:'Alpha',members:[{name:'Bravo',shortId:'ABC123',level:5}]},
      player:{name:'Bravo',shortId:'ABC123',kills:10,deaths:5},
      market:[{name:'Ice',type:'LAR',average:300,fate:350},{name:'Fire',type:'LAR',average:100,fate:150}]};
      return {source:'test',stamp:1,data:data[k]}}}}""")
    page.add_script_tag(path=str(source))
    dialog=page.get_by_role('dialog')
    assert page.locator('.clans [data-ks-public-action]').count()==0
    for action in ('clans','market','search','servers','leaderboard','clan','profile'):
        expect(page.locator(f'[data-ks-public-action="{action}"]')).to_be_visible()
    page.locator('[data-ks-public-action="profile"]').click()
    expect(dialog.get_by_role('heading',name='Bravo  #ABC123')).to_be_visible()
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
    price=page.locator('[data-ks-public-action="item"]')
    before=price.bounding_box()
    page.get_by_text('Fire',exact=True).hover()
    expect(price).to_have_attribute('title','Price details · Fire')
    assert price.bounding_box()==before
    page.get_by_text('Ice',exact=True).hover()
    expect(price).to_have_attribute('title','Price details · Ice')
    assert price.bounding_box()==before
    assert page.locator('.offer-item [data-ks-public-action]').count()==0
    price.click()
    expect(dialog.get_by_role('heading',name='Market')).to_be_visible()
    assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth + 2")
    dialog.get_by_role('button',name='Ice',exact=True).click()
    expect(dialog.locator('dd').get_by_text('350',exact=True)).to_be_visible()
    page.keyboard.press('Escape')
    assert page.url=='https://kirka.io/'
    assert ['clan','Alpha'] in page.evaluate('reads')
    browser.close()
