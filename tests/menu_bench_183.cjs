// Offline comparison of two payloads, with synthetic cards and settings.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.KS_CHROMIUM});
 try{
 const runs=[];
 for(const mode of ['before','after','after','before']){
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><div id="app"><div class="interface"></div></div>'}));
 await page.goto('https://kirka.io/');
 await page.evaluate(()=>{
  window.samples=[];
  window.__KS_PUBLIC_STATS__={get:async()=>({data:[]})};
  document.documentElement.setAttribute('data-ks-game-theme','');
  new PerformanceObserver(e=>window.samples.push(...e.getEntries().map(e=>e.duration))).observe({type:'longtask'});
  window.taskTimes=[];
 });
 await page.addStyleTag({content:'html{--ks-visual-bg:#111217;--ks-visual-card:#333333;--ks-visual-input:#181818;--ks-visual-panel:#161616;--ks-visual-control:#222222;--ks-visual-surface-light:0%;--ks-visual-bar:#111111} body{--test-1:#2f3957;--test-2:#37477c;--test-3:#202639;--test-4:#3c4b68;--test-5:#3b4975;--test-6:#26335b} .subject{display:inline-block;width:240px;height:120px}.market,.settings-holder{max-height:85vh;overflow-y:auto}.input{display:flex;padding:5px}'});
 const file=n=>path.join(mode==='before'?process.env.KS_PRIOR_DIR:process.env.KS_APP_DIR,'overlay',n);
 {
 await page.addStyleTag({path:file('lobby_theme.css')});
 await page.addScriptTag({path:file('kirka_menu_scope.js')});
 }
 {
 let data=fs.readFileSync(file('kirka_stats.js'),'utf8').replace('function nativeLinks(){','function nativeLinks(){const t0=performance.now();try{');
 data=data.replace(/}\s*function offerContext\(event\)\{/,'}finally{window.taskTimes.push(performance.now()-t0)}}function offerContext(event){');
 await page.addScriptTag({content:data});
 }
 runs.push([mode,await page.evaluate(async()=>{
  const results={},view=document.querySelector('.interface');
  for(const name of ['settings','market']){
    const el=name==='settings'?'<div class="settings-holder"><div class="settings"><div class="container">'+('<div class="input"><span>Brightness</span><div class="selected">Custom</div><input type="range"></div>').repeat(280)+'</div></div></div>':'<div id="view"><div class="hub-container"><div class="market">'+('<div class="subject"><span class="name-skin">Echo</span></div>').repeat(1800)+'</div></div></div>';
    let times=[];
    samples.length=0;taskTimes.length=0;
    for(let i=0;i<4;i++){
      const before=performance.now(); view.innerHTML=el;view.offsetWidth;times.push(performance.now()-before);
      await new Promise(r=>setTimeout(r,220));
      const grid=view.querySelector('.market,.settings-holder');grid.scrollTop=451;
      await new Promise(r=>setTimeout(r,110));
      view.replaceChildren();await new Promise(r=>setTimeout(r,125));
    }
    results[name]={mount:times.map(x=>+x.toFixed(1)),long:[...samples],discovery:taskTimes.map(t=>+t.toFixed(1))};
  }
  return results;
 })]);
 await page.close();
 }
 for(const label of ['before','after'])for(const kind of ['settings','market']){
  const rows=runs.filter(([k])=>k===label).map(([,r])=>r[kind]);
  const list=rows.flatMap(r=>r.mount).sort((a,b)=>a-b);
  console.log(label,kind,{list,median:(list[3]+list[4])/2,long:rows.flatMap(r=>r.long),calls:rows.flatMap(r=>r.discovery).length});
 }
 }finally{await browser.close()}
})();
