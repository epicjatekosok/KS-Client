"""Exercise the match HUD, native damage atlas and tracer material in Chromium."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'electron-app' / 'overlay'
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader', '--no-sandbox'])
    page = browser.new_page()
    page.route('https://kirka.io/**', lambda route: route.fulfill(body='<body><div class="interface"></div></body>', content_type='text/html'))
    page.goto('https://kirka.io/')
    page.evaluate("""localStorage.setItem('ksclient.settings.alpha', JSON.stringify({
        showFPS:true, fpsSource:'kirka-hud', killStyle:'Ripple', killSize:56, killDuration:920, markerStyle:'Diamond', shotStyle:'Fire',
        trailStyle:'Solid', trailColor:'#00cbff', damageStyle:'Solid', damageMotion:'Game', damageColor:'#00ff00', damageFont:'Georgia', damageSize:166, damageWeight:700,
        damageOutlineColor:'#161616', damageOutlineWidth:0, damageShadow:0, damageGlow:0, damageOpacity:100, damageSecondColor:'#ffffff'
    }));window.__KS_NATIVE__={post:()=>{}}""")
    page.evaluate("""localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_ENABLED___SETTING','1');
        localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_PREDICT___SETTING','0')""")
    page.evaluate("digits=>window.__KS_DAMAGE_DIGITS__=digits",json.loads((root.parent/'assets/damage-digits.json').read_text()))
    for name in ['integration_bootstrap','damage_art','combat_graphics','game_runtime','overlay']:
        page.add_script_tag(path=root / (name + '.js'))
    fps = page.locator('#ks-fps')
    assert fps.count() == 1 and not fps.is_visible()
    page.evaluate("""history.pushState({},'', '/games/fixture');document.body.insertAdjacentHTML('beforeend',
        '<div class="game-interface"><canvas id="game"></canvas><div class="script-ui"><div class="ui-row"><span class="cell-value"><i class="cell-icon svg-icon--__skull__"></i>5</span><span class="cell-value"><i class="cell-icon icon-red svg-icon--__skull__"></i>2</span></div></div><div class="hitmark-cont" hidden><div class="hitmark"><svg></svg></div></div></div>');__KS_GAME_RUNTIME__.refresh()""")
    page.evaluate("""document.querySelector('.interface').innerHTML='<button id="join-btn">Join</button>';
        __KS_GAME_RUNTIME__.refresh()""")
    assert not fps.is_visible()
    page.evaluate("document.getElementById('join-btn').remove();__KS_GAME_RUNTIME__.refresh()")
    assert fps.is_visible()
    page.evaluate("""() => {document.querySelector('.game-interface').insertAdjacentHTML('beforeend','<b class="game-fps">431 FPS</b>');
        const originalQuery=document.querySelectorAll.bind(document);window.fpsSearches=0;
        document.querySelectorAll=function(selector){
          if(selector.includes('[id*="fps"'))fpsSearches++;
          return originalQuery(selector);
        };}""")
    page.wait_for_function("document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-fps').textContent.includes('431')")
    baseline_searches=page.evaluate("fpsSearches")
    page.evaluate("document.querySelector('.game-fps').textContent='579 FPS'")
    page.wait_for_function("document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-fps').textContent.includes('579')")
    assert page.evaluate('fpsSearches')==baseline_searches
    page.evaluate("document.querySelector('.game-fps').outerHTML='<b class=game-fps>602 FPS</b>'")
    page.wait_for_function("document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-fps').textContent.includes('602')")
    page.evaluate("document.querySelector('.icon-red').nextSibling.data='3'")
    page.wait_for_timeout(90)
    assert page.get_by_text('◎', exact=True).count() == 0
    page.evaluate("document.querySelector('.cell-icon').nextSibling.data='6'")
    earned = page.get_by_text('◎',exact=True)
    earned.wait_for(timeout=1200)
    assert earned.evaluate("el=>getComputedStyle(el).fontSize==='56px' && el.getAnimations()[0].effect.getTiming().duration===920")
    page.evaluate("document.querySelector('.hitmark-cont').hidden=false")
    assert page.evaluate("""getComputedStyle(document.querySelector('.hitmark'),'::after').backgroundImage.includes('svg')""")
    assert page.evaluate("""() => {
        const c=document.createElement('canvas');c.width=c.height=2048;
        const ctx=c.getContext('2d');ctx.font='600 186px "Exo 2", sans-serif';
        ctx.fillStyle='#ff0000';ctx.textBaseline='middle';ctx.textAlign='center';
        function green(d,x,y){ctx.fillText(d,x,y);const p=ctx.getImageData(x-100,y-100,200,200).data;
            for(let i=0;i<p.length;i+=4) if(p[i+3]>180) return p[i+1]>p[i];}
        return green('0',113.5,113.5) && !green('0',340.5,113.5) && ctx.fillStyle==='#ff0000';
    }""")
    # Use the packaged outlines. Test that every bundled family and both
    # weights paint visible, distinct digits without touching adjacent cells.
    assert page.evaluate("""() => {
        const c=document.createElement('canvas');c.width=c.height=228;
        const ctx=c.getContext('2d'),samples=new Set();
        for(const font of ['Orbitron','Roboto','Rajdhani','Exo 2','Montserrat','Barlow','Pixel','Arcade']){
          for(const weight of [400,700]){
            ctx.clearRect(0,0,228,228);ctx.fillStyle='#ff0000';
            __KS_DAMAGE_ART__.draw(ctx,'8',114,114,{damageStyle:'Solid',damageFont:font,damageColor:'#00ff00',damageWeight:weight},ctx.fillText);
            const px=ctx.getImageData(0,0,228,228).data;
            if(!px.some((value,i)=>i%4===1 && value>128)||ctx.fillStyle!=='#ff0000')return false;
            samples.add(c.toDataURL());
          }
        }
        ctx.clearRect(0,0,228,228);
        for(const [digit,x] of [['2',60],['6',160]]){
          __KS_DAMAGE_ART__.draw(ctx,digit,x,114,{damageStyle:'Solid',damageFont:'Orbitron',damageSize:185},ctx.fillText);
        }
        const gutter=ctx.getImageData(107,0,6,228).data;
        if(gutter.some((value,i)=>i%4===3 && value>0))return false;
        const prefs=JSON.parse(localStorage.getItem('ksclient.settings.alpha'));
        return samples.size===16 && __KS_COMBAT_GRAPHICS__.status('damage',prefs,{})==='Resource applied' &&
          __KS_COMBAT_GRAPHICS__.status('damage',{...prefs,damageColor:'#123456'},{})==='Reload required';
    }""")
    # Same native attributes and material expressions as Kirka. Read pixels
    # after linking so a silent fallback to the game's white shader fails.
    vertex="""attribute vec2 point;
        attribute vec3 startPos,endPos;attribute float waveOffset;
        varying float vAlpha;
        void alignXToDir(){}
        void main(){float age=0.06;float t=point.x*0.5+0.5;float s=1.0;float trailFade=1.0;float lifeAlpha=1.0;
        gl_Position=vec4(point*4.0,0.,4.0);vAlpha=lifeAlpha * 0.035 * s * trailFade;}"""
    fragment="""precision mediump float;varying float vAlpha;
        /* void main() {} */ void fxMain(){gl_FragColor = vec4(1.0, 1.0, 1.0, vAlpha);}\nvoid main(){fxMain();}"""
    assert page.evaluate("""([vs,fs])=>{
        const gl=document.querySelector('#game').getContext('webgl',{premultipliedAlpha:false});
        let shaderQueries=0;
        for(const name of ['getShaderSource','getShaderParameter']){
            const original=gl[name].bind(gl);gl[name]=(...args)=>{shaderQueries++;return original(...args);};
        }
        const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
            const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(p,s);}
        gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        gl.useProgram(p);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const loc=gl.getAttribLocation(p,'point');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
        gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);gl.readPixels(75,60,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        return shaderQueries===0 && px[2]>200 && px[0]<10 && px[3]>15;
    }""",[vertex,fragment])
    page.evaluate("""document.body.insertAdjacentHTML('beforeend','<section class=\"end-modal\">Results</section>');__KS_GAME_RUNTIME__.refresh()""")
    assert not fps.is_visible()
    page.evaluate("document.querySelector('.end-modal').remove();__KS_GAME_RUNTIME__.refresh()")
    assert fps.is_visible()
    page.evaluate('window.__KS_CLIENT__.open()')
    assert not fps.is_visible()
    page.evaluate("""document.querySelector('.game-interface').remove();history.pushState({},'', '/');__KS_GAME_RUNTIME__.refresh()""")
    assert not fps.is_visible()
    page.evaluate("localStorage.setItem('ksclient.settings.alpha',JSON.stringify({damageStyle:'Solid',damageMotion:'Fade Out'}))")
    page.reload()
    for name in ['integration_bootstrap','combat_graphics']:
        page.add_script_tag(path=root / (name + '.js'))
    rendered = page.evaluate("""() => {
        const c=document.createElement('canvas');c.id='game';document.body.append(c);
        const gl=c.getContext('webgl',{premultipliedAlpha:false});
        const prog=gl.createProgram();
        const vertex=`attribute vec2 point;uniform vec2 cellSize;uniform vec2 uvOffset;attribute float opacity;
          varying vec2 vUv;varying float vOpacity;
          void main(){vOpacity = opacity;vUv=point*cellSize+uvOffset; vec4 viewPos=vec4(0.,0.,0.,1.);
          viewPos.xy += point;gl_Position=viewPos;}`;
        const fragment=`precision mediump float;varying vec2 vUv;varying float vOpacity;
          void main(){vec4 texColor=vec4(1.,0.,0.,1.);
          float alpha = texColor.a * vOpacity;gl_FragColor=vec4(texColor.rgb,alpha);}`;
        for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
            const shader=gl.createShader(type);
            gl.shaderSource(shader,src);gl.compileShader(shader);gl.attachShader(prog,shader);
        }
        gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const pos=gl.getAttribLocation(prog,'point');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
        gl.vertexAttrib1f(gl.getAttribLocation(prog,'opacity'),.5);
        gl.drawArrays(gl.TRIANGLES,0,3);
        const pixel=new Uint8Array(4);gl.readPixels(75,60,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return Array.from(pixel);
    }""")
    assert rendered[:3]==[255,0,0] and 62<=rendered[3]<=66, rendered
    page.evaluate("localStorage.setItem('ksclient.settings.alpha',JSON.stringify({damageStyle:'Game',shotStyle:'Game'}))")
    page.reload()
    page.add_script_tag(path=root/'combat_graphics.js')
    assert page.evaluate("""() => {
        const status=__KS_COMBAT_GRAPHICS__.status;
        const defaults={damageStyle:'Game',shotStyle:'Game',damageColor:'#ffffff',trailColor:'#ffffff'};
        const current={...defaults,damageColor:'#123456',trailColor:'#123456'};
        return status('shot',current,defaults)==='Game' && status('damage',current,defaults)==='Game' &&
          status('damage',{...current,damageStyle:'Solid'},defaults)==='Reload required';
    }""")
    browser.close()
print('PASS match FPS, local kill delta, native hitmarker, damage glyph and colored GPU tracer')
