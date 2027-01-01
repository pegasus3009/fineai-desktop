'use strict';
// Ô Hỏi nhanh cạnh nhân vật: hỏi FINE, xem và đánh xong việc, thêm việc, ghi chú trên đúng tài khoản FineAI.
// Ô này không giữ dữ liệu và không có phiên đăng nhập; mọi thứ đi qua trang FINE đang mở trong cửa sổ chính.
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('node:path');
const fineai = require('./fineai-window.cjs');
const data = require('./quick-data.cjs');

const SIZE = { width: 400, height: 600 };
let win = null, pinned = false, hiddenAt = 0, asking = false, anchor = () => null, answered = () => {}, changed = () => {}, quitting = false, want = 'chat';
app.on('before-quit', () => { quitting = true; });

function create() {
  win = new BrowserWindow({
    ...SIZE, minWidth: 340, minHeight: 420, show: false, frame: false, skipTaskbar: true, alwaysOnTop: true, maximizable: false, minimizable: false, fullscreenable: false,
    title: 'FineAI - Hỏi nhanh', icon: path.join(__dirname, 'assets', 'icon.png'), backgroundColor: '#0a1120',
    webPreferences: { preload: path.join(__dirname, 'quick-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('blur', () => { if (!pinned && !win.webContents.isDevToolsOpened()) hide(); });
  win.on('close', e => { if (!quitting) { e.preventDefault(); hide(); } });
  win.on('closed', () => { win = null; });
  void win.loadFile(path.join(__dirname, 'quick.html'));
}
function place() {
  const pet = anchor(), area = (pet ? screen.getDisplayMatching(pet) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())).workArea;
  const { width, height } = win.getBounds(), w = Math.min(width, area.width - 16), h = Math.min(height, area.height - 16);
  let x = area.x + area.width - w - 12, y = area.y + area.height - h - 12;
  if (pet) {
    x = pet.x + pet.width / 2 - w / 2;
    y = pet.y - h - 4;
    // Không đủ chỗ phía trên nhân vật: đặt sang bên cạnh.
    if (y < area.y + 8) { y = area.y + area.height - h - 12; x = pet.x - w - 4 >= area.x + 8 ? pet.x - w - 4 : pet.x + pet.width + 4; }
  }
  win.setBounds({ x: Math.round(Math.max(area.x + 8, Math.min(x, area.x + area.width - w - 8))), y: Math.round(Math.max(area.y + 8, y)), width: w, height: h });
}
function open(tab = 'chat') {
  fineai.background();
  want = tab === 'tasks' ? 'tasks' : 'chat';
  if (!win) create();
  if (!win.isVisible()) place();
  win.show(); win.focus();
  win.webContents.send('quick:open', want);
  changed(true);
}
function hide() { if (!win?.isVisible()) return; hiddenAt = Date.now(); win.hide(); changed(false); }
// Bấm nhân vật khi ô đang mở: ô đã tự ẩn vì mất tiêu điểm, nên không mở lại ngay.
function toggle(tab) { if (win?.isVisible() || Date.now() - hiddenAt < 300) hide(); else open(tab); }

const wait = ms => new Promise(r => setTimeout(r, ms));
async function ask(text) {
  if (asking) return { status: 'busy' };
  asking = true;
  fineai.keepAwake(true);
  try {
    let r = data.fromPage(await fineai.quick('ask', text));
    if (r.status !== 'running') return r;
    for (let misses = 0; r.status === 'running';) {
      await wait(350);
      const next = data.fromPage(await fineai.quick('poll'));
      // Trang tải lại giữa chừng: không tự gửi lại, chỉ báo cho người dùng.
      if (!['running', 'done', 'moved'].includes(next.status)) { if (++misses > 8) return { status: 'moved' }; continue; }
      misses = 0; r = next;
      if (r.status === 'running') win?.webContents.send('quick:partial', r.text || '');
    }
    if (r.status === 'done' && !win?.isVisible()) answered(r.text || '');
    return r;
  } finally { asking = false; fineai.keepAwake(false); }
}
const OPS = {
  state: async () => ({ ...data.fromPage(await fineai.quick('state')), asking }),
  ask: v => { const q = data.question(v); return q ? ask(q) : { status: 'failed' }; },
  fresh: async () => (asking ? { status: 'busy' } : data.fromPage(await fineai.quick('fresh'))),
  addTask: async v => { const t = data.newTask(v); return t ? data.fromPage(await fineai.quick('addTask', t)) : { status: 'failed' }; },
  addNote: async v => { const n = data.note(v); return n ? data.fromPage(await fineai.quick('addNote', n)) : { status: 'failed' }; },
  toggle: async v => { const id = data.taskId(v); return id ? data.fromPage(await fineai.quick('toggle', id)) : { status: 'failed' }; },
  signIn: () => { hide(); void fineai.signIn(); return { status: 'ok' }; },
  main: v => { hide(); if (v === 'tasks') fineai.openTasks(); else fineai.show(); return { status: 'ok' }; },
  link: v => { fineai.openLink(v); return { status: 'ok' }; },
  pin: v => { pinned = v === true; return { status: 'ok' }; },
  dictate: async () => ({ status: (await fineai.dictate(win)) ? 'ok' : 'failed' }),
  hide: () => { hide(); return { status: 'ok' }; },
  tab: () => ({ status: 'ok', text: want }),
};
ipcMain.handle('quick:call', async (e, op, value) => {
  if (!win || e.sender !== win.webContents || !Object.hasOwn(OPS, op)) return { status: 'failed' };
  try { return await OPS[op](value); } catch (error) { console.error('Quick', op, error.message); return { status: 'failed' }; }
});
module.exports = { open, hide, toggle, window: () => win, setup: v => { anchor = v.anchor; answered = v.answered; changed = v.changed; } };
