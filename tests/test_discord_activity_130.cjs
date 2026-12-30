'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { test } = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');

const app = process.env.KS_DISCORD_TEST_APP_PATH || path.join(__dirname, '../electron-app');
const { createPresence, ownershipPipe } = require(path.join(app, 'discord-presence.cjs'));
const config = require(path.join(app, 'discord-application.json'));
const startedAt = Math.floor(performance.timeOrigin);

function packet(opcode, data) {
  const body = Buffer.from(typeof data === 'string' ? data : JSON.stringify(data));
  const frame = Buffer.alloc(8 + body.length);
  frame.writeUInt32LE(opcode, 0);
  frame.writeUInt32LE(body.length, 4);
  body.copy(frame, 8);
  return frame;
}

async function until(description, condition) {
  const end = performance.now() + 7000;
  while (performance.now() < end) {
    if (condition()) return;
    await delay(15);
  }
  assert.fail(description);
}

async function fixture(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ks-rpc-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const endpoint = suffix => process.platform === 'win32'
    ? '\\\\.\\pipe\\' + path.basename(directory) + '-' + suffix
    : path.join(directory, suffix);
  const pipePath = index => endpoint('discord-ipc-' + index);
  const ownerPath = process.platform === 'win32' ? ownershipPipe(directory) : endpoint('owner');
  const rpc = (pid) => {
    const client = createPresence({ config, pipePath, ownerPath, retryMs: 120, pid });
    t.after(() => client.stop());
    return client;
  };
  return { pipePath, rpc };
}

async function discord(pipePath, response) {
  const sockets = new Set();
  const handshakes = [];
  const activities = [];
  const pongs = [];
  const server = net.createServer(socket => {
    sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.once('close', () => sockets.delete(socket));
    let pending = Buffer.alloc(0);
    socket.on('data', chunk => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= 8) {
        const length = pending.readUInt32LE(4);
        if (pending.length < length + 8) return;
        const opcode = pending.readUInt32LE(0);
        const data = pending.subarray(8, length + 8).toString('utf8');
        pending = pending.subarray(length + 8);
        if (opcode === 0) {
          handshakes.push(JSON.parse(data));
          const ready = packet(1, { cmd: 'DISPATCH', evt: 'READY' });
          socket.write(ready.subarray(0, 3));
          socket.write(ready.subarray(3));
        } else if (opcode === 1) {
          const message = JSON.parse(data);
          activities.push(message);
          socket.write(packet(1, { cmd: message.cmd, nonce: message.nonce, data:response }));
        } else if (opcode === 4) {
          pongs.push(data);
        }
      }
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(pipePath, resolve);
  });
  let closing;
  return { handshakes, activities, pongs,
    ping: () => { for (const socket of sockets) socket.write(packet(3, 'ping')); },
    close: () => closing ||= new Promise(resolve => {
      for (const socket of sockets) socket.destroy();
      server.close(resolve);
    })
  };
}

function checkActivity(peer, pid) {
  assert.deepEqual(peer.handshakes[0], { v: 1, client_id: '1577825706698612876' });
  assert.equal(peer.activities[0].cmd, 'SET_ACTIVITY');
  assert.deepEqual(peer.activities[0].args, {
    pid, activity: {
      type: 0,
      name: 'KS Client',
      details: 'Playing Kirka.io',
      timestamps: { start: startedAt },
      assets: { large_image: config.largeImage },
      buttons: [
        { label: 'Discord', url: 'https://discord.gg/cxP386yGjk' },
        { label: 'Download', url: 'https://github.com/epicjatekosok/KS-Client-Updates/releases/latest' }
      ]
    }
  });
  assert.equal(new URL(config.largeImage).protocol, 'https:');
  assert.match(new URL(config.largeImage).pathname, /\/electron-app\/assets\/ks-logo\.png$/);
}

for(const expected of ['confirmed','partial']){
  test('Discord link acknowledgement is '+expected,async t=>{
    const {pipePath,rpc}=await fixture(t);
    const urls=config.buttons.map(b=>b.url);
    if(expected==='partial')urls.pop();
    const peer=await discord(pipePath(0),{buttons:config.buttons.map(b=>b.label),metadata:{button_urls:urls}});
    t.after(()=>peer.close());
    const client=rpc(40);
    client.start();
    await until('missing '+expected+' status',()=>client.getStatus()===expected);
    checkActivity(peer,40);
  });
}

test('launch after Discord, share once, clear with Off, and reuse the start time on On', async t => {
  const { pipePath, rpc } = await fixture(t);
  const peer = await discord(pipePath(1));
  t.after(() => peer.close());
  const client = rpc(41);
  client.start();
  await until('Discord did not acknowledge the initial activity', () => client.getStatus() === 'active');
  checkActivity(peer, 41);
  peer.ping();
  await until('The IPC connection did not answer PING', () => peer.pongs.length === 1);
  assert.deepEqual(peer.pongs, ['ping']);
  await delay(450);
  assert.equal(peer.activities.length, 1, 'There must be no periodic SET_ACTIVITY calls');

  await client.stop();
  assert.equal(client.getStatus(), 'off');
  assert.deepEqual(peer.activities[1].args, { pid: 41, activity: null });
  await delay(180);
  assert.equal(peer.handshakes.length, 1, 'Off must cancel reconnects');

  client.start();
  await until('Presence did not resume after On', () => client.getStatus() === 'active');
  assert.deepEqual(peer.activities[2].args, peer.activities[0].args);
  await client.stop();
  assert.deepEqual(peer.activities[3].args, { pid: 41, activity: null });
});

test('launch before Discord, restore after a Discord restart and keep the original start time', async t => {
  const { pipePath, rpc } = await fixture(t);
  const client = rpc(42);
  client.start();
  await delay(180);
  assert.equal(client.getStatus(), 'waiting');
  const first = await discord(pipePath(0));
  t.after(() => first.close());
  await until('Discord started later but presence did not connect', () => client.getStatus() === 'active');
  checkActivity(first, 42);

  await first.close();
  await until('Discord disconnect was not observed', () => client.getStatus() === 'waiting');
  const second = await discord(pipePath(0));
  t.after(() => second.close());
  await until('Discord restarted but presence did not reconnect', () => client.getStatus() === 'active');
  assert.deepEqual(second.activities[0].args, first.activities[0].args);
  await client.stop();
  assert.deepEqual(second.activities[1].args, { pid: 42, activity: null });
});

test('a second client waits for the profile owner to clear its activity', async t => {
  const { pipePath, rpc } = await fixture(t);
  const peer = await discord(pipePath(0));
  t.after(() => peer.close());
  const lead = rpc(43);
  const standby = rpc(44);
  lead.start();
  await until('The first client did not connect', () => lead.getStatus() === 'active');
  standby.start();
  await until('The second client did not wait for ownership', () => standby.getStatus() === 'another-instance');
  assert.equal(peer.activities.length, 1);
  await lead.stop();
  await until('The second client did not take over', () => standby.getStatus() === 'active');
  assert.deepEqual(peer.activities.map(x => [x.args.pid, !!x.args.activity]), [[43, true], [43, false], [44, true]]);
  await standby.stop();
});
