'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { runInNewContext } = require('node:vm');
const main = fs.readFileSync(require.resolve('../electron-app/main.cjs'), 'utf8');
const gate = main.slice(main.indexOf('async function checkBeforeOpeningGame()'), main.indexOf('function setMatchBusy'));

function start(preferences = {}) {
  const statuses = [], workers = [], decisions = [], splashes = [];
  const context = {
    startupUpdatesAllowed: () => true,
    nativeUpdatePreferences: { automatic: true, autoDownload: true, autoInstall: true, channel: 'stable', ...preferences },
    startSplash: waiting => splashes.push(waiting),
    emitUpdateStatus: state => statuses.push(state.state),
    execUpdater: (args, done, progress) => { workers.push({ args, done, progress }); return {}; },
    splash: null,
    dialog: { showMessageBox: async () => ({ response: decisions.shift() }) },
    log() {}, lastAutoUpdateCheck: 0, startupWorker: null
  };
  return { opening: runInNewContext(gate+'\ncheckBeforeOpeningGame()', context), statuses, workers, decisions, splashes };
}

(async () => {
  const update = start();
  assert.deepEqual(update.splashes, [true]);
  assert.equal(update.workers[0].args[0], '--ks-update-startup');
  let settled = false;
  update.opening.then(() => { settled = true; });
  update.workers[0].progress({ state: 'downloading' });
  await Promise.resolve();
  assert.equal(settled, false, 'game must stay unopened during the download');
  update.workers[0].done(null, { state: 'started' });
  assert.equal(await update.opening, false, 'setup relaunch owns the next game window');
  assert.deepEqual(update.statuses, ['checking', 'downloading', 'started']);

  const manual = start({ autoInstall: false });
  assert.equal(manual.workers[0].args[0], '--ks-update-check');
  manual.workers[0].done(null, { state: 'available' });
  assert.equal(await manual.opening, true);

  const disabled = start({ automatic: false });
  assert.equal(disabled.workers.length, 0);
  assert.equal(await disabled.opening, true);

  for (const [result, entersGame] of [['current', true], ['unavailable', true], ['busy', false]]) {
    const launch = start();
    launch.workers[0].done(null, { state: result });
    assert.equal(await launch.opening, entersGame, result);
  }
  const failed = start();
  failed.decisions.push(0, 1);
  failed.workers[0].done(null, { state: 'error' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(failed.workers.length, 2, 'retry stays on the startup screen');
  failed.workers[1].progress({ state: 'downloading' });
  failed.workers[1].done(Error('Installer download interrupted'));
  assert.equal(await failed.opening, true, 'explicit request to use the current build');
  console.log('PASS startup checks, verified handoff, automatic settings and failure recovery');
})().catch(error => { console.error(error); process.exitCode = 1; });

{
  const workers=[], statsTransitions=[];
  const controls={matchBusy:true,deferredAutoCheck:false,legacyWindows:false,windowsHost:true,updateCheckInProgress:false,lastAutoUpdateCheck:0,automaticLookup:null,
    nativeUpdatePreferences:{automatic:true,prioritizeMatchInput:true,channel:'stable',autoDownload:true},
    statsService:{setMatchBusy(playing){statsTransitions.push(playing);}},
    refreshUpdateBlocking(){},emitUpdateStatus(){},execUpdater:args=>workers.push(args)};
  runInNewContext(main.slice(main.indexOf('function setMatchBusy'),main.indexOf('async function installKSUpdate')),controls);
  controls.setMatchBusy(true);
  controls.checkKSUpdate('stable',true,true);
  controls.checkKSUpdate('stable',true,true);
  assert.equal(workers.length,0);
  controls.setMatchBusy(false);
  assert.equal(workers.length,1);
  controls.setMatchBusy(false);
  assert.equal(workers.length,1);
  assert.deepEqual(statsTransitions,[true,false,false]);
}

{
  const workers=[],blocked=[];
  const controls={matchBusy:false,manualInstallPending:false,automaticLookup:null,deferredAutoCheck:false,
    legacyWindows:false,windowsHost:true,updateCheckInProgress:false,lastAutoUpdateCheck:0,
    nativeUpdatePreferences:{automatic:true,prioritizeMatchInput:true,channel:'stable',autoDownload:true},
    statsService:{setMatchBusy(){}},prefetch:{setBlocked:v=>blocked.push(v)},emitUpdateStatus(){},queueBackgroundDownload(){},
    execUpdater(args,done){const w={done,killed:0,kill(){this.killed++;return true;}};workers.push(w);return w;}};
  runInNewContext(main.slice(main.indexOf('function refreshUpdateBlocking'),main.indexOf('// Hold the game window'))+
    main.slice(main.indexOf('function setMatchBusy'),main.indexOf('async function installKSUpdate')),controls);
  controls.checkKSUpdate('stable',true,true);
  controls.setMatchBusy(true);controls.setMatchBusy(true);controls.setMatchBusy(false);
  assert.equal(workers[0].killed,1);
  assert.equal(workers.length,1);
  workers[0].done(Error('cancelled'));
  assert.equal(workers.length,2);
  workers[1].done(null,{state:'current'});
  controls.nativeUpdatePreferences.prioritizeMatchInput=false;
  controls.setMatchBusy(true);
  assert.equal(blocked.at(-1),true);
  controls.checkKSUpdate('stable',false,false);
  controls.setMatchBusy(true);
  assert.equal(workers.at(-1).killed,0);
}
