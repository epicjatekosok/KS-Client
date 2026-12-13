'use strict';

const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { performance } = require('node:perf_hooks');
const now = () => performance.timeOrigin + performance.now();

if (!isMainThread && workerData === 'ks-frame-clock') {
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  parentPort.postMessage('ready');
  parentPort.on('message', deadline => {
    // Windows rounds short kernel waits. Sleep for the whole milliseconds and
    // finish the fractional part on this worker, away from the Electron UI.
    const coarse = Math.floor(deadline - now() - 0.4);
    if (coarse >= 1) Atomics.wait(sleeper, 0, 0, coarse);
    while (now() < deadline) {}
    parentPort.postMessage(true);
  });
}

module.exports = function installFrameWait(ipcMain, getWindow, enabled) {
  let worker = null;
  let ready = false;
  let pending = null;
  function allowed(event) {
    const win = getWindow();
    return enabled() && win && !win.isDestroyed() && win.webContents === event.sender &&
      event.senderFrame && event.senderFrame === event.sender.mainFrame &&
      /^https:\/\/(?:www\.)?kirka\.io(?:\/|$)/.test(event.senderFrame.url) &&
      win.isFocused() && !win.isMinimized();
  }
  function finish(ok) {
    const reply = pending;
    pending = null;
    reply?.(ok);
  }
  function wait(event, ms, reply) {
    if (!Number.isFinite(ms) || ms < 0 || ms > 32 || !allowed(event)) {
      reply(false);
      return;
    }
    if (pending) { reply(null); return; }
    const deadline = now() + ms;
    if (!worker) {
      try {
        const active = new Worker(__filename, {workerData:'ks-frame-clock'});
        worker = active;
        active.on('message', message => {
          if (worker !== active) return;
          if (message === 'ready') ready = true;
          else finish(true);
        });
        const stopped = () => {
          if (worker === active) { worker = null; ready = false; finish(false); }
        };
        active.on('exit', stopped);
        active.on('error', stopped);
        active.unref();
      } catch { reply(false); return; }
    }
    // Never hold a frame while Node starts a thread.
    if (!ready) { reply(null); return; }
    pending = reply;
    try { worker.postMessage(deadline); } catch { finish(false); }
  }
  ipcMain.handle('ks:frame-wake', (event, ms) => new Promise(resolve => wait(event, ms, resolve)));
  ipcMain.on('ks:frame-deadline', (event, ms, sentAt) => {
    if (!Number.isFinite(ms) || ms < 0 || ms > 8 || !allowed(event)) {
      event.returnValue = false;
      return;
    }
    // The renderer's deadline starts before IPC. A busy main process may
    // have used up the entire budget by the time the request arrives.
    if (Number.isFinite(sentAt)) ms -= Math.max(0, now() - sentAt);
    if (ms <= 0) { event.returnValue = true; return; }
    wait(event, ms, ok => { event.returnValue = ok !== false; });
  });
  // Previous pacing implementations use an integer millisecond clock.
  ipcMain.on('ks:frame-wait', (event, ms) => {
    if (!Number.isInteger(ms) || ms < 1 || ms > 8 || !allowed(event)) {
      event.returnValue = false;
      return;
    }
    setTimeout(() => { event.returnValue = true; }, ms);
  });
};
