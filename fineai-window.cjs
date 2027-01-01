'use strict';
// Cửa sổ chính: mở đúng ứng dụng FineAI đang chạy trên web. Tài khoản, hội thoại, tài liệu, trí nhớ
// và nhắc việc đều nằm trên FineAI; máy chỉ giữ phiên đăng nhập trong hồ sơ riêng của ứng dụng.
const { app, BrowserWindow, desktopCapturer, dialog, ipcMain, Menu, screen, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const policy = require('./policy.cjs');
const { startBrowserLogin } = require('./browser-login.cjs');

const OFFLINE = path.join(__dirname, 'offline.html');
let win = null, quitting = false, login = null, ticket = null, lastUrl = policy.HOME, offline = false;
app.on('before-quit', () => { quitting = true; login?.cancel(); });

const boundsFile = () => path.join(app.getPath('userData'), 'window-v040.json');
function readBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    if (![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width < 400 || b.height < 400) return {};
    const a = screen.getDisplayMatching(b).workArea;
    const visible = b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80;
    return visible ? { x: b.x, y: b.y, width: b.width, height: b.height, maximized: b.maximized === true } : {};
  } catch { return {}; }
}
function saveBounds() {
  if (!win || win.isDestroyed()) return;
  try { fs.writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch (e) { console.error('Window state:', e.message); }
}

function appSession() {
  const s = session.fromPartition('persist:fineai');
  s.setPermissionRequestHandler((_wc, name, done, details) => done(policy.permission(name, details.requestingUrl)));
  s.setPermissionCheckHandler((_wc, name, origin) => policy.permission(name, origin));
  s.setDisplayMediaRequestHandler((request, done) => { void pickScreen(request).then(done, () => done(null)); });
  return s;
}
// Chụp màn hình đính kèm: hỏi từng lượt, rồi giao màn hình đang chứa cửa sổ FineAI.
async function pickScreen(request) {
  if (!win || request.frame !== win.webContents.mainFrame || !policy.isApp(request.securityOrigin) || !request.videoRequested) return null;
  const { response } = await dialog.showMessageBox(win, { type: 'question', title: 'FineAI', message: 'Chụp màn hình để đính kèm?', detail: 'FineAI chụp màn hình đang chứa cửa sổ này.', buttons: ['Chụp màn hình', 'Hủy'], defaultId: 0, cancelId: 1, noLink: true });
  if (response !== 0 || !win) return null;
  const id = String(screen.getDisplayMatching(win.getBounds()).id);
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const source = sources.find(s => s.display_id === id) || sources[0];
  return source ? { video: source } : null;
}
const openExternal = url => { if (policy.external(url)) void shell.openExternal(url); };
const note = (message, detail) => dialog.showMessageBox(win, { type: 'info', title: 'FineAI', message, detail, buttons: ['Đã hiểu'], noLink: true });

function create(appSessionInstance) {
  const { maximized, ...bounds } = readBounds();
  win = new BrowserWindow({
    width: 1180, height: 800, ...bounds, minWidth: 400, minHeight: 500, show: false,
    title: 'FineAI', icon: path.join(__dirname, 'assets', 'icon.png'), backgroundColor: '#0b0b14', autoHideMenuBar: true,
    webPreferences: { session: appSessionInstance, preload: path.join(__dirname, 'app-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  if (maximized) win.maximize();
  const wc = win.webContents;
  const guard = e => {
    if (e.isMainFrame === false) return;
    const rule = policy.navigation(e.url);
    if (rule.action === 'allow') return;
    e.preventDefault();
    if (rule.action === 'login') void signIn(rule.provider, e.url);
    else if (rule.action === 'external') openExternal(e.url);
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', guard);
  wc.setWindowOpenHandler(({ url, frameName }) => {
    if (policy.popup(frameName, url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 600, height: 720, parent: win, show: true, title: 'FineAI - Kết nối', backgroundColor: '#ffffff', autoHideMenuBar: true } };
    openExternal(url); return { action: 'deny' };
  });
  wc.on('did-create-window', guardPopup);
  // Chuột phải trong ô nhập: gõ giọng nói của Windows và cắt, chép, dán.
  wc.on('context-menu', (_e, p) => {
    if (!p.isEditable) return;
    Menu.buildFromTemplate([...(process.platform === 'win32' ? [{ label: 'Nhập bằng giọng nói (Windows)', click: () => void dictate() }, { type: 'separator' }] : []), { label: 'Cắt', role: 'cut' }, { label: 'Chép', role: 'copy' }, { label: 'Dán', role: 'paste' }, { label: 'Chọn tất cả', role: 'selectAll' }]).popup({ window: win });
  });
  wc.on('did-navigate', (_e, url) => { if (policy.isApp(url)) { lastUrl = url; offline = false; } });
  wc.on('did-fail-load', (_e, code, _text, url, main) => {
    if (!main || code === -3 || !policy.isApp(url)) return; // -3: lượt tải bị thay bằng lượt khác
    lastUrl = url; offline = true;
    showOffline();
    // Đang chạy ẩn (khởi động cùng Windows, mạng chưa kịp có): tự thử lại để nhân vật vẫn nhận nhắc việc.
    if (!win.isVisible()) setTimeout(() => { if (offline && win && !win.isVisible()) void load(lastUrl); }, 60_000);
  });
  wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && !quitting) load(lastUrl); });
  win.on('close', e => { saveBounds(); if (!quitting) { e.preventDefault(); win.hide(); } });
  win.on('closed', () => { win = null; });
  return win;
}

// Cửa sổ kết nối chỉ đi trang https; gặp Google thì đóng và mời kết nối bằng trình duyệt.
// Cầu nối fineDesktop trong cửa sổ này không có tác dụng: mọi lệnh đều kiểm tra người gửi là cửa sổ chính.
function guardPopup(child) {
  const guard = e => {
    if (e.isMainFrame === false) return;
    const rule = policy.popupNavigation(e.url);
    if (rule === 'allow') return;
    e.preventDefault();
    child.close();
    if (rule === 'google') void googleInBrowser();
  };
  child.webContents.on('will-navigate', guard);
  child.webContents.on('will-redirect', guard);
  child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}
async function googleInBrowser() {
  const { response } = await dialog.showMessageBox(win, { type: 'info', title: 'FineAI', message: 'Kết nối Google cần mở bằng trình duyệt', detail: 'Google không cho đăng nhập trong cửa sổ ứng dụng. Mở Kho plugin trên trình duyệt, đăng nhập đúng tài khoản FineAI này rồi bấm Kết nối ở đó. Kết nối lưu theo tài khoản, nên ứng dụng dùng được sau khi bạn mở lại Kho plugin.', buttons: ['Mở trình duyệt', 'Để sau'], defaultId: 0, cancelId: 1, noLink: true });
  if (response === 0) openExternal(policy.PLUGINS);
}

// Trang mất mạng chạy trong khung riêng, không dùng chung cầu nối của fineai.vn.
let offlineView = null;
function showOffline() {
  const { WebContentsView } = require('electron');
  if (!win || offlineView) return;
  offlineView = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'offline-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  offlineView.webContents.on('will-navigate', e => e.preventDefault());
  offlineView.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const fit = () => { if (offlineView && win) { const [width, height] = win.getContentSize(); offlineView.setBounds({ x: 0, y: 0, width, height }); } };
  win.contentView.addChildView(offlineView); fit(); win.on('resize', fit);
  offlineView.fineCleanup = () => win?.off('resize', fit);
  void offlineView.webContents.loadFile(OFFLINE);
}
function hideOffline() {
  if (!offlineView) return;
  const view = offlineView; offlineView = null;
  view.fineCleanup(); win?.contentView.removeChildView(view); view.webContents.close();
}
async function load(url) {
  if (!win) return;
  try { await win.webContents.loadURL(url); offline = false; hideOffline(); } catch { /* did-fail-load hiện trang mất mạng */ }
}

let ses = null;
function start() {
  ses ??= appSession();
  if (win) return false;
  create(ses);
  return true;
}
/** Tải FineAI mà không hiện cửa sổ, để nhân vật có số việc và nhắc việc. */
function background() { if (start()) void load(lastUrl); }
function show(url) {
  const fresh = start();
  if (url || fresh) void load(url || lastUrl);
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}
function toggle() { if (win?.isVisible() && win.isFocused()) win.hide(); else show(); }

async function loginPageReady() {
  try { return (await ses.fetch(policy.LOGIN_PAGE, { method: 'GET', signal: AbortSignal.timeout(10_000) })).status === 200; } catch { return false; }
}
let checking = false;
async function signIn(provider = '', original = '') {
  show();
  if (checking) return;
  checking = true;
  try {
    if (!(await loginPageReady())) {
      // Trang nhận đăng nhập chưa có trên web: Microsoft/Apple vẫn chạy trong cửa sổ, Google thì không.
      if (['microsoft', 'apple'].includes(provider) && original) { void win.webContents.loadURL(original).catch(() => {}); return; }
      await note('Chưa dùng được đăng nhập qua trình duyệt', 'Bạn đăng nhập bằng Email và mật khẩu ngay trong cửa sổ này. Nếu tài khoản tạo bằng Google và chưa có mật khẩu, bấm "Quên mật khẩu" để đặt mật khẩu cho cùng tài khoản đó.');
      return;
    }
    login?.cancel();
    const mine = login = await startBrowserLogin();
    void mine.result.then(token => { if (login !== mine) return; login = null; ticket = token; show(policy.LOGIN_PAGE); },
      e => { if (login === mine) login = null; if (e.message === 'LOGIN_TIMEOUT' && win) void note('Hết thời gian đăng nhập', 'Bấm đăng nhập lại để thử tiếp.'); });
    await shell.openExternal(mine.url);
  } catch (e) {
    login?.cancel(); login = null;
    console.error('Browser login:', e.message);
    await note('Chưa mở được trình duyệt', 'Thử lại, hoặc đăng nhập bằng Email trong cửa sổ này.');
  } finally { checking = false; }
}
const trusted = e => !!win && e.sender === win.webContents && e.senderFrame === e.sender.mainFrame && policy.isApp(e.senderFrame.url);
ipcMain.handle('fine:take-login', e => { if (!trusted(e)) return null; const value = ticket; ticket = null; return value; });
ipcMain.handle('fine:sign-in', e => { if (trusted(e)) void signIn(); });
// Gõ giọng nói của Windows: bấm hộ Win+H cho ô đang nhập. Windows tự nghe và gõ chữ; FineAI không nhận âm thanh.
const WIN_H = "$k=Add-Type -Namespace Fine -Name Keys -PassThru -MemberDefinition '[DllImport(\"user32.dll\")] public static extern void keybd_event(byte vk, byte scan, uint flags, System.UIntPtr extra);';$z=[UIntPtr]::Zero;$k::keybd_event(0x5B,0,0,$z);$k::keybd_event(0x48,0,0,$z);$k::keybd_event(0x48,0,2,$z);$k::keybd_event(0x5B,0,2,$z)";
let dictating = null;
function dictate() {
  if (process.platform !== 'win32' || !win || !win.isFocused()) return Promise.resolve(false);
  return dictating ??= new Promise(resolve => {
    const done = ok => { dictating = null; resolve(ok); };
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(WIN_H, 'utf16le').toString('base64')], { windowsHide: true });
    child.on('error', () => done(false));
    child.on('exit', code => done(code === 0));
  });
}
ipcMain.on('fine:dictate', e => { if (trusted(e)) void dictate(); });
let robot = () => {};
ipcMain.on('fine:look', (e, v) => { const png = trusted(e) ? policy.look(v) : null; if (png) robot('look', png); });
ipcMain.on('fine:robot', (e, v) => { if (trusted(e)) robot('state', policy.robotState(v)); });
ipcMain.on('fine:remind', (e, v) => { const note = trusted(e) ? policy.reminder(v) : null; if (note) robot('remind', note); });
ipcMain.on('fine:retry', e => { if (offline && offlineView && e.sender === offlineView.webContents) void load(lastUrl); });

module.exports = { show, background, toggle, signIn, saveBounds, window: () => win, focused: () => !!win && win.isVisible() && win.isFocused(), dictate, onRobot: fn => { robot = fn; } };
