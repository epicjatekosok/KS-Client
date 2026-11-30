'use strict';

// The main process stays responsive while the focused renderer waits briefly
// inside an already granted animation frame. Never wait across multiple frames.
module.exports = function installFrameWait(ipcMain, getWindow, enabled) {
  ipcMain.on('ks:frame-wait',(event,ms)=>{
    const win=getWindow();
    if (!enabled() || !Number.isInteger(ms) || ms<1 || ms>8 || !win || win.isDestroyed() ||
        win.webContents!==event.sender || !event.senderFrame || event.senderFrame!==event.sender.mainFrame ||
        !/^https:\/\/(?:www\.)?kirka\.io(?:\/|$)/.test(event.senderFrame.url) ||
        !win.isFocused() || win.isMinimized()) {
      event.returnValue=false;
      return;
    }
    setTimeout(()=>{event.returnValue=true;},ms);
  });
};
