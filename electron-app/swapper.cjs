'use strict';
// Exact-path, opt-in resource replacements for Kirka.io's /assets tree.
// No JavaScript/HTML replacement and no interception of authentication/API requests.
const {app,session,protocol,shell} = require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const edition=fs.existsSync(path.join(__dirname,'windows7-legacy'))?'KSClientWindows7':'KSClient';
const previousRoot=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'AppData','Local'),edition);
const ROOT=process.platform==='win32'?previousRoot:path.join(app.getPath('appData'),edition);
// Existing experimental builds used a Windows-style directory even on Unix.
// Keep their pack index and asset paths intact when upgrading.
const packPath=dir=>path.join(dir,'resource-packs');
const packRoot=ROOT!==previousRoot && !fs.existsSync(path.join(packPath(ROOT),'index.json')) &&
  fs.existsSync(path.join(packPath(previousRoot),'index.json'))?packPath(previousRoot):packPath(ROOT);
const SETTINGS=path.join(ROOT,'resource-swap.json');
let FOLDER;
try{FOLDER=path.join(app.getPath('documents'),edition,'Swapper','assets');}
catch{FOLDER=path.join(ROOT,'Swapper','assets');}
const TYPES=Object.freeze({'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif',
 '.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.css':'text/css'});
const ALLOWED=Object.freeze({img:new Set(['.png','.jpg','.jpeg','.webp','.gif','.svg']),
 textures:new Set(['.png','.jpg','.jpeg','.webp','.gif']),skins:new Set(['.png','.jpg','.jpeg','.webp']),
 ui:new Set(['.png','.jpg','.jpeg','.webp','.gif','.svg']),audio:new Set(['.mp3','.wav','.ogg']),
 fonts:new Set(['.woff','.woff2','.ttf','.otf']),
 media:new Set(['.mp3','.wav','.ogg']),css:new Set(['.css'])});
