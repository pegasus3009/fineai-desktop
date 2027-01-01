const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quick', Object.freeze({
  call: (op, value) => ipcRenderer.invoke('quick:call', op, value),
  onOpen: f => ipcRenderer.on('quick:open', (_e, tab) => f(tab)),
  onFiles: f => ipcRenderer.on('quick:files', (_e, files) => f(files)),
  onNote: f => ipcRenderer.on('quick:note', (_e, text) => f(text)),
  onChanged: f => ipcRenderer.on('quick:changed', () => f()),
  onDoing: f => ipcRenderer.on('quick:doing', (_e, text) => f(text)),
  onPartial: f => ipcRenderer.on('quick:partial', (_e, text) => f(text)),
}));
