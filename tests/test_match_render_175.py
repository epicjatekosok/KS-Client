"""Offline checks for the match WebGL and spatial audio paths."""
from pathlib import Path
from playwright.sync_api import sync_playwright

scripts = Path(__file__).resolve().parents[1] / 'electron-app' / 'overlay'
with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.route('https://kirka.io/**', lambda r:r.fulfill(content_type='text/html',
        body='<canvas id="game"></canvas><canvas id="other"></canvas>'))
    page.goto('https://kirka.io/games/test')
    page.evaluate("""() => {
      window.events=[];
      window.__KS_NATIVE__={post:m=>events.push(m.type)};
      const p=WebGL2RenderingContext.prototype;
      window.calls=[0,0];
      for(const [i,name] of ['texImage2D','texSubImage2D'].entries()){
        const original=p[name];
        p[name]=function(){calls[i]++;return original.apply(this,arguments)};
      }
      window.listener=new AudioContext().listener;
      window.positions=[];
      const original=AudioListener.prototype.setPosition;
      window.recordPosition=AudioListener.prototype.setPosition=function(x,y,z){
        positions.push([x,y,z]);return original.call(this,x,y,z);
      };
      window.lock=value=>{
        Object.defineProperty(document,'pointerLockElement',{value,configurable:true});
        document.dispatchEvent(new Event('pointerlockchange'));
      };
    }""")
    for name in ['frame_pacer','integration_bootstrap']:
        page.add_script_tag(path=scripts/(name+'.js'))
    result=page.evaluate("""async ()=>{
      const gl=game.getContext('webgl2');
      const preview=other.getContext('webgl2');
      const data=new Float32Array(256);
      const put=(g,src)=>g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,8,8,0,g.RGBA,g.FLOAT,src);
      const a=gl.createTexture(),b=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,a);
      put(gl,data);
      data[0]=0.75;
      put(gl,data);
      if(gl.getExtension('EXT_color_buffer_float')){
        const fb=gl.createFramebuffer(),out=new Float32Array(4);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,a,0);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,out);
        if(out[0]!==0.75)throw Error('Stale texture contents');
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
      gl.bindTexture(gl.TEXTURE_2D,b);
      put(gl,data);
      put(gl,data);
      if(calls[0]!==2 || calls[1]!==1)throw Error('Repeated data uploaded');
      data[255]=0.5;
      put(gl,data);
      if(calls[1]!==2)throw Error('Last component change dropped');
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1,1,gl.RGBA,gl.FLOAT,new Float32Array(4));
      put(gl,data);
      if(calls[0]!==3)throw Error('External write was ignored');
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,4,4,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      put(gl,data);
      preview.bindTexture(preview.TEXTURE_2D,preview.createTexture());
      put(preview,data);put(preview,data);
      if(calls[0]!==7 || calls[1]!==3)throw Error('Storage reset or preview isolation failed');
      const slice=new Float32Array(new ArrayBuffer(2048),128,256);
      put(gl,slice);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      put(gl,slice);
      if(calls[0]!==8 || calls[1]!==3)throw Error('Repeated unpack state reset the cache');
      slice[255]=-0;
      put(gl,slice);
      if(calls[1]!==4)throw Error('Sign bit change ignored');
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,1);
      put(gl,slice);
      if(gl.getError()!==gl.INVALID_OPERATION)throw Error('Invalid subview was silently accepted');
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);
      put(gl,slice);
      const fb2=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb2);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,b,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      put(gl,slice);put(gl,slice);
      if(gl.getError() || preview.getError())throw Error('Invalid upload');
      listener.setPosition(0,0,0);
      lock(game);
      for(let i=1;i<=2000;i++)listener.setPosition(i,0,0);
      await new Promise(resolve=>setTimeout(resolve,60));
      if(positions.at(-1)[0]!==2000 || positions.length>=100)throw Error('Audio batching');
      const before=positions.length;
      for(let i=0;i<2000;i++)listener.setPosition(2000,0,0);
      if(positions.length!==before)throw Error('Stationary pose was resent');
      listener.setPosition(2001,0,0);
      listener.setPosition(2200,0,0);
      listener.setPosition(2001,0,0);
      await new Promise(resolve=>setTimeout(resolve,25));
      if(positions.at(-1)[0]!==2001)throw Error('Stale trailing position');
      listener.setPosition(2001,0,0);listener.setPosition(2002,0,0);
      lock(null);
      if(positions.at(-1)[0]!==2002 || AudioListener.prototype.setPosition!==recordPosition)
        throw Error('Listener not restored');
      window.lose=gl.getExtension('WEBGL_lose_context');
      game.addEventListener('webglcontextrestored',()=>events.push('rebuilt'));
      return calls;
    }""")
    assert result==[12,4],result
    page.evaluate('lose.loseContext()')
    page.wait_for_function("events.includes('game-context-lost')")
    page.wait_for_timeout(300)
    page.evaluate('lose.restoreContext()')
    page.wait_for_function("events.includes('game-context-restored')")
    assert page.evaluate("""()=>{
      const gl=game.getContext('webgl2');
      gl.clearColor(0,1,0,1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const out=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);
      return out[1]===255 && events.indexOf('rebuilt')<events.indexOf('game-context-restored');
    }""")
    browser.close()
    print('PASS repeated WebGL2 uploads, audio pose delivery and restored game pixels')
