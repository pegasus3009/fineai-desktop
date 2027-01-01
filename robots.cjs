'use strict';
// Cửa sổ "Robot của bạn": chọn mẫu, mô tả để tạo robot riêng, chỉnh từng bộ phận. Mọi thứ lưu trên máy này.
const { BrowserWindow, ipcMain } = require('electron');
const path = require('node:path'), crypto = require('node:crypto');
const art = require('./robot-art.js');
const MAX = 24, WEB = { id: 'robot', name: 'Robot trên web', note: 'Giống robot đang dùng ở FineAI.vn', spec: art.cleanSpec({}) };
const cleanName = v => String(typeof v === 'string' ? v : '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40);
const cleanMine = v => (Array.isArray(v) ? v : []).filter((r, i, all) => /^my-[0-9a-f]{8}$/.test(r?.id) && all.findIndex(o => o?.id === r.id) === i).slice(0, MAX).map(r => ({ id: r.id, name: cleanName(r.name) || 'Robot của tôi', spec: art.cleanSpec(r.spec) }));
const list = mine => [WEB, ...art.PRESETS, ...mine];
const known = (id, mine) => list(mine).some(r => r.id === id);
const find = (id, mine) => list(mine).find(r => r.id === id) || WEB;
/** Thêm robot mới hoặc ghi đè robot đã có. Trả { mine, id } hoặc { error }. */
function put(mine, v) {
  const at = mine.findIndex(r => r.id === v?.id), item = { id: at >= 0 ? v.id : 'my-' + crypto.randomBytes(4).toString('hex'), name: cleanName(v?.name) || 'Robot của tôi', spec: art.cleanSpec(v?.spec) };
  if (at < 0 && mine.length >= MAX) return { error: `Đã có ${MAX} robot. Xóa bớt một robot rồi lưu lại.` };
  return { id: item.id, mine: at >= 0 ? mine.map((r, i) => (i === at ? item : r)) : [...mine, item] };
}
let win = null, host = null;
const view = () => { const { skin, mine, look } = host.read(); return { skin, mine, look, web: WEB }; };
const changed = () => { if (win && !win.isDestroyed()) win.webContents.send('robots-changed'); };
function open() {
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  win = new BrowserWindow({ width: 980, height: 720, minWidth: 760, minHeight: 560, autoHideMenuBar: true, backgroundColor: '#0a1120', icon: path.join(__dirname, 'assets', 'icon.png'), title: 'FineAI - Robot của bạn', webPreferences: { preload: path.join(__dirname, 'robots-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'robots.html')); win.on('closed', () => { win = null; });
}
function setup(h) {
  host = h;
  const handle = (name, fn) => ipcMain.handle(name, (e, v) => { if (!win || win.isDestroyed() || e.sender !== win.webContents) throw Error('Invalid sender'); return fn(v); });
  handle('robots-read', view);
  handle('robots-use', id => { host.use(id); return view(); });
  handle('robots-save', v => { const r = put(host.read().mine, v); if (r.error) return r; host.write(r.mine); host.use(r.id); return { id: r.id, ...view() }; });
  handle('robots-remove', id => { host.write(host.read().mine.filter(r => r.id !== id)); return view(); });
  handle('robots-web', () => host.openWeb());
}
module.exports = { setup, open, changed, list, known, find, cleanMine, put, window: () => win };
