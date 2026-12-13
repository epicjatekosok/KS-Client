"""Check real WebGL attributes on the game canvas and protect other canvases."""
from pathlib import Path
from playwright.sync_api import sync_playwright
script=(Path(__file__).resolve().parents[1]/'electron-app/overlay/integration_bootstrap.js').read_text()
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader'])
    for enabled in (True, False):
        page=browser.new_page()
        page.route('https://kirka.io/**',lambda r:r.fulfill(content_type='text/html',body='<canvas id="game"></canvas><canvas id="other"></canvas>'))
        page.goto('https://kirka.io/')
        page.evaluate("(enabled)=>localStorage.setItem('ksclient.settings.alpha',JSON.stringify({smoothGameEdges:enabled,lookInputMode:'raw4k'}))",enabled)
        page.evaluate("""() => {
          window.requests=[];
          Element.prototype.requestPointerLock=function(options) {
            requests.push([this.id,options]);
            return window.lockError ? Promise.reject(new DOMException('fixture',window.lockError)) : Promise.resolve();
          };
          window.originalLock=Element.prototype.requestPointerLock;
        }""")
        page.add_script_tag(content=script)
        assert page.evaluate("""async () => {
          const observer=__KS_RENDER_OBSERVER__, game=document.querySelector('#game'), other=document.querySelector('#other');
          if(Element.prototype.requestPointerLock===originalLock)return false;
          await game.requestPointerLock();
          observer.setLookMode('standard');
          await game.requestPointerLock({unadjustedMovement:true});
          await other.requestPointerLock({unadjustedMovement:true});
          observer.setLookMode('raw');await game.requestPointerLock();
          window.lockError='NotAllowedError';
          await game.requestPointerLock().then(()=>{throw Error('missing rejection')},()=>{});
          window.lockError='NotSupportedError';
          await game.requestPointerLock().catch(()=>{});
          window.lockError=null;
          observer.setLookMode('raw');
          await game.requestPointerLock();
          await other.requestPointerLock({unadjustedMovement:false});
          observer.setLookMode('game');
          await game.requestPointerLock();
          await game.requestPointerLock({unadjustedMovement:false});
          await other.requestPointerLock({unadjustedMovement:true});
          return Element.prototype.requestPointerLock!==originalLock &&
            JSON.stringify(requests.map(x=>x[1].unadjustedMovement))===JSON.stringify([true,false,true,true,true,true,false,true,false,true,false,true]);
        }""")
        values=page.evaluate("""() => {
          const options=Object.freeze({antialias:false,alpha:false,stencil:true});
          const attrs=id=>document.querySelector(id).getContext('webgl',options).getContextAttributes();
          return [attrs('#game'),attrs('#other'),window.__KS_RENDER_OBSERVER__.getStats()];
        }""")
        assert values[0]['antialias']==enabled and values[2]['antialiasReported']==enabled,values
        assert values[1]['antialias'] is False and values[0]['alpha'] is False and values[0]['stencil'] is True
        sampling=page.evaluate("""() => {
          const gl=document.querySelector('#game').getContext('webgl');
          const ext=gl.getExtension('EXT_texture_filter_anisotropic');
          if(!ext)return null;
          const nativeGet=gl.getParameter.bind(gl);
          const supported=Math.min(8,nativeGet(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
          let limitsRead=0;
          gl.getParameter=id=>{
            if(id===ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)limitsRead++;
            return nativeGet(id);
          };
          function sample(filter){
            const tex=gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D,tex);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,4,4,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
            gl.generateMipmap(gl.TEXTURE_2D);
            const value=gl.getTexParameter(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT);
            const minFilter=gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER);
            gl.deleteTexture(tex);
            return [value,minFilter];
          }
          const textures=[sample(gl.LINEAR_MIPMAP_LINEAR),sample(gl.NEAREST_MIPMAP_NEAREST),sample(gl.LINEAR_MIPMAP_NEAREST)];
          const beforeRestore=limitsRead;
          gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
          sample(gl.LINEAR_MIPMAP_LINEAR);
          return [...textures,supported,gl.getError(),beforeRestore,limitsRead];
        }""")
        if sampling:
            linear,nearest,stepped,supported,error,initial_queries,total_queries=sampling
            assert (initial_queries,total_queries)==((1,2) if enabled else (0,0))
            assert linear==[supported if enabled else 1,9987] and nearest==[1,9984] and error==0
            assert stepped==([supported,9987] if enabled else [1,9985])
            print(f'WebGL smoothing={enabled}: antialias={values[0]["antialias"]}, linear={linear}x, nearest={nearest}x')
        assert page.evaluate("()=>{__KS_RENDER_OBSERVER__.restore();return Element.prototype.requestPointerLock===originalLock}")
        page.close()
    browser.close()
print('PASS: native WebGL game edge smoothing on/off and unrelated canvas unchanged')
