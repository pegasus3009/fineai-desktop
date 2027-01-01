const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quick', Object.freeze({
  call: (op, value) => ipcRenderer.invoke('quick:call', op, value),
  onOpen: f => ipcRenderer.on('quick:open', (_e, tab) => f(tab)),
  onPartial: f => ipcRenderer.on('quick:partial', (_e, text) => f(text)),
}));
