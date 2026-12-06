'use strict';
const assert=require('node:assert/strict');
const createPrefetch=require('../electron-app/update-prefetch.cjs');
const delay=()=>new Promise(resolve=>setTimeout(resolve,12));
(async()=>{
  const runs=[];
  let ready=0;
  const prefetch=createPrefetch((channel,finished,isCurrent)=>{
    const run={channel,finished,isCurrent,cancelled:0};
    runs.push(run);
    return ()=>{run.cancelled++;};
  },1);
  prefetch.setBlocked(true);
  prefetch.queue('beta',()=>ready++);
  await delay();assert.equal(runs.length,0);
  prefetch.setBlocked(false);
  await delay();assert.equal(runs.length,1);
  prefetch.setBlocked(true);prefetch.setBlocked(false);
  await delay();assert.equal(runs[0].cancelled,1);assert.equal(runs[0].isCurrent(),false);assert.equal(runs.length,1);
  runs[0].finished(false);
  await delay();assert.equal(runs.length,2);
  assert.equal(runs[1].isCurrent(),true);
  runs[1].finished(true);
  assert.equal(runs[1].isCurrent(),false);
  assert.equal(ready,1);
  prefetch.queue('alpha',()=>ready++);prefetch.clear();
  await delay();assert.equal(runs.length,2);
  console.log('PASS automatic download deferral, cancellation, re-entry and preference changes');
})().catch(error=>{console.error(error);process.exitCode=1;});
