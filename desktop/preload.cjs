'use strict';
const { contextBridge, ipcRenderer, webFrame } = require('electron');

if (process.platform === 'win32') {
  contextBridge.exposeInMainWorld('shadowMandateDisplay', {
    read: () => ipcRenderer.invoke('shadow-mandate:read-display'),
    write: (key, value) => ipcRenderer.invoke('shadow-mandate:write-display', key, value),
    setTextSize: percent => {
      if ([100, 115, 130, 150].includes(percent)) webFrame.setZoomFactor(percent / 100);
    },
    onChange: listener => { ipcRenderer.on('shadow-mandate:display-changed', (_event, state) => listener(state)); },
  });
}
