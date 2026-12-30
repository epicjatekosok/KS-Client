'use strict';
// Public route loader values only. Reject expressions and never execute a site's script.
function readRoute(html) {
  const marker = /,u:(\d+),s:"success",l:\$R\[\d+\]=\{initial:/g.exec(html);
  if (!marker) throw Error('Public route has no published data');
  let index = marker.index + marker[0].length, nodes = 0;
  const refs = new Map();
  function take(re) {
    re.lastIndex = index;
    const m = re.exec(html);
    if (m) index = re.lastIndex;
    return m;
  }
  function value(depth) {
    if (depth > 24 || ++nodes > 60000) throw Error('Route too complex');
    const ref = take(/\$R\[(\d{1,6})\](=)?/y);
    if (ref && !ref[2]) {
      if (!refs.has(ref[1])) throw Error('Unsupported reference');
      return refs.get(ref[1]);
    }
    const c = html[index];
    let out;
    if (c === '[' || c === '{') {
      index++;
      const array = c === '[', end = array ? ']' : '}';
      out = array ? [] : Object.create(null);
      if (html[index] !== end) for (;;) {
        if (array) out.push(value(depth+1));
        else {
          const key = take(/(?:[\w$]+|"(?:[^"\\]|\\.)*"):/y);
          if (!key) throw Error('Unsupported field');
          const field = key[0].slice(0,-1);
          out[field.startsWith('"') ? JSON.parse(field) : field] = value(depth+1);
        }
        if (html[index] !== ',') break;
        index++;
      }
      if (html[index++] !== end) throw Error('Invalid route data');
    } else {
      const tok = take(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?|null|!0|!1|void 0/y);
      if (!tok) throw Error('Unsupported route value');
      const raw = tok[0];
      out = raw === '!0' ? true : raw === '!1' ? false : raw === 'void 0' ? null :
        JSON.parse(raw.replace(/\\(\\|x3[Cc])/g, (a,b)=>b==='\\' ? a : '\\u003c'));
    }
    if (ref) refs.set(ref[1],out);
    return out;
  }
  return {data:value(0), stamp:Number(marker[1])};
}
const marketOrigins = require('./assets/market-origins.json');
const KS = 'https://kirka-stats.lovable.app', HUB = 'https://kirkahub.online/api';
const TRADES = 'https://kirka.lukeskywalk.com';
const regions = ['eu','na','sa','asia','india','oceania'];
const ranked = new Set(['ranked1V1','ranked2V2','rankedSAD']);
function required(ok) { if (!ok) throw Error('Source unavailable'); }
function list(v) { required(Array.isArray(v)); return v; }
function text(v) { return typeof v === 'string' ? v.slice(0,550) : ''; }
function num(v) { return Number.isFinite(v) && v>=0 ? v : null; }
function fields(obj, keys) {
  return Object.fromEntries(keys.split(' ').map(k=>[k,typeof obj?.[k]==='string'?text(obj[k]):num(obj?.[k])]));
}
const norm = v=>text(v).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
// The public site can serialize ratios and ratings as decimal strings.
function metric(...candidates) {
  for (const raw of candidates) {
    const v=typeof raw==='string' && /^\d+(?:\.\d+)?$/.test(raw)?Number(raw):raw;
    if(num(v)!==null)return v;
  }
  return null;
}
function profile(p) {
  required(p?.shortId && p?.name);
  return {...fields(p,'name shortId id bio level clan clanId rank role createdAt coins diamonds klo klo1V1 kloPOINT2V2 kloRanked kloSAD totalXp xpSinceLastLevel xpUntilNextLevel'),
    kdr:metric(p.kdr,p.stats?.kdr),rankedRating:metric(p.rankedRating,p.stats?.rankedRating),
    banReported:p.banned===true||p.isBanned===true||p.ban===true||/^BANNED$/i.test(p.role),
    ...fields(p.stats,'games wins kills deaths headshots scores'),body:text(p.activeBodySkin?.name),weapon:text(p.activeWeapon1Skin?.name)};
}
function board(p) {
  return list(p.results).slice(0,1000).map((r,i)=>({position:i+1,...fields(r,'name shortId userId scores klo clanId membersCount')}));
}
function category(type) {
  switch (norm(type)) {
    case 'character': case 'body': return 'character';
    case 'spray': case 'sprays': return 'spray';
    case '': case 'chest': case 'card': case 'unknown': return 'other';
    default: return 'weapon';
  }
}
function positivePrice(value) { return num(value)>0?value:null; }
function market(prices,archive) {
  const key = r=>JSON.stringify([r.itemName,r.type]);
  const history=new Map(list(archive).map(r=>[key(r),r]));
  const all=new Map([...archive,...list(prices)].map(r=>[key(r),r]));
  return [...all.values()].filter(r=>text(r.itemName)).map(r=>{
    const archived=history.get(key(r));
    const h=(Array.isArray(archived?.history)?archived.history:[]).filter(x=>positivePrice(x)!==null);
    const prev=h.at(-2),last=h.at(-1),name=text(r.itemName),type=text(r.type);
    const source=Object.hasOwn(marketOrigins,type)?marketOrigins[type]:null;
    const origin=text(r.source)||text(archived?.source)||
      (source&&Object.hasOwn(source,name)?source[name]:'');
    return {name,type,category:category(type),origin,rarity:text(r.rarity),
      average:positivePrice(r.average),bros:positivePrice(r.bros),bolt:positivePrice(r.bolt),
      fate:positivePrice(r.fate),inventory:num(r.inventory),createdAt:text(r.createdAt),
      min:h.length?Math.min(...h):null,max:h.length?Math.max(...h):null,trend:prev?(last-prev)*100/prev:null};
  });
}
function inventoryData(payload) {
  // The website returns a JSON string inside a serialized RPC result.
  // Decode only the expected string value and never evaluate script.
  const node=payload?.t===10 && payload.p?.v?.[payload.p?.k?.indexOf('result')];
  required(node?.t===1 && typeof node.s==='string');
  const data=JSON.parse(JSON.parse('"'+node.s+'"'));
  const rarities={COMMON:'C',RARE:'R',EPIC:'E',LEGENDARY:'L',MYTHICAL:'M',PARANORMAL:'P'};
  const rows=list(data.items).slice(0,8000).map(item=>{
    const type=item.type==='BODY_SKIN'?'Character':item.type==='WEAPON_SKIN'?text(item.weapon):
      item.type==='SPRAY'?'Spray':text(item.type);
    const category=item.type==='WEAPON_SKIN'?'weapon':item.type==='BODY_SKIN'?'character':'other';
    return {name:text(item.name),type,category,rarity:Object.hasOwn(rarities,item.rarity)?rarities[item.rarity]:text(item.rarity),amount:num(item.amount),
      average:positivePrice(item.price),value:positivePrice(item.value),equipped:item.selected===true};
  }).filter(item=>item.name);
  return {rows,estimatedTotal:num(data.total),priced:num(data.priced)};
}
function inventoryBody(id){
  const pair=(key,value,i)=>({t:10,i,p:{k:[key],v:[value]},o:0});
  return {t:pair('data',pair('id',{t:1,s:id},1),0),f:127,m:[]};
}
// Resolve the read-only inventory function from the published player bundle.
// Keep all reads on the originating site and accept only its Vite asset paths.
async function inventoryEndpoint(html,read){
  const path=html.match(/["'](\/assets\/player\._id-[\w-]+\.js)["']/)?.[1];
  required(path);
  const player=await read(KS+path);
  const manifest=player.match(/import\{([^{}]+)\}from["']\.\/(kirka\.functions-[\w-]+\.js)["']/);
  const target=player.match(/([\w$]+)=([\w$]+)\(([\w$]+)\),[\w$]+=[\w$]+\(\{queryKey:\[[`"']inv[`"'],/);
  required(manifest&&target);
  const imported=manifest[1].split(',').map(value=>value.trim().split(/\s+as\s+/)).find(([name,alias])=>(alias||name)===target[3]);
  required(imported);
  const bundle=await read(KS+'/assets/'+manifest[2]);
  const exports=bundle.match(/export\{([^{}]+)\}/)?.[1];
  const entry=exports?.split(',').map(value=>value.trim().split(/\s+as\s+/)).find(([name,alias])=>(alias||name)===imported[0]);
  required(entry);
  const declaration=bundle.split(/[,;]\s*(?=(?:var\s+)?[\w$]+=)/)
    .find(text=>text.startsWith(entry[0]+'=')||text.startsWith('var '+entry[0]+'='));
  const id=declaration?.match(/\.handler\([\w$]+\([`"']([a-f0-9]{64})[`"']\)\)/)?.[1];
  required(id);
  return KS+'/_serverFn/'+id;
}
function rooms(rows) {
  return list(rows).filter(r=>r.name!=='LobbyRoom').map(r=>{
    // Published Kirka room-list schema. Unknown layouts fail closed at region level.
    const current=r.clients==null && r.WNMWnwm==null;
    const count=num(current?r.mnNWWwM:r.clients??r.WNMWnwm);
    const meta=current?r.mMwNWW:r.metadata??r.WnWwwMm;
    required(Number.isSafeInteger(count) && meta && typeof meta==='object' && typeof r.name==='string');
    // 0.44.6 publishes both a process identifier and a room identifier.
    // Only the latter is unique per room. Never infer fields by key order.
    if(current)required(text(r.MwmWnwWN) && typeof meta.wWwWMnmN==='string');
    return {mode:text(r.name),map:text(current?meta.wWwWMnmN:meta.mapName||meta.wWnMNwWm||meta.wWwWmMnN),count,
      id:text(current?r.MwmWnwWN:r.roomId||r.WWMNmww)};
  });
}
async function download(url, body, extraHeaders={}, matchSignal) {
  const headers={...(body?{'Content-Type':'application/json'}:{}),...extraHeaders};
  const method=body?'POST':'GET';
  const payload=body?JSON.stringify(body):undefined;
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  if(matchSignal?.aborted)throw Error('Public statistics paused');
  matchSignal?.addEventListener('abort',cancel,{once:true});
  const timeout=setTimeout(cancel,12000);
  const signal=controller.signal;
  try {
    let response;
    if(typeof fetch==='function'){
      const result=await fetch(url,{method,headers,body:payload,signal,redirect:'error',credentials:'omit'});
      required(result.ok);
      response=result.body;
    }else{
      // Electron 22 embeds Node 16, where fetch is disabled by default.
      response=await new Promise((resolve,reject)=>{
        const request=require('node:https').request(url,{method,headers,signal},reply=>{
          if(reply.statusCode>=200&&reply.statusCode<300)resolve(reply);
          else{reply.resume();reject(Error('Public statistics request failed'));}
        });
        request.once('error',reject);
        request.end(payload);
      });
    }
    const parts=[];let size=0;
    for await(const chunk of response){size+=chunk.length;required(size<=8*1024*1024);parts.push(chunk);}
    return Buffer.concat(parts).toString('utf8');
  } finally {
    clearTimeout(timeout);
    matchSignal?.removeEventListener('abort',cancel);
  }
}
function createService(read=download,now=Date.now,withInventoryReader=async (use,signal)=>use((url,body,headers)=>read(url,body,headers,signal))) {
  const cache=new Map(),pending=new Map(),attempts=[],lastRegionalSuccess=new Map();
  let lobby=new AbortController();
  function readPublic(url,body,headers){
    if(lobby.signal.aborted)throw Error('Public statistics paused');
    return read(url,body,headers,lobby.signal);
  }
  const json=async(url,body)=>JSON.parse(await readPublic(url,body));
  const route=async path=>readRoute(await readPublic(KS+path));
  const wrap=(data,source,stamp=now())=>({data,source,stamp});
  const api=(path,body)=>json(HUB+path,body);
  let inventoryRoute=null;
  async function loadInventory(q){
    const signal=lobby.signal;
    // A cold inventory lookup also needs the public short ID to locate the
    // site manifest, even when the caller supplied a leaderboard UUID.
    const needsProfile=q.length===6 || !inventoryRoute || inventoryRoute.until<=now();
    const player=needsProfile?await get('player',q):null;
    const id=player?.data?.id||q;
    required(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id));
    if(signal.aborted)throw Error('Public statistics paused');
    return withInventoryReader(async readInventory=>{
      const time=now();
      if(!inventoryRoute||inventoryRoute.until<=time){
        required(player?.data?.shortId);
        const html=await readInventory(KS+'/player/'+encodeURIComponent(player.data.shortId));
        inventoryRoute={url:await inventoryEndpoint(html,readInventory),until:time+30*60*1000};
      }
      const route=inventoryRoute;
      try{
        const payload=await readInventory(route.url,inventoryBody(id),{'x-tsr-serverFn':'true','Accept':'application/json'});
        const {rows,estimatedTotal,priced}=inventoryData(JSON.parse(payload));
        return {...wrap(rows,'KirkaStats'),estimatedTotal,priced};
      }catch(error){
        if(inventoryRoute===route)inventoryRoute=null;
        throw error;
      }
    },signal);
  }
  const regionCache=new Map();
  function regional(region){
    const previous=regionCache.get(region);
    if(previous&&previous.until>now())return previous.request;
    const request=(async()=>{
        const start=performance.now();
        try{
          const result=await json('https://'+region+'.kirka.io/matchmake/');
          const elapsed=Math.round(performance.now()-start), published=rooms(result);
          lastRegionalSuccess.set(region,now());
          return {region,rooms:published,httpMs:elapsed,lastSuccess:now()};
        }catch{return {region,rooms:null,httpMs:null,lastSuccess:lastRegionalSuccess.get(region)??null};}

    })();
    regionCache.set(region,{until:now()+30000,request});
    return request;
  }
  async function load(kind,q) {
    if(kind==='latency'){
      const {httpMs,lastSuccess}=await regional(q);
      return wrap({region:q,httpMs,lastSuccess},'Kirka.io regional HTTPS');
    }
    if(kind==='market'){
      const [p,h]=await Promise.all([json(TRADES+'/priceList.json'),json(TRADES+'/finalUpdatedBaseList.json').catch(()=>[])]);
      return wrap(market(p,h),'KirkaTrades');
    }
    if(kind==='servers'){
      const sampled=json(TRADES+'/playerCount.json').then(data=>list(data).filter(x=>Number.isFinite(Date.parse(x.timestamp))).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))[0]).catch(()=>null);
      const rows=await Promise.all(regions.map(regional));
      const latest=await sampled;
      required(rows.some(r=>r.rooms)||latest);
      return wrap({regions:rows,sample:latest?regions.map(k=>num(latest[k==='oceania'?'oce':k])):null,
        sampledAt:latest?Date.parse(latest.timestamp):null},'Kirka.io · KirkaTrades');
    }
    if(kind==='inventory')return loadInventory(q);
    if(kind==='player' && q.length!==6){
      // Leaderboards and clan rosters supply UUIDs instead of short IDs.
      // Use the same public profile page as the search box and check identity.
      try{
        const {data,stamp}=await route('/player/'+encodeURIComponent(q));
        required(data?.id===q);
        return wrap(profile(data),'KirkaStats',stamp);
      }catch{
        const data=await api('/user/getProfile',{id:q,isShortId:false});
        required(data?.id===q);
        return wrap(profile(data),'KirkaHub');
      }
    }
    if(ranked.has(kind)){
      const r=await api('/leaderboard/'+kind);
      return wrap(list(r.results).map((p,i)=>({position:i+1,...fields(p,'name shortId userId scores klo'),...fields(p.user||p,'name shortId'),rating:metric(p.rankedRating,p.rating,p.klo,p.score,p.scores)})),'KirkaHub');
    }
    const path=kind==='clan'?'/clans/'+encodeURIComponent(q):kind==='player'?'/player/'+encodeURIComponent(q):kind==='clans'?'/clans':'/leaderboard';
    const {data,stamp}=await route(path);required(data);
    if(kind==='clan'){
      required(data.name && Array.isArray(data.members));
      return wrap({...fields(data,'name id description currentClanWarPosition allScores monthScores createdAt discordLink'),members:data.members.map(m=>({...fields(m,'role allScores monthScores createdAt lastSeen'),...fields(m.user,'name shortId level')}))},'KirkaStats',stamp);
    }
    if(kind==='player')return wrap(profile(data),'KirkaStats',stamp);
    return wrap({rows:board(data).slice(0,kind==='clans'?39:1000),rewards:data.rewards?Object.fromEntries(Object.entries(data.rewards).slice(0,100).map(([rank,items])=>[rank,list(items).slice(0,30).map(i=>({amount:num(i.amount),type:text(i.type),item:i.item?{name:text(i.item.name)}:null}))])):null,endsAt:num(data.remainingTime)===null?null:stamp+data.remainingTime},'KirkaStats',stamp);
  }
  async function get(kind,arg=''){
    const signal=lobby.signal;
    required(!signal.aborted);
    required(['market','servers','latency','inventory','player','clan','clans','leaderboard',...ranked].includes(kind));
    let q=typeof arg==='string'?arg.trim():'';
    if(kind==='inventory'||kind==='player'){q=q.replace(/^#/,'');required(/^[\w-]{6,64}$/.test(q));if(q.length===6)q=q.toUpperCase();}
    else if(kind==='latency')required(regions.includes(q));
    else if(kind==='clan')required(q.length>0&&q.length<=80&&!/[\u0000-\u001f]/.test(q)&&!['.','..'].includes(q));
    else q='';
    const key=kind+':'+q,old=cache.get(key),time=now();
    if(old&&time<old.next){required(old.value);return old.value;}
    if(pending.has(key))return pending.get(key);
    while(attempts.length && time-attempts[0]>=60000)attempts.shift();
    required(pending.size<6 && attempts.length<48);attempts.push(time);
    const ttl=kind==='inventory'?120000:kind==='market'||ranked.has(kind)?60000:30000;
    const job=load(kind,q).then(value=>{required(!signal.aborted);cache.set(key,{next:now()+ttl,value});return value;}).catch(()=>{
      required(!signal.aborted);
      const value=old?.value?{...old.value,stale:true}:null;
      cache.set(key,{next:now()+10000,value});required(value);return value;
    }).finally(()=>{if(pending.get(key)===job)pending.delete(key);while(cache.size>100)cache.delete(cache.keys().next().value);});
    pending.set(key,job);return job;
  }
  function setMatchBusy(playing){
    if(playing===lobby.signal.aborted)return;
    if(playing){
      lobby.abort();
      pending.clear();
      regionCache.clear();
    }else lobby=new AbortController();
  }
  return {get,setMatchBusy};
}
module.exports={readRoute,createService,market,rooms};
