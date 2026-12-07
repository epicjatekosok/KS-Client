"""Reproduce the native loadout wrap and verify a reversible visual pause."""
from base64 import b64encode
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


app = Path(__file__).resolve().parents[1] / "electron-app"
overlay = app / "overlay"
texture = "data:image/webp;base64," + b64encode((app / "assets/no-texture.webp").read_bytes()).decode()
keys = [f"SETTINGS___SETTING/BLOCKS___SETTING/{key}___SETTING" for key in ("RENDER_TEXTURE", "TEXTURE_URL")]
native_values = ["0", json.dumps("https://kirka.io/assets/img/previous.webp")]
cards = "".join(f'<button class="gun"><span class="name-gun">{name}</span></button>'
                for name in ("LAR", "Shark", "Bayonet"))
inventory = f"""
<!doctype html>
<style>
  .inventory {{position:relative;display:flex;width:min(760px,85vw);height:250px}}
  .left {{width:50%;background:rgb(24,45,71)}}
  .avatar {{height:170px;background:rgb(14,32,63)}}
  .subjects {{width:50%;background:rgb(50,72,97)}}
  .bottom {{box-sizing:border-box;position:absolute;bottom:0;width:50%;display:flex;flex-wrap:wrap;gap:4px}}
  .gun {{box-sizing:border-box;flex:none;width:33.33%;height:64px;background:rgb(29,53,78)}}
  #native-probe {{color:rgb(39,70,94)}}
</style>
<div id="app">
  <div id="view"><div class="inventory">
    <div class="left"><div class="avatar">Player</div><div class="bottom">{cards}</div></div>
    <div class="subjects"><div class="subject">SKINS</div></div>
  </div></div>
  <div id="native-probe">Player stats</div>
</div>
"""

with sync_playwright() as pw, pw.chromium.launch() as browser:
    page = browser.new_page(viewport={"width": 960, "height": 720})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://kirka.io/**", lambda route: route.fulfill(content_type="text/html", body=inventory))
    page.add_init_script("window.__KS_NO_TEXTURE_ASSET__=" + json.dumps({"textureUrl": texture}))
    page.add_init_script(path=overlay / "no_texture.js")
    page.goto("https://kirka.io/inventory")
    page.evaluate("""([keys, values]) => {
        keys.forEach((key, index) => localStorage.setItem(key, values[index]));
        localStorage.setItem('ksclient.shared-appearance','1');
        localStorage.setItem('ksclient.settings.alpha', JSON.stringify({
            themePreset:'Ice', markerStyle:'Diamond', shotStyle:'Fire',
            customCSSEnabled:true, customCSS:'#native-probe{color:#16dd91 !important}'
        }));
        localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_ENABLED___SETTING','1');
        localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_PREDICT___SETTING','0');
    }""", [keys, native_values])
    with page.expect_navigation():
        assert page.evaluate("__KS_NO_TEXTURE__.change(true)")
    page.evaluate("window.sent=[];window.__KS_NATIVE__={post:message=>sent.push(message)};")
    for name in ("combat_graphics.js", "game_runtime.js", "overlay.js", "kirka_menu_scope.js"):
        page.add_script_tag(path=overlay / name)
    page.add_style_tag(path=overlay / "lobby_theme.css")
    assert page.evaluate("Boolean(window.__KS_COMBAT_GRAPHICS__)")

    left = page.locator(".inventory > .left")
    loadout = left.locator("> .bottom")
    for width in (960, 620, 420):
        page.set_viewport_size({"width": width, "height": 720})
        assert loadout.evaluate("""row => {
            const parent = row.getBoundingClientRect();
            const guns = [...row.querySelectorAll('.gun')].map(gun => gun.getBoundingClientRect());
            return guns.length===3 && guns.every(gun=>gun.y===guns[0].y) &&
                guns[0].left>=parent.left && guns[2].right<=parent.right+1 &&
                guns[0].right<=guns[1].left && guns[1].right<=guns[2].left;
        }""")
    page.set_viewport_size({"width": 960, "height": 720})
    themed_left = left.evaluate("el=>getComputedStyle(el).background")
    themed_gun = loadout.locator(".gun").first.evaluate("el=>getComputedStyle(el).background")
    assert "linear-gradient" in themed_left and "linear-gradient" in themed_gun
    expect(left.locator(".avatar")).to_have_css("background-color", "rgba(0, 0, 0, 0)")
    expect(page.locator("#native-probe")).to_have_css("color", "rgb(22, 221, 145)")
    page.keyboard.press("F1")
    page.locator('#ks-nav [data-group="Graphics"]').click()
    master = page.locator('[data-setting="customVisualsEnabled"]')
    no_texture = page.locator('input[data-map-no-texture]')
    expect(master).to_be_checked()
    expect(no_texture).to_be_checked()
    master.uncheck()

    expect(page.locator('html[data-ks-visuals-off]')).to_have_count(1)
    expect(page.locator('html[data-ks-game-theme]')).to_have_count(0)
    expect(page.locator("#native-probe")).to_have_css("color", "rgb(39, 70, 94)")
    expect(left).to_have_css("background-color", "rgb(24, 45, 71)")
    expect(loadout.locator(".gun").first).to_have_css("background-color", "rgb(29, 53, 78)")
    expect(no_texture).to_be_checked()
    expect(no_texture).to_be_disabled()
    expect(page.locator('[data-action="reload-visuals"]')).to_be_enabled()
    assert page.evaluate("keys=>keys.map(key=>localStorage.getItem(key))", keys) == native_values
    assert page.evaluate("sent.at(-1).type==='resource-visuals' && !sent.at(-1).enabled")

    master.check()
    expect(no_texture).to_be_enabled()
    expect(no_texture).to_be_checked()
    expect(page.locator('[data-action="reload-visuals"]')).to_have_count(0)
    assert left.evaluate("el=>getComputedStyle(el).background") == themed_left
    assert loadout.locator(".gun").first.evaluate("el=>getComputedStyle(el).background") == themed_gun
    assert page.evaluate("keys=>keys.map(key=>localStorage.getItem(key))", keys) == ["1", json.dumps(texture)]
    assert page.evaluate("sent.filter(message=>message.type==='resource-visuals').at(-1)?.enabled===true")

    master.uncheck()
    with page.expect_navigation():
        page.locator('[data-action="reload-visuals"]').click(no_wait_after=True)
    page.add_script_tag(path=overlay / "combat_graphics.js")
    assert page.evaluate("""() => {
        const saved=JSON.parse(localStorage.getItem('ksclient.settings.alpha'));
        return !saved.customVisualsEnabled && saved.themePreset==='Ice' && saved.shotStyle==='Fire' &&
            !window.__KS_COMBAT_GRAPHICS__ && __KS_NO_TEXTURE__.enabled();
    }""")
    assert not errors, errors

print("PASS: inventory loadout, visual pause and restore, native texture settings and reload")
