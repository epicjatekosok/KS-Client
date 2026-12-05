"""Exercise Effects through the KS panel, including cancellation and native fallback."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

app = Path(__file__).resolve().parents[1] / 'electron-app'
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox'])
    page = browser.new_page()
    page.route('https://kirka.io/**', lambda route: route.fulfill(content_type='text/html', body='<body><div class="game-interface"><canvas id="game"></canvas></div></body>'))
    page.goto('https://kirka.io/games/effects-test')
    page.evaluate("""() => {
        for(const [key,value] of [
          ['HITMARKER___SETTING/HITMARKER_ENABLED___SETTING','1'],
          ['HITMARKER___SETTING/HITMARKER_PREDICT___SETTING','1'],
          ['GRAPHICS___SETTING/DAMAGE_INDICATOR___SETTING','0']
        ]) localStorage.setItem('SETTINGS___SETTING/'+key,value);
        window.__KS_NATIVE__={post:()=>{}};
    }""")
    page.add_script_tag(path=app/'overlay/game_runtime.js')
    page.add_script_tag(path=app/'overlay/overlay.js')
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('#ks-nav [data-group="Effects"]').click()
    page.locator('#ks-body [data-tab="Hitmarker"]').click()
    expect(page.locator('#ks-body [role=status]').first).to_contain_text('Disable hit prediction')
    choices = page.locator('[data-marker-choice]')
    assert choices.count() == 16
    page.locator('[data-marker-choice="Heart"]').click()
    expect(page.locator('#ks-marker-preview svg path')).to_have_count(1)
    page.locator('[data-action="marker-test"]').click()
    page.locator('#ks-close').click()
    read_pref = "(key)=>JSON.parse(localStorage.getItem('ksclient.settings.alpha'))[key]"
    assert page.evaluate(read_pref,'markerStyle')=='Heart'
    page.evaluate("""document.body.insertAdjacentHTML('beforeend','<div class="hitmark-cont"><div class="hitmark"><svg width="25" height="25"></svg></div></div>')""")
    read_art = "getComputedStyle(document.querySelector('.hitmark'),'::after').backgroundImage"
    assert page.evaluate(read_art)=='none'
    page.evaluate("""localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_PREDICT___SETTING','0');
        document.dispatchEvent(new Event('pointerlockchange'))""")
    page.wait_for_function(read_art+"!=='none'")
    assert page.evaluate("getComputedStyle(document.querySelector('.hitmark svg')).visibility")=='hidden'
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('[data-marker-choice="Triangle"]').click()
    page.locator('#ks-cancel').click()
    assert page.evaluate(read_pref,'markerStyle')=='Heart'
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('[data-marker-choice="Game"]').click()
    assert page.evaluate(read_art)=='none'
    assert page.evaluate("getComputedStyle(document.querySelector('.hitmark svg')).visibility")=='visible'
    page.locator('#ks-body [data-tab="Damage Indicator"]').click()
    expect(page.locator('#ks-body [role=status]').first).to_contain_text('Off')
    page.locator('[data-effect-choice="Arrow"]').click()
    page.locator('[data-bearing="270"]').click()
    assert page.locator('#ks-indicator-preview > g').get_attribute('transform')=='rotate(270 100 100)'
    page.keyboard.press('Escape')
    assert page.evaluate(read_pref,'indicatorStyle')=='Arrow'
    assert page.evaluate("localStorage.getItem('SETTINGS___SETTING/GRAPHICS___SETTING/DAMAGE_INDICATOR___SETTING')")=='0'
    browser.close()
print('PASS effect settings, native prediction fallback, explicit cancel and automatic save')
