// Run against the shipped controls. Simulate only Kirka events and the native bridge.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
const {parseShape}=require(path.join(src,'game-resolution.cjs'));
const bank=require(path.join(src,'assets','ks-cues.json'));
(async()=>{
 for(const bad of ['5:0','2:100','99999x1000','8192x8192','4:3;','1280x0'])assert.equal(parseShape(bad),null);
 assert.deepEqual(parseShape('1440 × 1080'),{ratio:4/3,height:1080});
 assert.deepEqual(parseShape('5:4'),{ratio:1.25});
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1540,height:940}});
  const errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
  page.setDefaultTimeout(5000);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><main id="app"><div class="game-interface"><div class="hitmark-cont"></div><section><div class="weapon-cont"><i class="bottom is-selected"></i></div><div class="weapon-cont"><i class="bottom"></i></div></section></div></main>'}));
  await page.goto('https://kirka.io/');
  assert.equal(Object.keys(bank).length,10);
  const lengths=await page.evaluate(async bank=>{
    window.__KS_SOUND_BANK__=bank;
    window.messages=[];window.heard=[];
    window.__KS_NATIVE__={post:msg=>messages.push(msg)};
    HTMLMediaElement.prototype.play=async function(){heard.push(Object.keys(bank).find(id=>this.src.endsWith(bank[id]))||'upload');};
    localStorage.setItem('ksclient.settings.alpha',JSON.stringify({language:'hu',qualityProfile:'Custom',qualityRevision:1}));
    const target=new EventTarget();
    window.__KS_GAME_RUNTIME__={scene:'match',on:(type,fn)=>target.addEventListener(type,fn),
      getSnapshot:()=>({scene:__KS_GAME_RUNTIME__.scene,route:location.pathname,stats:{kills:0,deaths:0}})};
    window.eventSim=(type,detail)=>target.dispatchEvent(new CustomEvent(type,{detail}));
    window.scene=to=>{
      const from=__KS_GAME_RUNTIME__.scene;__KS_GAME_RUNTIME__.scene=to;eventSim('scene',{from,to});
    };
    const ctx=new AudioContext(),durations=[];
    for(const cue of Object.values(bank)){
      const buffer=await ctx.decodeAudioData(Uint8Array.from(atob(cue),c=>c.charCodeAt(0)).buffer);
      durations.push(buffer.duration);
    }
    await ctx.close();return durations;
  },bank);
  assert(lengths.every(t=>t>0.02&&t<2));
  for(const name of ['combat_graphics','damage_art','webgl_cosmetics','model_import','skin_wrap','creative_studio','overlay','workshop']){
    await page.addScriptTag({path:path.join(src,'overlay',name+'.js')});
  }
  const $=sel=>page.locator(sel);
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage['ksclient.settings.alpha']));
  const aspects=()=>page.evaluate(()=>messages.filter(m=>m.type==='game-resolution').map(m=>m.aspect));
  await page.evaluate(()=>__KS_CLIENT__.open());
  await $('[data-group=Display]').click();
  const mode=$('select[data-setting=stretchMode]');
  for(const val of ['4:3','5:4','custom']){
    await mode.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));},val);
    if(val!=='custom')assert.equal((await aspects()).at(-1),val);
  }
  const custom=$('input[data-setting=stretchCustom]');
  await custom.fill('4:0');
  assert.equal(await custom.evaluate(el=>el.validity.valid),false);
  await custom.fill('1280 × 960');await custom.blur();
  await $('#ks-apply').click();
  assert.equal((await saved()).stretchCustom,'1280x960');
  await page.evaluate(()=>__KS_CLIENT__.open());
  await $('[data-group=Workshop]').click();
  await $('#ks-guide-exit').click();
  await $('[data-creative-open="2"]').click();
  const pack=$('#ks-creative [data-do=pack]');
  await pack.click();
  const state=await saved();
  const sources=Object.keys(state).filter(k=>k.endsWith('SoundCue'));
  assert.equal(sources.length,10);
  for(const key of sources)assert(Object.hasOwn(bank,state[key])&&state[key.slice(0,-3)+'Enabled']);
  await $('#ks-apply').click();
  await page.evaluate(()=>{
    scene('results');scene('match');
    eventSim('stats',{kills:1,deaths:0});
    eventSim('stats',{kills:2,deaths:0});
    eventSim('stats',{kills:2,deaths:1});
    document.querySelector('.hitmark-cont').innerHTML='<div class="hitmark"></div>';
    for(const node of document.querySelectorAll('.weapon-cont .bottom'))node.classList.toggle('is-selected');
  });
  const a=await aspects();
  assert(a.includes('native')&&a.at(-1)==='1280x960',a.join());
  await page.evaluate(()=>__KS_CLIENT__.open());
  await $('[data-group=Display]').click();
  const played=await page.evaluate(()=>heard);
  assert.deepEqual([...new Set(played)].sort(),Object.keys(bank).sort());
  await $('[data-group=Workshop]').click();
  await $('[data-creative-open="2"]').click();
  await $('#ks-creative [data-do=mute]').click();
  const muted=await saved();
  for(const key of sources)assert(!muted[key.slice(0,-3)+'Enabled']&&muted[key]===state[key]);
  await $('[data-group="KS Client Settings"]').click();
  await page.evaluate(()=>__KS_CLIENT__.setDiscordActivity({enabled:true,status:'confirmed'}));
  assert.match(await $('#ks-activity-status').textContent(),/mindkét gombot/);
  await $('[data-action=presence-discord]').click();
  await $('[data-action=presence-download]').click();
  const requests=await page.evaluate(()=>messages.map(m=>m.type));
  assert(requests.includes('discord-community')&&requests.includes('presence-download'));
  assert.deepEqual(errors,[]);
  console.log('PASS',a,played);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
