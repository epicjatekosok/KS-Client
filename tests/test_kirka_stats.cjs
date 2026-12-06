'use strict';
const assert=require('node:assert/strict');
const {readRoute,createService,market,rooms}=require('../electron-app/kirka-stats.cjs');
const html=',u:100,s:"success",l:$R[1]={initial:$R[2]={results:$R[3]=[$R[4]={name:"A\\x3CB",scores:3},$R[4]],remainingTime:10}}';
assert.equal(readRoute(html).data.results[1].name,'A<B');
assert.throws(()=>readRoute(html.replace('$R[4]={','evil({')));
const prices=market([{itemName:'Ice',type:'AR-9',average:16},{itemName:'Ice',type:'LAR',average:20}],[{itemName:'Ice',type:'AR-9',history:[10,0,15]}]);
assert.equal(prices[0].trend,50);
assert.equal(rooms([{name:'LobbyRoom'},{name:'DM',clients:0,metadata:{},roomId:'R1'}])[0].count,0);
assert.throws(()=>rooms([{name:'DM'}]));
(async()=>{
 let time=0,calls=0;
 const s=createService(async()=>{if(++calls>1)throw Error();return html;},()=>time);
 const [a,b]=await Promise.all([s.get('clans'),s.get('clans')]);assert.equal(calls,1);assert.deepEqual(a,b);
 time=31000;assert.equal((await s.get('clans')).stale,true);assert.equal(calls,2);
 await assert.rejects(s.get('clan','..'));await assert.rejects(s.get('invalid'));await assert.rejects(s.get('player','../abc'));
 const sourceHash='a'.repeat(64),playerId='11111111-2222-3333-4444-555555555555';
 const logo='<script src="/assets/player._id-abc123.js"></script>';
 const profile=logo+',u:100,s:"success",l:$R[1]={initial:{name:"Test",shortId:"ABC123",id:"'+playerId+'"}}';
 const browserAssets={
   '/player/ABC123':profile,
   '/assets/player._id-abc123.js':'import{r as l}from"./kirka.functions-c4.js";let a=b(l),c=d({queryKey:[`inv`,id]});',
   '/assets/kirka.functions-c4.js':'var a=x().handler(y(`'+sourceHash+'`));export{a as r};'
 };
 const inventoryService=createService(async (url,body,headers)=>{
   const path=new URL(url).pathname;
   if(Object.hasOwn(browserAssets,path))return browserAssets[path];
   assert.equal(path,'/_serverFn/'+sourceHash);
   assert.equal(body.t.p.v[0].p.v[0].s,playerId);
   assert.equal(headers['x-tsr-serverFn'],'true');
   const data={items:[{name:'Ice',type:'WEAPON_SKIN',weapon:'AR9',rarity:'LEGENDARY',amount:3,price:16,value:48},
     {name:'Fire',type:'BODY_SKIN',amount:1,price:0,value:0,selected:true}],total:48,priced:1};
   return JSON.stringify({t:10,p:{k:['result'],v:[{t:1,s:JSON.stringify(JSON.stringify(data)).slice(1,-1)}]}});
 });
 const inv=await inventoryService.get('inventory','ABC123');
 assert.equal(inv.source,'KirkaStats');assert.equal(inv.estimatedTotal,48);assert.equal(inv.priced,1);
 assert.deepEqual(inv.data.map(({name,type,average,value})=>[name,type,average,value]),[['Ice','AR9',16,48],['Fire','Character',null,null]]);
 const pop=createService(async url=>{if(url.includes('playerCount'))return '[{"timestamp":"2026-11-21T12:00:00Z","eu":23}]';
   if(url.includes('//eu.'))return '[{"name":"DM","clients":4,"metadata":{},"roomId":"room"}]';throw Error();});
 const {data}=await pop.get('servers');assert.equal(data.regions[0].rooms[0].count,4);assert.equal(data.regions[1].rooms,null);assert.deepEqual(data.sample,[23,null,null,null,null,null]);
 console.log('PASS public route reader, independent market variants, room counts, cache, stale fallback and query boundaries');
})().catch(e=>{console.error(e);process.exitCode=1;});
