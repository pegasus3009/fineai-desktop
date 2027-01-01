const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('capture', { image: () => ipcRenderer.invoke('capture:image'), ready: () => ipcRenderer.send('capture:ready'), done: rect => ipcRenderer.send('capture:done', rect) });
