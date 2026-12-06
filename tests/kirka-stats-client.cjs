'use strict';
// Load the actual KS Client app and its sandboxed preload. Serve deterministic
// fixture responses only in this test process, with a disposable user profile.
const {app,session}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');

const root=fs.mkdtempSync(path.join(os.tmpdir(),'ks-stats-client-'));
process.env.LOCALAPPDATA=root;
const config=path.join(root,'KSClient');
fs.mkdirSync(config);
fs.writeFileSync(path.join(config,'browser-settings.json'),JSON.stringify({fullscreenOnStartup:false}));
fs.writeFileSync(path.join(config,'updater-preferences.json'),JSON.stringify({automatic:false,autoDownload:false,channel:'beta'}));
const report=text=>{
  if(process.env.KS_RESOLUTION_RESULT)fs.writeFileSync(process.env.KS_RESOLUTION_RESULT,text);
  console.log(text);
};
let stage='starting the KS Client';
const fail=error=>{report(stage+' — '+String(error.stack||error));app.exit(1);};
const watchdog=setTimeout(()=>fail(Error('Timed out')),55000);
process.on('uncaughtException',fail);
process.on('unhandledRejection',fail);

const prices=[
  ...Array.from({length:40},(_,i)=>({itemName:'Fixture '+(i+1),type:'AR-9',rarity:'C',average:i+1,inventory:i+2})),
  {itemName:'Legend',type:'VITA',rarity:'L',average:80,bros:61,bolt:72,fate:91,inventory:17},
  {itemName:'Spider',type:'Spray',rarity:'C',average:0,inventory:0},
  {itemName:'Spider',type:'Character',rarity:'E',average:99,inventory:5}
];
const history=[{itemName:'Legend',type:'VITA',history:[15,90,60]}];
const members=[
  {user:{name:'Avery',shortId:'AVERY1',level:5},role:'officer',monthScores:2,allScores:23,
    createdAt:'2026-03-01T10:00:00Z',lastSeen:'2026-11-15T10:00:00Z'},
  {user:{name:'Blair',shortId:'BLAIR1',level:7},role:'member',monthScores:11,allScores:12,
    createdAt:'2026-01-02T10:00:00Z',lastSeen:'2026-10-25T10:00:00Z'},
  {user:{name:'Casey',shortId:'CASEY1',level:8},role:'member',monthScores:7,allScores:31,
    createdAt:'2026-02-02T10:00:00Z'}
];
const json=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
const route=data=>new Response(',u:100,s:"success",l:$R[1]={initial:'+JSON.stringify(data)+'}');
const reads=[];
global.fetch=async input=>{
  const {origin,pathname}=new URL(input);
  reads.push(pathname);
  if(origin==='https://kirka.lukeskywalk.com'){
    if(pathname==='/priceList.json')return json(prices);
    if(pathname==='/finalUpdatedBaseList.json')return json(history);
  }
  if(origin==='https://kirka-stats.lovable.app'&&pathname==='/clans/Fixture')return route({name:'Fixture',members});
  return new Response('Unconfigured fixture URL',{status:404});
};

