"""Check that impact styling leaves other draws of the same program untouched."""
from pathlib import Path
from playwright.sync_api import sync_playwright

overlay = Path(__file__).resolve().parents[1] / 'electron-app' / 'overlay'
with sync_playwright() as pw:
    with pw.chromium.launch(args=['--enable-unsafe-swiftshader', '--no-sandbox']) as browser:
        page = browser.new_page()
        page.route('https://kirka.io/**', lambda route: route.fulfill(body='<canvas id="game"></canvas>', content_type='text/html'))
        page.goto('https://kirka.io/')
        page.evaluate("""localStorage.setItem('ksclient.settings.alpha',JSON.stringify({holeStyle:'Minimal',holeColor:'#ff00ff'}))""")
        for script in ('integration_bootstrap','combat_graphics'):
            page.add_script_tag(path=overlay / (script+'.js'))
        samples = page.evaluate("""() => {
          const gl=document.getElementById('game').getContext('webgl2',{premultipliedAlpha:false});
          const p=gl.createProgram();
          const vs=`#version 300 es
#define varying out
#define attribute in
#define USE_INSTANCING
#ifdef USE_INSTANCING
attribute mat4 instanceMatrix;
#endif
attribute vec3 position;
void main(){ vec3 transformed = vec3( position );gl_Position=vec4(transformed*2.0,1.0);}`;
          const fs=`#version 300 es
#define varying in
precision highp float;uniform vec3 diffuse;uniform float opacity;out vec4 color;
void fxMain(){vec4 diffuseColor=vec4(diffuse,opacity);color=diffuseColor;}\nvoid main(){fxMain();}`;
          for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
            const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(p,s);
          }
          gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
          gl.useProgram(p);
          const position=gl.getAttribLocation(p,'position');
          const vertex=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
          gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),gl.STATIC_DRAW);
          gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,3,gl.FLOAT,false,0,0);
          const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([0,1,2,2,3,0]),gl.STATIC_DRAW);
          const diffuse=gl.getUniformLocation(p,'diffuse'),alpha=gl.getUniformLocation(p,'opacity');
          gl.uniform1f(alpha,.7);
          function sample(instances){
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawElementsInstanced(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,0,instances);
            const px=new Uint8Array(4);gl.readPixels(150,75,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [...px];
          }
          const hole=sample(20),other=sample(19);
          gl.uniform3f(diffuse,1,1,1);
          return [hole,other,sample(20), gl.getError()];
        }""")
        hole, other, white, error = samples
        assert hole[0]>245 and hole[1]<5 and hole[2]>245 and 172<=hole[3]<=184, samples
        assert other[:3]==[0,0,0] and white[:3]==[255,255,255] and error==0, samples
print('PASS native impact pool, material isolation, opacity and following draw')
