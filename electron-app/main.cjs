'use strict';
// KS Client 1.1.16: real Electron host. No WebView2 dependency.
const { app, BrowserWindow, ipcMain, screen, dialog, session, shell } = require('electron');
const {execFile,spawn}=require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const graphicsHost = require('./graphics-host.cjs');
const probeArg = process.argv.find(arg => arg.startsWith('--ks-probe-angle='));
if (probeArg) {
  graphicsHost.runProbe(app,BrowserWindow,probeArg.slice('--ks-probe-angle='.length));
  return;
}
const APP_VERSION = '1.1.16';
const GAME = 'https://kirka.io/';
const STATS = 'https://kirka-stats.lovable.app/';
const CLANS = 'https://kirka-clan-tracker-notpro9.lovable.app/';
const ALLOWED = new Set(['kirka.io','www.kirka.io','kirka-stats.lovable.app','kirka-clan-tracker-notpro9.lovable.app']);
const GAME_HOSTS = new Set(['kirka.io','www.kirka.io']);
const legacyWindows=fs.existsSync(path.join(__dirname,'windows7-legacy'));
const windowsHost=process.platform==='win32';
const ROOT = !windowsHost ? path.join(app.getPath('appData'),'KSClient') : path.join(process.env.LOCALAPPDATA || path.join(os.homedir(),'AppData','Local'), legacyWindows?'KSClientWindows7':'KSClient');
const PROFILE = path.join(ROOT,'ElectronProfile');
const PREFS_FILE = path.join(ROOT, 'browser-settings.json');
const UPDATE_PREFS_FILE = path.join(ROOT, 'updater-preferences.json');
const LOG_FILE = path.join(ROOT, 'electron-1.1.16.log');
fs.mkdirSync(ROOT,{recursive:true});
fs.mkdirSync(PROFILE,{recursive:true});
app.setPath('userData', PROFILE);
if(process.platform==='win32')app.setAppUserModelId('KSClient.Desktop');
const localeDirectory = path.join(__dirname,'locales');
const bundledLocales = Object.fromEntries(fs.readdirSync(localeDirectory)
  .filter(file=>/^[a-z]{2}\.json$/.test(file))
  .map(file=>[path.basename(file,'.json'),JSON.parse(fs.readFileSync(path.join(localeDirectory,file),'utf8'))]));
for(const file of ['workshop-locales.json','stats-locales.json','effects-locales.json','settings-locales.json']){
  const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,file),'utf8'));
  for(const [code,messages] of Object.entries(catalog))Object.assign(bundledLocales[code],messages);
}
const noTextureWebP = fs.readFileSync(path.join(__dirname,'assets','no-texture.webp')).toString('base64');
const noTexturePNG = fs.readFileSync(path.join(__dirname,'assets','kirkacolor.png')).toString('base64');
const noTextureJS = 'window.__KS_NO_TEXTURE_ASSET__=' + JSON.stringify({textureUrl:'data:image/png;base64,'+noTexturePNG,legacyUrl:'data:image/webp;base64,'+noTextureWebP}) + ';\n' +
  fs.readFileSync(path.join(__dirname,'overlay','no_texture.js'),'utf8') +
  '\ndelete window.__KS_NO_TEXTURE_ASSET__;\n';
const effectSwatches=JSON.parse(fs.readFileSync(path.join(__dirname,'assets','effect-swatches.json'),'utf8'));
const soundBank=JSON.parse(fs.readFileSync(path.join(__dirname,'assets','ks-cues.json'),'utf8'));
const overlayJS = 'window.__KS_SWATCHES__='+JSON.stringify(effectSwatches)+';\n'+ (legacyWindows?'window.__KS_LEGACY_WINDOWS__=true;\n':'')+'window.__KS_LOCALES__=' + JSON.stringify(bundledLocales) + ';\n' + noTextureJS +
  fs.readFileSync(path.join(__dirname,'overlay','model_import.js'),'utf8')+'\n;\n'+
  'window.__KS_SKIN_LOGO__="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'assets','ks-weapon-logo.png')).toString('base64')+'";\n'+
  fs.readFileSync(path.join(__dirname,'overlay','skin_wrap.js'),'utf8')+'\n;\n'+
  'window.__KS_SOUND_BANK__='+JSON.stringify(soundBank)+';\n'+
  fs.readFileSync(path.join(__dirname,'overlay','creative_studio.js'),'utf8')+'\n;\n'+
  fs.readFileSync(path.join(__dirname,'overlay','overlay.js'),'utf8');
const nativeLoginGateJS = fs.readFileSync(path.join(__dirname,'overlay','native_login_gate.js'),'utf8');
const frameJS = fs.readFileSync(path.join(__dirname,'overlay','frame_pacer.js'),'utf8');
const lobbyControlsJS=fs.readFileSync(path.join(__dirname,'overlay','lobby_controls.js'),'utf8');
const plazaWebP = fs.readFileSync(path.join(__dirname,'assets','lobby-plaza.webp')).toString('base64');
const lobbyThemeCSS = fs.readFileSync(path.join(__dirname,'overlay','lobby_theme.css'),'utf8') +
  `
#app > .interface { --ks-lobby-plaza: url("data:image/webp;base64,${plazaWebP}"); }`;
const lobbyLogoWebP=fs.readFileSync(path.join(__dirname,'assets','ks-lobby-logo.webp')).toString('base64');
const lobbyBrandCSS=fs.readFileSync(path.join(__dirname,'overlay','lobby_brand.css'),'utf8')+
  `\n#app > .interface { --ks-lobby-logo:url("data:image/webp;base64,${lobbyLogoWebP}"); }`;
const kirkaMenuScopeJS = fs.readFileSync(path.join(__dirname,'overlay','kirka_menu_scope.js'),'utf8');
const extrasJS = fs.readFileSync(path.join(__dirname,'overlay','game_extras.js'),'utf8');
const statsService=require('./kirka-stats.cjs').createService(undefined,undefined,withInventoryReader);

function inventoryReadAllowed(value,method){
  const u=new URL(value);
  if(u.origin!==new URL(STATS).origin || u.username || u.password || u.search || u.hash)return false;
  if(method==='POST')return /^\/_serverFn\/[a-f0-9]{64}$/.test(u.pathname);
  return method==='GET' && /^(?:\/player\/[A-Z0-9]{6}|\/assets\/(?:player\._id|kirka\.functions)-[\w-]+\.js)$/.test(u.pathname);
}
async function withInventoryReader(use,signal){
  // The public site accepts inventory reads from its own browser origin.
  // This temporary in-memory session has no Kirka account or client bridge.
  const readerSession=session.fromPartition('ks-public-inventory');
  readerSession.webRequest.onBeforeRequest((request,done)=>{
    done({cancel:!(request.resourceType==='mainFrame'&&request.url===STATS ||
      request.resourceType==='xhr'&&inventoryReadAllowed(request.url,request.method))});
  });
  readerSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
  const reader=new BrowserWindow({parent:win||undefined,show:false,webPreferences:{
    session:readerSession,sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:false
  }});
  reader.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  reader.webContents.on('will-navigate',event=>event.preventDefault());
  reader.webContents.on('will-redirect',event=>event.preventDefault());
  const close=()=>{if(!reader.isDestroyed())reader.destroy();};
  signal.addEventListener('abort',close,{once:true});
  const timeout=setTimeout(close,22000);
  try{
    await reader.loadURL(STATS);
    if(reader.webContents.getURL()!==STATS)throw Error('Unexpected public inventory origin');
    return await use(async (url,body,headers)=>{
      const method=body?'POST':'GET';
      if(!inventoryReadAllowed(url,method))throw Error('Unsupported public inventory request');
      const options={method,credentials:'omit',redirect:'error',headers:body?{'Content-Type':'application/json',...headers}:{},
        ...(body?{body:JSON.stringify(body)}:{})};
      const code=`(async () => {
        if(location.origin!==${JSON.stringify(new URL(STATS).origin)})throw Error('Unexpected inventory origin');
        const response=await fetch(${JSON.stringify(url)},{...${JSON.stringify(options)},signal:AbortSignal.timeout(12000)});
        if(!response.ok||!response.body)throw Error('Inventory source unavailable');
        const stream=response.body.getReader(),decoder=new TextDecoder();
        let size=0,text='';
        for(;;){
          const {done,value}=await stream.read();
          if(done)return text+decoder.decode();
          size+=value.byteLength;
          if(size>8*1024*1024){await stream.cancel();throw Error('Inventory response exceeds limit');}
          text+=decoder.decode(value,{stream:true});
        }
      })()`;
      return reader.webContents.executeJavaScriptInIsolatedWorld(1004,[{code}]);
    });
  }finally{clearTimeout(timeout);signal.removeEventListener('abort',close);close();}
}
const statsJS=fs.readFileSync(path.join(__dirname,'overlay','kirka_stats.js'),'utf8');
const workshopJS=['analytics.js','workshop.js'].map(file=>fs.readFileSync(path.join(__dirname,'overlay',file),'utf8')).join('\n;\n');
const damageDigits=JSON.parse(fs.readFileSync(path.join(__dirname,'assets','damage-digits.json'),'utf8'));
const damageArtJS='if(location.protocol==="https:"&&["kirka.io","www.kirka.io"].includes(location.hostname)&&!window.__KS_DAMAGE_ART__){window.__KS_DAMAGE_DIGITS__='+JSON.stringify(damageDigits)+';\n'+
  fs.readFileSync(path.join(__dirname,'overlay','damage_art.js'),'utf8')+'\n}';
const integrationBootJS=[fs.readFileSync(path.join(__dirname,'overlay','spatial_aa.js'),'utf8'),
  fs.readFileSync(path.join(__dirname,'overlay','temporal_aa.js'),'utf8'),
  fs.readFileSync(path.join(__dirname,'overlay','integration_bootstrap.js'),'utf8'),damageArtJS,
  fs.readFileSync(path.join(__dirname,'overlay','combat_graphics.js'),'utf8')].join('\n;\n');
