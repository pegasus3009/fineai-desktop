'use strict';
// Ô Hỏi nhanh cạnh nhân vật: hỏi FINE, xem và đánh xong việc, thêm việc, ghi chú trên đúng tài khoản FineAI.
// Ô này không giữ dữ liệu và không có phiên đăng nhập; mọi thứ đi qua trang FINE đang mở trong cửa sổ chính.
const { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, screen, shell } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const fineai = require('./fineai-window.cjs');
const data = require('./quick-data.cjs');
// Gói Store không kèm chụp màn hình và làm việc với thư mục.
const store = require('./store.cjs').on;
const capture = store ? null : require('./capture.cjs');
const local = store ? null : require('./folder.cjs');
const docx = store ? null : require('./docx.cjs');

const SIZE = { width: 400, height: 600 };
let win = null, pinned = false, hiddenAt = 0, asking = false, anchor = () => null, answered = () => {}, changed = () => {}, hiding = () => {}, quitting = false, want = 'chat', holding = false, loaded = false, inbox = [], late = '';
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
  win.on('blur', () => { if (!pinned && !holding && !win.webContents.isDevToolsOpened()) hide(); });
  win.on('close', e => { if (!quitting) { e.preventDefault(); hide(); } });
  win.on('closed', () => { win = null; loaded = false; });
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

// Thư mục đang mở cho FINE: người dùng chọn bằng hộp thoại, chỉ giữ tới khi bỏ hoặc tắt ứng dụng.
let folder = null, pending = null;
const near = error => (error instanceof local.Refuse ? error.message : 'Chưa làm được việc này trên máy.');
const reserved = () => ({ exact: [os.homedir()], tree: [app.getPath('appData'), process.env.LOCALAPPDATA, process.env.SystemRoot, process.env.ProgramData, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], app.getPath('userData')] });
async function openFolder() {
  holding = true;
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn thư mục cho FINE làm việc', buttonLabel: 'Mở cho FINE', properties: ['openDirectory'] });
    if (canceled || !filePaths[0]) return { status: 'cancelled' };
    const dir = await fs.promises.realpath(filePaths[0]), wide = local.tooWide(dir, reserved()); if (wide) return { status: 'failed', text: wide };
    closeFolder(); folder = { dir, name: path.basename(dir).slice(0, 80) };
    return { status: 'ok', text: folder.name };
  } finally { holding = false; win?.focus(); }
}
function closeFolder() { folder = null; pending?.end(false, 'Người dùng đã đóng thư mục.'); return { status: 'ok' }; }
/** Hỏi người dùng rồi mới lưu. Nội dung được giữ ở đây nên đúng bản đã duyệt được ghi. */
async function save(f, n) {
  const bytes = !n.content.trim() ? Buffer.alloc(0) : /\.docx$/i.test(n.path) ? docx(n.content) : Buffer.from(n.content), plan = await local.planWrite(f.dir, n.path, bytes);
  if (pending) throw new local.Refuse('Đang chờ duyệt một tệp khác.');
  return new Promise(done => {
    const card = { id: 'save-' + randomUUID(), title: `Lưu tệp vào thư mục ${f.name}?`, yes: plan.exists ? 'Lưu, giữ bản cũ' : 'Lưu', lines: [plan.rel, plan.exists ? 'Tên này đã có. Bản cũ được đổi tên và giữ lại cạnh bản mới.' : ''].filter(Boolean), preview: n.content, status: '', ready: true };
    const end = (ok, why) => { clearTimeout(timer); pending = null; done(ok ? { ok: true, duong_dan: plan.rel, da_lam: 'Đã lưu tệp: ' + plan.rel } : { loi: why }); win?.webContents.send('quick:changed'); };
    const timer = setTimeout(() => end(false, 'Người dùng chưa duyệt. Chưa lưu.'), 240000);
    pending = { card, end, run: async approve => {
      if (!approve) { end(false, 'Người dùng không đồng ý lưu. Chưa lưu.'); return 'Đã hủy, chưa lưu.'; }
      try { await local.write(f.dir, n.path, bytes, plan.exists); end(true); return 'Đã lưu.'; } catch (error) { end(false, near(error)); return near(error); }
    } };
    win?.webContents.send('quick:changed');
    if (!win?.isVisible()) answered(`Lưu tệp ${plan.rel} vào thư mục ${f.name}?`, true);
  });
}
async function serve(f, n) {
  const say = { list: 'Đang xem thư mục', find: 'Đang tìm tệp', read: 'Đang đọc ' + path.basename(n.path), write: 'Đang chờ bạn duyệt' }[n.op];
  win?.webContents.send('quick:doing', say);
  let result;
  try {
    if (!f || folder !== f) throw new local.Refuse('Người dùng đã đóng thư mục.');
    result = n.op === 'list' ? await local.list(f.dir, n.path) : n.op === 'find' ? await local.find(f.dir, n.query, n.path) : n.op === 'read' ? await local.read(f.dir, n.path) : await save(f, n);
  } catch (error) { if (!(error instanceof local.Refuse)) console.error('Folder', n.op, error.code || error.name); result = { loi: near(error) }; }
  if (n.op !== 'read') win?.webContents.send('quick:doing', 'Đang trả lời');
  await fineai.quick('give', { id: n.id, result });
}

