"""The native lobby theme must paint existing elements without changing geometry or handlers."""
import base64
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
native_css = """
#app > .interface { position:relative; font:16px sans-serif; min-height:440px }
.background { position:absolute; inset:0; z-index:-1; background:#26335b }
#left-interface,#left-icons,#play,#lobby-group,#right-interface { display:inline-block; vertical-align:top; width:17%; }
#logo { width:48px; vertical-align:top; }
.icon-btn,.button,.tab,.settings,.quest { background:#3b4975; border:2px solid #26335b; }
.play-btn { background:#6a8b25; }
.progress-line { display:flex; background:#52659d; }
.progress-line > .progress { height:4px; background:#8b9b25; }
#settings-and-socicons { display:flex; gap:4px; }
.settings-holder { position:fixed; top:20%; left:25%; z-index:20; }
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1672, 'height': 941})
    page.route('https://kirka.io/**', lambda route: route.fulfill(
        body='<!doctype html><style>' + native_css + '</style><div id="app">' + hub + '</div>',
        content_type='text/html'))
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
      window.originalMarkup = document.querySelector('#app').outerHTML;
      window.originalNodes = [...document.querySelectorAll('#app *')];
      window.boxes = () => originalNodes.map(el => {
        const {x,y,width,height} = el.getBoundingClientRect();
        return [x,y,width,height];
      });
    }""")
    for name in ('game_runtime.js', 'overlay.js', 'lobby_controls.js'):
        page.add_script_tag(content=(overlay / name).read_text(encoding='utf8'))

    before = page.evaluate('boxes()')
    check_style = "(sel) => getComputedStyle(document.querySelector(sel)).backgroundImage"
    assert page.evaluate(check_style, '#play-btn') == 'none'
    assert page.evaluate(check_style, '#left-icons .HUB') == 'none'
    assert page.evaluate(check_style, '#right-interface .quest') == 'none'
    theme = page.add_style_tag(content=(overlay / 'lobby_theme.css').read_text(encoding='utf8'))
    assert page.evaluate("document.querySelector('#app').outerHTML === originalMarkup")
    assert page.evaluate('originalNodes.every((el,i) => el === document.querySelectorAll("#app *")[i])')
    assert page.evaluate('boxes()') == before
    for target in ('#play-btn', '#left-icons .HUB', '#left-icons .STORE', '#right-interface .quest',
                   '#right-interface .daily', '#lobby-group .invite-btn', '#left-interface .money'):
        assert 'gradient(' in page.evaluate(check_style, target), target
    expect(page.locator('#ks-gear')).to_be_hidden()

    actions = [*navigation, 'update', 'daily', 'event', 'region', 'private', 'join', 'experiments',
               'play-settings', 'play', 'invite-left2', 'invite-left1', 'invite-right', 'reddit', 'download']
    for action in actions:
        page.locator(f'[data-action="{action}"]').click()
    assert page.evaluate('calls') == actions
    expect(page.locator('.quests .tab.selected')).to_have_text('Event quests')
    assert 'gradient(' in page.evaluate(check_style, '#right-interface .event')
    page.locator('[data-action=settings]').click()
    page.locator('.ks-settings-entry').click()
    assert page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    page.locator('#ks-close').click()

    page.set_viewport_size({'width':800, 'height':500})
    themed_small = page.evaluate('boxes()')
    theme.evaluate('(el) => { el.disabled = true }')
    assert page.evaluate('boxes()') == themed_small
    theme.evaluate('(el) => { el.disabled = false }')

    page.evaluate("""() => {
      history.pushState({}, '', '/games/test');
      document.querySelector('#app').innerHTML =
        '<div class="desktop-game-interface"><div id="play"><button id="play-btn" class="button play-btn">Match</button></div><canvas id="game"></canvas></div>';
    }""")
    assert page.evaluate(check_style, '#play-btn') == 'none'
    expect(page.locator('#ks-gear')).to_be_visible()
    page.evaluate("""() => {
      history.pushState({}, '', '/');
      const original = new DOMParser().parseFromString(originalMarkup, 'text/html');
      document.querySelector('#app').innerHTML = original.querySelector('#app').innerHTML;
    }""")
    assert 'gradient(' in page.evaluate(check_style, '#play-btn')
    expect(page.locator('#settings-and-socicons > *')).to_have_count(3)
    browser.close()

print('PASS: native lobby colors preserve the DOM, geometry, controls and route isolation')
