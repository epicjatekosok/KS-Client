// Isolate the client from Kirka and third-party embeds throughout these checks.
'use strict';
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><div id="app"><div id="view"></div></div></body>'}));
  const inject=file=>page.addScriptTag({path:path.join(src,'overlay',file+'.js')});
  async function boot(url){
   await page.goto('https://kirka.io/'+url);
   await page.evaluate(()=>{
    window.__KS_RUNTIME__={engine:'Electron'};
    localStorage.setItem('ksclient.settings.alpha',JSON.stringify({lobbyCap:45,fpsLimit:0}));
   });
   await inject('frame_pacer');await inject('game_runtime');
   return page.evaluate(()=>[__KS_FRAME_PACER__.getStats().effectiveLimit,__KS_GAME_RUNTIME__.scene]);
  }
  assert.deepEqual(await boot('hub/ranked'),[45,'menu']);
  assert.deepEqual(await page.evaluate(()=>{
   const c=document.createElement('canvas');c.id='game';document.body.append(c);
   Object.defineProperty(document,'pointerLockElement',{value:c});
   document.dispatchEvent(new Event('pointerlockchange'));
   return [__KS_FRAME_PACER__.getStats().effectiveLimit,__KS_GAME_RUNTIME__.scene];
  }),[0,'match']);
  assert.deepEqual(await boot('games/test'),[0,'loading']);
  assert.deepEqual(await boot('auctions'),[45,'menu']);
  await page.evaluate(()=>{window.__KS_PUBLIC_STATS__={get:async k=>({data:k==='player'?{
   shortId:'ABC123',name:'Test',kills:100,deaths:5,kdr:window.ratio,rankedRating:0
  }:[],stamp:1})};});
  await inject('kirka_stats');
  const profile=page.locator('#ks-public-stats');
  await page.evaluate(()=>__KS_KIRKA_STATS__.open('player','ABC123'));
  await profile.getByText('K/D (total kills and deaths)',{exact:true}).waitFor();
  assert.equal(await profile.getByText('KDR (published)',{exact:true}).count(),0);
  await page.evaluate(()=>{__KS_KIRKA_STATS__.close();window.ratio=0;__KS_KIRKA_STATS__.open('player','ABC123')});
  const label=profile.getByText('KDR (published)',{exact:true});
  await label.waitFor();
  assert.equal(await label.evaluate(el=>el.nextElementSibling.textContent),'0');
  assert.equal(await profile.getByText('K/D (total kills and deaths)',{exact:true}).count(),0);
  await page.keyboard.press('Escape');
  assert.equal(await profile.isVisible(),false);
  console.log('PASS Ranked startup, match lock, auctions, public and combined ratios');
  await boot('hub/live');
  await inject('kirka_menu_scope');
  await page.evaluate(()=>{
   const preview=i=>'<div class="card"><div class="img-cont"><iframe class="image" id="v'+i+'" src="https://www.youtube.com/embed/test'+i+'"></iframe></div></div>';
   document.querySelector('#view').innerHTML='<iframe id="main" src="https://www.youtube.com/embed/main"></iframe>'+preview(1)+preview(2)+'<div style="height:1400px"></div>'+preview(3);
  });
  const active=()=>page.locator('iframe.image[src]').count();
  assert.equal(await active(),0);
  assert((await page.locator('#main').getAttribute('src')).endsWith('/main'));
  await page.locator('#v1[src]').waitFor();assert.equal(await active(),1);
  await page.locator('#v2[src]').waitFor();assert.equal(await active(),2);
  await page.locator('#v3').scrollIntoViewIfNeeded();
  await page.locator('#v3[src]').waitFor();assert.equal(await active(),3);
  await page.evaluate(()=>{
   const el=document.querySelector('#v1').parentElement.parentElement.cloneNode(true);
   el.querySelector('iframe').id='v4';document.getElementById('view').append(el);
  });
  await page.evaluate(()=>history.pushState(null,'','/hub/news'));
  await page.waitForTimeout(880);
  assert.equal(await page.locator('#v4').getAttribute('src'),null);
  assert.deepEqual(errors,[]);
  console.log('PASS TV player, staggered previews, scrolling and tab exit');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
