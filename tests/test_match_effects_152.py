"""Exercise the match HUD, native damage atlas and tracer material in Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'electron-app' / 'overlay'
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader', '--no-sandbox'])
    page = browser.new_page()
    page.route('https://kirka.io/**', lambda route: route.fulfill(body='<body><div class="interface"></div></body>', content_type='text/html'))
    page.goto('https://kirka.io/')
    page.evaluate("""localStorage.setItem('ksclient.settings.alpha', JSON.stringify({
        showFPS:true, killStyle:'Ripple', markerStyle:'Diamond', shotStyle:'Fire',
        damageStyle:'Solid', damageColor:'#00ff00', damageFont:'Georgia'
    }));window.__KS_NATIVE__={post:()=>{}}""")
    page.evaluate("""localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_ENABLED___SETTING','1');
        localStorage.setItem('SETTINGS___SETTING/HITMARKER___SETTING/HITMARKER_PREDICT___SETTING','0')""")
    for name in ['integration_bootstrap','combat_graphics','game_runtime','overlay']:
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
    page.evaluate("document.querySelector('.icon-red').nextSibling.data='3'")
    page.wait_for_timeout(90)
    assert page.get_by_text('◎', exact=True).count() == 0
    page.evaluate("document.querySelector('.cell-icon').nextSibling.data='6'")
    page.get_by_text('◎', exact=True).wait_for(timeout=1200)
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
    # Same native attributes and material expressions as Kirka. Read pixels
    # after linking so a silent fallback to the game's white shader fails.
    vertex="""attribute vec2 point;
        attribute vec3 startPos,endPos;attribute float waveOffset;
        varying float vAlpha;
        void alignXToDir(){}
        void main(){float age=0.06;float t=point.x*0.5+0.5;float s=1.0;float trailFade=1.0;float lifeAlpha=1.0;
        gl_Position=vec4(point,0.,1.);vAlpha=lifeAlpha * 0.035 * s * trailFade;}"""
    fragment="""precision mediump float;varying float vAlpha;
        void main(){gl_FragColor = vec4(1.0, 1.0, 1.0, vAlpha);}"""
    assert page.evaluate("""([vs,fs])=>{
        const gl=document.querySelector('#game').getContext('webgl',{premultipliedAlpha:false});
        const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
            const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(p,s);}
        gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        gl.useProgram(p);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const loc=gl.getAttribLocation(p,'point');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
        gl.drawArrays(gl.TRIANGLES,0,3);const px=new Uint8Array(4);gl.readPixels(75,60,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        return px[2]>200 && px[0]<10 && px[3]>15;
    }""",[vertex,fragment])
    page.evaluate("""document.body.insertAdjacentHTML('beforeend','<section class=\"end-modal\">Results</section>');__KS_GAME_RUNTIME__.refresh()""")
    assert not fps.is_visible()
    page.evaluate("document.querySelector('.end-modal').remove();__KS_GAME_RUNTIME__.refresh()")
    assert fps.is_visible()
    page.evaluate('window.__KS_CLIENT__.open()')
    assert not fps.is_visible()
    page.evaluate("""document.querySelector('.game-interface').remove();history.pushState({},'', '/');__KS_GAME_RUNTIME__.refresh()""")
    assert not fps.is_visible()
    browser.close()
print('PASS match FPS, local kill delta, native hitmarker, damage glyph and colored GPU tracer')
