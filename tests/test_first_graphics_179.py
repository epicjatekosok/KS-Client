"""First authenticated launch, upgrade, GPU selection and community routing."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect

app = Path(__file__).resolve().parents[1] / 'electron-app'
adapters = [
    dict(id='10de-2c05-8a0d1043-a1-1', name='NVIDIA GeForce RTX 5070 Ti', kind='dedicated'),
    dict(id='1002-164e-d0001458-c4-1', name='AMD Radeon(TM) Graphics', kind='integrated')
]
prefs = dict(gpu='enabled', angle='default', contextMenu=True, uncapFps=False)
with sync_playwright() as driver:
    browser = driver.chromium.launch()
    page = browser.new_page(viewport=dict(width=1280, height=800))
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.dismiss())
    page.route('https://kirka.io/**', lambda route: route.fulfill(content_type='text/html', body='<main id="app"></main>'))

    def launch(clear=False, previous=None, route='/'):
        page.goto('https://kirka.io'+route)
        if clear:
            page.evaluate('localStorage.clear()')
        if previous:
            page.evaluate("o=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify(o))",previous)
        page.evaluate("window.sent=[];window.__KS_NATIVE__={post:m=>sent.push(m)};")
        page.add_script_tag(path=app/'overlay/overlay.js')
        page.evaluate('([prefs,rows])=>{__KS_CLIENT__.setBrowserConfig(prefs,prefs,false,"",[],rows);__KS_CLIENT__.offerGraphicsProfile()}', [prefs,adapters])

    def saved():
        return json.loads(page.evaluate("localStorage.getItem('ksclient.settings.alpha')"))

    prompt = page.locator('#ks-first-graphics')
    for profile, resolution, filtering in [('Performance','720',0),('Balanced','native',2),('High','native',8),('Custom','native',None)]:
        launch(True)
        expect(prompt).to_be_visible()
        expect(prompt.locator('button[data-first-profile]')).to_have_count(4)
        assert all(prompt.locator('button b').all_text_contents())
        assert all(prompt.locator('button span').all_text_contents())
        prompt.locator(f'[data-first-profile="{profile}"]').click()
        prompt.locator('#ks-first-apply').click()
        if prompt.locator('#ks-first-later').is_visible():
            prompt.locator('#ks-first-later').click()
        expect(prompt).to_be_hidden()
        assert (saved()['qualityProfile'],saved()['gameResolution'])==(profile,resolution)
        if filtering is not None:
            assert saved()['textureFiltering']==filtering
        launch()
        expect(prompt).to_be_hidden()
        assert saved()['qualityProfile']==profile

    page.set_viewport_size(dict(width=620,height=500))
    launch(True, route='/games/fixture')
    expect(prompt).to_be_hidden()
    page.evaluate("history.pushState({},'', '/'); dispatchEvent(new PopStateEvent('popstate'))")
    expect(prompt).to_be_visible()
    assert prompt.evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.keyboard.press('Escape')
    expect(prompt).to_be_hidden()
    launch()
    expect(prompt).to_be_hidden()
    launch(True)
    page.locator('#ks-first-skip').click()
    launch()
    expect(prompt).to_be_hidden()

    launch(True,dict(fpsLimit=360,qualityProfile='Custom',gpuPreference='low-power'))
    expect(prompt).to_be_hidden()
    assert saved()['fpsLimit']==360 and saved()['gpuPreference']=='low-power'
    assert not page.evaluate('sent.some(m=>m.type==="browser-save")')
    page.evaluate('__KS_CLIENT__.open()')
    for width in (620,800):
        page.set_viewport_size(dict(width=width,height=500))
        assert page.locator('#ks-sidebar-content').bounding_box()['height'] >= 80
        page.locator('[data-group="Graphics"]').click()
        page.locator('[data-group="Display"]').click()
    page.locator('#ks-bug-report').click()
    assert page.evaluate('sent.filter(m=>m.type==="discord-community").length')==1
    page.set_viewport_size(dict(width=1550,height=950))
    page.locator('[data-group="Graphics"]').click()
    page.locator('.ks-subtab').filter(has_text='Browser Settings').click()
    selector=page.locator('#ks-adapter-row .ks-select-trigger')
    expect(selector).to_contain_text('Automatic')
    assert selector.bounding_box()['height'] < 80
    for device in adapters:
        selector.click()
        page.get_by_role('option',name=device['name']).click()
        message=page.evaluate('sent.filter(m=>m.type==="browser-save").at(-1).browser')
        assert message['adapter']==device['id'] and message['contextMenu'] and message['angle']=='default'
        assert saved()['gpuPreference']=='low-power'
    page.evaluate('p=>__KS_CLIENT__.setBrowserConfig(p,p,false,"",[],[])',message)
    expect(selector).to_contain_text('Unavailable')
    selector.click()
    page.get_by_role('option',name='Automatic – Recommended').click()
    assert page.evaluate('sent.filter(m=>m.type==="browser-save").at(-1).browser.adapter')=='default'
    page.locator('#ks-cancel').click()
    assert not errors,errors
    browser.close()
print('PASS first-launch choices, skip, deferred lobby, upgrade, GPU persistence, missing GPU and Discord')
