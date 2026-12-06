'use strict';

// Own one cancellable automatic download. A manual install uses a separate worker.
module.exports = function createPrefetch(start, delayMs = 8000) {
  let wanted = null, active = null, timer = null, blocked = false;
  function reconcile() {
    clearTimeout(timer);
    timer = null;
    if (active) {
      if ((blocked || wanted !== active.job) && !active.cancelled) {
        active.cancelled = true;
        active.cancel();
      }
      return;
    }
    if (blocked || !wanted) return;
    timer = setTimeout(() => {
      timer = null;
      const run = {job:wanted, cancelled:false, cancel:()=>{}};
      active = run;
      function finished(ok) {
        if (active !== run) return;
        active = null;
        if (wanted === run.job && !run.cancelled) {
          wanted = null;
          if (ok) run.job.ready();
        }
        reconcile();
      }
      try {
        run.cancel = start(run.job.channel,finished,()=>active===run&&!run.cancelled&&!blocked&&wanted===run.job);
      }
      catch { finished(false); }
    }, delayMs);
  }
  return {
    queue(channel, ready) { wanted = {channel, ready}; reconcile(); },
    setBlocked(value) { if (blocked !== value) { blocked = value; reconcile(); } },
    clear() { wanted = null; reconcile(); }
  };
};
