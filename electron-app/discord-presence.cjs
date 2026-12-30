'use strict';

const net = require('node:net');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');

const MAX_FRAME = 65536;
const RETRY_MS = 15000;
const pipeName = index => process.platform!=='win32'
  ? require('node:path').join(process.env.XDG_RUNTIME_DIR || require('node:os').tmpdir(),'discord-ipc-'+index)
  : '\\\\.\\pipe\\discord-ipc-' + index;

function ownershipPipe(profile) {
  const identity = createHash('sha256').update(profile.toLowerCase()).digest('hex').slice(0, 24);
  return '\\\\.\\pipe\\ks-client-presence-' + identity;
}

function encode(opcode, payload) {
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(JSON.stringify(payload));
  const frame = Buffer.allocUnsafe(8 + body.length);
  frame.writeUInt32LE(opcode, 0);
  frame.writeUInt32LE(body.length, 4);
  body.copy(frame, 8);
  return frame;
}

function createPresence({ config, ownerPath, pipePath = pipeName, report = () => {},
  retryMs = RETRY_MS, startedAt = Math.floor(performance.timeOrigin), pid = process.pid }) {
  const { applicationId, name, largeImage, buttons } = config;
  const activity = {
    type: 0,
    name,
    details: 'Playing Kirka.io',
    timestamps: { start: startedAt },
    assets: { large_image: largeImage },
    buttons
  };
  let session = null;
  let shutdown = null;
  let status = 'off';

  function update(next) {
    if (status === next) return;
    status = next;
    report(next);
  }

  function retry(current, action) {
    current.timer = setTimeout(() => {
      current.timer = null;
      if (session === current) action();
    }, retryMs);
    current.timer.unref();
  }

  function acquire(current) {
    if (!ownerPath) {
      attempt(current, 0);
      return;
    }
    // A profile may have both a portable and an installed instance running.
    // The local pipe grants one of them presence without blocking the other UI.
    const owner = net.createServer({ pauseOnConnect: true }, client => client.destroy());
    current.owner = owner;
    owner.once('error', () => {
      if (session !== current) return;
      current.owner = null;
      update('another-instance');
      retry(current, () => acquire(current));
    });
    owner.once('listening', () => {
      if (session !== current) return;
      update('waiting');
      attempt(current, 0);
    });
    owner.listen(ownerPath).unref();
  }

  function attempt(current, index) {
    if (index === 10) {
      update('waiting');
      retry(current, () => attempt(current, 0));
      return;
    }
    const address=pipePath(index);
    if(process.platform!=='win32'&&pipePath===pipeName){
      // Do not hand Discord activity to another user's socket in a shared /tmp.
      try{
        const endpoint=require('node:fs').lstatSync(address);
        if(!endpoint.isSocket()||endpoint.uid!==process.getuid())return attempt(current,index+1);
      }catch{return attempt(current,index+1);}
    }
    const pipe = net.createConnection(address);
    const setNonce = 'ks-set-' + pid;
    const clearNonce = 'ks-clear-' + pid;
    let pending = Buffer.alloc(0);
    let registered = false;
    let rejected = false;
    let clearTimer = null;
    const link = { pipe, clear };
    current.link = link;

    function clear() {
      if (!registered || pipe.destroyed || !pipe.writable) {
        pipe.destroy();
        return;
      }
      pipe.write(encode(1, { cmd: 'SET_ACTIVITY', nonce: clearNonce, args: { pid, activity: null } }));
      // Let Discord acknowledge the clear before disconnecting. A crashed
      // desktop app must not hold up an off toggle or a normal client exit.
      clearTimer = setTimeout(() => pipe.destroy(), 500);
    }

    pipe.setTimeout(5000, () => pipe.destroy());
    pipe.once('connect', () => {
      if (session === current) pipe.write(encode(0, { v: 1, client_id: applicationId }));
    });
    pipe.on('data', chunk => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= 8) {
        const opcode = pending.readUInt32LE(0);
        const length = pending.readUInt32LE(4);
        if (length > MAX_FRAME) {
          pipe.destroy();
          return;
        }
        if (pending.length < length + 8) return;
        const data = pending.subarray(8, length + 8);
        pending = pending.subarray(length + 8);
        if (opcode === 2) {
          pipe.destroy();
          return;
        }
        if (opcode === 3) {
          pipe.write(encode(4, data));
          continue;
        }
        if (opcode !== 1) continue;

        let msg;
        try {
          msg = JSON.parse(data);
        } catch {
          pipe.destroy();
          return;
        }
        if (session !== current) {
          if (msg?.nonce === clearNonce && msg?.cmd === 'SET_ACTIVITY') pipe.end();
          continue;
        }
        if (msg?.evt === 'ERROR') {
          rejected = true;
          update('rejected');
          pipe.destroy();
          return;
        }
        if (!registered && msg?.evt === 'READY') {
          registered = true;
          pipe.write(encode(1, { cmd: 'SET_ACTIVITY', nonce: setNonce, args: { pid, activity } }));
        } else if (registered && msg?.cmd === 'SET_ACTIVITY' && msg.nonce === setNonce) {
          pipe.setTimeout(0);
          // Discord desktop echoes the labels and URLs in separate arrays.
          // Older clients may only acknowledge the activity itself.
          const labels=msg.data?.buttons,urls=msg.data?.metadata?.button_urls;
          if(Array.isArray(labels)&&Array.isArray(urls)){
            update(buttons.every((b,i)=>labels[i]===b.label&&urls[i]===b.url)?'confirmed':'partial');
          }else update('active');
        }
      }
    });
    pipe.on('error', () => pipe.destroy());
    pipe.once('close', () => {
      clearTimeout(clearTimer);
      if (session !== current) return;
      current.link = null;
      if (registered || rejected) {
        if (!rejected) update('waiting');
        retry(current, () => attempt(current, 0));
      } else {
        attempt(current, index + 1);
      }
    });
  }

  function start() {
    if (session) return;
    if (typeof applicationId !== 'string' || !/^[1-9]\d{16,19}$/.test(applicationId)) {
      update('missing-id');
      return;
    }
    const current = { link: null, owner: null, timer: null };
    session = current;
    update('waiting');
    if (!shutdown) acquire(current);
    else void shutdown.then(() => {
      if (session === current) acquire(current);
    });
  }

  function stop() {
    const current = session;
    session = null;
    update('off');
    if (!current) return shutdown;

    clearTimeout(current.timer);
    if (!current.link && !current.owner) return shutdown;
    shutdown = new Promise(resolve => {
      const releaseOwner = () => {
        if (current.owner) current.owner.close(() => resolve());
        else resolve();
      };
      if (!current.link) releaseOwner();
      else {
        current.link.pipe.once('close', releaseOwner);
        current.link.clear();
      }
    }).finally(() => { shutdown = null; });
    return shutdown;
  }

  return { start, stop, getStatus: () => status };
}

module.exports = { createPresence, ownershipPipe };
