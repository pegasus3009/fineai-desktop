const {contextBridge,ipcRenderer}=require('electron');contextBridge.exposeInMainWorld('fine',{hit:v=>ipcRenderer.send('hit',v),chat:v=>ipcRenderer.send('chat',v),menu:()=>ipcRenderer.send('menu'),drag:p=>ipcRenderer.send('drag',p),skin:f=>ipcRenderer.on('select-skin',(_e,id)=>f(id)),toggle:f=>ipcRenderer.on('toggle-chat',()=>f())});


// Narrow IPC surface: no token, arbitrary URL or generic network methods exposed.
contextBridge.exposeInMainWorld('desktop',Object.freeze({
 status:()=>ipcRenderer.invoke('desktop:status'),
 connect:(secret,remember)=>ipcRenderer.invoke('desktop:connect',secret,remember),
 cancel:()=>ipcRenderer.invoke('desktop:cancel'),
 sync:()=>ipcRenderer.invoke('desktop:sync'),
 logout:()=>ipcRenderer.invoke('desktop:logout'),
 forget:()=>ipcRenderer.invoke('desktop:forget'),
 chatStatus:()=>ipcRenderer.invoke('desktop:chat-status'),
 chatView:()=>ipcRenderer.invoke('desktop:chat-view'),
 chatSend:text=>ipcRenderer.invoke('desktop:chat-send',text),
 chatReset:()=>ipcRenderer.invoke('desktop:chat-reset')
}));