function check(){
  return (async()=>{
    const waitFor=async callback=>{
      for(let attempt=0;attempt<120;attempt++){
        const result=callback();
        if(result)return result;
        await new Promise(resolve=>setTimeout(resolve,50));
      }
      throw Error('KS Client control did not appear');
    };
    const assert=(condition,description)=>{if(!condition)throw Error(description);};
    assert(window.__KS_RUNTIME__?.clientVersion==='Beta 1.0.55','Bundled preload version');
    assert(typeof require==='undefined','Renderer must remain sandboxed');
    await waitFor(()=>window.__KS_CLIENT__&&window.__KS_KIRKA_STATS__);
    const dialog=document.getElementById('ks-public-stats').shadowRoot;
    const find=selector=>dialog.querySelector(selector);
    const all=selector=>[...dialog.querySelectorAll(selector)];
    const refresh=async tab=>{
      const button=await waitFor(()=>document.querySelector('[data-ks-public-action="'+tab+'"]'));
      button.click();
      await waitFor(()=>find('tbody tr'));
    };
    await refresh('market');
    const first=()=>find('tbody tr td:first-child').textContent.trim();
    const header=key=>find('[data-sort-column="'+key+'"]');
    const sort=key=>header(key).click();
    const direction=(key,mode)=>header(key).parentElement.getAttribute('aria-sort')===mode;
    const text=selector=>find(selector).textContent.trim();
    const select=(key,value)=>{
      const element=find('[data-market-filter="'+key+'"]');
      element.value=value;element.dispatchEvent(new Event('change',{bubbles:true}));
    };
    assert(all('thead th').length===12&&first()==='Spider','Market columns/default price order');
    sort('average');
    assert(first()==='Fixture 1'&&direction('average','ascending'),'Numeric sort before pagination');
    sort('average');
    assert(first()==='Spider'&&direction('average','descending'),'Market reverse sort');
    select('weapon','VITA');
    const legend=all('tbody tr:first-child td').map(cell=>cell.textContent.trim());
    assert(legend[0]==='Legend'&&legend[1].includes('2022')&&legend[5]==='15'&&legend[6]==='90',
      'Published acquisition and historical minimum/maximum');
    assert(legend[7]==='61'&&legend[8]==='72'&&legend[9]==='91'&&legend[10].startsWith('-33'),
      'Bros, Bolt, Fate, and signed trend');
    select('rarity','C');
    assert(!find('tbody tr'),'Rarity and weapon filters combine');
    find('[data-market-category="spray"]').click();
    assert(find('[data-market-filter="weapon"]').value===''&&first()==='Spider'&&
      text('tbody td:nth-child(3)')==='Spray'&&text('tbody td:last-child')==='0',
      'Spray category clears weapon filter and keeps an unpriced zero-count item');
    find('tbody tr button').click();
    await waitFor(()=>find('main h2')?.textContent==='Spider');
    assert(all('dd').some(cell=>cell.textContent==='Spray'),'Correct same-name spray detail');
    find('header .actions button:first-child').click();
    await waitFor(()=>find('[data-market-category="spray"][aria-pressed=true]')&&find('tbody tr'));
    find('header .close').click();

    const native=await waitFor(()=>document.querySelector('[data-ks-public-action="item"][title$=" · Spider"]'));
    native.click();
    await waitFor(()=>find('main h2')?.textContent==='Spider');
    assert(all('dd').some(cell=>cell.textContent==='Spray'),'Native spray price shortcut');
    find('header .close').click();

    await refresh('clan');
    assert(first()==='Blair'&&direction('monthScores','descending'),'Default member ranking');
    sort('monthScores');
    assert(first()==='Avery'&&direction('monthScores','ascending'),'Monthly score ascending');
    sort('allScores');
    assert(first()==='Casey','All-time score descending');
    sort('allScores');
    assert(first()==='Blair','All-time score ascending');
    sort('Joined');
    assert(first()==='Avery','Join dates newest first');
    sort('Joined');
    assert(first()==='Blair','Join dates oldest first');
    sort('lastSeen');
    assert(first()==='Avery'&&all('tbody tr:last-child td:first-child')[0].textContent==='Casey','Missing activity last');
    sort('lastSeen');
    assert(first()==='Blair'&&all('tbody tr:last-child td:first-child')[0].textContent==='Casey','Reverse activity, missing last');
    return true;
  })();
}

app.whenReady().then(()=>{
  session.defaultSession.protocol.handle('https',request=>{
    if(request.url!=='https://kirka.io/')return new Response('Unexpected fixture navigation',{status:404});
    return new Response(`<!doctype html><meta charset="utf-8"><script>
      const firstLoad=!localStorage.getItem('token');
      localStorage.setItem('token','fixture-login-state');
      localStorage.setItem('ksclient.settings.alpha',JSON.stringify({autoCheckUpdates:false,autoDownloadUpdates:false}));
      if(firstLoad)location.reload();
      </script><div id="app"><div class="interface">
      <div class="inventory"><div class="spray-item" data-spray-name="Spider">Spider</div></div>
      <div class="my-clan"><span class="clan-name">Fixture</span></div>
      </div></div>`,{headers:{'Content-Type':'text/html'}});
  });
}).catch(fail);
app.on('browser-window-created',(_,win)=>{
  const contents=win.webContents;
  let checking=false;
  contents.on('did-finish-load',async()=>{
    if(checking||contents.getURL()!=='https://kirka.io/')return;
    try{
      if(!await contents.executeJavaScript('Boolean(window.__KS_PUBLIC_STATS__)')||checking)return;
      checking=true;
      stage='testing the KS Client marketplace and clan panel';
      assert.equal(await contents.executeJavaScript('('+check.toString()+')()',true),true);
      for(const path of ['/priceList.json','/finalUpdatedBaseList.json','/clans/Fixture'])
        assert(reads.includes(path),'Expected authenticated-renderer bridge read: '+path);
      clearTimeout(watchdog);
      report('PASS KS Client Electron window, bundled preload, native IPC, market columns and spray filters, and clan sorting');
      app.exit(0);
    }catch(error){fail(error);}
  });
});

require('../electron-app/main.cjs');
