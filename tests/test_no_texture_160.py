"""Verify restoring both native Kirka values across a game-page reload."""
from base64 import b64encode
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

app = Path(__file__).resolve().parents[1] / "electron-app"
texture = "data:image/webp;base64," + b64encode((app / "assets/no-texture.webp").read_bytes()).decode()
asset = json.dumps({"textureUrl": texture})
texture_script = "window.__KS_NO_TEXTURE_ASSET__=" + asset + ";\n" + (app / "overlay/no_texture.js").read_text()
prefix = "SETTINGS___SETTING/BLOCKS___SETTING/"
keys = [prefix + "RENDER_TEXTURE___SETTING", prefix + "TEXTURE_URL___SETTING"]

with sync_playwright() as pw, pw.chromium.launch() as browser:
    page = browser.new_page()
    page.route("https://kirka.io/**", lambda route: route.fulfill(content_type="text/html", body="<div id='app' class='interface'></div>"))
    page.add_init_script(texture_script)
    page.goto("https://kirka.io/")

    def current():
        return page.evaluate("keys=>keys.map(key=>localStorage.getItem(key))", keys)

    def toggle(value):
        with page.expect_navigation():
            assert page.evaluate("value=>__KS_NO_TEXTURE__.change(value)", value)

    def original(values):
        page.evaluate("([keys,values])=>keys.forEach((key,i)=>values[i]===null?localStorage.removeItem(key):localStorage.setItem(key,values[i]))", [keys, values])

    previous = ["0", json.dumps("https://example.com/previous.webp")]
    original(previous)
    page.add_script_tag(path=app / "overlay/overlay.js")
    page.keyboard.press("F1")
    page.locator('#ks-nav [data-group="Other"]').click()
    page.locator('#ks-body [data-tab="Other"]').click()
    control = page.locator("input[data-map-no-texture]")
    expect(control).not_to_be_checked()
    with page.expect_navigation():
        control.click(no_wait_after=True)
    assert current() == ["1", json.dumps(texture)]
    assert page.evaluate("__KS_NO_TEXTURE__.enabled()")
    toggle(False)
    assert current() == previous

    original([None, None])
    toggle(True)
    toggle(False)
    assert current() == [None, None]

    toggle(True)
    replacement = ["0", json.dumps("https://example.com/new.webp")]
    original(replacement)
    toggle(False)
    assert current() == replacement
    page.goto("https://kirka.io/games/test")
    assert not page.evaluate("__KS_NO_TEXTURE__.writable()")
    assert not page.evaluate("__KS_NO_TEXTURE__.change(true)")
    assert current() == replacement

print("PASS: bundled texture, native settings restore across reload, and match protection")
