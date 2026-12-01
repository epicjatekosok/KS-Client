"""Exercise the redesigned hub against the current Kirka lobby structure."""
import base64
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


app_dir = Path(__file__).resolve().parents[1] / 'electron-app'
overlay = app_dir / 'overlay'
logo = 'data:image/png;base64,' + base64.b64encode((app_dir / 'assets/ks-logo.png').read_bytes()).decode()
navigation = ('HUB', 'STORE', 'SERVERS', 'QUESTS', 'FRIENDS', 'INVENTORY', 'EDITOR')
menu = ''.join(
    f'<div class="icon-btn {name}" data-action="{name}"><div class="wrapper">'
    f'<svg class="icon"></svg><div class="text-icon">{name}</div></div></div>'
    for name in navigation
)
quests = ''.join(
    f'<div class="subject"><div class="quest"><div class="right">'
    f'<div class="description">{title}</div><span class="progress">12/100</span>'
    '<div class="progress-line"><div class="progress" style="width:12%"></div></div>'
    '<div class="rewards"><div class="list"><span class="reward">1770 xp</span></div></div>'
    '</div></div></div>' for title in ('Score with AR9', 'Get headshots', 'Win with Revolver')
)
invite_cards = ''.join(
    f'<div id="{slot}"><button class="button invite-btn" data-action="{slot}">+'
    '<span class="invite-btn-tip">Add party</span></button></div>'
    for slot in ('invite-left2', 'invite-left1', 'invite-right')
)
hub = f"""
<div class="interface text-2">
  <div class="background"><div class="pattern-bg"></div><div class="bg-radial"></div></div>
  <div id="left-interface" class="left-interface" style="transform: scale(.8)">
    <div class="auth-user"><div class="profile">
      <div class="avatar-info"><canvas width="48" height="48"></canvas><div class="username">#ABCD12</div></div>
      <div class="user-info"><div class="progress-top"><span class="level-value">42</span>
      <span class="exp-values">490 / 500</span></div><div class="progress-line"><div style="width:98%"></div></div></div>
    </div></div>
    <div class="moneys"><div class="money coins">76100</div><div class="money diamonds">19</div></div>
    <button class="special-message-home" data-action="update"><span class="special-message-content">
      <strong class="special-message-title">Ongoing Update</strong><br>
      <span class="special-message-home-text">See what’s changing</span>
    </span></button>
  </div>
  <div id="left-icons" class="left-icons" style="top:120px;height:720px;transform:scale(.8)">{menu}</div>
  <img id="logo" class="logo" src="{logo}" alt="Kirka">
  <div id="play" class="play" style="transform:scale(.8)">
    <div class="play-content">
      <div class="select-region" data-action="region">Oceania</div>
      <div class="play-content-up">
        <button id="create-btn" class="button create-btn" data-action="private">Private</button>
        <button id="join-btn" class="button join-btn" data-action="join">Join</button>
      </div>
      <div class="custom-modes-wrap">
        <button class="button custom-modes-btn" data-action="experiments">User Experiments</button>
        <span class="custom-modes-new">New</span>
      </div>
      <div class="select-mod" data-action="play-settings">Play settings</div>
      <div class="play-row"><button id="play-btn" class="button play-btn" data-action="play">Play</button></div>
    </div>
  </div>
  <div id="lobby-group" class="lobby-group">
    <div id="team-section" class="team-section">
      <div class="player-cont">
        <div class="heads"><div class="levels">42<div class="klo">LVL</div></div>
          <div class="head-right"><div class="clan-tag">ABC</div><div class="nickname">Player42</div></div>
        </div>
        <canvas id="players-lobby" class="players-lobby" width="1920" height="960"></canvas>
      </div>
    </div>
    {invite_cards}
  </div>
  <div id="right-interface" class="right-interface">
    <div id="settings-and-socicons" class="settings-and-socicons">
      <div class="card-cont soc-group orange" data-action="reddit"><svg class="soc-icon svg-icon--__reddit__"></svg></div>
      <div class="card-cont soc-group" data-action="download"><div class="text-soc">CLIENT DOWNLOAD</div></div>
      <div class="card-cont settings" data-action="settings"><svg class="settings-icon"></svg></div>
    </div>
    <div class="quests">
      <div class="expire">Expires in 08:15:12</div>
      <div class="tabs"><div class="daily selected tab" data-action="daily">Daily quests</div>
      <div class="event tab" data-action="event">Event quests</div></div>
      <div class="subjects">{quests}</div>
    </div>
  </div>
</div>
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1672, 'height': 941})
    page.route('https://kirka.io/**', lambda route: route.fulfill(
        body='<!doctype html><style>#app>.interface{position:fixed;inset:0}.left-icons{flex-direction:column}'
             '.heads,.background,.custom-modes-wrap,.invite-btn,.custom-modes-new{position:absolute}'
             '.custom-modes-wrap,.invite-btn{position:relative}'
             '#lobby-group{display:flex;align-items:center;justify-content:center}'
             '#lobby-group [id^="invite-"]{position:absolute;pointer-events:auto}'
             '.settings-and-socicons{pointer-events:auto}.wrapper{justify-content:start}'
             '.icon-btn,.quests .tab,.special-message-home{pointer-events:auto}'
             '.moneys,.reward{display:flex}.profile{display:flex}.badge{display:block}'
             '.progress-line{display:flex}.right{text-align:left}.settings-holder{position:fixed;z-index:20}'
             '</style><div id="app">' + hub + '</div>', content_type='text/html'))
    page.goto('https://kirka.io/')
    page.evaluate("""() => {
      window.calls=[];
      document.addEventListener('click', e => {
        const action=e.target.closest('[data-action]')?.dataset.action;
        if(!action) return;
        calls.push(action);
        if(action==='settings' && !document.querySelector('.settings-holder')){
          document.body.insertAdjacentHTML('beforeend','<section class="settings-holder"><div class="tab-header">Game settings</div></section>');
        }
        if(action==='event'){
          document.querySelector('.quests .daily').classList.remove('selected');
          document.querySelector('.quests .event').classList.add('selected');
        }
      });
      window.playerCanvas=document.querySelector('#players-lobby');
      window.firstPlayButton=document.querySelector('#play-btn');
    }""")
    for name in ('game_runtime.js', 'overlay.js'):
        page.add_script_tag(content=(overlay / name).read_text(encoding='utf8'))
    args = json.dumps([(overlay / 'lobby_layout.css').read_text(encoding='utf8'), logo])
    page.add_script_tag(content=(overlay / 'lobby_layout.js').read_text(encoding='utf8') + f'(...{args});')
    page.add_script_tag(content=(overlay / 'lobby_controls.js').read_text(encoding='utf8'))

    root = page.locator('#app > .ks-lobby-layout')
    expect(root.locator('.ks-lobby-brand')).to_have_count(1)
    expect(page.locator('#ks-gear')).to_be_hidden()
    assert page.evaluate('document.querySelector("#players-lobby")===playerCanvas && document.querySelector("#play-btn")===firstPlayButton')
    for width, height in ((1672, 941), (1280, 800), (800, 500)):
        page.set_viewport_size({'width':width, 'height':height})
        left = root.locator('#left-icons').bounding_box()
        stage = root.locator('.heads').bounding_box()
        right = root.locator('#play').bounding_box()
        quests_box = root.locator('.quests').bounding_box()
        account = root.locator('#left-interface').bounding_box()
        assert account['y'] + account['height'] <= left['y'] + 1
        assert left['x'] + left['width'] < stage['x'] < stage['x'] + stage['width'] < right['x']
        assert quests_box['y'] + quests_box['height'] < right['y'] + 1, (width, height, quests_box, right)
        assert page.evaluate('document.querySelector("#players-lobby").width') == 1920
        assert root.locator('#play-btn').bounding_box()['y'] < height
    page.set_viewport_size({'width':1672, 'height':941})
    actions = [*navigation, 'update', 'daily', 'event', 'region', 'private', 'join', 'experiments',
               'play-settings', 'play', 'invite-left2', 'invite-left1', 'invite-right', 'reddit', 'download']
    for action in actions:
        root.locator(f'[data-action="{action}"]').click()
    expect(root.locator('.quests .tab.selected')).to_have_text('Event quests')
    root.locator('[data-action=INVENTORY]').focus()
    page.keyboard.press('Enter')
    assert page.evaluate('calls') == actions + ['INVENTORY']
    expect(root.locator('.username')).to_have_text('#ABCD12')
    expect(root.locator('.coins')).to_have_text('76100')
    expect(root.locator('.nickname')).to_have_text('Player42')

    root.locator('[data-action=settings]').click()
    page.locator('.ks-settings-entry').click()
    assert page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    page.locator('#ks-close').click()
    page.evaluate("document.querySelector('.settings-holder').remove()")

    page.evaluate("history.pushState({},'', '/store'); window.__KS_GAME_RUNTIME__.refresh()")
    expect(root).to_have_count(0)
    expect(page.locator('#ks-gear')).to_be_visible()
    page.evaluate("history.pushState({},'', '/'); window.__KS_GAME_RUNTIME__.refresh()")
    expect(root.locator('.ks-lobby-brand')).to_have_count(1)
    page.evaluate('(markup) => {document.querySelector("#app").innerHTML=markup;}', hub)
    expect(root.locator('.ks-lobby-brand')).to_have_count(1)
    root.locator('#play-btn').click()
    assert page.evaluate('calls.at(-1)') == 'play'
    page.evaluate("history.pushState({},'', '/games/demo'); document.querySelector('#app').innerHTML='<div class=desktop-game-interface><canvas id=game></canvas></div>';")
    expect(root).to_have_count(0)
    expect(page.locator('.desktop-game-interface')).to_be_visible()
    assert page.evaluate('document.querySelectorAll(".ks-lobby-brand").length') == 0
    browser.close()

print('PASS: native lobby actions, responsive three-column layout, route changes and remounts')
