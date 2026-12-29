const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('offline', { retry: () => ipcRenderer.send('fine:retry') });