const integrationCoreJS=fs.readFileSync(path.join(__dirname,'overlay','integration_core.js'),'utf8');
const gameRuntimeJS=fs.readFileSync(path.join(__dirname,'overlay','game_runtime.js'),'utf8');
const drawTelemetryJS=fs.readFileSync(path.join(__dirname,'overlay','render_telemetry.js'),'utf8');
const graphicsJS=fs.readFileSync(path.join(__dirname,'overlay','webgl_cosmetics.js'),'utf8');
const advancedJS=fs.readFileSync(path.join(__dirname,'overlay','advanced_integration.js'),'utf8');
const freezeJS=fs.readFileSync(path.join(__dirname,'overlay','freeze_guard.js'),'utf8');
// One atomic main-world evaluation, in dependency order, before Kirka page scripts.
const earlyGameJS=[noTextureJS,frameJS,integrationBootJS,drawTelemetryJS,graphicsJS,freezeJS,gameRuntimeJS].join('\n;\n');
const SWAPPER=require('./swapper.cjs');
SWAPPER.registerSchemes();
const DEFAULT_PREFS = Object.freeze({gpu:'enabled',angle:'default',adapter:'default',devTools:false,contextMenu:false,uncapFps:false,fullscreenOnStartup:true});
function validURL(value, gameOnly=false) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && (gameOnly ? GAME_HOSTS : ALLOWED).has(u.hostname);
  } catch (_) { return false; }
}
// One module-scoped helper shared by the native IPC handler and the Electron
// navigation/popup callbacks. Keeping it inside createWindow caused a
// ReferenceError in receiveMessage and an unhandled main-process error dialog.
// Kirka owns its login and OAuth popups. Just like Redline, Electron's
// built-in navigation/window.open implementation retains the opener and
// persistent defaultSession. Do NOT register per-provider host allowlists,
// popup overrides, user-agent spoofing, or custom Google routing here.
function openKSDiscord(){
  // Constant URL: Kirka JavaScript is never permitted to pass its own URL
  // into the OS shell, preventing arbitrary external link execution.
  try{
    Promise.resolve(shell.openExternal('https://discord.gg/cxP386yGjk'))
      .then(()=>jsCall('setCommunityStatus','KS Discord invite handed to the Windows default browser.'))
      .catch(error=>{
        log('KS Discord external browser: '+String(error?.message||error));
        jsCall('setCommunityStatus','Cannot open default browser: '+String(error?.message||error).slice(0,160));
      });
  }catch(error){
    log('KS Discord external browser: '+String(error?.message||error));
    jsCall('setCommunityStatus','Windows could not open the Discord link.');
  }
}
function normPrefs(o) {
  if (!o || typeof o !== 'object') o={};
  return {gpu:o.gpu==='disabled'?'disabled':'enabled',angle:windowsHost&&Object.hasOwn(graphicsHost.backends,o.angle)?o.angle:'default',
    adapter:windowsHost?graphicsHost.adapterKey(o.adapter):'default',devTools:o.devTools===true,contextMenu:o.contextMenu===true,uncapFps:o.uncapFps===true,
    fullscreenOnStartup:o.fullscreenOnStartup!==false};
}
function loadPrefs(){ try{return normPrefs(JSON.parse(fs.readFileSync(PREFS_FILE,'utf8')))}catch(_){return {...DEFAULT_PREFS}} }
function savePrefs(p){
  fs.mkdirSync(ROOT,{recursive:true});
  const temp=PREFS_FILE+'.tmp-'+process.pid;
  fs.writeFileSync(temp,JSON.stringify(p,null,2),'utf8');
  fs.renameSync(temp,PREFS_FILE);
}
function log(message) {try{fs.appendFileSync(LOG_FILE,new Date().toISOString()+' '+String(message).slice(0,400)+'\n')}catch(_){}}
const selfTest = process.argv.includes('--ks-self-test');
const safeMode = process.argv.includes('--ks-browser-safe-mode');
const skipStartupUpdate = process.argv.includes('--ks-skip-startup-update');
const tokenArg = process.argv.find(a=>a.startsWith('--ks-switch-token='));
const tokenValue = tokenArg ? tokenArg.slice('--ks-switch-token='.length) : '';
const switchToken = /^[a-f0-9]{32}$/i.test(tokenValue) ? tokenValue : '';
const switchProbe = process.argv.includes('--ks-switch-probe') && Boolean(switchToken);
if(!selfTest&&!switchToken&&!app.requestSingleInstanceLock()){app.exit(0);return;}
function readUpdatePreferences(){
  try{
    const raw=JSON.parse(fs.readFileSync(UPDATE_PREFS_FILE,'utf8'));
    if(!raw || typeof raw!=='object')throw Error('Invalid updater preferences');
    return {automatic:raw.automatic!==false,autoDownload:raw.autoDownload!==false,autoInstall:raw.autoInstall!==false,prioritizeMatchInput:raw.prioritizeMatchInput!==false,
      channel:'stable'};
  }catch(_){return {automatic:true,autoDownload:true,autoInstall:true,prioritizeMatchInput:true,channel:'stable'};}
}
let nativeUpdatePreferences=readUpdatePreferences();
function saveUpdatePreferences(raw){
  const previous=nativeUpdatePreferences;
  nativeUpdatePreferences={automatic:raw.automatic===true,autoDownload:raw.autoDownload===true,autoInstall:raw.autoInstall!==false,prioritizeMatchInput:raw.prioritizeMatchInput!==false,
    channel:'stable'};
  const changed=['automatic','autoDownload','autoInstall','channel','prioritizeMatchInput']
    .some(key=>previous[key]!==nativeUpdatePreferences[key]);
  if(changed)prefetch.clear();
  refreshUpdateBlocking();
  try{fs.writeFileSync(UPDATE_PREFS_FILE,JSON.stringify(nativeUpdatePreferences),{encoding:'utf8',mode:0o600});}
  catch(e){log('Updater preference save failed: '+String(e.message||e).slice(0,80))}
  if(changed)queueBackgroundDownload(lastNativeUpdateStatus);
  resumeAutoCheck();
}
let lastNativeUpdateStatus=null;
let lastAutoUpdateCheck=0;
let updateCheckInProgress=false, deferredAutoCheck=false;
function updaterPath(){
  return path.resolve(__dirname,'..','..','..','..','KS-Client.exe');
}
const languageFile=path.join(ROOT,'ui-language.txt');
let selectedLanguage='';
try{selectedLanguage=fs.readFileSync(languageFile,'utf8').trim();}catch{}
const splashLanguage=()=>selectedLanguage||app.getLocale().split('-')[0];
function updateSplashStatus(status){
  if(!splash||splash.isDestroyed())return;
  let label=status.state==='checking'?'CHECKING UPDATES…':
    status.state==='available'?'UPDATE '+String(status.version||'')+' AVAILABLE':
    status.state==='downloading'?'DOWNLOADING VERIFIED UPDATE…':
    status.state==='installing'?'INSTALLING VERIFIED UPDATE…':
    status.state==='current'?'CLIENT UP TO DATE':'LOADING KS CLIENT';
  const locale=splashLanguage();
  const catalog=bundledLocales[locale];
  if(catalog)label=status.state==='available'?(catalog['Update available']||'Update available')+' '+String(status.version||''):catalog[label]||label;
  splash.webContents.executeJavaScript(`document.getElementById('startup-update-status')?.replaceChildren(document.createTextNode(${JSON.stringify(label)}));`,true).catch(()=>{});
}
function emitUpdateStatus(payload){
  if(!payload || typeof payload!=='object'||Array.isArray(payload))return;
  const safe={state:String(payload.state||'error').slice(0,40),
      current:String(payload.current||'1.1.16').slice(0,40),
      version:String(payload.version||'').slice(0,40),
      channel:String(payload.channel||nativeUpdatePreferences.channel).slice(0,12),
      message:String(payload.message||'').slice(0,380),
      notes:String(payload.notes||'').slice(0,1800),
      cached:payload.cached===true,
      bytes:Number(payload.bytes)||0};
  lastNativeUpdateStatus=safe;
  updateSplashStatus(safe);
  jsCall('setUpdateStatus',safe);
}
function execUpdater(args,callback,onProgress){
  const file=updaterPath();
  if(!fs.existsSync(file)){callback(new Error('KS Client launcher is missing'),null);return;}
  // A GitHub API timeout and a bounded retry may require up to 37 seconds.
  // The old 20s process deadline killed the updater before it could report
  // its own result, leaving Settings stuck on a generic timeout message.
  const lookup=args.includes('--ks-update-check');
  const timeout=lookup?48000:onProgress?31*60*1000:20000;
  const worker=execFile(file,args,{cwd:path.dirname(file),windowsHide:true,timeout,maxBuffer:65536},(error,stdout)=>{
    if(error){
      if(error.killed || error.code==='ETIMEDOUT') {
        callback(new Error('GitHub update lookup took too long. Try again or use Open GitHub Releases.'),null);return;
      }
      callback(error,null);return;
    }
    let value;
    try{
      value=JSON.parse(onProgress?stdout.trimEnd().split('\n').at(-1):stdout);
      if(typeof value?.state!=='string')throw Error('Missing update status');
    }catch(e){callback(new Error('Updater returned invalid JSON: '+e.message),null);return;}
    callback(null,value);
  });
  if(onProgress){
    let pending='';
    worker.stdout.setEncoding('utf8');
    worker.stdout.on('data',chunk=>{
      pending+=chunk;
      const lines=pending.split('\n');pending=lines.pop();
      for(const line of lines){
        let status;try{status=JSON.parse(line);}catch{continue;}
        if(status.state==='downloading')onProgress(status);
      }
    });
  }
  return worker;
}
let matchBusy=false, manualInstallPending=false, startupWorker=null;
let automaticLookup=null;
const startupUpdatesAllowed=()=>windowsHost&&!legacyWindows&&!skipStartupUpdate&&!safeMode&&!switchToken;
function automaticDownloadEnabled(channel){
  const prefs=nativeUpdatePreferences;
  return startupUpdatesAllowed()&&prefs.automatic&&prefs.autoDownload&&prefs.channel===channel;
}
const prefetch=require('./update-prefetch.cjs')((channel,finished)=>{
  const file=updaterPath();
  const worker=execFile(file,['--ks-update-prefetch-managed','--channel='+channel],
    {cwd:path.dirname(file),windowsHide:true,maxBuffer:65536},(error,stdout)=>{
      let ok=false;
      try{ok=!error && JSON.parse(stdout).state==='cached';}catch{}
      finished(ok);
    });
  worker.stdin.on('error',()=>{});
  return ()=>worker.stdin.end();
});
function queueBackgroundDownload(result){
  if(result?.state!=='available'||result.cached||manualInstallPending||!automaticDownloadEnabled(result.channel))return;
  prefetch.queue(result.channel,()=>emitUpdateStatus({...result,cached:true,message:'Verified update downloaded.'}));
}
function refreshUpdateBlocking(){
  // An automatic installer transfer competes with the match connection even
  // when the player prefers the regular frame timing policy.
  prefetch.setBlocked(manualInstallPending || matchBusy);
}
// Hold the game window until the verified installer has actually started.
// A failed lookup can still open the current version. A failed installation
// attempt for a known update needs the user's decision before launch.
async function checkBeforeOpeningGame(){
  if(!startupUpdatesAllowed()||!nativeUpdatePreferences.automatic)return true;
  const {channel,autoDownload,autoInstall}=nativeUpdatePreferences;
  const install=autoDownload&&autoInstall;
  startSplash(true);
  while(true){
    lastAutoUpdateCheck=Date.now();
    emitUpdateStatus({state:'checking',message:'Checking GitHub for updates…'});
    let downloadStarted=false;
    const result=await new Promise(resolve=>{
      const worker=execUpdater([install?'--ks-update-startup':'--ks-update-check','--channel='+channel],
        (error,value)=>{startupWorker=null;resolve(error?{state:downloadStarted?'error':'unavailable',message:error.message}:value);},
        install?status=>{downloadStarted=true;emitUpdateStatus(status);}:undefined);
      startupWorker=worker||null;
    });
    emitUpdateStatus(result);
    log('Startup update: '+result.state+(result.message?' '+result.message:''));
    if(result.state==='started'||result.state==='busy')return false;
    if(!install||result.state!=='error')return true;
    const options={type:'warning',title:'KS Client Update',message:'The update could not be installed.',
      detail:String(result.message||''),buttons:['Retry','Open current version','Exit'],defaultId:0,cancelId:2,noLink:true};
    const answer=await (splash&&!splash.isDestroyed()?dialog.showMessageBox(splash,options):dialog.showMessageBox(options));
    if(answer.response!==0)return answer.response===1;
  }
}
function setMatchBusy(playing){
  matchBusy=playing;
  if(playing && nativeUpdatePreferences.prioritizeMatchInput && automaticLookup?.worker && !automaticLookup.cancelled){
    automaticLookup.cancelled=automaticLookup.worker.kill();
    if(automaticLookup.cancelled){lastAutoUpdateCheck=0;deferredAutoCheck=true;}
  }
  statsService.setMatchBusy(playing);
  refreshUpdateBlocking();
  resumeAutoCheck();
}
function resumeAutoCheck(){
  if(!deferredAutoCheck || updateCheckInProgress || (matchBusy && nativeUpdatePreferences.prioritizeMatchInput))return;
  deferredAutoCheck=false;
  if(nativeUpdatePreferences.automatic)
    checkKSUpdate(nativeUpdatePreferences.channel,true,nativeUpdatePreferences.autoDownload);
}
function checkKSUpdate(channel,automatic,autoDownload){
  if(legacyWindows||!windowsHost)return;
  if(updateCheckInProgress){emitUpdateStatus({state:'checking',message:'A GitHub release check is already in progress…'});return;}
  if(automatic && Date.now()-lastAutoUpdateCheck<24*60*60*1000)return;
  if(automatic && matchBusy && nativeUpdatePreferences.prioritizeMatchInput){deferredAutoCheck=true;return;}
  if(automatic)lastAutoUpdateCheck=Date.now();
  updateCheckInProgress=true;
  emitUpdateStatus({state:'checking',message:'Checking GitHub for updates…'});
  const lookup=automatic ? (automaticLookup={worker:null,cancelled:false}) : null;
  const worker=execUpdater(['--ks-update-check','--channel='+channel],(err,result)=>{
    updateCheckInProgress=false;
    if(lookup){
      automaticLookup=null;
      if(lookup.cancelled){resumeAutoCheck();return;}
    }
    if(err){emitUpdateStatus({state:'error',message:err.message});return;}
    emitUpdateStatus(result);
    if(automatic&&autoDownload)queueBackgroundDownload({...result,channel});
  });
  if(lookup)lookup.worker=worker;
}
async function installKSUpdate(channel,language){
  if(legacyWindows||!windowsHost||!win||manualInstallPending)return;
  manualInstallPending=true;
  refreshUpdateBlocking();
  const catalog=typeof language==='string' && Object.hasOwn(bundledLocales,language)?bundledLocales[language]:null;
  const tr=message=>catalog?.[message]||message;
  const decision=await dialog.showMessageBox(win,{type:'question',title:tr('KS Client Update'),
    message:tr('Download and install a verified KS Client update?'),
    detail:tr('The current game will close. Your settings, browser profiles and Workshop data are preserved.'),
    buttons:[tr('Install & Close Game'),tr('Cancel')],defaultId:1,cancelId:1,noLink:true});
  if(decision.response!==0){manualInstallPending=false;refreshUpdateBlocking();return;}
  prefetch.clear();
  emitUpdateStatus({state:'downloading',message:'Starting verified update worker…'});
  execUpdater(['--ks-update-install','--channel='+channel],(error,result)=>{
    if(error||result?.state!=='started'){
      manualInstallPending=false;refreshUpdateBlocking();
      emitUpdateStatus({state:'error',message:error?.message||result?.message||'Could not start update'});return;
    }
    app.quit();
  });
}
const crypto = require('node:crypto');
const installedEngines=Object.freeze({electron:['Electron','KSClientGame.exe']});
let switchInProgress=false;
let switchProbeTimer = null;
function signalSwitchReady(){
  // Independent of Kirka.io network and renderer timing. Native window exists.
  if(!switchToken || !win || win.isDestroyed() || !win.isVisible()) return;
  try{
    fs.writeFileSync(path.join(ROOT,'engine-switch-'+switchToken+'.ready'),'electron','utf8');
    log('Native Electron window ready; launcher confirmation pending');
  }catch(e){log('Switch ready marker failed: '+e.message);}
  if(switchProbe && !switchProbeTimer){
    let checks=0;
    switchProbeTimer=setInterval(()=>{
      if(fs.existsSync(path.join(ROOT,'engine-switch-'+switchToken+'.ok'))){
        clearInterval(switchProbeTimer);
        app.exit(0);
      }else if(++checks>240){
        clearInterval(switchProbeTimer);
        app.exit(3);
      }
    },250);
  }
}
const driverTool=path.join(path.dirname(process.execPath),'KSDriverLimit.exe');
const driverTarget=value=>Number.isInteger(value)&&value>=20&&value<=1023;
function driverLimit(command) {
  return new Promise((resolve,reject)=>{
    execFile(driverTool,[String(command)],{windowsHide:true,timeout:5000,maxBuffer:4096},(error,out,err)=>{
      if(error)reject(new Error(String(err||error.message).trim().slice(0,180)));
      else resolve(String(out).trim());
    });
  });
}
let driverDialog=false,driverAtLaunch,driverChanged=false;
async function configureDriverLimit(value){
  if(driverDialog || !(value===0 || driverTarget(value)))return;
  driverDialog=true;
  try{
    const before=Number(await driverLimit('read'));
    const action=value?'Set '+value+' FPS':'Restore the inherited driver limit';
    const choice=await dialog.showMessageBox(win,{type:'question',title:'KS Client · NVIDIA',
      message:action+' for KSClientGame.exe?',detail:'Current KS profile: '+(before||'inherited')+'. This affects installed and portable KS Client copies. Restart the client after applying. The game and monitor can still run at lower rates.',
      buttons:['Cancel','Apply'],defaultId:0,cancelId:0});
    if(choice.response!==1)return;
    if(driverAtLaunch===undefined)driverAtLaunch=before;
    await driverLimit(value);
    const after=Number(await driverLimit('read'));
    if(after!==value)throw Error('Driver readback differs from the requested limit.');
    driverChanged=after!==driverAtLaunch;
    browserConfig();
    await dialog.showMessageBox(win,{message:after?'NVIDIA profile confirmed: '+after+' FPS.':'Inherited NVIDIA frame policy restored.',detail:'Restart KS Client to use the new driver profile.'});
  }catch(error){if(win&&!win.isDestroyed())await dialog.showMessageBox(win,{type:'info',message:'NVIDIA frame limit unavailable',detail:error.message});}
  finally{driverDialog=false;}
}
const fixedMarker=path.join(ROOT,'electron-fixed-frame-target');
let fixedTarget=fs.existsSync(fixedMarker);
let aboveRefresh=false;
try { aboveRefresh=fs.readFileSync(fixedMarker,'utf8')==='above-refresh'; } catch {}
let desired=loadPrefs();
if(safeMode) desired={...desired,gpu:'enabled',angle:'default',adapter:'default',uncapFps:false};
const startup=graphicsHost.recovery(ROOT,desired,DEFAULT_PREFS,!selfTest&&!switchProbe&&!safeMode);
app.once('will-quit',()=>startup.close());
if(startup.message) { try { savePrefs(desired); } catch(e) { log(e.message); } log(startup.message); }
const wantsUnlock=()=>!safeMode && desired.gpu!=='disabled' && (fixedTarget ? aboveRefresh : desired.uncapFps);
const active={...desired,uncapFps:wantsUnlock()};
let adapters=active.adapter==='default'?[]:graphicsHost.startupAdapters(updaterPath());
graphicsHost.configureAdapter(app,active,adapters);
if(active.gpu==='disabled')app.disableHardwareAcceleration();
else if(graphicsHost.backends[active.angle])app.commandLine.appendSwitch('use-angle',graphicsHost.backends[active.angle]);
// Chromium 156 Viz disables begin-frame throttling in cc and display;
// disable-frame-rate-limit also disables GPU vsync in this version.
if (active.uncapFps) {
  app.commandLine.appendSwitch('disable-frame-rate-limit');
  // Keep the normal scheduler. Forcing all stages globally keeps even a
  // static window busy. frame_pacer handles locked, fixed-rate play locally.
}
let verifiedBackends=[],probeRunning=false,lastProbe=0,gpuSnapshot=null;
let graphicsFault='',gpuFailures=0;
async function gpuDetails(){
  if(!gpuSnapshot)gpuSnapshot=app.getGPUInfo('complete').then(info=>graphicsHost.describe(info,app.getGPUFeatureStatus()))
    .catch(()=>{gpuSnapshot=null;return graphicsHost.describe();});
  return gpuSnapshot;
}
app.on('gpu-info-update',()=>{gpuSnapshot=null;});
app.on('child-process-gone',(_event,details)=>{
  if(details.type!=='GPU'||details.reason==='clean-exit')return;
  gpuSnapshot=null;  verifiedBackends=[];
  graphicsFault='GPU process: '+details.reason; log(graphicsFault);
  if(++gpuFailures>=2) startup.fail();
});
let win=null;
const {createPresence,ownershipPipe}=require('./discord-presence.cjs');
const presenceFilename='discord-presence.json';
const presenceFile=path.join(ROOT,presenceFilename);
let activityPreferences={enabled:true};
function readActivityPreference(){
  return JSON.parse(fs.readFileSync(presenceFile,'utf8')).enabled!==false;
}
try{
  activityPreferences={enabled:readActivityPreference()};
}catch{}
const presence=createPresence({
  config:require('./discord-application.json'),
  ownerPath:windowsHost?ownershipPipe(path.resolve(PROFILE)):null,
  report:sendActivityStatus
});
function sendActivityStatus(){
  if(win&&!win.isDestroyed())jsCall('setDiscordActivity',{
    status:presence.getStatus(),enabled:activityPreferences.enabled
  });
}
function applyActivity(){
  if(activityPreferences.enabled)presence.start();
  else void presence.stop();
}
let presenceWatcher=null;
function watchActivityPreference(){
  try{
    presenceWatcher=fs.watch(ROOT,{persistent:false},(_event,file)=>{
      if(file&&file!==presenceFilename)return;
      try{
        const enabled=readActivityPreference();
        if(enabled!==activityPreferences.enabled){
          activityPreferences={enabled};
          applyActivity();
          sendActivityStatus();
        }
      }catch{}
    });
    presenceWatcher.on('error',error=>log('Discord preference watch: '+String(error.message).slice(0,160)));
  }catch(error){log('Discord preference watch: '+String(error.message).slice(0,160));}
}
let activityDialog=false;
async function saveActivity(raw){
  if(activityDialog||typeof raw.enabled!=='boolean')return;
  if(raw.enabled===activityPreferences.enabled){sendActivityStatus();return;}
  activityDialog=true;
  try{
    // The Settings overlay runs on the game origin. Only a native confirmation
    // can re-enable sharing after the user has explicitly turned it off.
    if(raw.enabled){
      const decision=await dialog.showMessageBox(win,{type:'question',message:'Turn on Discord Rich Presence?',
        detail:'Show KS Client and the elapsed session time in Discord.',
        buttons:['Cancel','Turn on'],defaultId:0,cancelId:0});
      if(decision.response!==1)return;
    }
    const next={enabled:raw.enabled};
    const temp=presenceFile+'.'+process.pid+'.tmp';
    fs.writeFileSync(temp,JSON.stringify(next),'utf8');fs.renameSync(temp,presenceFile);
    activityPreferences=next;applyActivity();
  }catch(e){log('Discord preference: '+String(e.message).slice(0,160));}
  finally{activityDialog=false;sendActivityStatus();}
}

