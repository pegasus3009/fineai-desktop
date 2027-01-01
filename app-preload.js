// Cầu nối nhỏ nhất cho trang fineai.vn: báo đang ở bản Desktop, nhận vé đăng nhập một lần,
// nhận từ trang số việc hôm nay, tên việc vừa đến giờ và hình robot đang dùng cho nhân vật,
// và bật gõ giọng nói của Windows cho ô đang nhập.
const { contextBridge, ipcRenderer } = require('electron');
if (location.origin === 'https://fineai.vn' && window.top === window.self) {
  contextBridge.exposeInMainWorld('fineDesktop', Object.freeze({
    platform: 'windows',
    takeLogin: () => ipcRenderer.invoke('fine:take-login'),
    signIn: () => ipcRenderer.invoke('fine:sign-in'),
    robot: state => ipcRenderer.send('fine:robot', state),
    remind: note => ipcRenderer.send('fine:remind', note),
    look: png => ipcRenderer.send('fine:look', png),
    dictate: () => ipcRenderer.send('fine:dictate'),
  }));
}
