// Cầu nối nhỏ nhất cho trang fineai.vn: chỉ báo đang ở bản Desktop và nhận vé đăng nhập một lần.
const { contextBridge, ipcRenderer } = require('electron');
if (location.origin === 'https://fineai.vn' && window.top === window.self) {
  contextBridge.exposeInMainWorld('fineDesktop', Object.freeze({
    platform: 'windows',
    takeLogin: () => ipcRenderer.invoke('fine:take-login'),
    signIn: () => ipcRenderer.invoke('fine:sign-in'),
  }));
}
