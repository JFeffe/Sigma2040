'use strict';
const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('shadowMandatePC', {
  readCampaigns: () => ipcRenderer.invoke('shadow-mandate:read-campaigns'),
  writeCampaign: (raw, checkpoint, slot, expected) =>
    ipcRenderer.invoke('shadow-mandate:write-campaign', raw, checkpoint, slot, expected),
  restoreCampaign: (raw, slot, expected) => ipcRenderer.invoke('shadow-mandate:restore-campaign', raw, slot, expected),
  deleteCampaign: (slot, expected) => ipcRenderer.invoke('shadow-mandate:delete-campaign', slot, expected),
  confirm: (message, language) => ipcRenderer.invoke('shadow-mandate:confirm', message, language),
  setLanguage: language => ipcRenderer.send('shadow-mandate:language', language),
  quit: () => ipcRenderer.send('shadow-mandate:quit'),
});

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
