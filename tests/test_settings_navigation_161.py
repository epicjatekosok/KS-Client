from base64 import b64encode
import json
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

app = Path(__file__).resolve().parents[1] / 'electron-app'
texture = 'data:image/webp;base64,' + b64encode((app / 'assets/no-texture.webp').read_bytes()).decode()
keys = [f'SETTINGS___SETTING/BLOCKS___SETTING/{name}___SETTING' for name in ('RENDER_TEXTURE', 'TEXTURE_URL')]
groups = {
    'Display': ['Display', 'Eye Comfort'],
    'Graphics': ['Performance', 'Browser Settings'],
    'UI': ['Crosshair', 'Appearance & Themes', 'Interface', 'Resources', 'CSS Editor'],
    'Controls': ['Controls'],
    'Effects': ['Kill Animation', 'Hitmarker', 'Bullet', 'Bullet Trail', 'Damage numbers', 'Damage Indicator', 'Bullet Holes'],
    'Workshop': ['Weapon Studio', 'Resource Swapper', 'Plugins', 'Inventory & Market', 'KS Analytics'],
    'KS Client Settings': ['Settings', 'Sharing'],
    'Updates': ['Updates', 'Version History'],
    'Diagnostics / Info': ['Frame Stability', 'Browser GPU Info', 'Diagnostics'],
    'Other': ['Lobby', 'Friends & Profiles', 'Other']
}
cards = {
    'Display': ['Window & Resolution', 'FPS Counter & Overlay', 'Frame Rate & Browser'],
    'Eye Comfort': ['Color and Softness', 'Comfort filter preview'],
    'Performance': ['Graphics quality', 'Smoothness & Visual Effects'],
    'Browser Settings': ['GPU hardware acceleration', 'Electron Browser Controls', 'ANGLE graphics backend'],
    'Controls': ['Mouse & keyboard', 'Client shortcuts'],
    'Updates': ['Software Updates', 'Update download source'],
    'Frame Stability': ['FPS history (last ~60 samples)', 'Frametime history (milliseconds)', 'Frame Stability Monitor',
                        'Anti-aliasing / WebGL inspector', 'Adaptive Sync & Camera Comfort'],
    'Lobby': ['Convenience tools'],
    'Other': ['About KS Client', 'Kirka.io Game Integration']
}

