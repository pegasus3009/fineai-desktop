// Cầu nối nhỏ nhất cho trang fineai.vn: báo đang ở bản Desktop, nhận vé đăng nhập một lần,
// nhận từ trang số việc hôm nay, tên việc vừa đến giờ và hình robot đang dùng cho nhân vật,
// và bật gõ giọng nói của Windows cho ô đang nhập.
const { contextBridge, ipcRenderer } = require('electron');
// Bản Microsoft Store (store.cjs) bỏ giọng nói và thêm báo cáo nội dung AI.
const store = process.argv.includes('--fine-store');
if (location.origin === 'https://fineai.vn' && window.top === window.self) {
  contextBridge.exposeInMainWorld('fineDesktop', Object.freeze({
    platform: 'windows',
    takeLogin: () => ipcRenderer.invoke('fine:take-login'),
    signIn: () => ipcRenderer.invoke('fine:sign-in'),
    robot: state => ipcRenderer.send('fine:robot', state),
    remind: note => ipcRenderer.send('fine:remind', note),
    look: png => ipcRenderer.send('fine:look', png),
    ...(store ? { store: true, report: text => ipcRenderer.send('fine:report', text) } : { dictate: () => ipcRenderer.send('fine:dictate') }),
  }));
}
// Móc quanh AI của trang để ô Hỏi nhanh thêm được công cụ thư mục vào đúng lượt hỏi của nó (page-quick.js).
// Phải đặt trước khi trang chạy. Móc này không cho trang quyền gì: đọc và lưu tệp đều do ứng dụng kiểm tra.
try {
  if (location.origin === 'https://fineai.vn' && process.isMainFrame) contextBridge.executeInMainWorld({ func: () => {
    let claude;
    Object.defineProperty(window, 'claude', { configurable: true, enumerable: true, get: () => claude, set: v => {
      if (typeof v?.use === 'function') {
        const use = v.use;
        v.use = async name => { const api = await use.call(v, name); return name !== 'sample' || typeof api !== 'function' ? api : new Proxy(api, { apply(f, self, [input, o]) { const more = window.__fineQuick?.tools?.(o) || []; return Reflect.apply(f, self, [input, more.length ? { ...o, tools: [...(o.tools || []), ...more] } : o]); } }); };
        window.__fineToolHook = true;
      }
      claude = v;
    } });
  } });
} catch (error) { console.error('Tool hook', error.message); }
