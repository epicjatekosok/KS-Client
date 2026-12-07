'use strict';

// Exercise the real Electron window and splash on a disposable profile.
const {app, BrowserWindow, screen, session} = require('electron');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {once} = require('node:events');

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ks-fullscreen-'));
process.env.LOCALAPPDATA = data;
const config = path.join(data, 'KSClient');
fs.mkdirSync(config);
fs.writeFileSync(path.join(config, 'updater-preferences.json'), JSON.stringify({automatic:false}));

function report(message) {
  console.log(message);
  if (process.env.KS_RESOLUTION_RESULT) fs.writeFileSync(process.env.KS_RESOLUTION_RESULT, message);
}
function fail(error) {
  report(String(error.stack || error));
  app.exit(1);
}
const watchdog = setTimeout(() => fail(Error('No initial fullscreen transition')), 45000);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let initialShow;
app.whenReady().then(() => {
  session.defaultSession.protocol.handle('https', () => new Response(
    '<!doctype html><meta charset="utf-8"><main>KS fullscreen startup fixture</main>',
    {headers:{'Content-Type':'text/html'}}));
}).catch(fail);

function fullscreenBounds(win) {
  assert(win.isFullScreen(), 'Expected native fullscreen');
  const bounds = win.getBounds();
  const display = screen.getDisplayMatching(bounds).bounds;
  for (const key of ['x','y','width','height']) {
    assert(Math.abs(bounds[key]-display[key])<=1, `Fullscreen ${key}: ${bounds[key]} expected ${display[key]}`);
  }
}

app.on('browser-window-created', (_, win) => {
  const gameWindow = win.getTitle().endsWith(' — Electron');
  if (!gameWindow) return;
  win.once('show', () => {
    initialShow = {
      fullscreen:win.isFullScreen(),
      splashVisible:BrowserWindow.getAllWindows().some(other => other!==win && other.isVisible()),
    };
  });
  win.once('enter-full-screen', async () => {
    try {
      assert.deepEqual(initialShow, {fullscreen:false, splashVisible:false});
      await delay(500);
      fullscreenBounds(win);
      const handle = win.getNativeWindowHandle().readBigUInt64LE().toString();
      const taskbar = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File',
        path.join(__dirname, 'check-fullscreen-taskbar.ps1'), handle], {encoding:'utf8',timeout:20000,windowsHide:true}).trim();
      win.focus();
      const leave = once(win, 'leave-full-screen');
      win.webContents.sendInputEvent({type:'keyDown',keyCode:'F11'});
      win.webContents.sendInputEvent({type:'keyUp',keyCode:'F11'});
      await leave;
      assert(!win.isFullScreen(), 'F11 should exit fullscreen');
      const reenter = once(win, 'enter-full-screen');
      win.webContents.sendInputEvent({type:'keyDown',keyCode:'F11'});
      win.webContents.sendInputEvent({type:'keyUp',keyCode:'F11'});
      await reenter;
      await delay(150);
      fullscreenBounds(win);
      clearTimeout(watchdog);
      report('PASS first fullscreen starts after splash closes and covers the display; F11 round trip works. '+taskbar);
      app.exit(0);
    } catch (error) { fail(error); }
  });
});
require('../electron-app/main.cjs');
