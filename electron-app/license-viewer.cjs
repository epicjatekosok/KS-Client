'use strict';
// See LICENSE and LICENSE.MIT for the respective terms.
const { BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const metadata = require('./licensing.json');

let viewer;
let opening;

const escapeHTML = value => String(value).replace(/[&<>]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;'
})[character]);

async function loadDocuments() {
  const installed = path.resolve(__dirname, '../../../..');
  const source = path.resolve(__dirname, '..');
  const legacy = path.resolve(__dirname, '../..');
  const root = process.platform!=='win32' && path.basename(__dirname)==='app' ? path.join(__dirname,'legal') :
    path.basename(__dirname) === 'electron-app' ? source :
    await fs.access(path.join(legacy, 'LICENSE.MIT')).then(() => legacy, () => installed);
  const names = ['LICENSE', 'LICENSE.MIT', 'THIRD_PARTY_NOTICES.md'];
  return Promise.all(names.map(name => fs.readFile(path.join(root, name), 'utf8')));
}

async function create(parent) {
  const [license, mit, notices] = await loadDocuments();
  if (parent?.isDestroyed()) return;
  const title = 'KS Client · Copyright and licenses';
  const notice = metadata.status === 'draft' ? '<p>Draft for local testing</p>' : '';
  const holders = escapeHTML(metadata.rightsHolders.join(', '));
  const html = `<!doctype html><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>${title}</title><style>
    body{background:#151412;color:#f6f2ec;font:16px/1.5 system-ui;margin:28px}
    a{color:#ffb44d} pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;padding-bottom:24px}
    section{border-top:1px solid #554331;margin-top:24px}
    </style>
    <h1>About KS Client</h1><p>Copyright © 2026 – ${holders}. All Rights Reserved.</p>
    ${notice}<p>Reusing KS Client proprietary code requires prior written permission from the rights holder. Earlier licenses and statutory exceptions still apply.</p>
    <nav><a href="#eula">KS Client license</a> · <a href="#mit">Historical MIT permissions</a> · <a href="#third">Third-party notices</a></nav>
    <section id="eula"><h2>KS Client license ${escapeHTML(metadata.version)}</h2><pre>${escapeHTML(license)}</pre></section>
    <section id="mit"><h2>Historical MIT permissions</h2><pre>${escapeHTML(mit)}</pre></section>
    <section id="third"><h2>Third-party notices</h2><pre>${escapeHTML(notices)}</pre></section>`;
  const window = new BrowserWindow({
    ...(parent?{parent,modal:true}:{}), show: false, title, width: 900, height: 720,
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  viewer = window;
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.once('closed', () => { viewer = undefined; });
  try {
    await window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    if (!window.isDestroyed()) window.show();
  } catch (error) {
    if (!window.isDestroyed()) window.destroy();
    throw error;
  }
}

function open(parent) {
  if (opening) return opening;
  if (viewer && !viewer.isDestroyed()) {
    viewer.focus();
    return Promise.resolve();
  }
  opening = create(parent).finally(() => { opening = undefined; });
  return opening;
}

async function readBeforeLaunch(){
  await open();
  if(viewer&&!viewer.isDestroyed())await new Promise(resolve=>viewer.once('closed',resolve));
}
module.exports = { open, loadDocuments, readBeforeLaunch };
