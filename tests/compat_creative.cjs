// Real offline controls, WebGL and local storage. All fixtures are local.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1540,height:940}});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  page.setDefaultTimeout(4500);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><main id="app"><div class="game-interface"><div class="hitmark-cont"></div></div></main>'}));
  await page.goto('https://kirka.io/');
  await page.evaluate(()=>{
    window.__KS_NATIVE__={post:()=>{}};
    localStorage.setItem('ksclient.settings.alpha',JSON.stringify({language:'hu',themePreset:'Amber',qualityProfile:'Custom',qualityRevision:1,customVisualsEnabled:true}));
    const target=new EventTarget();
    window.__KS_GAME_RUNTIME__={scene:'lobby',on:(type,fn)=>target.addEventListener(type,fn)};
    window.eventSim=(type,detail)=>target.dispatchEvent(new CustomEvent(type,{detail}));
  });
  await page.evaluate(logo=>window.__KS_SKIN_LOGO__=logo,'data:image/png;base64,'+require('fs').readFileSync(path.join(src,'assets','ks-weapon-logo.png'),'base64'));
  const inject=name=>page.addScriptTag({path:path.join(src,'overlay',name+'.js')});
  for(const name of ['combat_graphics','damage_art','webgl_cosmetics','model_import','skin_wrap'])await inject(name);
  // A stripe meeting a transparent edge must keep its hue. Check both the
  // subpixel mixture and a minified footprint at the corner of the artwork.
  const stripe=await page.evaluate(()=>{
    const {size,bake}=window.__KS_SKIN_WRAP__,n=size*size;
    const c=Object.assign(document.createElement('canvas'),{width:2,height:2});
    const g=c.getContext('2d');g.fillStyle='#ffae0a';g.fillRect(0,0,1,2);
    const layout={u:new Uint16Array(n),v:new Uint16Array(n),shade:new Uint8Array(n).fill(255),
      back:new Uint8Array(n),source:new Uint32Array(n),footprint:new Uint8Array(n),maxLevel:1};
    layout.u[0]=32768;layout.source[1]=1;layout.footprint[1]=16;
    return Array.from(bake(layout,c).getContext('2d').getImageData(0,0,2,1).data);
  });
  for(let i=0;i<8;i++)assert(Math.abs(stripe[i]-[255,174,10,128][i%4])<=2,'Projected stripe coverage '+stripe);
  for(const name of ['creative_studio','overlay','workshop'])await inject(name);
  await page.evaluate(()=>__KS_CLIENT__.open());
  const pane=k=>page.locator('#ks-creative [data-pane="'+k+'"]').click();
  const pattern=k=>page.locator('#ks-creative [data-pattern="'+k+'"]').click();
  const reopen=async()=>{await tool(2);await tool(1);};
  const $=sel=>page.locator(sel),field=id=>$('#ks-creative [data-id="'+id+'"]'),click=async id=>{
    if(id==='sticker')return pane('sticker');
    if(['fill','bucket','face','part'].includes(id))await pane('fill');
    if(id==='pen')await pane('draw');
    const button=$('#ks-creative [data-do="'+id+'"]');
    await button.click();
    if(id==='apply'||id==='save-copy')await page.waitForFunction(id=>!document.querySelector('#ks-client-root').shadowRoot.querySelector('#ks-creative [data-do="'+id+'"]'+(id==='apply'?'[aria-busy]':':disabled')),id);
  },tool=i=>$('#ks-creative [data-tool="'+i+'"]').click();
  const shot=async n=>{if(process.env.KS_UI_CAPTURE)await page.screenshot({path:path.join(process.env.KS_UI_CAPTURE,'studio-'+n+'.png')});};
  const get=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const state=()=>get('ksclient.settings.alpha'),graphics=()=>get('ksclient.webgl.v114');
  await $('[data-group=Workshop]').click();
  await $('#ks-guide[open]').waitFor();
  assert.equal(await $('#ks-step-count').innerText(),'1 / 13');
  assert.equal(await $('#ks-guide-exit span').innerText(),'Kihagyás');
  await $('#ks-guide-exit').click();
  await $('[data-group=Display]').click();await $('[data-group=Workshop]').click();
  assert.equal(await $('#ks-guide').isVisible(),false);
  await $('[data-creative-open="1"]').click();
  await page.waitForTimeout(300);
  await shot('viewer');
  assert.equal(await $('[data-creative-open="0"],#ks-creative [data-tool="0"]').count(),0);
  const illustrations=['Glitch','Comic Boom','Origami','X-Ray','Aquarium','Circuit','Candy Rush','Graffiti','Doodle','Retro Arcade','Porcelain','Holographic',
    'Whiteout','Obsidian','Carbon X','Royal Gold','Ice Chrome','Monochrome','Phantom','Blueprint',
    'Sakura','Oni','Ronin','Kitsune','Shinigami','Tokyo Nights','Great Wave',
    'Black Hole','Solar Flare','Frostbite','Dragon Soul','Void Walker',
    'Blood Moon','Dark Matter','Supernova','Venom','God Slayer'];
  assert.deepEqual(await $('#ks-creative [data-finish]').evaluateAll(list=>list.map(b=>b.dataset.finish)),
    [...illustrations,'Apex','Aurora','Wildfire','Sakura Classic','Glacier','Viper','Circuit Classic','Rally']);
  assert.equal(await field('local').isVisible(),false);
  assert.equal(await $('#ks-creative [data-do=starter]').count(),0);
  // Geometry, UV and color map are purpose-built fixtures. No game data required.
  const fixture=(name,buffer,mimeType='application/octet-stream')=>({name,mimeType,buffer:Buffer.from(buffer)});
  const map=fixture('paint.png',Buffer.from(await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=128;c.height=64;
    const g=c.getContext('2d');g.fillStyle='#22ccaa';g.fillRect(0,0,128,64);
    return c.toDataURL().split(',')[1];
  }),'base64'),'image/png');
  const obj=fixture('local.obj',[
    'v -1 -.5 0','v 1 -.5 0','v 1 .5 0','v -1 .5 0',
    'vt 0 0','vt .5 0','vt .5 .5','vt 0 .5','vn 0 0 1',
    'f -4/1/1 -3/2/1 -2/3/1 -1/4/1'
  ].join('\n'));
  const load=async(files,name)=>{
    await field('model').setInputFiles(files);
    await field('model-label').filter({hasText:name}).waitFor();
    await page.waitForTimeout(100);
  };
  await load([obj,map],'local.obj');
  assert.match(await field('model-label').innerText(),/2 háromszög/);
  assert.match(await field('caption').innerText(),/2048 × 1024/);
  await tool(1);
  await field('model-label').filter({hasText:'local.obj'}).waitFor();
  await click('switch-model');assert.equal(await field('local').isVisible(),false);
  await click('switch-model');assert.equal(await field('local').isVisible(),true);
  await field('ink').fill('#cc2277');await click('paint-3d');
  const readPixel=(x,y)=>$('.paint').evaluate((c,[x,y])=>Array.from(c.getContext('2d').getImageData(x*2,y*2,1,1).data),[x,y]);
  const stage=$('#ks-creative .stage canvas');
  await stage.click();
  assert.deepEqual(await readPixel(256,384),[204,34,119,255]);
  assert.deepEqual(await readPixel(512,256),[34,204,170,255]);
  await click('undo');assert.deepEqual(await readPixel(256,384),[34,204,170,255]);
  await click('redo');await click('pipette');await stage.click();assert.equal(await field('ink').inputValue(),'#cc2277');
  await click('undo');await shot('model');
  await field('hex').fill('#EE44BB');await click('save-color');
  assert.equal(await field('ink').inputValue(),'#ee44bb');
  await field('hex').fill('654321');await click('save-color');
  assert.deepEqual(await get('ksclient.studio.colors.v1'),['#ee44bb','#654321']);
  await click('rotate-3d');assert.match(await field('mode-name').innerText(),/Forgatás/);
  await page.keyboard.press('1');assert.equal(await field('ink').inputValue(),'#ee44bb');
  await page.keyboard.press('r');
  assert.match(await field('mode-name').innerText(),/Festés.*Színcsere/);
  await stage.click();
  assert.deepEqual(await readPixel(256,384),[238,68,187,255]);
  await page.keyboard.press('Control+z');
  assert.deepEqual(await readPixel(256,384),[34,204,170,255]);
  await page.keyboard.press('Control+Shift+z');
  assert.deepEqual(await readPixel(256,384),[238,68,187,255]);
  await field('skin-name').fill('Test name');
  await page.keyboard.press('Control+z');
  assert.deepEqual(await readPixel(256,384),[238,68,187,255]);
  await click('undo');await page.keyboard.press('Control+y');
  assert.deepEqual(await readPixel(256,384),[238,68,187,255]);
  await click('undo');await page.keyboard.press('b');
  assert.deepEqual(await readPixel(256,384),[34,204,170,255]);
  assert.match(await field('mode-name').innerText(),/Festés.*Ecset/);
  await stage.click();await page.keyboard.press('Control+z');
  assert.deepEqual(await readPixel(256,384),[34,204,170,255]);
  console.log('PASS HEX, palette, tools, replace, rotate indicator, editor history and text input isolation');

  // Many overlapping segments, one application of opacity per stroke.
  await field('ink').fill('#cc2277');await field('opacity').fill('40');await field('size').fill('36');
  await stage.scrollIntoViewIfNeeded();
  const box17=await stage.boundingBox(),cx17=box17.x+box17.width/2,cy17=box17.y+box17.height/2;
  await page.mouse.move(cx17-20,cy17);await page.mouse.down();
  for(const delta of [20,-20,20])await page.mouse.move(cx17+delta,cy17,{steps:10});
  await page.mouse.up();
  const blended=await readPixel(256,384);
  assert(Math.abs(blended[0]-102)<3&&Math.abs(blended[1]-136)<3,JSON.stringify(blended));
  await click('undo');await field('opacity').fill('100');await field('strength').fill('50');
  await stage.click();const soft=(await readPixel(256,384))[0];
  assert(soft>100&&soft<=121,'50% soft brush '+soft);
  await click('undo');await click('fill');assert(Math.abs((await readPixel(256,384))[0]-119)<3);
  await click('undo');await field('strength').fill('100');
  for(const method of ['part','face','bucket']){
    await click(method);await stage.click();
    assert.deepEqual(await readPixel(256,384),[204,34,119,255],method);
    assert.deepEqual(await readPixel(676,96),[34,204,170,255],method);
    await click('undo');
  }
  await click('sticker');await click('stamp-text');await field('words').fill('KS-17');
  await field('turn').fill('15');await stage.click();await click('undo');
  await click('stamp-photo');await field('decal').setInputFiles(fixture('paint.png',Buffer.from(await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=128;c.height=64;
    const g=c.getContext('2d');g.fillStyle='#ff3399';g.fillRect(0,0,128,64);
    return c.toDataURL().split(',')[1];
  }),'base64'),'image/png'));
  await page.waitForTimeout(120);await stage.click();
  assert.deepEqual(await readPixel(256,384),[255,51,153,255]);
  await click('undo');await click('pen');await field('size').fill('12');
  console.log('PASS part, face, connected fill, text, photo, strength and fixed opacity through retracing');
  assert.equal(await $('.paint').isVisible(),false);
  await pane('fill');
  assert.equal(await $('#ks-creative [data-pattern]').count(),12);
  for(const id of ['part','face','bucket'])assert.match(await $('#ks-creative [data-do="'+id+'"]').innerText(),/kitöltés/i);
  await pattern('camo');await field('ink').fill('#226633');
  await page.waitForFunction(()=>document.querySelector('#ks-client-root').shadowRoot.querySelector('[data-id=tone-primary]').value==='#226633');
  const green=await field('tone-light').inputValue();
  await field('tone-deep').fill('#332211');await field('ink').fill('#ff3355');await page.waitForTimeout(100);
  assert.notEqual(await field('tone-light').inputValue(),green);
  assert.equal(await field('tone-deep').inputValue(),'#332211');
  await click('auto-tones');await page.waitForTimeout(100);assert.notEqual(await field('tone-deep').inputValue(),'#332211');
  await click('part');await stage.click();
  const unique=await $('.paint').evaluate(c=>{
    const pixels=c.getContext('2d').getImageData(0,512,1024,512).data,colors=new Set();
    for(let i=0;i<pixels.length;i+=48)colors.add(pixels[i]);return colors.size;
  });
  assert(unique>=4,'textured region');assert.deepEqual(await readPixel(676,96),[34,204,170,255]);
  await field('skin-name').fill('Studio test');
  const transfer=page.waitForEvent('download');await click('export');
  const pngFile=await transfer;
  assert.match(pngFile.suggestedFilename(),/^KS-.*-Studio test\.png$/);
  const bytes=require('node:fs').readFileSync(await pngFile.path());
  assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),2048);assert.equal(bytes.readUInt32BE(20),1024);
  await click('undo');await field('skin-name').fill('');await pattern('solid');await pane('draw');
  console.log('PASS pattern selection, derived shades, manual override and reset, part isolation and PNG file');
  await click('rotate-3d');await click('paint-3d');
  await pane('wrap');await field('upload').setInputFiles(map);
  await field('wrap-panel').waitFor();
  for(const mode of ['fit','stretch','tile','cover']){
    await field('layout').selectOption(mode);await page.waitForTimeout(100);
    assert.equal(await $('.paint').evaluate(c=>c.height),1024);
    assert.deepEqual(await field('art-preview').evaluate(c=>Array.from(c.getContext('2d').getImageData(200,20,1,1).data)),[34,204,170,255]);
  }
  await click('cancel-art');assert.deepEqual(await readPixel(256,384),[34,204,170,255]);
  await pane('wrap');await field('upload').setInputFiles(map);await field('wrap-panel').waitFor();
  const panelBox=await field('art-preview').boundingBox();
  await page.mouse.move(panelBox.x+10,panelBox.y+10);await page.mouse.down();await page.mouse.move(panelBox.x+45,panelBox.y+24);await page.mouse.up();
  assert(+await field('art-x').inputValue()>0&&+await field('art-y').inputValue()>0);
  await click('rotate-art');await click('fix-art');
  assert.deepEqual(await readPixel(125,125),[34,204,170,255]);await click('undo');
  assert.deepEqual(await readPixel(256,384),[34,204,170,255]);
  console.log('PASS model-only editor, image fitting, four projections, rotation and undo');
  await field('weapon').selectOption({label:'Shark'});await page.waitForTimeout(100);
  assert.doesNotMatch(await field('model-label').innerText(),/local\.obj/);
  await field('weapon').selectOption({label:'LAR'});
  await field('model-label').filter({hasText:'local.obj'}).waitFor();
  const floats=new Float32Array([-1,-1,0,1,-1,0,0,1,0,0,1,1,1,.5,0]);
  const bin=fixture('data.bin',floats.buffer);
  const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{translation:[2,3,1],children:[1]},{mesh:0,scale:[.5,1,1]}],
    buffers:[{uri:bin.name,byteLength:60}],bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:24}],
    accessors:[{bufferView:0,componentType:5126,type:'VEC3',count:3},{bufferView:1,componentType:5126,type:'VEC2',count:3}],
    meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1},material:0}]}],
    materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0}}}],textures:[{source:0}],images:[{uri:map.name}]};
  await load([fixture('triangle.gltf',JSON.stringify(doc)),bin,map],'triangle.gltf');
  const word=x=>{const b=Buffer.alloc(4);b.writeUInt32LE(x);return b;};
  const pad=(b,n)=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,n)]);
  const body=pad(Buffer.concat([bin.buffer,map.buffer]),0);
  doc.buffers=[{byteLength:body.length}];doc.images=[{bufferView:2,mimeType:'image/png'}];
  doc.bufferViews.push({buffer:0,byteOffset:60,byteLength:map.buffer.length});
  const header=pad(Buffer.from(JSON.stringify(doc)),32);
  await load(fixture('embedded.glb',Buffer.concat([Buffer.from('glTF'),word(2),word(header.length+body.length+28),
    word(header.length),Buffer.from('JSON'),header,word(body.length),Buffer.from('BIN\0'),body])),'embedded.glb');
  assert.match(await field('caption').innerText(),/2048 × 1024/);
  const blocked=[];page.on('request',req=>{if(req.url().includes('external.invalid'))blocked.push(req.url());});
  doc.buffers[0].uri='https://external.invalid/data.bin';
  await field('model').setInputFiles(fixture('missing.gltf',JSON.stringify(doc)));
  await field('model-info').filter({hasText:'Távoli URL'}).waitFor();
  assert.deepEqual(blocked,[]);assert.match(await field('model-label').innerText(),/embedded\.glb/);
  await field('model').setInputFiles(fixture('bad.obj','v 0 0 0\nv 1 1 0\nv 0 1 0\nf 1 2 3'));
  await field('model-info').filter({hasText:'UV-'}).waitFor();
  await click('remove-model');
  await $('#ks-creative [data-do=remove-model]').waitFor({state:'hidden'});
  assert.match(await field('caption').innerText(),/2048 × 2048/);
  await reopen();
  console.log('PASS OBJ/glTF/GLB, UV brush, picker, undo, local restore, invalid mesh and URL rejection');
  // The actual Inspect widget receives pointer input in the viewer slot, with the KS dialog still modal.
  await page.evaluate(()=>{
    const app=document.getElementById('app');
    window.testInspects=[];
    app.insertAdjacentHTML('beforeend','<div id="left-icons"><button class="icon-btn INVENTORY">Inventory</button></div>');
    let cold=true;
    document.querySelector('.icon-btn.INVENTORY').onclick=()=>{
      if(cold){cold=false;return;} // the lobby button rendered before the inventory was ready
      const inventory=document.createElement('div');inventory.className='inventory';
      for(const name of ['LAR','Shark','VITA','VITA']){
        const card=document.createElement('div');card.className='subject weapon-skin '+name;
        card.innerHTML='<span class="item-name">'+name+'</span><button class="inspect-btn">Inspect</button>';
        card.querySelector('button').onclick=()=>{
          testInspects.push(name);
          const modal=document.createElement('div');modal.id='inspect-modal';
          modal.style.cssText='position:fixed;inset:0;display:flex;align-items:center;justify-content:center';
          modal.innerHTML='<div class="container-card"><button class="close">Close</button><div class="name">Inspect: '+name+'</div><div id="cont"><canvas id="canvas" width="720" height="400"></canvas></div></div>';
          modal.querySelector('.close').onclick=()=>modal.remove();
          window.inspectCanvas=modal.querySelector('canvas');
          modal.querySelector('canvas').onpointerdown=()=>window.previewPressed=true;
          if(window.delayInspect)setTimeout(()=>app.append(modal),200);
          else app.append(modal);
        };
        inventory.append(card);
      }
      setTimeout(()=>app.append(inventory),20);
    };
  });
  const modal=()=>$('#ks-dimmer').evaluate(d=>d.matches(':modal'));
  const checkInspect=async label=>{
    await $('#inspect-modal .name').filter({hasText:label}).waitFor();
    assert.equal(await modal(),true);
    await page.waitForFunction(()=>{
      const host=document.getElementById('ks-client-root');
      const stage=host.shadowRoot.querySelector('#ks-creative .stage'),cont=host.querySelector('#cont');
      if(!cont||!stage||cont.assignedSlot!==stage.querySelector('slot'))return false;
      const frame=stage.getBoundingClientRect(),native=cont.getBoundingClientRect();
      return native.width>0&&Math.abs(frame.left+frame.width/2-native.left-native.width/2)<3&&
        Math.abs(frame.top+frame.height/2-native.top-native.height/2)<3&&cont.querySelector('canvas')===window.inspectCanvas;
    });
    assert.equal(await field('local').isVisible(),false);
  };
  await field('weapon').selectOption({label:'LAR'});await checkInspect('LAR');
  await click('rotate-3d');await $('#ks-client-root #cont canvas').click();assert.equal(await page.evaluate(()=>window.previewPressed),true);
  const originalWidth=(await $('#ks-client-root #cont').boundingBox()).width;
  await field('zoom').fill('151');assert((await $('#ks-client-root #cont').boundingBox()).width>1.45*originalWidth);
  await click('reset');assert.equal(await field('zoom').inputValue(),'100');
  await field('weapon').selectOption({label:'Shark'});await checkInspect('Shark');
  await field('weapon').selectOption({label:'VITA'});await page.waitForTimeout(140);
  assert.deepEqual(await page.evaluate(()=>window.testInspects),['LAR','Shark']);
  assert.equal(await $('#ks-client-root #cont').count(),0);
  assert.equal(await field('feedback').isVisible(),true);
  // Switch before the first request mounts. Its late arrival must not replace the second item.
  await page.evaluate(()=>{window.delayInspect=true;});
  await field('weapon').selectOption({label:'LAR'});
  await page.waitForFunction(()=>window.testInspects.length===3);
  await field('weapon').selectOption({label:'Shark'});
  await checkInspect('Shark');
  assert.equal(await $('#inspect-modal').count(),1);
  await field('weapon').selectOption({label:'VITA'});
  await $('#inspect-modal').waitFor({state:'detached'});
  await page.evaluate(()=>{window.delayInspect=false;document.querySelector('.inventory .LAR .inspect-btn').click();});
  await field('weapon').selectOption({label:'LAR'});await checkInspect('LAR');
  // A camera-independent test material. Keep the sampler cached on unit 2,
  // then change the active unit just as a renderer with a binding cache can.
  await page.evaluate(()=>{
    const gl=window.inspectCanvas.getContext('webgl2');
    if(gl.drawingBufferWidth!==2048)throw Error('Inspect rendering at old resolution');
    const prog=gl.createProgram();
    function attach(type,source){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\n'+source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog,shader);
    }
    attach(gl.VERTEX_SHADER,'in vec3 vertex;in vec2 uv;out vec2 c;uniform mat4 basis;void main(){c=uv;gl_Position=basis*vec4(vertex,1.);}');
    attach(gl.FRAGMENT_SHADER,'precision highp float;in vec2 c;uniform sampler2D map;out vec4 color;void main(){color=texture(map,c);}');
    gl.linkProgram(prog);gl.useProgram(prog);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog,'basis'),false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,0,1, 1,-1,0,1,1, 1,1,0,1,0, -1,-1,0,0,1, 1,1,0,1,0, -1,1,0,0,0]),gl.STATIC_DRAW);
    for(const [name,n,offset] of [['vertex',3,0],['uv',2,12]]){
      const loc=gl.getAttribLocation(prog,name);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,20,offset);
    }
    gl.uniform1i(gl.getUniformLocation(prog,'map'),2);
    const base=gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,base);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([9,17,43,255]));
    gl.activeTexture(gl.TEXTURE1);
    window.testLayer=()=>{
      gl.drawArrays(gl.TRIANGLES,0,6);
      if(gl.getParameter(gl.ACTIVE_TEXTURE)!==gl.TEXTURE1||gl.getParameter(gl.TEXTURE_BINDING_2D))throw Error('active binding leaked');
      gl.activeTexture(gl.TEXTURE2);
      if(gl.getParameter(gl.TEXTURE_BINDING_2D)!==base)throw Error('material leaked');
      gl.activeTexture(gl.TEXTURE1);
      const rgba=new Uint8Array(4);gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      if(gl.getError()!==gl.NO_ERROR)throw Error('material draw failed');
      return {rgb:[...rgba.slice(0,3)]};
    };
  });
  const layer=async()=>page.evaluate(async()=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return window.testLayer();
  });
  const orig={rgb:[9,17,43]};
  assert.deepEqual(await layer(),orig);
  const painted=new Set();
  for(const name of illustrations){
    const swatch=$('#ks-creative [data-finish="'+name+'"]');
    await swatch.click();
    assert.equal(await swatch.getAttribute('aria-pressed'),'true');
    const result=await $('#ks-creative .paint').evaluate(async c=>{
      const sample=Object.assign(document.createElement('canvas'),{width:24,height:24});
      const ctx=sample.getContext('2d');ctx.drawImage(c,0,0,24,24);
      const pixels=ctx.getImageData(0,0,24,24).data;
      return {size:[c.width,c.height],opaque:pixels.every((v,i)=>i%4!==3||v===255),
        signature:sample.toDataURL(),bytes:(await __KS_WORKSHOP__.encodeSkin(c)).length};
    });
    assert.deepEqual(result.size,[2048,2048],name);
    assert(result.opaque && result.bytes>500 && result.bytes<480000,name);
    assert(!painted.has(result.signature),name+' duplicate texture');
    painted.add(result.signature);
    await click('undo');
    assert.equal(await swatch.getAttribute('aria-pressed'),'false');
    assert.deepEqual(await layer(),orig,name+' did not restore the factory skin');
  }
  console.log('PASS',illustrations.length,'illustrated skins, opaque HD maps, profile size and undo');
  await click('ks-finish');const demo=await layer();
  assert.notDeepEqual(demo.rgb,orig.rgb);
  await tool(1);await checkInspect('LAR');assert.deepEqual(await layer(),demo);
  await click('undo');assert.deepEqual(await layer(),orig);
  await click('redo');assert.deepEqual(await layer(),demo);
  await field('ink').fill('#cc2277');await click('fill');
  assert.deepEqual((await layer()).rgb,[204,34,119]);
  await pane('draw');await click('pen');await field('ink').fill('#1177cc');await field('size').fill('40');await $('#ks-creative .stage').click();
  assert.deepEqual((await layer()).rgb,[17,119,204]);
  await click('compare');assert.deepEqual(await layer(),orig);
  await click('compare');assert.deepEqual((await layer()).rgb,[17,119,204]);
  await click('apply');await reopen();await checkInspect('LAR');
  await $('#ks-creative [data-do=compare]').waitFor({state:'visible'});
  assert((await layer()).rgb.every((v,i)=>Math.abs(v-[17,119,204][i])<5));
  await tool(1);await checkInspect('LAR');
  await $('#ks-creative [data-do=compare]').waitFor({state:'visible'});
  const baseURL=(await graphics()).slots[0].skinURL;
  const firstSlot=(await graphics()).slots[0];
  assert.match(firstSlot.inkURL,/^data:image\/webp/);
  const sizes=await page.evaluate(async urls=>Promise.all(urls.map(async url=>{
    const img=new Image();img.src=url;await img.decode();return [img.width,img.height];
  })),[firstSlot.skinURL,firstSlot.inkURL]);
  assert.deepEqual(sizes,[[2048,2048],[2048,2048]]);
  await click('clear');
  const cleared=await layer();
  assert(cleared.rgb.every((v,i)=>Math.abs(v-demo.rgb[i])<6));
  await click('apply');
  const unpainted=(await graphics()).slots[0];
  assert.equal(unpainted.skinURL,baseURL);assert.equal(unpainted.inkURL||'','');
  const library=async()=>{await field('library').waitFor();
    assert.equal(await field('library').locator('summary').count(),0);
    assert.match(await $('#ks-creative [data-do=save-copy]').innerText(),/Skin mentése|Save skin/i);};
  const copy=async name=>{
    await field('skin-name').fill(name);await click('save-copy');
    await page.waitForFunction(n=>document.querySelector('#ks-client-root').shadowRoot.querySelector('[data-id=saved]').value===n,name);
  };
  await library();await copy('LAR · Apex');
  await click('rgb');await click('fill');await copy('LAR · RGB');
  await click('clear');await click('use-copy');
  await page.waitForFunction(()=>JSON.parse(localStorage['ksclient.webgl.v114']).slots[0]?.rgbURL);
  assert.match((await graphics()).slots[0].rgbURL,/^data:image\/webp/);
  await click('delete-copy');await click('delete-copy');
  await field('saved').locator('option').nth(1).waitFor({state:'detached'});
  await field('saved').selectOption({label:'LAR · Apex'});await click('use-copy');
  await page.waitForFunction(()=>!JSON.parse(localStorage['ksclient.webgl.v114']).slots[0]?.rgbURL);
  console.log('PASS RGB mask library round trip and removal when switching designs');
  await field('ink').fill('#cc2277');await click('fill');
  assert.equal(await field('motion').isVisible(),true);await field('motion').selectOption('pulse');
  await copy('LAR · paint');await field('skin-name').fill('LAR · paint');await click('save-copy');
  assert.equal(await field('saved').locator('option').count(),2);
  await click('factory');assert.deepEqual(await layer(),orig);
  assert.equal((await graphics()).slots.length,0);
  await reopen();await checkInspect('LAR');await library();
  await field('saved').selectOption({label:'LAR · paint'});await click('use-copy');
  await $('#ks-creative [data-do=compare]').waitFor({state:'visible'});
  assert.match((await graphics()).slots[0].inkURL,/^data:image\/webp/);
  assert.equal((await graphics()).slots[0].motion,'pulse');
  await field('saved').selectOption({label:'LAR · Apex'});await click('use-copy');
  await page.waitForFunction(()=>JSON.parse(localStorage['ksclient.webgl.v114']).slots[0]?.motion==='off');
  assert.equal((await graphics()).slots[0].skinURL,baseURL);
  await click('delete-copy');assert.equal(await field('saved').locator('option').count(),2);
  await click('delete-copy');await field('saved').locator('option').nth(1).waitFor({state:'detached'});
  assert.equal(await field('saved').locator('option').count(),1);
  assert.equal((await graphics()).slots[0].skinURL,baseURL);
  await tool(1);await checkInspect('LAR');
  await $('#ks-creative [data-do=compare]').waitFor({state:'visible'});
  // Bind the live Inspect model in Weapon Studio. Verify an actual pixel
  // near its edge and ensure the renderer sees its unmodified matrix after.
  await $('[data-tab="Weapon Studio"]').click();
  await $('#ks-studio-3d .stage').waitFor();
  await page.waitForFunction(()=>document.querySelector('#ks-client-root #cont canvas')===window.inspectCanvas);
  const checkEdge=()=>page.evaluate(()=>{
    const gl=inspectCanvas.getContext('webgl2'),prog=gl.getParameter(gl.CURRENT_PROGRAM);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    testLayer();
    const pixel=new Uint8Array(4);gl.readPixels(60,200,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    return [pixel[3],gl.getUniform(prog,gl.getUniformLocation(prog,'basis'))[0],gl.getError()];
  });
  assert.deepEqual(await checkEdge(),[255,1,0]);
  await $('[data-studio-tab="1"]').click();await $('#ks-wk-pose-scale').fill('60');
  assert.deepEqual(await checkEdge(),[0,1,0]);
  await $('#ks-wk-pose-scale').fill('100');await $('[data-studio-tab="0"]').click();
  await $('#ks-wk-gl-hue').fill('85');
  await page.waitForFunction(()=>getComputedStyle(window.inspectCanvas).filter.includes('85deg'));
  await $('[data-creative-open="1"]').click();await checkInspect('LAR');
  console.log('PASS native Weapon Studio preview, live size, tint and transform restoration');
  console.log('PASS local saved copies, separate layers and animation, equip, delete and factory reset');
  await click('factory');assert.deepEqual(await layer(),orig);
  await pane('draw');await click('pen');await field('ink').fill('#cc2277');await $('#ks-creative .stage').click({position:{x:68,y:78}});
  assert.deepEqual((await layer()).rgb,orig.rgb);
  await click('clear');assert.deepEqual(await layer(),orig);
  await click('apply');assert.equal((await graphics()).slots.length,0);
  await click('ks-finish');assert.deepEqual(await layer(),demo);
  console.log('PASS live Inspect material, brush, compare, undo, save, reopen and clear');
  await reopen();await checkInspect('LAR');
  assert.deepEqual(await layer(),demo);
  await page.evaluate(()=>{
    window.inspectEscape=0;
    document.addEventListener('keyup',e=>{if(e.key==='Escape')window.inspectEscape++;});
  });
  await page.keyboard.press('Escape');assert.equal(await modal(),false);
  assert.deepEqual(await layer(),orig);
  assert.equal(await page.evaluate(()=>window.inspectEscape),0);
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.inspectEscape),1);
  assert.equal(await $('#inspect-modal .container-card > #cont canvas').evaluate(c=>c===window.inspectCanvas),true);
  assert.equal(await $('#ks-client-root #cont').count(),0);
  await page.evaluate(()=>{for(const id of ['#inspect-modal','#left-icons','.inventory'])document.querySelector(id)?.remove();});
  await page.evaluate(()=>__KS_CLIENT__.open());
  if(!await $('#ks-creative').count()){
    await $('[data-group=Workshop]').click();
    await $('[data-creative-open="1"]').click();
  }
  await reopen();
  console.log('PASS inline native widget, original canvas, pointer input, zoom, switching, ambiguity and restoration');
  await tool(1);
  const finishes=new Set();
  await page.evaluate(()=>{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(src,...args){
      if(src instanceof HTMLImageElement&&src.src.startsWith('data:image/png'))window.logoCalls++;
      return draw.call(this,src,...args);
    };
  });
  for(const name of ['LAR','Shark','VITA','MAC-10','Revolver','M60','Bayonet','Weatie','SCAR','AR-9','Tomahawk']){
    await field('weapon').selectOption({label:name});
    await load([obj,map],'local.obj');
    await page.evaluate(()=>window.logoCalls=0);
    await click('ks-finish');
    assert.equal(await page.evaluate(()=>window.logoCalls>0),['Shark','VITA','Bayonet'].includes(name),name);
    assert.equal(await $('#ks-creative .paint').evaluate(c=>c.width),2048);
    const data=await $('#ks-creative .paint').evaluate(c=>__KS_WORKSHOP__.encodeSkin(c));
    assert(data.length<480000&&data.length>500,name);
    assert(!finishes.has(data),name+' has a duplicate finish');finishes.add(data);
    await click('undo');
    await click('remove-model');
    await $('#ks-creative [data-do=remove-model]').waitFor({state:'hidden'});
  }
  await reopen();
  console.log('PASS eleven distinct KS Apex finishes within the profile texture budget');
  await field('weapon').selectOption({label:'Shark'});
  await tool(1);await field('ink').fill('#ff2288');await click('fill');
  const red=()=>$('#ks-creative .paint').evaluate(c=>c.getContext('2d').getImageData(77,77,1,1).data[0]);
  assert.equal(await red(),255);await click('undo');assert.notEqual(await red(),255);await click('redo');assert.equal(await red(),255);
  await pane('draw');await field('ink').fill('#123456');assert.equal(await $('.paint').isVisible(),false);
  await shot('editor');
  assert.equal(await field('motion').isVisible(),true);await field('motion').selectOption('pulse');await field('speed').fill('130');
  await click('apply');const slot=(await graphics()).slots[0];
  assert.equal(slot.name,'Shark');assert.equal(slot.motion,'pulse');assert.equal(slot.speed,130);assert.match(slot.skinURL,/^data:image\/webp/);
  await field('weapon').selectOption({label:'LAR'});assert.equal(await field('motion').isVisible(),true);await field('motion').selectOption('cycle');await click('apply');
  assert.equal((await graphics()).slots.length,2);
  console.log('PASS 3D, zoom, editor, undo/redo, two independent animated textures');
  assert.deepEqual(await $('#ks-creative [data-tool]').evaluateAll(items=>items.map(x=>+x.dataset.tool)),[1,3,2]);
  assert.equal(await $('.ks-subtabs [data-tab="Weapon Studio"]').count(),0);
  assert.equal(await $('#ks-creative [data-do=solar-tide]').count(),0);
  await $('[data-group=UI]').click();await $('[data-tab=Appearance]').click();
  assert((await $('#ks-panel [data-palette]').count())>=54);
  assert.equal(await $('[data-palette] .ks-theme-scene').count(),await $('[data-palette]').count());
  await $('#ks-easy-name').fill('Test kit');await $('[data-tone=accent]').fill('#23dacb');
  assert.equal(await $('.ks-easy-sample [fill="#23dacb"]').count()>0,true);
  await $('[data-easy=save]').click();assert.notEqual((await state()).customAccent,'#23dacb');
  await $('[data-easy=use]').click();await shot('theme');
  assert.equal((await state()).customAccent,'#23dacb');assert.equal((await state()).themePreset,'Custom');
  assert.equal((await state()).communityThemes[0].colors.customProgress,'#23dacb');
  assert.equal(await $('.ks-shared-theme .ks-theme-scene').count(),1);
  console.log('PASS client previews and custom palettes in Appearance');
  await $('[data-group=Workshop]').click();
  if(!await $('#ks-creative').count())await $('[data-creative-open="1"]').click();
  await tool(2);
  const sample=Buffer.alloc(1644);sample.write('RIFF');sample.writeUInt32LE(1636,4);sample.write('WAVEfmt ',8);
  sample.writeUInt32LE(16,16);sample.writeUInt16LE(1,20);sample.writeUInt16LE(1,22);
  sample.writeUInt32LE(8000,24);sample.writeUInt32LE(16000,28);sample.writeUInt16LE(2,32);sample.writeUInt16LE(16,34);
  sample.write('data',36);sample.writeUInt32LE(1600,40);
  for(const name of ['menuSound','hitSound','killSound']){
    await field(name).setInputFiles({name:name+'.wav',mimeType:'audio/wav',buffer:sample});
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem('ksclient.settings.alpha'))[k+'Enabled'],name);
    await field(name+'Volume').fill('72');
  }
  await shot('audio');
  for(const [width,height] of [[960,540],[1280,720]]){
    await page.setViewportSize({width,height});
    for(const i of [1,2]){
      await tool(i);const overflow=await $('#ks-creative').evaluate(el=>el.scrollWidth-el.clientWidth);
      assert(overflow<=2,JSON.stringify({width,i,overflow}));
    }
  }
  await page.evaluate(()=>{
    window.played=[];HTMLMediaElement.prototype.play=function(){played.push(this.volume);return Promise.resolve();};
  });
  await $('#ks-close').click();
  await page.evaluate(()=>{
    __KS_GAME_RUNTIME__.scene='match';eventSim('scene',{});eventSim('refresh',{});
    eventSim('stats',{kills:1});eventSim('stats',{kills:2});eventSim('stats',{kills:2});
    const marker=document.createElement('span');marker.className='hitmark';
    document.querySelector('.hitmark-cont').append(marker);
  });
  assert.deepEqual(await page.evaluate(()=>played),[.72,.72]);
  await page.evaluate(()=>__KS_CLIENT__.open());
  assert.deepEqual(await page.evaluate(()=>played),[.72,.72,.72]);
  await $('[data-group="KS Client Settings"]').click();await $('[data-tab=Sharing]').click();
  const download=page.waitForEvent('download');await $('[data-action=export-profile]').click();
  const file=await (await download).path(),profile=JSON.parse(require('fs').readFileSync(file,'utf8'));
  assert.equal(profile.graphics.slots[0].motion,'pulse');
  assert.equal(profile.graphics.slots[0].paintOnly,true);
  profile.settings.effectKits=[{name:'legacy',patch:{shotStyle:'Fire VFX',shotSize:76}}];
  for(const key of ['menuSound','hitSound','killSound'])assert.equal(profile.media[key].type,'audio/wav');
  const restore=async()=>{
    page.once('dialog',dlg=>dlg.accept());
    await $('#ks-profile-file').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(profile))});
    await page.waitForFunction(value=>JSON.parse(localStorage.getItem('ksclient.settings.alpha')).killSoundVolume===value,profile.settings.killSoundVolume);
  };
  profile.settings.killSoundVolume=52;profile.graphics.slots[0].speed=124;
  await restore();assert.equal((await graphics()).slots[0].speed,124);
  assert.equal((await state()).effectKits[0].patch.shotSize,76);
  delete profile.media.hitSound;delete profile.media.killSound;profile.settings.killSoundVolume=41;
  await restore();
  console.log('PASS profile round trip, old profiles without hit and kill audio');
  await page.reload();
  await page.evaluate(()=>{window.__KS_NATIVE__={post:()=>{}};});
  for(const name of ['combat_graphics','damage_art','webgl_cosmetics','model_import','skin_wrap','creative_studio','overlay','workshop'])await inject(name);
  await page.evaluate(()=>__KS_CLIENT__.open());
  await $('[data-group=Workshop]').click();await $('[data-creative-open="1"]').click();
  await field('weapon').selectOption({label:'Shark'});await library();
  await field('count').filter({hasText:'Shark'}).waitFor();
  await field('colors').locator('button').nth(1).click();
  assert.equal(await field('ink').inputValue(),'#654321');
  await click('remove-color');assert.deepEqual(await get('ksclient.studio.colors.v1'),['#ee44bb']);
  assert.equal(await field('saved').locator('option').count(),0);
  await field('weapon').selectOption({label:'LAR'});await library();
  await field('saved').waitFor();
  assert.equal(await field('saved').inputValue(),'LAR · paint');
  await click('use-copy');
  await page.waitForFunction(()=>JSON.parse(localStorage['ksclient.webgl.v114']).slots.find(s=>s.name==='LAR')?.motion==='pulse');
  await click('factory');
  assert.deepEqual((await graphics()).slots.map(s=>s.name),['Shark']);
  assert.equal((await graphics()).slots[0].motion,'pulse');
  console.log('PASS saved copy after reload and isolation between weapons');
  await tool(1);await library();
  await click('fill');
  await page.waitForFunction(()=>!document.querySelector('#ks-client-root').shadowRoot.querySelector('[data-do=save-copy]').disabled);
  await page.evaluate(()=>{
    const root=document.querySelector('#ks-client-root').shadowRoot;
    root.querySelector('[data-do=save-copy]').click();
    root.querySelector('[data-tool="2"]').click();
    root.querySelector('[data-tool="1"]').click();
  });
  await field('saved').locator('option').nth(1).waitFor({state:'attached'});
  assert.equal(await field('saved').locator('option').nth(1).textContent(),'LAR 1');
  assert.deepEqual((await graphics()).slots.map(s=>s.name),['Shark']);
  console.log('PASS auto name and local save while switching panels');
  await field('texture-file').setInputFiles(map);
  await page.waitForFunction(()=>document.querySelector('#ks-client-root').shadowRoot.querySelector('[data-id=skin-name]').value==='paint');
  assert.match(await field('caption').innerText(),/2048 × 1024/);
  const rgba=()=>$('.paint').evaluate(c=>[...c.getContext('2d').getImageData(127,23,1,1).data]);
  assert.deepEqual(await rgba(),[34,204,170,255]);
  await click('undo');await click('redo');assert.deepEqual(await rgba(),[34,204,170,255]);
  await click('save-copy');
  await field('saved').locator('option').filter({hasText:/^paint$/}).waitFor({state:'attached'});
  await reopen();await field('saved').selectOption({label:'paint'});await click('use-copy');
  await page.waitForFunction(()=>JSON.parse(localStorage['ksclient.webgl.v114']).slots.find(s=>s.name==='LAR')?.skinURL);
  await field('texture-file').setInputFiles(fixture('broken.png','corrupt','image/png'));
  await $('#ks-creative .message').filter({hasText:/nem nyitható|cannot open/i}).waitFor();
  assert((await rgba()).every((v,i)=>Math.abs(v-[34,204,170,255][i])<5));
  console.log('PASS texture import, undo, local library, re-equip and invalid image');
  const tour=async n=>{
    await $('#ks-guide-open').click();
    assert.equal(await $('#ks-guide .ks-path button').count(),n);
    await page.keyboard.press('ArrowRight');
    assert.equal(await $('#ks-step-count').innerText(),'2 / '+n);
    await $('#ks-guide-prev').click();
    assert.equal(await $('#ks-step-count').innerText(),'1 / '+n);
    for(let i=0;i<n;i++){
      await $('#ks-guide-next').click();
    }
    assert(!(await $('#ks-guide').isVisible()));
  };
  await pane('fill');const styleBefore=await graphics();
  await tour(13);assert.equal(await $('#ks-creative [data-pane="fill"]').getAttribute('aria-pressed'),'true');
  await tool(3);await tour(5);
  await $('[data-creative-open="2"]').click();await tour(5);
  await $('#ks-guide-open').click();await page.keyboard.press('Escape');
  assert(!(await $('#ks-guide').isVisible())&&await modal());
  await $('[data-group=Effects]').click();
  const tabs=await $('.ks-subtabs [data-tab]').evaluateAll(list=>list.map(b=>b.dataset.tab));
  assert.equal(tabs.length,8);
  for(const name of tabs){
    await $('.ks-subtabs [data-tab="'+name+'"]').click();
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(!await $('#ks-guide-open').isVisible(),name+' shows a tutorial button');
    assert(!await $('#ks-guide').isVisible(),name+' opened a tutorial');
  }
  assert.equal(await get('ksclient.tour.effects'),null);
  assert.deepEqual(await graphics(),styleBefore);
  await $('[data-group=Display]').click();
  const firstFold=$('.ks-fold').first();await firstFold.click();
  assert.equal(await firstFold.getAttribute('aria-expanded'),'false');
  await $('#ks-menu-search').fill('gameResolution');await $('#ks-menu-search').press('Enter');
  assert.equal(await $('#ks-body .ks-fav-focus').count(),1);
  console.log('PASS Workshop tutorials, no tutorial on any Effects tab, keyboard, settings folds and jump to match');
  // A 149% settings panel used to place Next beyond the 2560px right edge.
  // Reload the overlay to check the saved Workshop first-visit flag.
  await page.reload();
  await page.evaluate(()=>{
    const key='ksclient.settings.alpha';
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),uiScale:149,language:'en'}));
    window.__KS_NATIVE__={post:()=>{}};
  });
  for(const name of ['combat_graphics','damage_art','webgl_cosmetics','model_import','skin_wrap','creative_studio','overlay','workshop'])await inject(name);
  await page.evaluate(()=>__KS_CLIENT__.open());
  for(const group of ['Effects','Workshop']){
    await page.setViewportSize({width:2560,height:1440});
    await $('[data-group="'+group+'"]').click();
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(!await $('#ks-guide').isVisible(),group+' auto-started twice');
    if(group==='Effects'){
      assert(!await $('#ks-guide-open').isVisible());
      continue;
    }
    await $('#ks-guide-open').click();
    for(const [width,height,step] of [[2560,1440,0],[1024,640,0],[2560,1440,0],[1024,640,7]]){
      if(step)await $('#ks-guide .ks-path button').nth(step).click();
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const fit=await $('#ks-guide').evaluate(m=>{
        const target=m.querySelector('.ks-spot').getBoundingClientRect();
        const card=m.querySelector('.ks-coach').getBoundingClientRect();
        const nodes=m.querySelectorAll('.ks-coach,.ks-spot,#ks-guide-exit,#ks-guide-prev,#ks-guide-next');
        return [...nodes].every(n=>{
          const r=n.getBoundingClientRect();
          return r.left>=0&&r.top>=0&&r.width>0&&r.height>0&&r.right<=innerWidth&&r.bottom<=innerHeight;
        })&&(card.top>=target.bottom||card.right<=target.left||card.left>=target.right||card.bottom<=target.top);
      });
      assert(fit,group+' clipped or covered at '+width);
    }
    await $('#ks-guide-next').click();
    await $('#ks-guide-exit').click();
  }
  console.log('PASS Workshop tutorial stays dismissed after reload, oversized UI and resizing during a tour');
  assert.deepEqual(errors,[]);
  console.log('PASS all three sound events, responsive layout and cleanup');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
