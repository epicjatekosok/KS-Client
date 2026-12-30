// Offline auction fixture. No account, external requests or auction data.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const src=process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app');
async function auction(){
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const failures=[];
  page.on('pageerror',err=>failures.push(err.message));
  page.setDefaultTimeout(4000);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
   <style>.lot,.d-stage{position:relative;width:186px;height:154px}
    .lot-img,.d-img{position:absolute;left:34px;top:40px;width:124px;height:70px}
    .lot-bottom,.d-inspect{position:absolute;bottom:0;right:0}</style>
   <div id="view"><div class="auctions"><div class="lots">
    <div class="lot"><img class="lot-img LAR"><div class="lot-name">Ice</div><div class="lot-bottom">80</div></div>
   </div><div class="detail"><div class="d-stage"><img class="d-img Shark"><button class="d-inspect">Inspect</button></div><div class="d-name">Ice</div></div>
   </div></div>`}));
  await page.goto('https://kirka.io/hub/auctions');
  await page.evaluate(()=>{
   window.apiCalls=window.nativeClicks=0;
   const query=document.querySelectorAll.bind(document);
   window.scans=0;
   document.querySelectorAll=s=>{if(s.includes('.auctions .lots > .lot'))scans++;return query(s)};
   document.querySelector('.auctions').onclick=()=>nativeClicks++;
   window.__KS_PUBLIC_STATS__={get:async k=>{
    if(k!=='market')throw Error('wrong route');
    apiCalls++;
    return {stamp:Date.now(),data:['LAR','Shark','Character'].map(type=>({type,name:'Ice',average:30}))};
   }};
  });
  await page.addScriptTag({path:path.join(src,'overlay/kirka_stats.js')});
  const buttons=page.locator('.auctions button[data-auction-card]');
  const check=async (type,cls)=>{
   const b=buttons.nth(cls==='lot'?0:1);
   await b.waitFor();
   const [card,img,box]=await Promise.all([page.locator('.'+cls).boundingBox(),page.locator('.'+cls+' img').boundingBox(),b.boundingBox()]);
   assert(box.x>=img.x+img.width&&box.x+box.width<=card.x+card.width);
   assert(Math.abs(box.y+box.height/2-card.y-card.height/2)<1);
   await b.click();
   await page.getByRole('heading',{name:'Ice',exact:true}).waitFor();
   await page.getByText(type,{exact:true}).first().waitFor();
   await page.keyboard.press('Escape');
  };
  await buttons.first().waitFor();
  assert.equal(await buttons.count(),2);
  // Kirka applies a stronger button background to the live listings.
  await page.addStyleTag({content:'#app .auctions button,html body .auctions button[data-auction-card]{background:#090909!important;color:black!important}'});
  for(const [accent,expected] of [['#ffa400','rgb(255, 164, 0)'],['#66ff99','rgb(102, 255, 153)']]){
    await page.evaluate(c=>document.documentElement.style.setProperty('--ks-visual-accent',c),accent);
    for(const button of await buttons.all())assert.equal(await button.evaluate(b=>getComputedStyle(b).backgroundColor),expected);
  }
  assert.equal(await page.evaluate(()=>apiCalls),0);
  // A full list updates many countdowns and prices in one observer batch.
  await page.waitForTimeout(200);
  const before=await page.evaluate(()=>{
   const n=document.querySelector('.lot-bottom');
   for(let i=0;i<30;i++)n.textContent=String(i);
   return scans;
  });
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(()=>scans),before);
  await check('LAR','lot');await check('Shark','d-stage');
  assert.deepEqual(await page.evaluate(()=>[apiCalls,nativeClicks]),[2,0]);
  await page.evaluate(()=>{
   const lot=document.querySelector('.lot');
   lot.querySelector('.lot-name').firstChild.nodeValue='Other';
   document.querySelector('[data-auction-card]').click();
  });
  await page.locator('[data-auction-card][title$="Other"]').waitFor();
  assert.equal(await page.evaluate(()=>apiCalls),2);
  await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<dialog open>Confirm</dialog>'));
  await buttons.first().waitFor({state:'hidden'});
  await page.evaluate(()=>document.querySelector('dialog').remove());
  await buttons.first().waitFor();
  await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend',
   '<div class="trade-overlay" style="position:fixed;inset:0"><div class="trade-window"><div class="inv-item" style="width:160px;height:120px"><div class="ii-name">Ice</div></div></div></div>'));
  await page.locator('[data-trade-card]').waitFor();
  await buttons.first().waitFor({state:'hidden'});
  await page.evaluate(()=>document.querySelector('.trade-overlay').remove());
  await page.locator('[data-trade-card]').waitFor({state:'detached'});
  await buttons.first().waitFor();
  await page.evaluate(()=>{document.querySelector('.lots').replaceChildren();document.querySelector('.detail').remove()});
  await buttons.first().waitFor({state:'detached'});
  await page.evaluate(()=>{
   document.documentElement.setAttribute('data-ks-ultra-low','');
   window.dispatchEvent(new Event('ks-performance-mode'));
   document.querySelector('.lots').innerHTML='<div class="lot"><img class="lot-img"><div class="lot-name">Ice</div></div>';
  });
  await check('Character','lot');
  await page.evaluate(()=>{history.pushState(null,'','/games/test');dispatchEvent(new PopStateEvent('popstate'))});
  await buttons.first().waitFor({state:'detached'});
  assert.deepEqual(failures,[]);
  console.log('PASS auction positioning, type, preview, stale data, dialogs, Performance and match cleanup');
 }finally{await browser.close()}
}
auction().catch(e=>{console.error(e);process.exitCode=1});
