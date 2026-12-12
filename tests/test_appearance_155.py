"""Verify themed effects, menu sizing and lobby branding through real controls."""
from base64 import b64encode
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

app = Path(__file__).resolve().parents[1] / 'electron-app'
with sync_playwright() as pw:
    with pw.chromium.launch() as browser:
        page = browser.new_page(viewport={'width': 1000, 'height': 820})
        page.route('https://kirka.io/**', lambda route: route.fulfill(content_type='text/html', body='''
            <div id="app"><div class="interface"><div id="left-icons"></div><div id="lobby-group"></div>
            <div id="play"></div><img id="logo" src="/assets/img/__logo__.fixture.svg" width="220" height="127">
            </div></div>'''))
        page.goto('https://kirka.io/')
        asset = b64encode((app / 'assets' / 'ks-lobby-logo.webp').read_bytes()).decode()
        page.add_style_tag(content=(app/'overlay'/'lobby_brand.css').read_text() +
                           '#app>.interface{--ks-lobby-logo:url(data:image/webp;base64,' + asset + ')}')
        logo = page.locator('#logo')
        assert logo.evaluate("img=>getComputedStyle(img).content.startsWith('url(\"data:image/webp;base64,')")
        page.locator('#lobby-group').evaluate("el=>el.id='other-menu'")
        assert logo.evaluate("img=>getComputedStyle(img).content==='normal'")
        page.evaluate("window.updatePrefs=[];window.restartMessages=[];window.__KS_NATIVE__={post:message=>{if(message.type==='update-config')updatePrefs.push(message);if(message.type==='browser-restart')restartMessages.push(message)}}")
        page.add_script_tag(path=app/'overlay'/'overlay.js')
        page.keyboard.press('F1')
        panel=page.locator('#ks-panel')
        before=panel.bounding_box()['width']
        page.locator('#ks-nav [data-group="Display"]').click()
        scale=page.locator('input[data-setting="uiScale"]')
        expect(scale).to_have_attribute('min','60')
        expect(scale).to_have_attribute('max','160')
        scale.fill('60')
        assert panel.bounding_box()['width'] < before * .65
        page.locator('#ks-close').click()
        page.keyboard.press('F1')
        expect(scale).to_have_value('60')
        assert panel.bounding_box()['width'] < before * .65
        page.locator('#ks-nav [data-group="UI"]').click()
        page.locator('#ks-body [data-tab="Appearance"]').click()
        read = "JSON.parse(localStorage.getItem('ksclient.settings.alpha'))"
        effect_keys=('killStyle','markerStyle','shotStyle','trailStyle','damageStyle','indicatorStyle','holeStyle','trailColor')
        def effects():
            state=page.evaluate(read)
            return [state[key] for key in effect_keys]
        original=effects()
        page.locator('[data-palette="Ice"]').click()
        assert page.evaluate(read)['themePreset']=='Ice'
        assert effects()==original
        prompt=page.locator('#ks-theme-restart')
        expect(prompt).to_be_visible()
        expect(prompt).to_contain_text('Apply the selected theme’s effects')
        expect(prompt).to_have_attribute('role','alertdialog')
        expect(prompt.get_by_role('button',name='No',exact=True)).to_be_focused()
        assert prompt.evaluate('el=>el.matches(":modal")')
        page.keyboard.press('Escape')
        expect(prompt).to_be_hidden()
        expect(panel).to_be_visible()
        page.locator('[data-palette="Ice"]').click()
        expect(prompt).to_be_visible()
        prompt.get_by_role('button',name='No',exact=True).click()
        expect(prompt).to_be_hidden()
        assert effects()==original and page.evaluate('restartMessages.length')==0
        page.locator('#ks-close').click()
        assert page.evaluate(read)['themePreset']=='Ice'
        page.evaluate("__KS_CLIENT__.galleryAction('builtin','Volt','KS Client')")
        expect(prompt).to_be_visible()
        assert effects()==original
        prompt.get_by_role('button',name='Yes',exact=True).click()
        assert page.evaluate('restartMessages.length')==1
        page.locator('#ks-close').click()
        current=page.evaluate(read)
        assert current['themePreset']=='Volt' and current['shotStyle']=='Energy' and current['holeStyle']=='Electric'
        assert current['trailStyle']=='Electric Trail'
        page.keyboard.press('F1')
        page.locator('#ks-nav [data-group="Updates"]').click()
        page.locator('#ks-body [data-tab="Updates"]').click()
        auto=page.locator('input[data-setting="autoInstallUpdates"]')
        expect(auto).to_be_checked()
        auto.uncheck()
        page.locator('#ks-close').click()
        assert page.evaluate(read)['autoInstallUpdates'] is False
        assert page.evaluate('updatePrefs.at(-1).autoInstall') is False
