'use strict';

// This event is emitted at Viz's Skia output swap, upstream of Windows scanout.
// Keep a single trace thread, so a second output never inflates the reported rate.
const swapEvents = ['SkiaRenderer::SwapBuffers', 'SoftwareRenderer::SwapBuffers', 'SkiaOutputSurfaceImplOnGpu::SwapBuffers'];
function summarize(events) {
  const source = swapEvents.find(name => events.some(event => event.name === name));
  const byThread = new Map();
  for (const event of events) {
    if (event.name !== source || !['X','B'].includes(event.ph) || !Number.isFinite(event.ts)) continue;
    const key = event.pid + '/' + event.tid;
    if (!byThread.has(key)) byThread.set(key, []);
    byThread.get(key).push(event.ts);
  }
  if (byThread.size !== 1) return null;
  const times = [...byThread.values()][0].sort((a,b)=>a-b);
  if (times.length < 3 || times.at(-1) <= times[0]) return null;
  const gaps = times.slice(1).map((t,i)=>(t-times[i])/1000).sort((a,b)=>a-b);
  return {fps:1e6*gaps.length/(times.at(-1)-times[0]),samples:gaps.length,
    p95Ms:gaps[Math.ceil(.95*gaps.length)-1]};
}

// Request structured events from the window's local DevTools session. The
// standard Electron contentTracing file in this version contains Perfetto bytes.
async function capture(contents, durationMs, inspect) {
  const transport = contents.debugger;
  if (transport.isAttached() || contents.isDevToolsOpened()) return null;
  const swaps = [];
  const counts = new Map();
  let total = 0;
  let invalid = false, detached = false, finish;
  const complete = new Promise(resolve => { finish = resolve; });
  function message(_, method, data) {
    if (method === 'Tracing.tracingComplete') { invalid ||= data.dataLossOccurred===true; finish(); }
    else if (method === 'Tracing.bufferUsage' && data.percentFull>=.99) invalid=true;
    else if (method === 'Tracing.dataCollected') {
      for (const event of data.value) {
        if (inspect) {
          total++;
          if (/swap|present|Graphics.Pipeline|DrawFrame|SubmitCompositorFrame/i.test(event.name)) {
            const key = event.name + '/' + event.ph;
            counts.set(key,(counts.get(key)||0)+1);
          }
        }
        if (!swapEvents.includes(event.name)) continue;
        if (swaps.length>=20000) { invalid=true; break; }
        swaps.push({name:event.name,ts:event.ts,ph:event.ph,pid:event.pid,tid:event.tid});
      }
    }
  }
  function lost(){ detached=true; invalid=true; finish(); }
  transport.attach('1.3');
  transport.on('message',message);
  transport.once('detach',lost);
  let timeout;
  try {
    await transport.sendCommand('Tracing.start',{categories:'-*,viz,benchmark',
      transferMode:'ReportEvents',bufferUsageReportingInterval:500});
    await new Promise(resolve=>setTimeout(resolve,durationMs));
    if(detached)return null;
    await transport.sendCommand('Tracing.end');
    await Promise.race([complete,new Promise(resolve=>{
      timeout=setTimeout(()=>{invalid=true;resolve();},8000);
    })]);
    if (inspect) inspect({total,invalid,events:Object.fromEntries(counts)});
    return invalid ? null : summarize(swaps);
  } finally {
    clearTimeout(timeout);
    transport.off('message',message);transport.off('detach',lost);
    if(!detached && transport.isAttached())transport.detach();
  }
}
module.exports = {capture,summarize};
