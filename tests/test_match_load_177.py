"""Paired offline browser trials on hosted Linux. No real GPU or USB emulation."""
import json
import os
from pathlib import Path
import sys
import time

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
scene = """async periodicRead => {
    const pacer=window.__KS_FRAME_PACER__;
    pacer.setDisplaySync(false);
    pacer.setLimit(0);
    const gl=game.getContext('webgl2',{antialias:false});
    if(!gl)throw Error('Missing test rasterizer');
    const program=gl.createProgram();
    function attach(type,src){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\\n'+src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    attach(gl.VERTEX_SHADER,'void main(){gl_Position=vec4((gl_VertexID==1?3.:-1.),(gl_VertexID==2?3.:-1.),0.,1.);}');
    attach(gl.FRAGMENT_SHADER,'precision highp float;uniform highp sampler2D pose;out vec4 c;void main(){c=vec4(texelFetch(pose,ivec2(7),0).r,0.5,fract(gl_FragCoord.x*0.001),1.);}');
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const t=gl.TEXTURE_2D, a=new Float32Array(256), pixel=new Uint8Array(4);
    gl.bindTexture(t,gl.createTexture());
    gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    const gaps=[];
    let first=0, last=0, frame=0, checks=0, changed=0, previous=-1;
    const warm=performance.now()+1200;
    await new Promise((resolve,reject)=>{
      function draw(){
        try{
          const now=performance.now();
          if(now>=warm){
            if(last)gaps.push(now-last);
            else {first=now;window.uploads=0;}
            last=now;
          }
          const value=(Math.floor(frame/4)%3+1)*0.25;
          if(value!==previous && last)changed++;
          previous=a[252]=value;
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          gl.texImage2D(t,0,gl.RGBA32F,8,8,0,gl.RGBA,gl.FLOAT,a);
          gl.drawArrays(gl.TRIANGLES,0,3);
          // Read infrequently at changing phases of the upload cycle.
          const done=last && last-first>=12000;
          if(!frame || (periodicRead && frame%53===0) || done){
            gl.readPixels(20,20,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            if(gl.isContextLost() || gl.getError() || Math.abs(pixel[0]-255*value)>1 || pixel[1]<126)
              throw Error('Lost context, stale texture or black frame at '+frame);
            if(last)checks++;
          }
          if((frame++%4)===0)score.textContent=String(frame%60);
          if(done)resolve();else requestAnimationFrame(draw);
        }catch(e){reject(e);}
      }
      requestAnimationFrame(draw);
    });
    // The last read drains pending work. Report the full time separately
    // from callback rate so a growing driver queue cannot look like a win.
    const finished=performance.now(), n=gaps.length;
    gaps.sort((a,b)=>b-a);
    const low=p=>{const k=Math.ceil(n*p);return 1000*k/gaps.slice(0,k).reduce((a,b)=>a+b,0);};
    return {drainMs:finished-last,throughput:1000*n/(finished-first),
      yields:pacer.getStats().gpuYields,fps:1000*n/(last-first),low1:low(.01),low01:low(.001),p95:gaps[Math.floor(n*.05)],
      p99:gaps[Math.floor(n*.01)],worst:gaps[0],over33:gaps.filter(d=>d>33.33).length,
      intervals:n,checks,uploads:window.uploads,changed,heapMB:performance.memory.usedJSHeapSize/1048576};
}"""


def measure(browser, source, throttle, periodic):
    page = browser.new_page()
    page.route('**/*', lambda route: route.fulfill(content_type='text/html',
        body='<canvas id="game" width="1280" height="720"></canvas><b id="score"></b>'))
    page.goto('https://kirka.io/games/local')
    page.evaluate("""() => {
        for(const key of ['texImage2D','texSubImage2D']){
          const prototype=WebGL2RenderingContext.prototype, native=prototype[key];
          prototype[key]=function(){window.uploads++;return native.apply(this,arguments);};
        }
        Object.defineProperty(document,'pointerLockElement',{value:game});
    }""")
    for name in ['frame_pacer.js', 'integration_bootstrap.js']:
        page.add_script_tag(path=source / 'electron-app' / 'overlay' / name)
    cdp = page.context.new_cdp_session(page)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': throttle})
    cdp.send('Performance.enable')
    start = time.monotonic()
    result = page.evaluate(scene, periodic)
    wall = time.monotonic() - start
    metrics = {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    result['mainTaskPct'] = 100*metrics['TaskDuration']/wall
    page.close()
    return {k:round(v,3) for k,v in result.items()}


if __name__ == '__main__':
    previous = Path(sys.argv[1]).resolve()
    available = sorted(os.sched_getaffinity(0))
    try:
        for cores, slowdown, heap in [(2, 6, 192), (4, 3, 384)]:
            cpus = available[:cores]
            os.sched_setaffinity(0, cpus)
            with sync_playwright() as pw:
                flags = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                         '--disable-frame-rate-limit', '--enable-precise-memory-info', f'--js-flags=--max-old-space-size={heap}']
                for source, periodic in [(previous, True), (root, True), (root, True), (previous, True),
                                         (previous, False), (root, False)]:
                    # The explicit software backend keeps the normal compositor.
                    client = pw.chromium.launch(args=flags)
                    try:
                        row = measure(client, source, slowdown, periodic)
                    finally:
                        client.close()
                    row['periodicRead'] = periodic
                    row.update(revision='180' if source==previous else '181', cpus=len(cpus), slowdown=slowdown, heapLimitMB=heap)
                    print('KSBENCH', json.dumps(row), flush=True)
                    assert row['intervals']>60 and row['checks']>0 and row['uploads']>=row['changed']
                    if source==root:
                        assert row['uploads']<=row['changed']+1, row
    finally:
        os.sched_setaffinity(0, available)
