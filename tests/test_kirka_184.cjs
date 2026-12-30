// Public data only. Synthetic rows exercise each published room-list schema.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {rooms,createService}=require(path.join(process.env.KS_APP_DIR||path.resolve(__dirname,'../electron-app'),'kirka-stats.cjs'));
const current={name:'DM',mnNWWwM:0,WmWMn:25,mwwNnM:'process01',MwmWnwWN:'room-id01',mMwNWW:{wWwWMnmN:'Pool'}};
assert.deepEqual(rooms([{name:'LobbyRoom'},current,
  {name:'TDM',WNMWnwm:3,WnWwwMm:{wWnMNwWm:'Suburban'},WWMNmww:'legacy'},
  {name:'DM',clients:2,metadata:{mapName:'Shipment'},roomId:'public'}]),[
  {mode:'DM',count:0,map:'Pool',id:'room-id01'},
  {mode:'TDM',count:3,map:'Suburban',id:'legacy'},
  {mode:'DM',count:2,map:'Shipment',id:'public'}]);
for(const change of [{MwmWnwWN:''},{mnNWWwM:0.1},{mMwNWW:{}},{mnNWWwM:-1}])
 assert.throws(()=>rooms([{...current,...change}]));
const id='11111111-2222-3333-4444-555555555555';
const profile=(uuid,stats)=>',u:100,s:"success",l:$R[1]={initial:{name:"Test",shortId:"ABC123",id:"'+uuid+'",'+stats+'}}';
(async()=>{
 const service=createService(async url=>{
   if(url.includes('/leaderboard/'))return JSON.stringify({results:[
     {rating:0,klo:300},{rankedRating:'1250',rating:1010,klo:991},{klo:200},{score:350},{rating:'bad'}]});
   if(url.endsWith('/player/ABC123'))return profile(id,'stats:{kills:6,deaths:3}');
   assert(url.endsWith('/player/'+id));
   return profile(id,'stats:{kills:6,deaths:3,kdr:0},rankedRating:"42"');
 });
 const player=await service.get('player',id);
 assert.equal(player.data.kdr,0);assert.equal(player.data.rankedRating,42);
 assert.equal(player.source,'KirkaStats');
 assert.equal((await service.get('player','ABC123')).data.kdr,null);
 assert.deepEqual((await service.get('ranked1V1')).data.map(p=>p.rating),[0,1250,200,350,null]);
 const fallback=createService(async url=>url.endsWith('getProfile')?
   JSON.stringify({name:'Test',shortId:'ABC123',id,kdr:'1.2'}):profile('wrong','stats:{}'));
 const alt=await fallback.get('player',id);
 assert.equal(alt.source,'KirkaHub');assert.equal(alt.data.kdr,1.2);
 await assert.rejects(createService(async()=>profile('wrong','stats:{}')).get('player',id));
 console.log('PASS public room schemas, profile identity, KDR, ranked ratings');
})().catch(err=>{console.error(err);process.exitCode=1;});
