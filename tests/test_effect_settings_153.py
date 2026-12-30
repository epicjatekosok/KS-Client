"""Exercise Effects through the KS panel, including cancellation and native fallback."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

app = Path(__file__).resolve().parents[1] / 'electron-app'
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.route('https://kirka.io/**', lambda route: route.fulfill(content_type='text/html', body='<body><div class="game-interface"><canvas id="game"></canvas></div></body>'))
    page.goto('https://kirka.io/games/effects-test')
    page.evaluate("""() => {
        for(const [key,value] of [
          ['HITMARKER___SETTING/HITMARKER_ENABLED___SETTING','1'],
          ['HITMARKER___SETTING/HITMARKER_PREDICT___SETTING','1'],
          ['GRAPHICS___SETTING/DAMAGE_INDICATOR___SETTING','0']
        ]) localStorage.setItem('SETTINGS___SETTING/'+key,value);
        localStorage.setItem('ksclient.settings.alpha',JSON.stringify({shotStyle:'Pulse',shotColor:'#7854ee'}));
        window.restartMessages=[];
        window.__KS_NATIVE__={post:message=>{if(message.type==='browser-restart')restartMessages.push(message)}};
    }""")
    page.evaluate('d=>window.__KS_DAMAGE_DIGITS__=d',json.loads((app/'assets/damage-digits.json').read_text()))
    page.add_script_tag(path=app/'overlay/damage_art.js')
    page.add_script_tag(path=app/'overlay/combat_graphics.js')
    page.add_script_tag(path=app/'overlay/game_runtime.js')
    page.add_script_tag(path=app/'overlay/overlay.js')
    assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).shotStyle")=='Energy'
    assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).trailStyle")=='Pulse Trail'
    assert page.evaluate("JSON.parse(localStorage.getItem('ksclient.settings.alpha')).shotColor")=='#7854ee'
    page.keyboard.press('ShiftLeft')
    assert not page.locator('#ks-close').is_visible()
    page.keyboard.press('ShiftRight')
    expect(page.locator('#ks-close')).to_be_visible()
    page.keyboard.press('ShiftRight')
    assert not page.locator('#ks-close').is_visible()
    page.keyboard.press('F1')
    expect(page.locator('#ks-close')).to_be_visible()
    page.locator('#ks-nav [data-group="Effects"]').click()
    page.locator('#ks-body [data-tab="Bullet Trail"]').click()
    notice=page.locator('#ks-body .ks-effects-restart')
    expect(notice).to_contain_text('Restart KS Client to apply all effect changes.')
    expect(notice.get_by_role('button',name='Restart KS Client now')).to_be_visible()
    page.locator('#ks-body [data-tab="Kill Animation"]').click()
    page.locator('[data-effect-choice="Burst"]').click()
    size=page.locator('input[data-setting="killSize"]')
    size.fill('53')
    expect(page.locator('#ks-kill-preview')).to_have_css('font-size','53px')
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
    page.add_style_tag(content="""
        @keyframes gap { to { transform: translateX(4px); } }
        @keyframes fade { to { opacity: .5; } }
        .hm-arm { animation: gap 1s infinite; }
        .hitmark { animation: fade 1s infinite; }
    """)
    page.evaluate("""document.body.insertAdjacentHTML('beforeend','<div class="hitmark-cont"><div class="hitmark"><svg width="25" height="25"><line class="hm-arm"/></svg></div></div>')""")
    arm = page.locator('.hitmark .hm-arm')
    expect(arm).to_have_css('animation-name','gap')
    read_art = "getComputedStyle(document.querySelector('.hitmark'),'::after').backgroundImage"
    assert page.evaluate(read_art)=='none'
    page.evaluate("""localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_PREDICT___SETTING','0');
        document.dispatchEvent(new Event('pointerlockchange'))""")
    page.wait_for_function(read_art+"!=='none'")
    assert page.evaluate("getComputedStyle(document.querySelector('.hitmark svg')).visibility")=='hidden'
    expect(arm).to_have_css('animation-name','none')
    expect(page.locator('.hitmark')).to_have_css('animation-name','fade')
    assert page.evaluate("getComputedStyle(document.querySelector('.hitmark'),'::after').animationName")=='ks-marker-motion'
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('[data-marker-choice="Triangle"]').click()
    page.locator('#ks-cancel').click()
    assert page.evaluate(read_pref,'markerStyle')=='Heart'
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('[data-marker-choice="Game"]').click()
    assert page.evaluate(read_art)=='none'
    assert page.evaluate("getComputedStyle(document.querySelector('.hitmark svg')).visibility")=='visible'
    expect(arm).to_have_css('animation-name','gap')
    page.locator('#ks-body [data-tab="Damage Indicator"]').click()
    expect(page.locator('#ks-body [role=status]').first).to_contain_text('Off')
    page.locator('[data-effect-choice="Arrow"]').click()
    page.locator('[data-bearing="270"]').click()
    assert page.locator('#ks-indicator-preview > g').get_attribute('transform')=='rotate(270 100 100)'
    page.keyboard.press('Escape')
    assert page.evaluate(read_pref,'indicatorStyle')=='Arrow'
    assert page.evaluate("localStorage.getItem('SETTINGS___SETTING/GRAPHICS___SETTING/DAMAGE_INDICATOR___SETTING')")=='0'
    page.evaluate("""() => {
        localStorage.setItem('SETTINGS___SETTING/GRAPHICS___SETTING/DAMAGE_INDICATOR___SETTING','1');
        document.body.insertAdjacentHTML('beforeend','<div class="damage-indicator-container" style="position:fixed;inset:0;display:grid;place-items:center"><svg class="damage-svg" style="width:200px;height:200px;overflow:visible" viewBox="0 0 200 200"><g class="damage-group" transform="rotate(90 100 100)"><path d="M43 20L100 3L157 20Z" opacity=".55"/></g></svg></div>');
    }""")
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('[data-effect-choice="Screen Edge"]').click()
    direction = page.locator('.damage-group')
    expect(direction).to_have_attribute('transform','rotate(90 100 100)')
    shift = direction.locator('path').evaluate("p=>parseFloat(p.style.getPropertyValue('--ks-indicator-edge'))")
    assert shift < -300
    reads, vertical, horizontal = direction.evaluate("""async group => {
        const svg = group.ownerSVGElement;
        const container = svg.parentElement;
        const second = group.cloneNode(true);
        const original = container.getBoundingClientRect;
        let reads = 0;
        container.getBoundingClientRect = function() { reads++; return original.call(this); };
        try {
          svg.append(second);
          group.setAttribute('transform', 'rotate(0 100 100)');
          second.setAttribute('transform', 'rotate(270 100 100)');
          await Promise.resolve();
          const shift = g => parseFloat(g.querySelector('path').style.getPropertyValue('--ks-indicator-edge'));
          return [reads, shift(group), shift(second)];
        } finally {
          delete container.getBoundingClientRect;
          second.remove();
        }
    }""")
    assert reads == 1
    assert abs(vertical - (94 - page.viewport_size['height'] / 2)) < .01
    assert abs(horizontal - shift) < .01
    page.locator('[data-effect-choice="Game"]').click()
    assert direction.locator('path').evaluate("p=>getComputedStyle(p).translate")=='none'
    assert direction.locator('path').evaluate("p=>getComputedStyle(p).opacity")=='0.55'
    for section, label in [('Bullet','Effects → Bullets'),('Bullet Trail','Effects → Bullets'),('Bullet Holes','Effects → Holes')]:
        page.locator('#ks-body [data-tab="'+section+'"]').click()
        expect(page.locator('#ks-body [role=status]').first).to_contain_text(label)
    for tab,total,choice in [('Bullet',19,'Laser'),('Bullet Trail',27,'Gradient Trail'),('Bullet Holes',24,'Cracked')]:
        page.locator('#ks-body [data-tab="'+tab+'"]').click()
        assert page.locator('#ks-body [data-effect-choice]').count()==total
        expect(page.locator('[data-material-style][data-painted]')).to_have_count(total)
        assert page.locator('[data-material-style]').evaluate_all("""tiles=>new Set(tiles.map(c=>c.toDataURL())).size""") > total/2
        if tab=='Bullet':
            assert page.locator('[data-effect-key="shotStyle"]').evaluate_all("els=>els.map(el=>el.dataset.effectChoice)")==[
                'Fire VFX','Plasma VFX','Toxic VFX','Lightning VFX','Cryo VFX','Void VFX','Explosive VFX','Laser VFX',
                'Christmas VFX','Santa VFX','Easter VFX','Halloween VFX',
                'Game','Pixel','Rainbow','Energy','Neon','Laser','Fire']
        if tab!='Bullet Holes':
            assert page.locator('[data-material-style]').first.bounding_box()['width']>58
        page.locator('[data-effect-choice="'+choice+'"]').click()
        preview=page.locator('#ks-material-preview')
        expect(preview).to_be_visible()
        has_ink="c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3 && v>0)"
        assert preview.evaluate(has_ink)
        group=preview.get_attribute('data-group')
        # The complementary material stays visible when one part is fully transparent.
        assert preview.evaluate('''(canvas,group)=>{
          const prefs=JSON.parse(localStorage.getItem('ksclient.settings.alpha'));
          const hidden={...prefs,[group+'Opacity']:0};
          if(group!=='hole'){
            const other=group==='shot'?'trail':'shot';
            hidden[other+'Style']='Laser';
            hidden[other+'Opacity']=0;
          }
          const sample=document.createElement('canvas');
          sample.width=canvas.width;sample.height=canvas.height;
          if(!window.__KS_EFFECT_PREVIEW__(sample,group,hidden,.072))return false;
          const opaque=sample.getContext('2d').getImageData(0,0,sample.width,sample.height).data.some(Boolean);
          return !opaque;
        }''',group)
    assert page.evaluate('''() => {
      const sample=document.createElement('canvas'); sample.width=520; sample.height=184;
      const shot={shotStyle:'Laser',shotColor:'#ff0000',trailStyle:'Laser Beam',trailColor:'#00ff00'};
      const render=window.__KS_EFFECT_PREVIEW__;
      const frame=age=>{
        if(!render(sample,'trail',shot,age))throw Error('Tracer preview unavailable');
        return sample.getContext('2d').getImageData(0,0,sample.width,sample.height).data;
      };
      const early=frame(.045),late=frame(.083),expired=frame(.65);
      const red=data=>Array.from({length:sample.width},(_,x)=>{
        for(let y=0;y<sample.height;y++){
          const i=(y*sample.width+x)*4;
          if(data[i]>data[i+1]+15&&data[i+3])return x;
        }
        return -1;
      }).filter(x=>x>=0);
      const e=red(early),l=red(late);
      const green=late.some((v,i)=>i%4===1&&v>late[i-1]+15&&late[i+2]);
      return e.length>0&&l.length>0&&e.at(-1)<l[0]&&green&&!expired.some(Boolean);
    }''')
    assert page.evaluate('''() => {
      const sample=document.createElement('canvas'); sample.width=360;sample.height=180;
      const render=window.__KS_EFFECT_PREVIEW__;
      const views=[];
      for(const style of window.__KS_PROJECTILE_STYLES__.bulletNames){
        const prefs={shotStyle:style};
        if(!render(sample,'shot',prefs,0.083))return false;
        const first=sample.toDataURL();
        if(!render(sample,'trail',prefs,0.083)||first!==sample.toDataURL())return false;
        views.push(first);
      }
      return new Set(views).size===7;
    }''')
    page.locator('#ks-close').click()
    assert [page.evaluate(read_pref,key) for key in ('shotStyle','trailStyle','holeStyle')]==['Laser','Gradient Trail','Cracked']
    page.evaluate('window.__KS_CLIENT__.open()')
    page.locator('#ks-body [data-tab="Damage numbers"]').click()
    expect(page.locator('[data-digit-tile]')).to_have_count(10)
    page.locator('[data-effect-choice="Gradient"]').click()
    page.locator('select[data-setting="damageFont"]').evaluate("""el=>{el.value='Orbitron';el.dispatchEvent(new Event('change',{bubbles:true}))}""")
    page.locator('select[data-setting="damageMotion"]').evaluate("""el=>{el.value='Pulse';el.dispatchEvent(new Event('change',{bubbles:true}))}""")
    assert page.locator('#ks-damage-preview').evaluate("c=>c.dataset.motion==='Pulse' && c.getAnimations().length===1")
    assert page.locator('#ks-damage-preview').evaluate("""c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3 && v>0)""")
    page.locator('#ks-apply').click()
    restart=page.get_by_role('alertdialog',name='Restart KS Client to apply the changes. Restarting will leave your current match.')
    expect(restart).to_be_visible()
    expect(restart.get_by_role('button',name='Save for later',exact=True)).to_be_focused()
    restart.get_by_role('button',name='Save for later',exact=True).click()
    expect(restart).to_be_hidden()
    assert not page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    assert page.evaluate('restartMessages.length')==0
    assert page.evaluate(read_pref,'damageFont')=='Orbitron'
    page.evaluate('__KS_CLIENT__.open()')
    page.locator('#ks-apply').click()
    assert not page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    expect(restart).to_be_hidden()
    page.evaluate('__KS_CLIENT__.open()')
    page.locator('[data-effect-choice="Pixel"]').click()
    page.locator('#ks-apply').click()
    expect(restart).to_be_visible()
    restart.get_by_role('button',name='Restart KS Client now',exact=True).click()
    assert page.evaluate(read_pref,'damageStyle')=='Pixel'
    assert page.evaluate('restartMessages.length')==1
    assert not page.evaluate('__KS_CLIENT__.isSettingsOpen()')
    browser.close()
print('PASS effect settings, native prediction fallback, explicit cancel and automatic save')
