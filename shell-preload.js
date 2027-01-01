const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('shell', Object.freeze({ run: name => ipcRenderer.send('shell:run', name), onState: f => ipcRenderer.on('shell:state', (_e, s) => f(s)) }));
