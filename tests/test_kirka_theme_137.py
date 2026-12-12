"""Exercise the native lobby and the aspect-preserving Kirka menu theme."""
import base64
from hashlib import sha256
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


app_dir = Path(__file__).resolve().parents[1] / 'electron-app'
overlay = app_dir / 'overlay'
logo = 'data:image/png;base64,' + base64.b64encode((app_dir / 'assets/ks-logo.png').read_bytes()).decode()
plaza = (app_dir / 'assets/lobby-plaza.webp').read_bytes()
assert sha256(plaza).hexdigest() == '8cc1624bbdb94c99c1bdb9aef07d77b8bf8ba6708a2d28d2f226cdedbe34e5dd'
theme_css = (overlay / 'lobby_theme.css').read_text(encoding='utf8')
theme_css += '#app > .interface { --ks-lobby-plaza:url(data:image/webp;base64,' + base64.b64encode(plaza).decode() + '); }'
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
    <button class="button daily-rewards-btn rectangle pulse" data-action="daily-streak"><div class="text">Daily streak</div></button>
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
      <div class="play-row"><button id="play-btn" class="button play-btn shiny" data-action="play"><div class="text">Play</div></button></div>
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
#app > .interface { position:relative; font:16px sans-serif; min-height:calc(100vh - 16px) }
.background { position:absolute; inset:0; z-index:-1; background:#26335b }
#left-interface,#left-icons,#play,#lobby-group,#right-interface { display:inline-block; vertical-align:top; width:17%; }
#logo { width:48px; vertical-align:top; }
.icon-btn,.button,.tab,.settings,.quest { background:#3b4975; border:2px solid #26335b; }
#play-btn { display:block; width:100%; height:96px; background:#6a8b25; }
#play-btn > .text { font:italic 600 42px serif; text-shadow:1px 1px black; -webkit-text-stroke:1px; }
.daily-rewards-btn { animation:fixture-pulse 2s infinite; border-block-color:#286cd4; }
.daily-rewards-btn::after { content:""; position:absolute; border-block:2px solid #286cd4; }
.shiny::before { content:""; position:absolute; animation:fixture-pulse 3s infinite; }
@keyframes fixture-pulse { from {opacity:.85} to {opacity:1} }
.progress-line { display:flex; background:#52659d; }
#team-section { position:relative; margin-top:42vh; }
#players-lobby { width:100%; }
.section-probe { background:var(--WNMmwnWw-5, #3b4975); }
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
      localStorage.setItem('ksclient.shared-appearance','1');
      localStorage.setItem('ksclient.settings.alpha',JSON.stringify({gameFontEnabled:false}));
      window.calls=[];
      window.sent=[]; window.__KS_NATIVE__={post:message=>sent.push(message)};
      document.addEventListener('click', e => {
        const action=e.target.closest('[data-action]')?.dataset.action;
        if(!action) return;
        calls.push(action);
        if(action==='settings' && !document.querySelector('.settings-holder')){
          document.body.insertAdjacentHTML('beforeend','<section class="settings-holder"><div class="tab-header">' +
            '<div class="text-2 tab active" data-v-native>General</div><div class="text-2 tab" data-v-native>Graphics</div></div></section>');
        }
        if(action==='event'){
          document.querySelector('.quests .daily').classList.remove('selected');
          document.querySelector('.quests .event').classList.add('selected');
        }
      });
      window.originalMarkup = document.querySelector('#app').outerHTML;
      window.originalNodes = [...document.querySelectorAll('#app *')];
      window.boxes = () => originalNodes.filter(el=>!el.matches("#play-btn > .text")).map(el => {
        const {x,y,width,height} = el.getBoundingClientRect();
        return [x,y,width,height];
      });
    }""")
    for name in ('game_runtime.js', 'overlay.js', 'kirka_menu_scope.js'):
        page.add_script_tag(content=(overlay / name).read_text(encoding='utf8'))

    before = page.evaluate('boxes()')
    check_style = "(sel) => getComputedStyle(document.querySelector(sel)).backgroundImage"
    assert page.evaluate(check_style, '#play-btn') == 'none'
    assert page.evaluate(check_style, '#left-icons .HUB') == 'none'
    assert page.evaluate(check_style, '#right-interface .quest') == 'none'
    theme = page.add_style_tag(content=theme_css)
    assert page.evaluate("""() => {
      const current=document.querySelector('#app').cloneNode(true);
      current.querySelector('.background').removeAttribute('style');
      return current.outerHTML===originalMarkup;
    }""")
    assert page.evaluate('originalNodes.every((el,i) => el === document.querySelectorAll("#app *")[i])')
    assert page.evaluate('boxes()') == before
    for target in ('#play-btn', '#left-icons .HUB', '#left-icons .STORE', '#right-interface .quest',
                   '#right-interface .daily', '#lobby-group .invite-btn', '#left-interface .money'):
        assert 'gradient(' in page.evaluate(check_style, target), target
    daily=page.locator('.daily-rewards-btn')
    expect(daily).to_have_css('animation-name','none')
    expect(daily).to_have_css('border-top-color','rgba(0, 0, 0, 0)')
    assert daily.evaluate('el => getComputedStyle(el,"::after").borderBottomWidth')=='0px'
    play=page.locator('#play-btn')
    expect(play.locator('.text')).to_have_css('font-style','normal')
    expect(play.locator('.text')).to_have_css('color','rgb(255, 255, 255)')
    expect(page.locator('#left-icons .HUB .text-icon')).to_have_css('color','rgb(255, 255, 255)')
    expect(play.locator('.text')).to_have_css('text-shadow','none')
    primary=page.evaluate(check_style,'#play-btn')
    assert primary==page.evaluate(check_style,'#left-icons .HUB')
    expect(play).to_have_css('box-shadow','none')
    expect(page.locator('#left-icons .HUB')).to_have_css('box-shadow','none')
    assert play.evaluate('el => getComputedStyle(el,"::before").animationName')=='none'
    expect(page.locator('#ks-gear')).to_be_hidden()

    stage = page.locator('#team-section')
    assert stage.evaluate("""el => {
      const inner=getComputedStyle(el,'::before'),outer=getComputedStyle(el,'::after');
      const paint=document.createElement('canvas').getContext('2d');
      paint.fillStyle=inner.borderTopColor;
      paint.fillRect(0,0,1,1);
      const [red,green,blue]=paint.getImageData(0,0,1,1).data;
      return inner.pointerEvents==='none' && outer.pointerEvents==='none' &&
        inner.left===outer.left && inner.top===outer.top &&
        parseFloat(outer.width)>2.35*parseFloat(inner.width) &&
        Number(outer.zIndex)<Number(inner.zIndex) &&
        red>235 && green>195 && blue<175;
    }""")
    assert 'data:image/webp;base64,' in page.evaluate(check_style, '#app > .interface > .background')

    def aligned_floor():
        return page.evaluate("""() => {
          const scene=document.querySelector('.background'),team=document.querySelector('#team-section');
          const box=scene.getBoundingClientRect(),stage=team.getBoundingClientRect();
          const size=getComputedStyle(scene).backgroundSize.split(', ').find(value=>/^auto [0-9]+px$/.test(value)).split(' ');
          const top=parseFloat(scene.style.getPropertyValue('--ks-plaza-top'));
          const height=parseFloat(size[1]);
          const lightX=parseFloat(scene.style.getPropertyValue('--ks-plaza-light-x'));
          const lightY=parseFloat(scene.style.getPropertyValue('--ks-plaza-light-y'));
          const scale=box.width/scene.clientWidth;
          const nativeScale=stage.width/team.offsetWidth;
          return top<=0 && top+height>=box.height-1 && height*1500/844>=box.width-1 &&
            Math.abs(box.top+top+.76*height-stage.top-.84*stage.height)<1 &&
            Math.abs(lightX*scale+box.left-stage.left-stage.width/2-110*nativeScale)<1 &&
            Math.abs(lightY*box.height/scene.clientHeight+box.top-stage.top-.84*stage.height)<1;
        }""")

    assert aligned_floor()
    page.add_script_tag(content=(overlay / 'lobby_controls.js').read_text(encoding='utf8'))
    toolbar = page.locator('#settings-and-socicons')
    expect(toolbar.locator(':scope > :visible')).to_have_count(3)
    expect(toolbar.locator('[data-action=reddit]')).to_be_hidden()
    expect(toolbar.locator('[data-action=download]')).to_be_hidden()
    assert toolbar.locator(':scope > :visible').evaluate_all("els => els.map(el => el.dataset.ksEntry || el.dataset.action)") == [
        'community', 'settings', 'settings'
    ]
    discord = toolbar.get_by_role('button', name='Kirka Stats Discord')
    expect(discord.locator('svg[data-ks-icon=discord] path')).to_have_count(1)
    discord.focus()
    page.keyboard.press('Enter')
    assert page.evaluate("sent.filter(m => m.type==='discord-community').length") == 1
    assert "shell.openExternal('https://discord.gg/cxP386yGjk')" in (app_dir / 'main.cjs').read_text()
    toolbar.locator('.ks-settings-control').click()
    assert page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    page.locator('#ks-close').click()

    actions = [*navigation, 'update', 'daily', 'event', 'region', 'private', 'join', 'experiments',
               'play-settings', 'play', 'invite-left2', 'invite-left1', 'invite-right']
    for action in actions:
        page.locator(f'[data-action="{action}"]').click()
    assert page.evaluate('calls') == actions
    expect(page.locator('.quests .tab.selected')).to_have_text('Event quests')
    assert 'gradient(' in page.evaluate(check_style, '#right-interface .event')
    page.locator('[data-action=settings]').click()
    assert 'gradient(' in page.evaluate(check_style, '.settings-holder')
    page.locator('.ks-settings-entry').click()
    assert page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    page.locator('#ks-close').click()
    page.locator('.settings-holder').evaluate('el => el.remove()')

    page.set_viewport_size({'width':800, 'height':500})
    page.wait_for_function("""() =>
      Math.abs(document.querySelector('.background').getBoundingClientRect().top+
        parseFloat(document.querySelector('.background').style.getPropertyValue('--ks-plaza-top'))+
        .76*parseFloat(document.querySelector('.background').style.getPropertyValue('--ks-plaza-size').split(' ')[1])-
        document.querySelector('#team-section').getBoundingClientRect().top-
        .84*document.querySelector('#team-section').getBoundingClientRect().height)<1""")
    assert aligned_floor()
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
    expect(page.locator('#settings-and-socicons > :visible')).to_have_count(3)
    expect(page.locator('#settings-and-socicons .ks-lobby-control')).to_have_count(2)

    page.locator('.ks-settings-control').click()
    page.locator('.ks-tab[data-group="UI"]').click()
    page.locator('.ks-subtab[data-tab="Interface"]').click()
    assert page.locator('[data-setting="buttonSounds"]').count()==0
    assert not (overlay/'menu_hover.js').exists()
    page.locator('#ks-close').click()

    for action, modal in [
        ('private','<div class="create-modal">'),
        ('join','<div id="join-modal-modal">'),
        ('play-settings','<div class="play-settings-modal">'),
        ('experiments','<div class="user-experiments-modal">'),
        ('invite-right','<div class="vm--modal">'),
        ('invite-left1','<div class="party-modal">'),
    ]:
        page.evaluate("""([action,markup])=>{
          document.querySelector('[data-action="'+action+'"]').addEventListener('click',()=>{
            document.body.insertAdjacentHTML('beforeend',markup+'<section class="modal-content modal-enter-active">'+
              '<button class="button">Fixture control</button></section></div>');
            const panel=document.querySelector('.modal-enter-active');
            panel.style.cssText='background:#284e82;backdrop-filter:blur(16px);transition:all 2s .4s';
          },{once:true});
        }""", [action,modal])
        page.locator(f'[data-action="{action}"]').click()
        panel=page.locator('.modal-enter-active')
        expect(panel).to_be_visible()
        assert 'gradient(' in panel.evaluate('el => getComputedStyle(el).backgroundImage')
        expect(panel).to_have_css('transition-property','opacity, transform')
        expect(panel).to_have_css('transition-duration','0.14s')
        expect(panel).to_have_css('backdrop-filter','none')
        panel.evaluate('el => el.parentElement.remove()')

    # Representative nested routes all mount their own controls under the same app.
    paths = (
        '/store', '/store/chests/preview', '/crafting', '/servers', '/servers/parkour',
        '/quests/daily', '/quests/weekly/rewards', '/friends/requests', '/friends/online',
        '/inventory', '/inventory/item/preview', '/hub', '/hub/today',
        '/hub/ranked/leaderboard', '/hub/clans/my-clan', '/hub/clans/champions-league',
        '/hub/clans/clan-war', '/hub/market/item/preview', '/hub/live/channel', '/hub/kirkatv',
        '/hub/news/article', '/hub/terms/privacy', '/daily-streak', '/settings'
    )
    for path in paths:
        page.evaluate("""path => {
          history.pushState({},'', path);
          document.querySelector('#app').innerHTML =
            '<section class="section-probe"><div class="page-background" style="background:#2b4a81"><div class="bg-radial" style="background:#7398ce"></div></div><div class="card-cont">Panel</div>' +
            '<button class="tab selected">Selected</button><button class="button">Action</button></section>' +
            '<div id="view"><div class="background mobile-fullscreen"><div class="container" style="background:linear-gradient(#26304c,#202639)">' +
            '<div class="top-bar">Native header</div><div class="container-games"><div class="preview" style="background:#435379 url(map.jpg)">' +
            '<button class="spectate-btn">Spectate</button></div></div>' +
            '<button class="long-card" style="background:linear-gradient(#26bfff,#4058ec)">Chest</button>' +
            '<div class="daily-streak"><div class="day-card">Day 1</div></div></div></div></div>';
        }""", path)
        assert page.evaluate("document.documentElement.hasAttribute('data-ks-kirka-menu')"), path
        assert page.locator('.section-probe').evaluate("el => getComputedStyle(el).backgroundColor") == 'rgb(30, 31, 38)', path
        assert 'repeating-linear-gradient' in page.evaluate(check_style, '.page-background'), path
        expect(page.locator('.page-background .bg-radial')).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
        assert 'gradient(' in page.evaluate(check_style, '.card-cont'), path
        assert 'gradient(' in page.evaluate(check_style, '.tab.selected'), path
        assert 'gradient(' in page.evaluate(check_style, '.button'), path
        panel_paint=page.evaluate(check_style,'#view > .background > .container')
        assert 'gradient(' in panel_paint and 'rgb(38, 48, 76)' not in panel_paint and 'rgb(32, 38, 57)' not in panel_paint,path
        assert 'gradient(' in page.evaluate(check_style,'#view .top-bar'),path
        assert 'gradient(' in page.evaluate(check_style,'#view .spectate-btn'),path
        assert 'gradient(' in page.evaluate(check_style,'#view .day-card'),path
        assert 'map.jpg' in page.evaluate(check_style,'#view .preview'),path
        assert 'rgb(38, 191, 255)' in page.evaluate(check_style,'#view .long-card'),path

    # Native pause controls, HUD fields and round results share the theme.
    page.evaluate("""() => {
      history.pushState({}, '', '/hub/ranked/match');
      const stripes='<div><div class="border-top">Top</div><div class="border-bottom">Bottom</div></div>';
      document.querySelector('#app').innerHTML =
        '<div class="game-interface"><div class="desktop-game-interface"><button class="button">Match control</button>' +
        '<div class="state-cont"><div class="cont-hp"><div class="hp-progress" style="width:37%;background:#c94437">37</div></div>' +
        '<div class="cont-endurance"><div class="endurance-progress" style="width:64%"></div></div></div>' +
        '<div class="chat-position"><div class="messages-cont" style="background:#3b4975">Native chat</div></div>' +
        '<div class="script-ui"><div class="ui-cell bg-panel"><span class="cell-value">7:42</span></div></div>' +
        '<div class="weapons-cont"><img class="weapon-img" alt="Native weapon"></div></div>' +
        '<div class="esc-interface" style="background:#272f47"><div class="left-container"><div class="player-list">' +
        '<div class="player-cont" style="background:#2f3957">Player</div></div></div>' +
        '<div class="right-container" style="background:#2f3957"><div class="head"><div class="head-right">' +
        '<button class="button right-btn invite2 rectangle">Invite'+stripes+'</button></div></div>' +
        '<div id="change-container" class="change-container"><div class="gun" style="background:#303957">Weapon</div>' +
        '<div class="nade-card selected" style="background:#303957">Grenade</div></div>' +
        '<div id="cont-continue"><button id="continue" class="button continue">' +
        '<div class="text text-2">Continue</div>'+stripes+'</button></div></div></div>' +
        '<div class="end-modal" style="background:#272f47"><div class="list-cont"><div class="item">42</div></div>' +
        '<div class="next-vote"><button class="choice open" style="background-image:url(map.jpg)">Vote</button>' +
        '<div class="progress-line"><div class="progress" style="width:23%"></div></div></div>' +
        '<div class="next-round"><div class="progress-line"><div class="progress" style="width:29%"></div></div></div>' +
        '</div></div>';
      for (const selector of ['#continue','.next-vote .choice']) {
        const node=document.querySelector(selector);
        node.onclick=()=>calls.push(selector);
      }
      document.body.insertAdjacentHTML('beforeend',
        '<div class="vm--container"><div class="vm--overlay"></div><div class="vm--modal"><div id="settings-modal" class="wrapper-modal">' +
        '<div class="container-card"><div class="settings-holder"><button class="button">Graphics slider</button>' +
        '<div class="tab-header"><div class="text-2 tab active" data-v-native>General</div><div class="text-2 tab" data-v-native>Mods</div>' +
        '</div></div></div></div></div></div>');
    }""")
    assert page.evaluate(check_style, '.desktop-game-interface .button') == 'none'
    assert 'gradient(' in page.evaluate(check_style, '.settings-holder .button')
    for selector in ('.esc-interface .right-container','.esc-interface .player-cont',
                     '.esc-interface .gun','.esc-interface .invite2','#continue'):
        assert 'gradient(' in page.evaluate(check_style, selector), selector
    expect(page.locator('#continue .text')).to_have_css('color','rgb(255, 255, 255)')
    expect(page.locator('#continue .text')).to_have_css('text-shadow','none')
    expect(page.locator('#continue')).to_have_css('box-shadow','none')
    assert all(value=='none' for value in page.locator('.esc-interface :is(.border-top,.border-bottom)')
               .evaluate_all('els=>els.map(el=>getComputedStyle(el).display)'))
    assert page.locator('.hp-progress').evaluate('el=>el.style.width')=='37%'
    expect(page.locator('.hp-progress')).to_have_css('background-color','rgb(201, 68, 55)')
    assert page.locator('.next-vote .progress').evaluate('el=>el.style.width')=='23%'
    assert 'map.jpg' in page.evaluate(check_style,'.next-vote .choice')
    paint = """() => ['#continue','.hp-progress','.ui-cell','.chat-position .messages-cont','.end-modal',
      '.next-vote .progress','.next-round .progress']
      .map(sel=>getComputedStyle(document.querySelector(sel)).background)"""
    amber=page.evaluate(paint)
    page.evaluate("__KS_CLIENT__.galleryAction('builtin','Ice','KS Client')")
    changed=page.evaluate(paint)
    assert all(a!=b for a,b in zip(amber,changed)),changed
    page.get_by_role('alertdialog').get_by_role('button',name='No',exact=True).click()
    page.evaluate("__KS_CLIENT__.galleryAction('builtin','Amber','KS Client')")
    page.get_by_role('alertdialog').get_by_role('button',name='No',exact=True).click()
    page.locator('#ks-close').click()
    page.locator('#continue').evaluate('el=>el.click()')
    page.locator('.next-vote .choice').evaluate('el=>el.click()')
    assert page.evaluate('calls.slice(-2)')==['#continue','.next-vote .choice']
    expect(page.locator('.esc-interface .nade-card')).to_have_css('background-color','rgb(88, 58, 29)')
    page.evaluate('__KS_CLIENT__.open()')
    page.locator('[data-group="Graphics"]').click()
    page.locator('[data-preset="Performance"]').click()
    expect(page.locator('.esc-interface .gun')).to_have_css('background-color','rgb(48, 57, 87)')
    assert page.evaluate(check_style,'.hp-progress')=='none'
    assert page.evaluate(check_style,'.end-modal')=='none'
    assert page.evaluate(check_style, '#settings-modal > .container-card') == 'none'
    page.locator('[data-preset="Custom"]').click()
    assert 'gradient(' in page.evaluate(check_style, '.esc-interface .gun')
    page.locator('#ks-close').click()
    assert 'gradient(' in page.evaluate(check_style, '#settings-modal > .container-card')
    settings_entry=page.locator('#settings-modal .ks-settings-entry')
    expect(settings_entry).to_be_visible()
    assert settings_entry.evaluate('el => el.matches(".text-2.tab[data-v-native]:not(.active)")')
    assert page.evaluate(check_style, '#settings-modal .tab:not(.active,.ks-settings-entry)') == page.evaluate(check_style, '#settings-modal .ks-settings-entry')
    settings_entry.focus()
    page.keyboard.press('Enter')
    assert page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    page.locator('#ks-close').click()
    page.locator('.vm--container').evaluate('el => el.remove()')

    for path, panel, rank_list in [
        ('/hub/clans/champions-league', 'clans champions-list', 'items'),
        ('/hub/clans/my-clan', 'my-clan', 'members-list'),
    ]:
        page.evaluate("""([path, panel, rankList]) => {
          history.pushState({}, '', path);
          const rows=Array.from({length:48}, (_,i)=>'<div style="height:25px">Member '+(i+1)+'</div>').join('');
          document.querySelector('#app').innerHTML = '<div class="'+panel+'" style="position:fixed;inset:30px 12px 25px;overflow:hidden">' +
            '<div style="height:62px">Clan header</div><div class="'+rankList+'" style="height:790px;overflow:hidden">'+rows+'</div></div>';
        }""", [path, panel, rank_list])
        roster = page.locator('[data-ks-fit-roster]')
        expect(roster).to_have_count(1)
        roster.evaluate('el => {el.scrollTop=el.scrollHeight}')
        assert roster.evaluate("""el => {
          const last=el.lastElementChild.getBoundingClientRect(), box=el.getBoundingClientRect();
          return last.bottom <= box.bottom + 1 && last.bottom <= innerHeight - 24;
        }"""), path

    for small in (False, True):
        page.set_viewport_size({'width': 560 if small else 960, 'height': 540})
        page.evaluate("""stacked => {
          history.pushState({}, '', '/inventory');
          const skinPosition=stacked ? 'top:160px;left:8px;right:8px' : 'top:84px;left:240px;right:8px';
          document.querySelector('#app').innerHTML = '<div class="inventory" style="position:fixed;inset:0">' +
            '<div class="equipped-weapons" style="position:absolute;left:12px;top:150px;width:345px;display:flex">' +
            ['Rifle','Pistol','Knife'].map(label=>'<button style="min-width:110px;height:38px">'+label+'</button>').join('') +
            '</div><div class="skin-list" style="position:absolute;'+skinPosition+';bottom:40px;overflow:auto">' +
            '<button class="item-card">Skin card</button></div></div>';
        }""", small)
        weapon_slots = page.locator('.equipped-weapons')
        if small:
            expect(page.locator('[data-ks-inventory-clearance]')).to_have_count(1)
            assert page.locator('.item-card').bounding_box()['y'] >= weapon_slots.bounding_box()['y'] + weapon_slots.bounding_box()['height']
        else:
            expect(page.locator('[data-ks-fit-equipment]')).to_have_count(1)
            assert weapon_slots.bounding_box()['x'] + weapon_slots.bounding_box()['width'] < page.locator('.skin-list').bounding_box()['x']
        for label in ('Rifle','Pistol','Knife','Skin card'):
            page.get_by_role('button',name=label,exact=True).click()

    page.set_viewport_size({'width':1440,'height':900})
    page.evaluate("""() => {
      history.pushState({},'','/hub/market');
      document.querySelector('#app').innerHTML =
        '<main class="market"><div class="page-background"></div><button class="tab selected">Market</button>' +
        '<input type="search" placeholder="Find skins"><button class="button">Filter</button>' +
        '<article><a href="#details">Details</a></article></main>';
      window.__KS_CLIENT__.open();
      const settings=document.querySelector('#ks-client-root').shadowRoot;
      settings.querySelector('[data-group="UI"]').click();
      settings.querySelector('[data-tab="Appearance"]').click();
      settings.querySelector('[data-palette="Midnight"]').click();
      window.chooseAppearance=(name,value)=>{
        const el=settings.querySelector('[data-setting="'+name+'"]');
        if(el.type==='checkbox')el.checked=value;else el.value=value;
        el.dispatchEvent(new Event('change',{bubbles:true}));
      };
      chooseAppearance('gameFontEnabled',true);
      chooseAppearance('fontFamily','Verdana');
      chooseAppearance('fontSize','130');
      chooseAppearance('themePattern','Grid');
      chooseAppearance('customInput','#18416c');
      chooseAppearance('customLink','#8cc8ff');
    }""")
    expect(page.locator('.market input')).to_have_css('background-color','rgb(24, 65, 108)')
    expect(page.locator('.market input')).to_have_css('font-family','Verdana, Arial, sans-serif')
    expect(page.locator('.market input')).to_have_css('font-size','16.9px')
    expect(page.locator('.market article a')).to_have_css('color','rgb(140, 200, 255)')
    grid_paint=page.evaluate(check_style,'.page-background')
    assert grid_paint.count('24px')==2 and grid_paint.count('repeating-linear-gradient')>=2,grid_paint
    expect(page.locator('#ks-menu-search')).to_have_css('background-color','rgb(24, 65, 108)')
    page.evaluate("chooseAppearance('gameThemeEnabled',false)")
    expect(page.locator('.market input')).to_have_css('background-color','rgb(26, 27, 34)')
    expect(page.locator('.market input')).to_have_css('font-family','Verdana, Arial, sans-serif')
    expect(page.locator('#ks-menu-search')).to_have_css('background-color','rgb(24, 65, 108)')
    browser.close()

print('PASS: lobby theme and shortcuts, native clan scroll limits and equipment clearance')