let splash=null;
let splashTimeout=null;
function closeSplash(){
  if(splashTimeout){clearTimeout(splashTimeout);splashTimeout=null}
  if(splash&&!splash.isDestroyed()){splash.hide();splash.close();}
  splash=null;
}
function startSplash(startup=false){
  if(switchProbe||(!startup&&(!win||win.isDestroyed())))return;
  if(!splash||splash.isDestroyed()){
    splash=new BrowserWindow({
      title:'KS Client — Loading',width:490,height:390,minWidth:490,minHeight:390,frame:false,resizable:false,
      autoHideMenuBar:true,skipTaskbar:!startup,show:false,modal:false,
      backgroundColor:'#0d1015',
      webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true}
    });
    if(process.platform!=='darwin')splash.setMenu(null);
    splash.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    splash.webContents.once('did-finish-load',()=>{
      if(!splash||splash.isDestroyed())return;
      const language=splashLanguage(), text=bundledLocales[language];
      if(text){
        const labels=[text['KIRKA.IO GAME INTEGRATION'],text['Your settings and profiles stay safe']];
        splash.webContents.executeJavaScript(`document.documentElement.lang=${JSON.stringify(language)};
          ['.sub','.helper'].forEach((q,i)=>{const label=${JSON.stringify(labels)}[i];if(label)document.querySelector(q).textContent=label;});`,true).catch(()=>{});
      }
      updateSplashStatus(lastNativeUpdateStatus||{});
    });
    splash.loadFile(path.join(__dirname,'assets','loading.html')).catch(e=>log('Splash asset: '+e.message));
    splash.showInactive();
  }
  if(startup)return;
  splash.setParentWindow(win);
  splash.setSkipTaskbar(true);
  const positionSplash=()=>{
    if(!splash||splash.isDestroyed()||!win||win.isDestroyed())return;
    const bounds=win.getBounds(),s=splash.getBounds();
    splash.setPosition(Math.round(bounds.x+(bounds.width-s.width)/2),Math.round(bounds.y+(bounds.height-s.height)/2));
  };
  win.on('move',positionSplash);win.on('resize',positionSplash);
  win.on('closed',closeSplash);
  positionSplash();
  splash.showInactive();
  // Never block login/retry forever on a slow/offline Kirka.io page.
  splashTimeout=setTimeout(()=>{log('Startup splash timeout; game remains interactive');closeSplash()},18000);
}
let currentURL=GAME;
let menuResolution='native';
let gameDisplay;
const RES={720:[1280,720],1080:[1920,1080],1440:[2560,1440],2160:[3840,2160]};
function needsRestart(){return active.gpu!==desired.gpu||active.angle!==desired.angle||active.adapter!==desired.adapter||active.uncapFps!==wantsUnlock()}
function jsCall(name,...args){
  if(!win || win.isDestroyed() || !validURL(win.webContents.getURL()))return;
  const script=`window.__KS_CLIENT__?.${name}?.apply(window.__KS_CLIENT__, ${JSON.stringify(args)});`;
  win.webContents.executeJavaScript(script,true).catch(()=>{});
}
function browserConfig(status='') {
  jsCall('setBrowserConfig',desired,active,needsRestart(),status||startup.message,verifiedBackends,
    adapters.map(({id,name,kind})=>({id,name,kind})),driverChanged);
}
function sendDisplay() {
  if(win&&!win.isDestroyed())jsCall('setDisplayInfo',graphicsHost.displayInfo(screen,win));
}
function runJS(code){if(win && !win.isDestroyed() && validURL(win.webContents.getURL()))win.webContents.executeJavaScript(code,true).catch(()=>{});}
function navigate(url){if(!validURL(url))return;currentURL=url;win.loadURL(url).catch(e=>log(e.message));}
function setWindowSize(preset) {
  if(preset!=='native'&&!RES[preset])return;
  menuResolution=preset;
  if(!win || win.isFullScreen())return;
  const display=screen.getDisplayMatching(win.getBounds());
  const work=display.workArea;
  if(preset==='native'){win.setBounds(work);return;}
  const [width,height]=RES[preset];
  const w=Math.min(width,work.width),h=Math.min(height,work.height);
  win.setBounds({x:work.x+Math.floor((work.width-w)/2),y:work.y+Math.floor((work.height-h)/2),width:w,height:h});
}
function installShortcuts(){
  win.webContents.on('before-input-event',(event,input)=>{
    if(input.type!=='keyDown')return;
    if(input.isAutoRepeat && input.key==='F11'){event.preventDefault();return;}
    if(input.key==='F11'){event.preventDefault();win.setFullScreen(!win.isFullScreen());}
    if(input.key==='F12' && desired.devTools){event.preventDefault();win.webContents.openDevTools({mode:'detach'})}
    if(input.control && input.key.toLowerCase()==='r'){event.preventDefault();win.webContents.reload()}
  });
}
function createWindow(){
  const startupFullscreen=desired.fullscreenOnStartup&&!switchProbe;
  win=new BrowserWindow({title:'KS Client '+APP_VERSION+' — Electron',width:1280,height:800,minWidth:800,minHeight:500,
    autoHideMenuBar:true, show:!startupFullscreen, backgroundColor:'#090a0f', icon:path.join(__dirname,'assets','ks-logo.png'),
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true,
      webSecurity:true,devTools:true,backgroundThrottling:true,defaultFontFamily:{standard:'Segoe UI'}}});
  if(process.platform!=='darwin')win.setMenu(null);
  const gameWindow=win;
  let firstShowTimer;
  function showStartupFullscreen(){
    clearTimeout(firstShowTimer);
    firstShowTimer=null;
    gameWindow.removeListener('ready-to-show',showStartupFullscreen);
    if(gameWindow.isDestroyed()||gameWindow.isVisible())return;
    // Close the loading window before Windows activates the game. Use the same
    // native fullscreen transition as F11 after the game is visible and focused.
    closeSplash();
    gameWindow.show();
    gameWindow.focus();
    gameWindow.setFullScreen(true);
  }
  gameDisplay=require('./game-resolution.cjs').createGameResolution(win,
    ()=>screen.getDisplayMatching(win.getBounds()).scaleFactor,()=>validURL(win.webContents.getURL(),true));
  win.on('resize',gameDisplay.boundsChanged);
  win.on('move',gameDisplay.boundsChanged);
  win.on('restore',()=>{
    gameDisplay.apply();
    if(!gameWindow.isDestroyed())gameWindow.webContents.invalidate();
  });
  win.on('leave-full-screen',()=>setWindowSize(menuResolution));
  let displayTimer=null;
  const displayChanged=()=>{clearTimeout(displayTimer);displayTimer=setTimeout(sendDisplay,100);};
  for(const event of ['move','restore','enter-full-screen','leave-full-screen'])win.on(event,displayChanged);
  for(const event of ['display-added','display-removed','display-metrics-changed'])screen.on(event,displayChanged);
  win.once('closed',()=>{
    clearTimeout(firstShowTimer);
    clearTimeout(displayTimer);
    closeSplash();
    for(const event of ['display-added','display-removed','display-metrics-changed'])screen.off(event,displayChanged);
    presenceWatcher?.close();
    presenceWatcher=null;
    void presence.stop();
  });
  win.on('unresponsive',()=>{graphicsFault='Game window unresponsive';startup.fail();log(graphicsFault);});

  win.webContents.on('did-start-navigation',(event,_url,inPlace,mainFrame)=>{
    if(event.isMainFrame ?? mainFrame){
      const next=event.url ?? _url;
      if(typeof next==='string')setMatchBusy(validURL(next,true) && /^\/games(?:\/|$)/.test(new URL(next).pathname));
    }
    if((event.isMainFrame ?? mainFrame) && !(event.isSameDocument ?? inPlace))gameDisplay.leave();
  });
  // No game setWindowOpenHandler, did-create-window OAuth wrapper,
  // will-navigate interceptor or will-redirect interceptor. Electron 45
  // handles Kirka's window.open and normal HTTPS navigation natively.
  // This matches Redline's simpler BrowserWindow approach.
  win.webContents.on('context-menu',(event)=>{if(!desired.contextMenu)event.preventDefault()});
  win.webContents.on('dom-ready',async()=>{
    if(switchProbe)return;
    if(!validURL(win.webContents.getURL()))return;
    // Frame pacer is also installed at document start by preload where possible.
    // The overlay runs after the page DOM exists, retaining its 1.1.16 settings UI.
    try{
      // Let Kirka's original email/password and OAuth buttons handle their
      // own events without any injected KS listeners or render hooks.
      // Dawn's native sign-in approach uses the site's own login UI.
      if(validURL(win.webContents.getURL(),true)){
        await win.webContents.insertCSS(lobbyBrandCSS);
        await win.webContents.executeJavaScript(nativeLoginGateJS,true);
        const authenticated=await win.webContents.executeJavaScript(
          "(()=>{try{return !!localStorage.getItem('token')}catch(_){return false}})()",true);
        if(!authenticated){
          // This screen deliberately has no KS scripts or menu budget. The
          // guest button's infinite shine still bypasses the unlocked clock.
          if(active.uncapFps)await win.webContents.insertCSS(
            '.guest-login-btn.shiny,.guest-login-btn.shiny::before,.guest-login-btn.shiny::after{animation:none!important}');
          log('Kirka sign-in: running original game login UI without KS injections');
          gameDisplay.select('native');
          closeSplash();
          return;
        }
        await win.webContents.insertCSS(lobbyThemeCSS);
      }
      await win.webContents.executeJavaScript(frameJS,true);
      // Late fallback if early main-world evaluation was blocked or missed.
      await win.webContents.executeJavaScript(integrationBootJS,true);
      await win.webContents.executeJavaScript(drawTelemetryJS,true);
      await win.webContents.executeJavaScript(gameRuntimeJS,true);
      await win.webContents.executeJavaScript(overlayJS,true);
      if(validURL(win.webContents.getURL(),true)){
        await win.webContents.executeJavaScript(statsJS,true);
        await win.webContents.executeJavaScript(kirkaMenuScopeJS,true);
        await win.webContents.executeJavaScript(lobbyControlsJS,true);
      }
      await win.webContents.executeJavaScript(extrasJS,true);
      await win.webContents.executeJavaScript(workshopJS,true);
      await win.webContents.executeJavaScript(integrationCoreJS,true);
      await win.webContents.executeJavaScript(graphicsJS,true);
      await win.webContents.executeJavaScript(advancedJS,true);
      await win.webContents.executeJavaScript(freezeJS,true);
      sendActivityStatus();
      jsCall('setEngineInfo','Electron');
      sendDisplay();browserConfig();
      if(validURL(win.webContents.getURL(),true)&&!safeMode&&!selfTest&&!switchProbe)jsCall('offerGraphicsProfile');
    }catch(e){log('Overlay: '+e.message)}

    closeSplash();
  });
  let lastCrashRetry=-Infinity;
  win.webContents.on('render-process-gone',(e,d)=>{
    log('Renderer gone: '+d.reason);
    if(startupFullscreen && firstShowTimer)showStartupFullscreen();
    else closeSplash();
    // A dead match renderer otherwise leaves the window black indefinitely.
    // A temporary GPU reset is handled in place by WebGL, without reloading.
    const wc=gameWindow.webContents;
    if(!['crashed','oom'].includes(d.reason) || wc.isDestroyed())return;
    const url=wc.getURL();
    if(!validURL(url,true) || !new URL(url).pathname.startsWith('/games/'))return;
    if(Date.now()-lastCrashRetry<60000)return;
    lastCrashRetry=Date.now();
    setTimeout(()=>{
      if(!gameWindow.isDestroyed() && !wc.isDestroyed() && wc.isCrashed() && wc.getURL()===url)
        wc.reload();
    },750);
  });
  win.webContents.on('did-fail-load',(_e,code,text,validatedURL,isMainFrame)=>{
    if(isMainFrame){
      log('Game load failed: '+code+' '+String(text).slice(0,100));
      if(startupFullscreen && firstShowTimer)showStartupFullscreen();
      else closeSplash();
    }
  });
  win.on('closed',()=>{win=null});
  installShortcuts();
  // The logo-based startup animation is a separate sandboxed local window.
  // It closes at DOM readiness and never overlays an active match.
  if(startupFullscreen){
    startSplash(true);
    win.once('ready-to-show',showStartupFullscreen);
    firstShowTimer=setTimeout(showStartupFullscreen,18000);
  }else if(!switchProbe){
    startSplash();
  }
  // A completed BrowserWindow creation is a native engine startup, even if
  // Kirka.io is offline. The old engine closes only after the launcher confirms.
  if(switchProbe){
    win.loadURL('data:text/html,<html><body>KS Client native Electron switch probe</body></html>').catch(e=>log(e.message));
  }else{
    navigate(GAME);
  }
  if(!startupFullscreen)win.show();
  signalSwitchReady();
  log('Electron native window started; game load is checked separately');
}
// Preserve the old window until the new engine has actually loaded its UI.
// The launcher relays a one-time nonce; the new engine acknowledges from DOM-ready.
function switchEngine(target) {
  if(switchInProgress || target==='electron' || !Object.hasOwn(installedEngines,target))return;
  const root=path.resolve(__dirname,'..','..','..','..');
  const launcher=path.join(root,'KS-Client.exe');
  const targetExe=path.join(root,'runtime',...installedEngines[target]);
  if(!fs.existsSync(launcher)||!fs.existsSync(targetExe)){
    jsCall('setEngineSwitchStatus','Engine or launcher missing. Repair the offline installation.');
    return;
  }
  const nonce=crypto.randomBytes(16).toString('hex');
  const ready=path.join(ROOT,'engine-switch-'+nonce+'.ok');
  const failed=path.join(ROOT,'engine-switch-'+nonce+'.error');
  let timer=null;
  function tidy(){
    if(timer){clearInterval(timer);timer=null;}
    for(const file of [ready,failed])try{fs.unlinkSync(file)}catch(_){}
    switchInProgress=false;
  }
  function fail(message){
    tidy();
    // The launcher owns the persisted engine preference and rolls back.
    jsCall('setEngineSwitchStatus',String(message).slice(0,280));
    log('Engine switch failed: '+message);
  }
  switchInProgress=true;
  jsCall('setEngineSwitchStatus','Starting '+target.toUpperCase()+'; waiting for the new window...');
  try{
    const child=spawn(launcher,['--engine',target,'--ks-switch-token='+nonce],
      {cwd:root,detached:true,stdio:'ignore',windowsHide:true});
    child.once('error',e=>fail('Could not start KS Client launcher: '+e.message));
    child.once('spawn',()=>{
      child.unref();
      let count=0;
      timer=setInterval(()=>{
        if(fs.existsSync(ready)){
          tidy();
          app.quit();
        }else if(fs.existsSync(failed)){
          let reason='Engine launcher failed';
          try{reason=fs.readFileSync(failed,'utf8').slice(0,260)}catch(_){}
          fail(reason);
        }else if(++count>=200){
          fail('No native startup confirmation from '+target.toUpperCase()+' within 50 seconds. The current engine remains open.');
        }
      },250);
    });
  }catch(e){fail('Failed to start '+target.toUpperCase()+': '+e.message);}
}
let packDialogOpen=false;
async function managePack(command,id){
  if(packDialogOpen)return;
  const owner=win;
  const reply=(message='')=>{
    if(win===owner&&!owner.isDestroyed()&&validURL(owner.webContents.getURL(),true))
      jsCall('setResourcePacks',{packs:SWAPPER.packs().list(),message});
  };
  packDialogOpen=true;
  try{
    const store=SWAPPER.packs();
    const filters=[{name:'KS resource pack',extensions:['json']}];
    if(command==='import'||command==='create'){
      const folder=command==='create';
      const chosen=await dialog.showOpenDialog(owner,{properties:[folder?'openDirectory':'openFile'],filters:folder?[]:filters});
      if(chosen.canceled)return;
      const file=chosen.filePaths[0];
      if(!folder&&(await fs.promises.stat(file)).size>17*1024*1024)throw Error('Pack exceeds 17 MiB');
      store.import(folder?SWAPPER.fromFolder(file,path.basename(file)):JSON.parse(await fs.promises.readFile(file,'utf8')));
    }else if(command==='export'){
      const doc=store.export(id);
      const target=await dialog.showSaveDialog(owner,{defaultPath:'KS-resource-pack.json',filters});
      if(target.canceled)return;
      await fs.promises.writeFile(target.filePath,JSON.stringify(doc));
    }else if(['first','toggle','remove'].includes(command))store.change(id,command);
    else if(command!=='list')return;
    reply();
  }catch(error){try{reply(String(error.message).slice(0,180));}catch{jsCall('setWorkshopStatus','Cannot read resource pack index');}}
  finally{packDialogOpen=false;}
}
let samplingCompositor=false, lastCompositorStart=-Infinity;
async function sampleCompositor(){
  if(samplingCompositor)return;
  if(performance.now()-lastCompositorStart<12000){
    jsCall('setCompositorSample','Wait a few seconds before sampling again.');return;
  }
  const owner=win;
  const eligible=()=>owner&&!owner.isDestroyed()&&owner.isFocused()&&!owner.isMinimized()&&
    validURL(owner.webContents.getURL(),true)&&BrowserWindow.getAllWindows().filter(w=>w.isVisible()).length===1;
  if(!eligible()){jsCall('setCompositorSample','Use the focused game window to record a sample.');return;}
  samplingCompositor=true;lastCompositorStart=performance.now();
  let interrupted=false;
  const cancel=()=>{interrupted=true;};
  owner.on('blur',cancel);owner.webContents.on('did-start-navigation',cancel);
  let result='Unavailable';
  try{
    await new Promise(resolve=>setTimeout(resolve,1200));
    if(!interrupted&&eligible()){
      const sample=await require('./compositor-sample.cjs').capture(owner.webContents,2500);
      if(sample&&!interrupted&&eligible())result=sample.fps.toFixed(1)+' swaps/s · P95 '+sample.p95Ms.toFixed(2)+' ms · '+sample.samples+' intervals';
    }
  }catch{result='Compositor trace unavailable';}
  finally{
    if(!owner.isDestroyed()){owner.off('blur',cancel);owner.webContents.off('did-start-navigation',cancel);}
    samplingCompositor=false;
    if(owner===win)jsCall('setCompositorSample',result);
  }
}
function receiveMessage(event, raw){
  if(!win || event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame)return;
  const source=event.senderFrame.url;
  if(!validURL(source) || !raw || typeof raw!=='object' || Array.isArray(raw))return;
  let data=''; try{data=JSON.stringify(raw)}catch(_){return}
  if(data.length>8192 || typeof raw.type!=='string')return;
  const basic=new Set(['stats','clan','game','fullscreen','crash-status','diagnostics-poll','update-check','update-install','update-open-release','discord-community','auth-help','open-license']);
  if(!validURL(source,true)&&!basic.has(raw.type))return;
  switch(raw.type){
    case 'appearance-language':{
      const language=raw.language;
      if(typeof language==='string'&&language!==selectedLanguage&&(language==='en'||Object.hasOwn(bundledLocales,language))){
        selectedLanguage=language;
        try{fs.writeFileSync(languageFile,language,'utf8');}catch{log('Could not store startup language');}
      }
      break;
    }
    case 'open-license':
      void require('./license-viewer.cjs').open(win).catch(error=>{
        dialog.showErrorBox('KS Client License',error.message);
      });
      break;
    case 'stats':
      if(validURL(source,true))runJS('window.__KS_KIRKA_STATS__?.open()');
      else {win.webContents.once('did-finish-load',()=>runJS('window.__KS_KIRKA_STATS__?.open()'));navigate(GAME);}
      break;
    case 'clan':navigate(CLANS);break;
    case 'game':navigate(GAME);break;
    case 'update-open-release':void shell.openExternal('https://github.com/epicjatekosok/KS-Client-Updates/releases'+
      (windowsHost?'':'/tag/v'+APP_VERSION)).catch(e=>log('Public release page: '+e.message));break;
    case 'discord-community':openKSDiscord();break;
    case 'presence-download':void shell.openExternal('https://github.com/epicjatekosok/KS-Client-Updates/releases/latest').catch(e=>log('Download page: '+e.message));break;
    case 'discord-activity-info':sendActivityStatus();break;
    case 'discord-activity-save':void saveActivity(raw);break;
    case 'auth-help':jsCall('openAccountHelp');break;
    case 'fullscreen':win.setFullScreen(!win.isFullScreen());break;
    case 'game-buffer-ready':gameDisplay.bufferReady();startup.confirm();break;
    case 'game-context-lost':gameDisplay.contextLost();graphicsFault='Game WebGL context lost';startup.fail();log(graphicsFault);break;
    case 'game-context-restored':gameDisplay.bufferReady();graphicsFault='Game WebGL context restored';startup.confirm();log(graphicsFault);break;
    case 'graphics-probe':{
      if(probeRunning||process.platform!=='win32'||Date.now()-lastProbe<60000)break;
      lastProbe=Date.now();
      probeRunning=true;browserConfig('Checking each backend in an isolated local Electron process…');
      void graphicsHost.probeInstalled(app).then(result=>{
        verifiedBackends=result;browserConfig('Backend check finished. Verified on this machine: '+(result.join(', ')||'none'));
      }).catch(e=>browserConfig('Backend check failed: '+e.message)).finally(()=>{probeRunning=false;});
      break;
    }
    case 'game-resolution':gameDisplay.select(String(raw.preset||'native'),raw.supersampling??100,raw.aspect);break;
    case 'menu-resolution':setWindowSize(String(raw.preset||'native'));break;
    case 'engine-switch':switchEngine(raw.engine);break;
    case 'engine-info':jsCall('setEngineInfo','Electron');break;
    case 'match-activity':if(typeof raw.playing==='boolean')setMatchBusy(raw.playing || /^\/games(?:\/|$)/.test(new URL(source).pathname));break;
    case 'update-config': {
      if(!windowsHost)break;
      saveUpdatePreferences(raw);
      if(lastNativeUpdateStatus)emitUpdateStatus(lastNativeUpdateStatus);
      else if(!updateCheckInProgress && startupUpdatesAllowed() && nativeUpdatePreferences.automatic && lastAutoUpdateCheck===0)
        checkKSUpdate(nativeUpdatePreferences.channel,true,nativeUpdatePreferences.autoDownload);
      break;
    }
    case 'update-check':checkKSUpdate('stable',raw.automatic===true,raw.autoDownload===true);break;
    case 'update-install':void installKSUpdate('stable',raw.language);break;
    case 'nvidia-frame-limit':if(windowsHost)void configureDriverLimit(raw.fps);break;
    case 'frame-policy':{
      const above=raw.enabled===true && raw.aboveRefresh===true;
      if(typeof raw.enabled!=='boolean'||(raw.enabled===fixedTarget && above===aboveRefresh))break;
      try{
        if(raw.enabled){fs.mkdirSync(ROOT,{recursive:true});fs.writeFileSync(fixedMarker,above?'above-refresh':'1');}
        else fs.rmSync(fixedMarker,{force:true});
        fixedTarget=raw.enabled;aboveRefresh=above;browserConfig();
      }catch(e){browserConfig('Could not save frame policy: '+e.message);}
      break;
    }
    case 'browser-config':browserConfig();break;
    case 'browser-save':{
      const next=normPrefs(raw.browser);
      if(raw.browser?.adapter===undefined)next.adapter=desired.adapter;
      if(next.adapter!=='default' && next.adapter!==desired.adapter && !adapters.some(d=>d.id===next.adapter)){
        browserConfig('Selected GPU unavailable.');break;
      }
      if(next.angle!==desired.angle && next.angle!=='default' && !verifiedBackends.includes(next.angle)){
        browserConfig('Check available backends before selecting this renderer.'); break;
      }
      try{savePrefs(next);desired=next;browserConfig(needsRestart()?'Saved. Restart to apply Chromium launch switches.':'Browser preferences saved.');}
      catch(e){browserConfig('Could not save: '+e.message)}
      break;
    }
    case 'browser-reset':{
      const section=String(raw.section||'');
      if(section==='graphics'){desired={...desired,gpu:'enabled',angle:'default',adapter:'default',uncapFps:false}}
      else if(section==='controls'){desired={...desired,devTools:false,contextMenu:false}}
      else if(section==='display'){desired={...desired,fullscreenOnStartup:DEFAULT_PREFS.fullscreenOnStartup}}
      else if(section==='all'){desired={...DEFAULT_PREFS}}
      else return;
      savePrefs(desired);browserConfig('Defaults saved. Restart if needed.');break;
    }
    case 'browser-restart':{
      if(win){
        app.relaunch({args:process.argv.slice(1).filter(a=>!['--ks-browser-safe-mode','--ks-skip-startup-update'].includes(a))});
        void Promise.resolve(presence.stop()).then(()=>app.exit(0));
      }
      break;
    }
    case 'game-join':{
      const requested=String(raw.url||'');
      try{
        const u=new URL(requested);
        if(u.port||u.username||u.password||!validURL(u.toString(),true) || !/^\/(games\/|hub\/ranked|servers\/)/.test(u.pathname))throw Error('Invalid Kirka.io game link');
        navigate(u.toString());
      }catch(e){log('Quick join blocked: '+e.message);}
      break;
    }
    case 'game-screenshot':{
      const folder=path.join(os.homedir(),'Pictures','KSClient');
      fs.mkdirSync(folder,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-');
      const output=path.join(folder,'KSClient-'+stamp+'.png');
      win.webContents.capturePage().then(img=>{
        fs.writeFileSync(output,img.toPNG());
        log('Screenshot saved to '+output);
        jsCall('setGameExtraStatus','Screenshot saved: '+output);
      }).catch(e=>{log('Screenshot failed: '+e.message);jsCall('setGameExtraStatus','Screenshot failed: '+e.message)});
      break;
    }
    case 'workshop-gallery':{
      const code=Object.hasOwn(bundledLocales,raw.language)?raw.language:'en';
      require('./gallery.cjs').open(win,raw.paths,code,bundledLocales[code]).catch(e=>jsCall('setWorkshopStatus',e.message));
      break;
    }
    case 'resource-packs':void managePack(raw.command,raw.id);break;
    case 'resource-visuals':{
      if(typeof raw.enabled!=='boolean')return;
      try{SWAPPER.setVisuals(raw.enabled);}
      catch(error){log('Could not save resource visuals: '+String(error.message).slice(0,160));}
      break;
    }
    case 'resource-save':{
      try{
        const enabled=SWAPPER.setEnabled(raw.enabled===true);
        jsCall('setWorkshopStatus',enabled?'Resource swaps enabled. Reload the game to apply.':'Resource swaps disabled.',raw.requestId);
      }catch{jsCall('setWorkshopStatus','Cannot save swapper configuration.',raw.requestId);}
      break;
    }
    case 'resource-folder':{
      Promise.resolve().then(()=>shell.openPath(SWAPPER.folder())).then(error=>{
        if(error)jsCall('setWorkshopStatus','Could not open swapper folder: '+error);
      }).catch(()=>jsCall('setWorkshopStatus','Could not open swapper folder.'));
      break;
    }
    case 'resource-scan':{
      try{jsCall('setWorkshopStatus',SWAPPER.scan(),raw.requestId);}
      catch{jsCall('setWorkshopStatus','Swapper scan failed.',raw.requestId);}
      break;
    }
    case 'fps-diagnostics':{
      jsCall('setNativeFpsDiagnostics',{
        engine:'Electron',
        requested:desired.uncapFps,
        activeAtStartup:active.uncapFps,
        frameRateLimitSwitch:app.commandLine.hasSwitch('disable-frame-rate-limit'),
        gpuVsyncSwitch:app.commandLine.hasSwitch('disable-frame-rate-limit') || app.commandLine.hasSwitch('disable-gpu-vsync'),
        gpuAccelerationRequested:active.gpu!=='disabled',
        note:'Native startup switches only; no claim of actual game/GPU FPS.'
      });
      break;
    }
    case 'sample-compositor':void sampleCompositor();break;
    case 'diagnostics-poll':{
      // Electron's native API includes the host, renderers, GPU and utilities.
      // Never infer game FPS from these process diagnostics.
      let metrics=[];
      try {metrics=app.getAppMetrics();}catch(e){log('Electron metrics: '+e.message);}
      const children=metrics.filter(item=>item.pid!==process.pid);
      const total=(items,read)=>items.length && items.every(i=>Number.isFinite(read(i))) ? items.reduce((n,i)=>n+read(i),0) : null;
      const host=metrics.find(item=>item.pid===process.pid);
      const owner=win.webContents;
      void gpuDetails().then(async hardware=>{
        const sensors=hardware.devices.some(device=>device.vendor==='NVIDIA') ? await graphicsHost.nvidiaSensors() : [];
        if(!win||win.isDestroyed()||owner!==win.webContents)return;
        jsCall('setDiagnostics',{
        hardware,sensors,display:graphicsHost.displayInfo(screen,win),gpuProcess:metrics.find(x=>x.type==='GPU')?.pid,
        graphicsFault, browserCPU:total(children,i=>i.cpu?.percentCPUUsage),
        browserRAM:total(children,i=>i.memory?.workingSetSize/1024),
        browserProcesses:metrics.length||null,
        clientCPU:host?.cpu?.percentCPUUsage,clientRAM:Math.round(process.memoryUsage().rss/1048576),
        engine:'Electron',
        sampling:'Native Electron process metrics (host and child Chromium processes). CPU is sampled since the previous call; the first sample can be zero.'
      });}).catch(e=>log('Diagnostics: '+e.message));
      break;
    }
    case 'crash-status':jsCall('setCrashStatus','Electron log: '+LOG_FILE);break;
    case 'open-logs':require('electron').shell.openPath(ROOT);break;
    case 'game-input-diagnostics':{
      const detail=String(raw.message||'').slice(0,40);
      if(['locked','released','pointerlockerror'].includes(detail))log('Kirka pointer lock: '+detail);
      break;
    }
    case 'client-error':log('Overlay warning: '+String(raw.message||'').slice(0,240));break;
  }
}
// A malformed or racing page event must never crash Electron's main thread.
ipcMain.handle('ks:public-stats',async(event,kind,arg)=>{
  if(!win || event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame ||
      !['https://kirka.io','https://www.kirka.io'].includes(new URL(event.senderFrame.url).origin) ||
      typeof kind!=='string' || kind.length>20 || typeof arg!=='string' || arg.length>80)throw Error('Invalid request');
  return statsService.get(kind,arg);
});
ipcMain.on('ks:message',(event,raw)=>{
  try{receiveMessage(event,raw);}
  catch(error){
    log('KS IPC handler error: '+String(error?.stack||error).slice(0,440));
    if(raw?.type==='discord-community')
      jsCall('setCommunityStatus','KS Discord could not be opened. Try again.');
  }
});
require('./frame-wait.cjs')(ipcMain,()=>win,()=>active.uncapFps);
ipcMain.on('ks:early-bundle',(event)=>{
  const source=event.senderFrame?.url||event.sender?.getURL?.()||'';
  event.returnValue=(win&&event.sender===win.webContents&&event.senderFrame===win.webContents.mainFrame&&validURL(source,true))?earlyGameJS:'';
});
// Retain individual channels for backward-compatible diagnostics and tools.
ipcMain.on('ks:early-freeze',(event)=>{
  const source=event.senderFrame?.url||'';
  event.returnValue=(win&&event.sender===win.webContents&&event.senderFrame===win.webContents.mainFrame&&validURL(source,true))?freezeJS:'';
});
ipcMain.on('ks:early-graphics',(event)=>{
  const source=event.senderFrame?.url||'';
  event.returnValue=(win&&event.sender===win.webContents&&event.senderFrame===win.webContents.mainFrame&&validURL(source,true))?graphicsJS:'';
});
ipcMain.on('ks:early-integration',(event)=>{
  const source=event.senderFrame?.url||'';
  event.returnValue=(win && event.sender===win.webContents && validURL(source,true))?integrationBootJS:'';
});
ipcMain.on('ks:early-pacer',(event)=>{
  const source=event.senderFrame?.url||'';
  event.returnValue=(win && event.sender===win.webContents && validURL(source,true))?frameJS:'';
});
// The experimental desktop packages start Electron directly. Present the
// same bundled terms as the Windows launcher before contacting the game.
let readingTerms=false;
async function desktopConsent(){
  const terms=require('./licensing.json');
  const file=path.join(ROOT,'accepted-license.json');
  const viewer=require('./license-viewer.cjs');
  const [text]=await viewer.loadDocuments();
  const sha256=crypto.createHash('sha256').update(text).digest('hex');
  try{
    const old=JSON.parse(fs.readFileSync(file,'utf8'));
    if(old.version===terms.version&&old.sha256===sha256)return true;
  }catch{}
  const hu=app.getLocale().startsWith('hu');
  readingTerms=true;
  try{
    while(true){
      const answer=await dialog.showMessageBox({
        type:'question',title:'KS Client '+APP_VERSION,
        message:hu?'Elfogadod a KS Client licencfeltételeit?':'Do you accept the KS Client license agreement?',
        detail:hu?'Kísérleti kiadás. Az elfogadás csak erre a licencverzióra vonatkozik.':'Experimental build. Acceptance applies to this license version only.',
        buttons:hu?['Feltételek megnyitása','Elfogadom','Kilépés']:['Read terms','Accept','Quit'],
        defaultId:0,cancelId:2,noLink:true
      });
      if(answer.response===2)return false;
      if(answer.response===1){
        fs.writeFileSync(file,JSON.stringify({version:terms.version,sha256}),{mode:0o600});
        return true;
      }
      await viewer.readBeforeLaunch();
    }
  }finally{readingTerms=false;}
}
app.whenReady().then(async()=>{
  if(!windowsHost&&!selfTest&&!await desktopConsent()){app.quit();return;}
  if(windowsHost&&active.adapter==='default'&&!selfTest&&!switchProbe&&!safeMode&&!legacyWindows)
    graphicsHost.listAdapters(updaterPath(),rows=>{adapters=rows;browserConfig();});
  if(selfTest){
    if(!legacyWindows){
      // Exercise the packaged preload, Settings and update platform gates
      // against an in-memory page. This never loads the game or a user profile.
      const probe=session.fromPartition('ks-offline-smoke');
      probe.protocol.handle('https',()=>new Response('<!doctype html><main id="app"></main>',
        {headers:{'Content-Type':'text/html'}}));
      const test=new BrowserWindow({show:false,webPreferences:{session:probe,sandbox:true,
        contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.cjs')}});
      try{
        await test.loadURL(GAME);
        const fsrTest=process.argv.includes('--ks-fsr-test');
        const renderTest=fsrTest||process.argv.includes('--ks-render-test');
        if(renderTest){
          // Run only against the isolated in-memory origin above.
          await test.webContents.executeJavaScript(`history.replaceState(null,'','/games/local-check');
          document.querySelector('#app').innerHTML='<div class="desktop-game-interface"><canvas id="game" width="160" height="96"></canvas></div>';
          localStorage.setItem('ksclient.settings.alpha',
            JSON.stringify({language:'en',qualityProfile:'Custom',qualityRevision:1,smoothGameEdges:true,
              msaaSamples:4,fsrMode:${fsrTest?1.5:0},casEnabled:true,casStrength:35,temporalAA:true,textureFiltering:16,mipmapLODBias:0.25}))`);
          await test.webContents.executeJavaScript(earlyGameJS);
        }
        await test.webContents.executeJavaScript(overlayJS);
        if(renderTest){
          await test.webContents.executeJavaScript(workshopJS);
          const result=await test.webContents.executeJavaScript(`(async()=>{
            const model=document.querySelector('#game');
            const gl=model.getContext('webgl2',{alpha:false,antialias:false});
            if(!gl)throw Error('WebGL 2 unavailable');
            const program=gl.createProgram();
            for(const [kind,source] of [[gl.VERTEX_SHADER,'uniform mat4 projection;uniform mat4 tile;void main(){gl_Position=projection*tile*vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,-1.,1.);}'],
              [gl.FRAGMENT_SHADER,'precision highp float;out vec4 c;void main(){c=vec4(.25,.5,.75,1.);}']]){
              const shader=gl.createShader(kind);
              gl.shaderSource(shader,'#version 300 es\\n'+source);
              gl.compileShader(shader);gl.attachShader(program,shader);
            }
            gl.linkProgram(program);
            if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
            gl.useProgram(program);gl.bindVertexArray(gl.createVertexArray());gl.enable(gl.DEPTH_TEST);
            gl.uniformMatrix4fv(gl.getUniformLocation(program,'projection'),false,
              new Float32Array([1,0,0,0,0,1,0,0,0,0,-1.001,-1,0,0,-.05,0]));
            const tile=gl.getUniformLocation(program,'tile');
            for(let i=0;i<5;i++){
              gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
              gl.uniformMatrix4fv(tile,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
              gl.drawArrays(gl.TRIANGLES,0,3);
              gl.clear(gl.DEPTH_BUFFER_BIT);
              await Promise.resolve();
            }
            const pixel=new Uint8Array(4);gl.readPixels(80,48,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            const stats=__KS_RENDER_OBSERVER__.getStats();
            const okPost=${fsrTest}?stats.spatialAA.fsr&&stats.spatialAA.inputWidth===107&&
              stats.spatialAA.postWidth===160&&!stats.spatialAA.cas:stats.spatialAA.cas;
            if(gl.getError()||!stats?.temporalAA.active||!okPost||!stats.spatialAA.samples||
              !pixel.every((v,i)=>Math.abs(v-[64,128,191,255][i])<=2))
              throw Error('Rendering mismatch '+pixel+' '+JSON.stringify(stats));
            __KS_CLIENT__.open();
            const root=document.querySelector('#ks-client-root').shadowRoot;
            const click=key=>root.querySelector(key).click();
            click('[data-group="Quick Settings"]');
            click('[data-favorite="setting:fsrMode"]');
            click('.ks-subtab[data-tab="Favorites"]');
            click('[data-fav-go="setting:fsrMode"]');
            if(!root.querySelector('[data-setting="fsrMode"]'))throw Error('FSR link');
            click('[data-group="Graphics"]');
            if(!root.querySelector('[data-smart="test"]'))throw Error('Optimizer');
            if(!root.querySelector('[data-setting="mipmapLODBias"]')||root.querySelector('[data-setting="smaaEnabled"]'))
              throw Error('Graphics controls');
            click('[data-group="Workshop"]');click('[data-tab="Weapon Studio"]');
            if(!root.querySelector('#ks-wk-target'))throw Error('Weapon Studio');
            click('[data-group="Effects"]');click('[data-tab="Player colors"]');
            if(!root.querySelector('[data-player-model]'))throw Error('Player preview');
            click('[data-tab="Bullet Trail"]');
            if(!root.querySelector('#ks-material-preview'))throw Error('Effect preview');
            return {samples:stats.spatialAA.samples,fsr:stats.spatialAA.fsr,cas:stats.spatialAA.cas,taa:true,pixel:[...pixel]};
          })()`);
          log('Desktop renderer PASS '+JSON.stringify(result));
        }
        const info=await test.webContents.executeJavaScript(`(async()=>{
          if(typeof require!=='undefined'||!window.__KS_CLIENT__)throw Error('Settings sandbox');
          window.__KS_CLIENT__.open();
          const root=document.querySelector('#ks-client-root').shadowRoot;
          if(!root.querySelector('[data-group="Quick Settings"]'))throw Error('Missing quick settings');
          root.querySelector('[data-group="Updates"]').click();
          const native=!!root.querySelector('[data-action="update-check"]');
          if(!root.querySelector('[data-action="update-open-release"]'))throw Error('Release link missing');
          root.querySelector('[data-tab="Version History"]').click();
          return [window.__KS_RUNTIME__?.clientVersion,window.__KS_RUNTIME__?.platform,native,
            root.querySelector('.ks-release summary')?.textContent];
        })()`);
        if(info[0]!==APP_VERSION||info[1]!==process.platform||info[2]!==windowsHost||
           info[3]!=='KS Client '+APP_VERSION)throw Error('Platform/version mismatch: '+JSON.stringify(info));
        const docs=await require('./license-viewer.cjs').loadDocuments();
        if(docs.some(x=>x.length<100))throw Error('Missing license files');
        log('Packaged desktop smoke PASS '+JSON.stringify(info)+' '+process.arch);
      }finally{test.destroy();probe.protocol.unhandle('https');}
    }else{
      if(!process.versions.electron.startsWith('22.'))throw Error('Legacy setup requires Electron 22');
      SWAPPER.install(log);
      const fixtureSession=session.fromPartition('ks-win7-startup-test');
      fixtureSession.protocol.interceptStringProtocol('https',(_request,reply)=>{
        reply({data:'<!doctype html><html><body></body></html>',mimeType:'text/html'});
      });
      const testWindow=new BrowserWindow({show:false,webPreferences:{session:fixtureSession,sandbox:true,contextIsolation:true,nodeIntegration:false}});
      await testWindow.loadURL(GAME);
      await testWindow.webContents.executeJavaScript(overlayJS);
      const passed=await testWindow.webContents.executeJavaScript(`(() => {
        if(typeof require!=='undefined'||!window.__KS_CLIENT__)return false;
        window.__KS_CLIENT__.open();
        return !!document.querySelector('#ks-client-root')?.shadowRoot?.querySelector('#ks-panel');
      })()`);
      testWindow.destroy();
      if(!passed)throw Error('Legacy sandboxed Settings smoke test failed');
      log('Legacy Electron self-test: PASS (sandboxed Settings)');
    }
    log('Electron runtime self-test: PASS (app.ready)');
    app.exit(0);
    return;
  }
  if(!await checkBeforeOpeningGame()){app.quit();return;}
  // Use the browser permissions necessary for an FPS game, deny unrelated access.
  const allowGamePermission=(wc,permission,origin)=>{
    const isGame=validURL(origin||wc?.getURL?.()||'',true);
    if(isGame && (permission==='pointerLock'||permission==='fullscreen'))return true;
    // Grant Chromium's generic HTTPS storage-access permission without
    // assuming which third-party identity provider Kirka currently uses.
    // No domain list, password access, token relay or Google-specific rule.
    if(permission==='storage-access'||permission==='top-level-storage-access'){
      try{
        const u=new URL(origin||wc?.getURL?.()||'');
        return u.protocol==='https:' && !u.username && !u.password;
      }catch(_){return false;}
    }
    return false; // Camera, mic and other game-irrelevant capabilities stay denied.
  };
  session.defaultSession.setPermissionRequestHandler((contents,permission,callback,details)=>{
    const origin=details?.requestingUrl||contents?.getURL()||'';
    const allow=allowGamePermission(contents,permission,origin);
    if(permission==='pointerLock')log('PointerLock permission request '+(allow?'ALLOW':'DENY'));
    callback(allow); // Synchronous: do not hold a native permission callback.
  });
  // Chromium checks permissions before requesting them; both handlers are needed.
  session.defaultSession.setPermissionCheckHandler((contents,permission,origin,details)=>{
    const requestOrigin=details?.requestingUrl||origin||contents?.getURL()||'';
    return allowGamePermission(contents,permission,requestOrigin);
  });
  SWAPPER.install(log);
  log('FPS startup flags: '+JSON.stringify({
    requested:active.uncapFps,
    frameRateLimitSwitch:app.commandLine.hasSwitch('disable-frame-rate-limit'),
    gpuVsyncSwitch:app.commandLine.hasSwitch('disable-frame-rate-limit') || app.commandLine.hasSwitch('disable-gpu-vsync')
  }));
  createWindow();
  if(!switchProbe){
    queueBackgroundDownload(lastNativeUpdateStatus);
    watchActivityPreference();
    applyActivity();
  }
}).catch(e=>{log(e.stack||e);if(!selfTest)dialog.showErrorBox('KS Client Electron',String(e.message||e));app.exit(1)});
app.on('second-instance',()=>{
  const activeWindow=win?.isVisible()?win:splash||win;
  if(activeWindow&&!activeWindow.isDestroyed()){
    if(activeWindow.isMinimized())activeWindow.restore();
    activeWindow.focus();
  }
});
app.on('will-quit',event=>{
  startupWorker?.kill();
  prefetch.clear();
  const cleanup=presence.stop();
  if(cleanup){
    event.preventDefault();
    void cleanup.then(()=>app.quit());
  }
});
app.on('window-all-closed',()=>{if(!readingTerms&&!selfTest)app.quit();});