with sync_playwright() as pw, pw.chromium.launch() as browser:
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('https://kirka.io/**', lambda route: route.fulfill(content_type='text/html', body='<main id="app"></main>'))
    page.goto('https://kirka.io/')
    page.evaluate('''([texture,keys])=>{
      window.sent=[];
      window.__KS_NATIVE__={post:message=>sent.push(message)};
      window.__KS_NO_TEXTURE_ASSET__={textureUrl:texture};
      localStorage.setItem(keys[0],'1');localStorage.setItem(keys[1],JSON.stringify(texture));
      localStorage.setItem('ksclient.no-texture.backup',JSON.stringify(['0','""']));
      localStorage.setItem('ksclient.settings.alpha',JSON.stringify({
        showFPS:true,themePreset:'Ice',gameStats:true,fpsLimit:120,shortcuts:{FPS:'F8'}
      }));
      localStorage.setItem('ksclient.workshop.v1',JSON.stringify({
        weapon:{enabled:true,hue:90,presets:[{name:'My preset',hue:30}]},
        swapEnabled:true, friends:[{nick:'Player',note:'Keep this note'}]
      }));
      localStorage.setItem('ksclient.advanced.v114','{"freezeGuard":true}');
      localStorage.setItem('ksclient.webgl.v114','{"enabled":true,"discover":true,"slots":[{"name":"Keep preset"}]}');
      localStorage.setItem('token','fixture-account-token');
    }''', [texture, keys])
    for name in ('no_texture', 'overlay', 'workshop'):
        page.add_script_tag(path=app / 'overlay' / f'{name}.js')
    page.evaluate('__KS_CLIENT__.open()')
    menu = page.locator('#ks-sidebar-groups button')
    assert menu.locator('span:nth-child(2)').all_text_contents() == list(groups)
    reset = page.locator('#ks-sidebar-bottom #ks-reset-main')
    for group, tabs in groups.items():
        page.locator(f'#ks-sidebar-groups [data-group="{group}"]').click()
        subtabs = page.locator('#ks-body .ks-subtab')
        assert subtabs.all_text_contents() == tabs, group
        expect(reset).to_be_visible()
        for tab in tabs:
            page.locator('#ks-body .ks-subtab').filter(has_text=re.compile('^'+re.escape(tab)+'$')).click()
            if tab in cards:
                assert page.locator('#ks-body .ks-section-heading').all_text_contents() == cards[tab], tab
            if tab in ('Display','Eye Comfort','Performance','Browser Settings'):
                section=page.locator('#ks-body :is(.ks-settings-columns,.ks-comfort-grid)').first
                assert len(section.evaluate('el=>getComputedStyle(el).gridTemplateColumns.split(" ")')) == 2, tab
                if tab != 'Eye Comfort':
                    assert section.locator(':scope > .ks-settings-column').count() == 2, tab
                    for column in section.locator(':scope > .ks-settings-column').all():
                        cards_in_column=column.locator(':scope > .ks-card').all()
                        for previous, following in zip(cards_in_column,cards_in_column[1:]):
                            a,b=previous.bounding_box(),following.bounding_box()
                            assert 0 < b['y']-a['y']-a['height'] <= 20, tab
                if tab == 'Performance':
                    expect(page.locator('[data-setting="performancePreset"]')).to_have_count(0)
                    assert section.locator('.ks-card').count() == 2
                    assert section.locator('.ks-card').first.locator('[data-setting="customVisualsEnabled"],[data-setting="textureFiltering"]').count() == 2
            if tab == 'Other':
                page.get_by_role('button', name='View licenses').click()
                assert page.evaluate("sent.some(event=>event.type==='open-license')")
            if tab == 'Version History':
                expect(page.locator('.ks-release').first).to_contain_text('1.0.81')
                for index, version in enumerate(['1.0.80', '1.0.79', '1.0.78', '1.0.77', '1.0.76', '1.0.75', '1.0.74', '1.0.73', '1.0.72', '1.0.71', '1.0.70', '1.0.69', '1.0.68', '1.0.67', '1.0.66', '1.0.65', '1.0.64', '1.0.63', '1.0.62', '1.0.61'], start=1):
                    expect(page.locator('.ks-release').nth(index)).to_contain_text(version)
            expect(page.locator('[data-setting="gameStats"],[data-action^="wk-room-"],[data-action="wk-regions"]')).to_have_count(0)
    page.locator('#ks-sidebar-groups [data-group="Graphics"]').click()
    expect(page.locator('[data-map-no-texture]')).to_be_checked()
    search = page.get_by_role('searchbox', name='Search settings')
    search.fill('fps limiter')
    expect(page.locator('#ks-search-results').get_by_role('button',name='Display Display')).to_be_visible()
    search.press('Enter')
    expect(page.locator('[data-setting="fpsLimit"]')).to_have_count(1)
    reset.click()
    dialog = page.get_by_role('alertdialog', name='Reset all KS Client settings?')
    expect(dialog.get_by_role('button',name='Cancel')).to_be_focused()
    page.keyboard.press('Escape')
    expect(dialog).to_be_hidden()
    assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).fpsLimit") == 120
    reset.click()
    dialog.get_by_role('button',name='Reset all settings').click()
    expect(dialog).to_be_hidden()
    assert page.evaluate('''keys=>{
      const state=JSON.parse(localStorage.getItem('ksclient.settings.alpha'));
      const wk=__KS_WORKSHOP__.getConfig();
      const g=JSON.parse(localStorage.getItem('ksclient.webgl.v114'));
      return state.fpsLimit===0&&!state.showFPS&&state.themePreset==='Amber'&&Object.keys(state.shortcuts).length===0
        && !wk.swapEnabled&&!wk.weapon.enabled&&wk.weapon.hue===0&&wk.weapon.presets[0].name==='My preset'
        && wk.friends[0].note==='Keep this note'&&!g.enabled&&g.slots[0].name==='Keep preset'
        && !JSON.parse(localStorage.getItem('ksclient.advanced.v114')).freezeGuard
        && localStorage.getItem(keys[0])==='0'&&localStorage.getItem(keys[1])==='""'
        && localStorage.getItem('token')==='fixture-account-token'
        && sent.some(m=>m.type==='browser-reset'&&m.section==='all')
        && sent.some(m=>m.type==='resource-save'&&!m.enabled);
    }''',keys)
    page.locator('#ks-cancel').click()
    assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).fpsLimit") == 0
    assert not errors, errors

print('PASS: navigation order, card order, search, optional removals and confirmed global reset')
