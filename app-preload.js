// Cầu nối nhỏ nhất cho trang fineai.vn: báo đang ở bản Desktop, nhận vé đăng nhập một lần,
// và nhận từ trang số việc hôm nay cùng tên việc vừa đến giờ cho nhân vật.
const { contextBridge, ipcRenderer } = require('electron');
if (location.origin === 'https://fineai.vn' && window.top === window.self) {
  contextBridge.exposeInMainWorld('fineDesktop', Object.freeze({
    platform: 'windows',
    takeLogin: () => ipcRenderer.invoke('fine:take-login'),
    signIn: () => ipcRenderer.invoke('fine:sign-in'),
    robot: state => ipcRenderer.send('fine:robot', state),
    remind: note => ipcRenderer.send('fine:remind', note),
  }));
}
