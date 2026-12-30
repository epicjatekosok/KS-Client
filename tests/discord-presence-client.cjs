'use strict';

// Windows integration test. Start the real packaged app and sandboxed preload
// with a disposable profile and a deterministic local Discord IPC peer.
const { app, BrowserWindow, dialog, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ks-discord-client-'));
process.env.LOCALAPPDATA = root;
const profile = path.join(root, 'KSClient');
const preferences = path.join(profile, 'discord-presence.json');
fs.mkdirSync(profile);
fs.writeFileSync(path.join(profile, 'browser-settings.json'), JSON.stringify({ fullscreenOnStartup: false }));
fs.writeFileSync(path.join(profile, 'updater-preferences.json'), JSON.stringify({ automatic: false, autoDownload: false }));
const config = require('../electron-app/discord-application.json');

function report(message) {
  fs.writeFileSync(process.env.KS_RESOLUTION_RESULT, message);
}
function fail(error) {
  report(String(error.stack || error));
  app.exit(1);
}
const watchdog = setTimeout(() => fail(Error('The Discord integration test timed out')), 50000);
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);
let confirmed = 0;
dialog.showMessageBox = async (_window, options) => {
  assert.equal(options.message, 'Turn on Discord Rich Presence?');
  confirmed++;
  return { response: 1 };
};

const activities = [];
const peer = net.createServer(socket => {
  socket.on('error', () => socket.destroy());
  let pending = Buffer.alloc(0);
  function reply(message) {
    const body = Buffer.from(JSON.stringify(message));
    const head = Buffer.alloc(8);
    head.writeUInt32LE(1, 0);
    head.writeUInt32LE(body.length, 4);
    socket.write(Buffer.concat([head, body]));
  }
  socket.on('data', chunk => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 8) {
      const length = pending.readUInt32LE(4);
      if (pending.length < length + 8) return;
      const opcode = pending.readUInt32LE(0);
      const message = JSON.parse(pending.subarray(8, length + 8));
      pending = pending.subarray(length + 8);
      if (opcode === 0) {
        assert.deepEqual(message, { v: 1, client_id: config.applicationId });
        reply({ cmd: 'DISPATCH', evt: 'READY' });
      } else {
        assert.equal(message.cmd, 'SET_ACTIVITY');
        assert.equal(message.args.pid, process.pid);
        activities.push(message.args.activity);
        reply({ cmd: 'SET_ACTIVITY', nonce: message.nonce });
      }
    }
  });
});
async function waitFor(message, condition) {
  const end = performance.now() + 10000;
  while (performance.now() < end) {
    const result = await condition();
    if (result) return result;
    await delay(50);
  }
  assert.fail(message);
}

let closing = false;
app.on('will-quit', () => {
  if (!closing || activities.length !== 6 || activities[5] !== null) return;
  closing = false;
  clearTimeout(watchdog);
  report('PASS: packaged Electron published on launch, kept the timer across reload, saved Off and On, honored a shared preference change, and cleared on window close.');
  peer.close();
});

const peerReady = new Promise((resolve, reject) => {
  peer.once('error', reject);
  peer.listen('\\\\.\\pipe\\discord-ipc-0', resolve);
});
app.whenReady().then(() => {
  session.defaultSession.protocol.handle('https', request => {
    if (request.url !== 'https://kirka.io/') return new Response('Unexpected fixture navigation', { status: 404 });
    return new Response('<!doctype html><meta charset="utf-8"><script>if(!localStorage.getItem("token")){localStorage.setItem("token","fixture-login-state");location.reload();}</script><div id="app"><div class="interface"></div></div>',
      { headers: { 'Content-Type': 'text/html' } });
  });
});
require('../electron-app/main.cjs');

async function run() {
  await peerReady;
  const game = await waitFor('KS Client game window did not open', () =>
    BrowserWindow.getAllWindows().find(win => win.webContents.getURL() === 'https://kirka.io/'));
  const contents = game.webContents;
  const waitForOverlay = () => waitFor('KS Client overlay did not load', async () => {
    try { return await contents.executeJavaScript('!!window.__KS_CLIENT__'); }
    catch { return false; }
  });
  await waitForOverlay();
  await waitFor('Default-on presence did not publish', () => activities.length === 1);
  assert.deepEqual(activities[0], {
    type: 0, name: 'KS Client', details: 'Playing Kirka.io', timestamps: { start: Math.floor(performance.timeOrigin) },
    assets: { large_image: config.largeImage },
    buttons: config.buttons
  });

  await Promise.all([new Promise(resolve => contents.once('did-finish-load', resolve)), contents.reload()]);
  await waitForOverlay();
  assert.equal(activities.length, 1, 'Reload must not re-publish or reset presence');

  const send = enabled => contents.executeJavaScript('window.__KS_NATIVE__.post({type:"discord-activity-save",enabled:' + enabled + '})');
  await send(false);
  await waitFor('Switching sharing off did not clear activity', () => activities.length === 2);
  assert.equal(activities[1], null);
  assert.deepEqual(JSON.parse(fs.readFileSync(preferences, 'utf8')), { enabled: false });
  await send(true);
  await waitFor('Switching sharing on did not restore activity', () => activities.length === 3);
  assert.equal(confirmed, 1);
  assert.deepEqual(activities[2], activities[0]);
  assert.deepEqual(JSON.parse(fs.readFileSync(preferences, 'utf8')), { enabled: true });

  // Mirror the atomic settings update made by a second running instance.
  fs.writeFileSync(preferences + '.fixture', '{"enabled":false}');
  fs.renameSync(preferences + '.fixture', preferences);
  await waitFor('An Off change from another window did not clear activity', () => activities.length === 4);
  assert.equal(activities[3], null);
  await send(true);
  await waitFor('Turning presence on after a shared Off did not restore it', () => activities.length === 5);
  assert.deepEqual(activities[4], activities[0]);

  closing = true;
  game.close();
}

void run().catch(fail);