const wait = ms => new Promise(r => setTimeout(r, ms));
async function ask(text, files) {
  if (asking) return { status: 'busy' };
  asking = true; const f = folder;
  fineai.keepAwake(true);
  try {
    let r = data.fromPage(await fineai.quick('ask', f ? { text: `${text}\n\n📁 Tệp trong thư mục: ${f.name}`, files, folder: f.name } : { text, files }));
    if (r.status !== 'running') return r;
    for (let misses = 0; r.status === 'running';) {
      await wait(350);
      const next = data.fromPage(await fineai.quick('poll'));
      // Trang tải lại giữa chừng: không tự gửi lại, chỉ báo cho người dùng.
      if (!['running', 'done', 'moved'].includes(next.status)) { if (++misses > 8) return { status: 'moved' }; continue; }
      misses = 0; r = next;
      for (const n of r.needs || []) void serve(f, n).catch(error => console.error('Folder', error.message));
      if (r.status === 'running') win?.webContents.send('quick:partial', r.text || '');
    }
    if (r.status === 'done' && !win?.isVisible()) answered(r.text || '', !store && !!r.confirms?.some(c => c.ready));
    return r;
  } finally { asking = false; pending?.end(false, 'Lượt hỏi đã dừng.'); fineai.keepAwake(false); }
}
// Tệp chọn trong hộp thoại của Windows. Chỉ đọc đúng tệp người dùng chọn.
async function pick() {
  holding = true;
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Gửi tệp cho FINE', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Tài liệu và ảnh', extensions: data.EXTENSIONS }] });
    if (canceled) return { status: 'cancelled' };
    const files = [], bad = [];
    for (const p of filePaths.slice(0, 10)) {
      const name = path.basename(p);
      try { if ((await fs.promises.stat(p)).size > data.MAX_FILE) throw Error('size'); files.push({ name, type: data.fileType(name) || '', data: (await fs.promises.readFile(p)).toString('base64') }); } catch { bad.push(name); }
    }
    return { status: 'ok', files, ...(bad.length ? { text: `Chưa đọc được: ${bad.join(', ')}. Mỗi tệp tối đa 25 MB.` } : {}) };
  } finally { holding = false; win?.focus(); }
}
/** Chụp một vùng màn hình rồi mở ô Hỏi nhanh với ảnh đó. */
async function shot() {
  hide(); hiding(true);
  let r; try { r = await capture.region(); } finally { hiding(false); }
  open('chat');
  if (r.file) give([r.file]); else if (r.status === 'failed') say('Chưa chụp được màn hình trên máy này.');
  return { status: 'ok' };
}
/** Đưa tệp vào ô Hỏi nhanh; ô chưa tải xong thì giữ lại đến khi ô hỏi. */
function give(files) { if (loaded) win.webContents.send('quick:files', files); else inbox.push(...files); }
function say(text) { if (loaded) win.webContents.send('quick:note', text); else late = text; }
function drop(list) {
  const all = Array.isArray(list) ? list : [], files = all.slice(0, 10).map(data.file).filter(Boolean);
  open('chat'); give(files);
  if (files.length < all.length) say('Có tệp chưa hỗ trợ hoặc lớn hơn 25 MB nên được bỏ qua.');
}
// Thứ vừa chép ở ứng dụng khác: chỉ xem khi ô Hỏi nhanh mở, hiện để người dùng chọn, không tự gửi.
// Trình quản lý mật khẩu đánh dấu nội dung nhạy cảm bằng các định dạng dưới đây; gặp thì bỏ qua.
const SECRET = ['ExcludeClipboardContentFromMonitorProcessing', 'Clipboard Viewer Ignore'].map(f => `electron application/osclipboard;format="${f}"`);
async function look() {
  for (const f of SECRET) if (await clipboard.has(f).catch(() => false)) return {};
  const text = (await clipboard.readText().catch(() => '')).trim(); if (text) return { text };
  const item = (await clipboard.read().catch(() => [])).find(v => v.types.includes('image/png')); if (!item) return {};
  const blob = await item.getType('image/png'), image = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
  return image.isEmpty() ? {} : { image };
}
const stamp = v => (v.text ? 't' + v.text : v.image ? 'i' + JSON.stringify(v.image.getSize()) + v.image.resize({ width: 24 }).toDataURL() : '');
let seen = '', last = ''; if (!store) app.whenReady().then(look).then(v => { seen = stamp(v); }).catch(() => {});
async function clip() {
  const v = await look(); last = stamp(v);
  if (!last || last === seen) return { status: 'ok' };
  if (v.image) return { status: 'ok', files: [capture.shrink(v.image)] };
  return v.text.length < 12 || v.text.length > 15000 ? { status: 'ok' } : { status: 'ok', text: v.text };
}
const OPS = {
  state: async () => { const r = data.fromPage(await fineai.quick('state')); if (store) return { ...r, asking, store, confirms: [] }; return { ...r, asking, folder: folder?.name || '', confirms: [...(r.confirms || []), ...(pending ? [pending.card] : [])] }; },
  folder: openFolder, folderClose: closeFolder, folderShow: async () => { if (folder) await shell.openPath(folder.dir); return { status: 'ok' }; },
  ask: v => { const q = data.question(v?.text), f = data.files(v?.files); return f.error ? { status: 'files', text: f.error } : q ? ask(q, f.files) : { status: 'failed' }; },
  pick, capture: shot, clip, clipUsed: () => { seen = last; return { status: 'ok' }; },
  inbox: () => { loaded = true; const text = late; late = ''; return { status: 'ok', files: inbox.splice(0), text }; },
  confirm: async v => { const id = data.taskId(v?.id); if (pending && id === pending.card.id && typeof v.approve === 'boolean') return { status: 'ok', text: await pending.run(v.approve) }; return id && typeof v.approve === 'boolean' ? data.fromPage(await fineai.quick('confirm', { id, approve: v.approve })) : { status: 'failed' }; },
  recent: async () => data.fromPage(await fineai.quick('recent')),
  openChat: async v => { const id = data.taskId(v); return asking || !id ? { status: 'busy' } : data.fromPage(await fineai.quick('openChat', id)); },
  fresh: async () => (asking ? { status: 'busy' } : data.fromPage(await fineai.quick('fresh'))),
  addTask: async v => { const t = data.newTask(v); return t ? data.fromPage(await fineai.quick('addTask', t)) : { status: 'failed' }; },
  addNote: async v => { const n = data.note(v); return n ? data.fromPage(await fineai.quick('addNote', n)) : { status: 'failed' }; },
  toggle: async v => { const id = data.taskId(v); return id ? data.fromPage(await fineai.quick('toggle', id)) : { status: 'failed' }; },
  signIn: () => { hide(); void fineai.signIn(); return { status: 'ok' }; },
  main: v => { hide(); if (v === 'tasks') fineai.openTasks(); else fineai.show(); return { status: 'ok' }; },
  link: v => { fineai.openLink(v); return { status: 'ok' }; },
  pin: v => { pinned = v === true; return { status: 'ok' }; },
  dictate: async () => ({ status: (await fineai.dictate(win)) ? 'ok' : 'failed' }),
  report: async v => { holding = true; try { await fineai.report(v, win); } finally { holding = false; win?.focus(); } return { status: 'ok' }; },
  hide: () => { hide(); return { status: 'ok' }; },
  tab: () => ({ status: 'ok', text: want }),
};
// Phần bản Store không có. Nội dung vừa chép cũng không được xem.
const OFF = new Set(['folder', 'folderClose', 'folderShow', 'capture', 'clip', 'clipUsed', 'dictate', 'confirm']);
ipcMain.handle('quick:call', async (e, op, value) => {
  if (!win || e.sender !== win.webContents || !Object.hasOwn(OPS, op) || (store && OFF.has(op)) || (!store && op === 'report')) return { status: 'failed' };
  try { return await OPS[op](value); } catch (error) { console.error('Quick', op, error.message); return { status: 'failed' }; }
});
module.exports = { open, hide, toggle, shot, drop, window: () => win, setup: v => { anchor = v.anchor; answered = v.answered; changed = v.changed; hiding = v.hiding; } };