const packTools=require('./resource-packs.cjs');
let store=null;
function packs(){return store??=packTools.createStore(packRoot);}
let cachedPreferences,readAfter=0;
const counts={served:0,unmatched:0,failed:0};
function settings(){
 if(Date.now()<readAfter)return cachedPreferences;
 let value;
 try{value=JSON.parse(fs.readFileSync(SETTINGS,'utf8'));}catch(error){
  if(error.code==='ENOENT'&&ROOT!==previousRoot){
   try{value=JSON.parse(fs.readFileSync(path.join(previousRoot,'resource-swap.json'),'utf8'));}catch{}
  }
 }
 cachedPreferences={enabled:value?.enabled===true,visuals:value?.visuals!==false};
 readAfter=Date.now()+1000;
 return cachedPreferences;
}
function savePreferences(changes){
 const next={...settings(),...changes};
 fs.mkdirSync(ROOT,{recursive:true});
 fs.writeFileSync(SETTINGS,JSON.stringify(next),{mode:0o600});
 readAfter=0;
 return settings();
}
function setEnabled(enabled){return savePreferences({enabled:enabled===true}).enabled;}
function setVisuals(enabled){
 if(settings().visuals!==enabled)savePreferences({visuals:enabled});
}
function swappingActive(){
 const {enabled,visuals}=settings();
 return enabled&&visuals;
}
function folder(){for(const sub of Object.keys(ALLOWED))fs.mkdirSync(path.join(FOLDER,sub),{recursive:true});return FOLDER}
function resolve(request){
 try{
  const u=new URL(request);
  if(u.protocol!=='https:'|| !['kirka.io','www.kirka.io'].includes(u.hostname)||u.username||u.password||u.port)return null;
  const parts=u.pathname.split('/').filter(Boolean).map(x=>decodeURIComponent(x));
  if(parts.length<3||parts[0]!=='assets'||!Object.hasOwn(ALLOWED,parts[1])||parts.some(x=>x==='.'||x==='..'||x.includes('\\')||x.includes('/')||x.includes('\0')))return null;
  const rel=parts.slice(1), ext=path.extname(rel[rel.length-1]).toLowerCase();
  if(!ALLOWED[parts[1]].has(ext))return null;
  const packed=packs().resolve(rel.join('/'));
  if(packed)return {file:packed,mime:packed.endsWith('.ks-gain.wav')?'audio/wav':TYPES[ext]};
  const root=path.resolve(FOLDER);
  let candidate=path.resolve(root,...rel);
  if(!candidate.startsWith(root+path.sep))return null;
  if(!fs.existsSync(candidate)){
    // Only owners who deliberately create a .ks-anyhash file opt into this match.
    const name=path.basename(candidate);
    const stable=name.replace(/[.-][a-f0-9]{8,64}(\.[a-z0-9]+)$/i,'.ks-anyhash$1');
    if(stable===name)return null;
    candidate=path.join(path.dirname(candidate),stable);
  }
  const physical=fs.realpathSync(candidate),realRoot=fs.realpathSync(root);
  if(!physical.startsWith(realRoot+path.sep))return null;
  const st=fs.lstatSync(candidate);
  if(!st.isFile()||st.isSymbolicLink()||st.size===0||st.size>16*1024*1024)return null;
  return {file:candidate,mime:TYPES[ext]};
 }catch(_){return null}
}
function scan(){
 folder();let count=0,bytes=0;
 function walk(dir,level){
  if(level>8)return;
  for(const f of fs.readdirSync(dir,{withFileTypes:true})){
   if(f.isSymbolicLink())continue;
   const p=path.join(dir,f.name);
   if(f.isDirectory())walk(p,level+1);
   else if(f.isFile()&&Object.hasOwn(TYPES,path.extname(p).toLowerCase())){count++;bytes+=fs.statSync(p).size}
  }
 }
 walk(FOLDER,0);return {count,bytes,folder:FOLDER,enabled:settings().enabled,...counts};
}
function registerSchemes(){
 protocol.registerSchemesAsPrivileged([{scheme:'ksclient-asset',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
}
function install(log=()=>{}){
 // An inaccessible Documents folder must not prevent Kirka from starting.
 try{folder();}catch(error){
  log('Workshop folder unavailable: '+error.code);
  FOLDER=path.join(ROOT,'Swapper','assets');
 }
 async function readAsset(request){
  const original=new URL(request.url).searchParams.get('origin');
  const mapped=original&&swappingActive()?resolve(original):null;
  if(mapped){
   try{
    const data=await fs.promises.readFile(mapped.file);counts.served++;
    return {data,statusCode:200,mimeType:mapped.mime,headers:{
     'Content-Type':mapped.mime,'Access-Control-Allow-Origin':new URL(original).origin,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"
    }};
   }catch(e){counts.failed++;log('Local asset failed: '+e.message);}
  }
  return {data:Buffer.from('Not found'),statusCode:404,mimeType:'text/plain'};
 }
 if(typeof protocol.handle==='function')protocol.handle('ksclient-asset',async request=>{
  const result=await readAsset(request);
  return new Response(result.data,{status:result.statusCode,headers:result.headers});
 });
 else protocol.registerBufferProtocol('ksclient-asset',(request,reply)=>{
  void readAsset(request).then(reply,()=>reply({statusCode:404,data:Buffer.alloc(0)}));
 });
 session.defaultSession.webRequest.onBeforeRequest({
  urls:['kirka.io','www.kirka.io'].flatMap(host=>Object.keys(ALLOWED).map(dir=>'https://'+host+'/assets/'+dir+'/*'))
 },(details,done)=>{
  if(!swappingActive()||!['image','media','stylesheet','font','xhr','other'].includes(details.resourceType))return done({});
  const match=resolve(details.url);
  if(!match){counts.unmatched++;return done({});}
  const next='ksclient-asset://asset.local/?origin='+encodeURIComponent(details.url);
  done({redirectURL:next});
 });
 try{log('KS resource swapper ready; '+scan().count+' local files');}
 catch(error){log('Workshop scan unavailable: '+error.code);}
}
module.exports={packs,fromFolder:packTools.fromFolder,install,folder,scan,setEnabled,setVisuals,registerSchemes,resolve};
